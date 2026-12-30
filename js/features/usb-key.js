'use strict';
/* 20.1.1.83 — CLÉ USB AMVORA : tout ce qui est secret se passe ICI, sur l'appareil.
   24 mots (BIP39) -> graine -> clé Ed25519 (SLIP-0010, clé maître) -> signature des demandes (fonction Edge `usb-key`).
   Le fichier posé sur la clé USB contient les 24 mots chiffrés (PBKDF2-SHA256 + AES-GCM), la clé publique et une page qui sait les
   afficher hors ligne ; aucun solde. Rien de secret n'est gardé par l'application (mémoire seulement) ; le fichier relu n'est jamais
   exécuté (seul son bloc de données est lu). */
const UsbKeys = (() => {
  const ITER = 600000;
  const te = new TextEncoder();
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const b64 = b => btoa(String.fromCharCode.apply(null, new Uint8Array(b)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64url = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4));
  const bits = a => Array.from(a, x => x.toString(2).padStart(8, '0')).join('');

  async function supported(){
    try { await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']); return true; } catch(e){ return false; }
  }

  /* 256 bits d'entropie -> 24 mots (somme de contrôle : 8 premiers bits de SHA-256) */
  async function wordsFromEntropy(ent){
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', ent))[0];
    return bits([...ent, sum]).match(/.{11}/g).map(b => BIP39_EN[parseInt(b, 2)]);
  }
  const newWords = () => wordsFromEntropy(crypto.getRandomValues(new Uint8Array(32)));
  const split = s => String(s || '').normalize('NFKD').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  async function validWords(words){
    if (!words || words.length !== 24) return false;
    const idx = words.map(w => BIP39_EN.indexOf(w)); if (idx.some(i => i < 0)) return false;
    const all = idx.map(i => i.toString(2).padStart(11, '0')).join('');
    const ent = Uint8Array.from(all.slice(0, 256).match(/.{8}/g), b => parseInt(b, 2));
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', ent))[0];
    return sum.toString(2).padStart(8, '0') === all.slice(256);
  }

  /* graine BIP39 (PBKDF2-SHA512, 2048 tours, sel « mnemonic ») puis clé maître SLIP-0010 ed25519 (HMAC-SHA512 « ed25519 seed ») */
  async function privateSeed(words){
    const base = await crypto.subtle.importKey('raw', te.encode(words.join(' ')), 'PBKDF2', false, ['deriveBits']);
    const seed = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: te.encode('mnemonic'), iterations: 2048 }, base, 512);
    const mk = await crypto.subtle.importKey('raw', te.encode('ed25519 seed'), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', mk, seed)).slice(0, 32);
  }
  async function keyFromWords(words){
    const sk = await privateSeed(words);
    const pkcs8 = new Uint8Array([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20, ...sk]);
    const open = await crypto.subtle.importKey('pkcs8', pkcs8, { name: 'Ed25519' }, true, ['sign']);
    const jwk = await crypto.subtle.exportKey('jwk', open);                 /* la clé publique est dans le JWK */
    const priv = await crypto.subtle.importKey('pkcs8', pkcs8, { name: 'Ed25519' }, false, ['sign']);
    sk.fill(0); pkcs8.fill(0);
    return { pub: hex(b64url(jwk.x)), priv };
  }

  /* le texte signé : identique à supabase/functions/usb-key/verify.ts (message) */
  const message = (r, uid) => ['AMVORA-CLE', '1', r.op, r.public_key, uid, r.asset, r.amount, r.to, String(r.nonce), String(r.exp)].join('|');
  async function sign(key, uid, op, o){
    const x = o || {};
    const r = { public_key: key.pub, op, asset: x.asset || '-', amount: x.amount || '0', to: x.to || '-', nonce: x.nonce || 0, exp: Math.floor(Date.now() / 1000) + 300 };
    r.signature = b64(await crypto.subtle.sign({ name: 'Ed25519' }, key.priv, te.encode(message(r, uid))));
    return r;
  }
  /* « 12,50 » -> « 12.5 » ; '' si ce n'est pas un montant positif (8 décimales au plus) */
  function amount(s){
    const m = String(s == null ? '' : s).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/[\s\u00a0]/g, '').replace(/[,٫]/g, '.').match(/^(\d{1,12})(?:\.(\d{0,8}))?$/);
    if (!m) return '';
    const i = m[1].replace(/^0+(?=\d)/, ''), d = (m[2] || '').replace(/0+$/, ''), out = i + (d ? '.' + d : '');
    return Number(out) > 0 ? out : '';
  }

  async function passKey(password, salt, iterations){
    const base = await crypto.subtle.importKey('raw', te.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(words, password, pub, label){
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await passKey(password, salt, ITER);
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(pub) }, k, te.encode(words.join(' ')));
    return { v: 1, app: 'amvora', label, created: new Date().toISOString().slice(0, 10), pub,
      kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITER, salt: b64(salt) }, cipher: { name: 'AES-GCM', iv: b64(iv), data: b64(data) } };
  }
  /* seul le bloc de données du fichier est lu */
  function read(text){
    const m = String(text || '').match(/<script type="application\/json" id="amvora-key">([\s\S]*?)<\/script>/);
    if (!m) return null;
    try {
      const d = JSON.parse(m[1]);
      return d && d.v === 1 && d.app === 'amvora' && /^[0-9a-f]{64}$/.test(d.pub) && d.kdf && d.cipher && d.kdf.iterations >= 100000 && d.kdf.iterations <= 5000000 ? d : null;
    } catch(e){ return null; }
  }
  /* null : mauvais mot de passe ou fichier abîmé */
  async function open(d, password){
    try {
      const k = await passKey(password, unb64(d.kdf.salt), d.kdf.iterations);
      const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(d.cipher.iv), additionalData: te.encode(d.pub) }, k, unb64(d.cipher.data));
      const words = split(new TextDecoder().decode(clear));
      if (!(await validWords(words))) return null;
      const key = await keyFromWords(words);
      return key.pub === d.pub ? { words, key } : null;
    } catch(e){ return null; }
  }

  /* la page posée sur la clé USB : hors ligne, elle n'affiche les 24 mots qu'avec le mot de passe */
  const OFFLINE = "(()=>{const d=JSON.parse(document.getElementById('amvora-key').textContent),E=new TextEncoder(),u=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),$=i=>document.getElementById(i);" +
    "$('f').onsubmit=async e=>{e.preventDefault();$('w').textContent='';$('x').textContent='';try{const b=await crypto.subtle.importKey('raw',E.encode($('p').value.normalize('NFKC')),'PBKDF2',false,['deriveKey']);" +
    "const k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:u(d.kdf.salt),iterations:d.kdf.iterations},b,{name:'AES-GCM',length:256},false,['decrypt']);" +
    "const t=await crypto.subtle.decrypt({name:'AES-GCM',iv:u(d.cipher.iv),additionalData:E.encode(d.pub)},k,u(d.cipher.data));" +
    "for(const w of new TextDecoder().decode(t).split(' ')){const li=document.createElement('li');li.textContent=w;$('w').appendChild(li)}}catch(err){$('x').textContent=$('x').dataset.bad}}})()";
  /* l'outil Windows voyage dans le fichier de la clé : un bouton l'enregistre à côté */
  function toolPart(lang){
    if (typeof SecureExport === 'undefined' || !SecureExport.toolHtml()) return '';
    const t = { fr: ['Outil Windows de déchiffrement', 'Enregistrer l’outil Windows', 'Installation : aucune. Enregistrez l’outil sur la clé, puis double-cliquez dessus : il s’ouvre dans Microsoft Edge (Windows 10 ou 11), hors ligne. Utilisation : créez vos clés une fois, donnez la clé publique à Amvora (console, Retraits, « Exporter chiffré »), puis déchiffrez le fichier exporté avec la clé privée et votre mot de passe.'],
      en: ['Windows decryption tool', 'Save the Windows tool', 'Installation: none. Save the tool on the stick, then double-click it: it opens in Microsoft Edge (Windows 10 or 11), offline. Use: create your keys once, give the public key to Amvora (console, Withdrawals, “Encrypted export”), then decrypt the exported file with the private key and your password.'],
      ar: ['أداة فك التشفير لويندوز', 'حفظ أداة ويندوز', 'التثبيت: لا يلزم. احفظ الأداة على الذاكرة ثم انقر عليها مرتين فتفتح في Microsoft Edge (ويندوز 10 أو 11) دون إنترنت. الاستعمال: أنشئ مفاتيحك مرة واحدة، وأعطِ المفتاح العام لـ Amvora (لوحة الإدارة، السحوبات، « تصدير مشفّر »)، ثم افتح الملف المصدَّر بالمفتاح الخاص وكلمة المرور.'] }[lang] || null;
    if (!t) return toolPart('en');
    const bytes = te.encode(SecureExport.toolHtml()); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return '<hr><h2>' + t[0] + '</h2><p>' + t[2] + '</p><p><a id="tool" download="' + SecureExport.TOOL_NAME + '" href="data:text/html;charset=utf-8;base64,' + btoa(s) + '">' + t[1] + '</a></p>';
  }
  function fileHtml(d, T){
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    return '<!doctype html>\n<html lang="' + esc(T.lang) + '" dir="' + esc(T.dir) + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
      '<title>' + esc(T.title) + ' · ' + esc(d.label) + '</title><style>body{font:16px/1.55 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:24px;color:#0b1226;background:#f4f7fd}' +
      'h1{font-size:22px}code{font:13px/1.5 ui-monospace,monospace;overflow-wrap:anywhere}input,button{font:inherit;padding:12px 14px;border-radius:12px;border:1px solid #9aa8c7}' +
      'button{background:#2d4fe8;color:#fff;border:0;font-weight:600}form{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}ol{columns:2;direction:ltr;text-align:left;font:600 17px/2 ui-monospace,monospace}#x{color:#b3261e}</style></head><body>' +
      '<h1>' + esc(T.title) + ' · ' + esc(d.label) + '</h1><p>' + esc(T.intro) + '</p><p>' + esc(T.offline) + '</p><p><code dir="ltr">' + esc(d.pub) + '</code></p>' +
      '<form id="f"><input id="p" type="password" autocomplete="off" placeholder="' + esc(T.pass) + '" aria-label="' + esc(T.pass) + '"><button type="submit">' + esc(T.show) + '</button></form>' +
      '<p id="x" role="alert" data-bad="' + esc(T.bad) + '"></p><ol id="w"></ol>' + toolPart(T.lang) +
      '<script type="application/json" id="amvora-key">' + JSON.stringify(d).replace(/</g, '\\u003c') + '</scr' + 'ipt><script>' + OFFLINE + '</scr' + 'ipt></body></html>\n';
  }
  function fileName(d){ return 'amvora-cle-' + (String(d.label).normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'usb') + '-' + d.created + '.html'; }
  /* l'outil Windows est lu d'abord ; s'il manque (connexion coupée), le fichier de la clé est enregistré quand même : la réponse dit s'il contient l'outil */
  async function download(d, T){
    let tool = true; try { await SecureExport.tool(); } catch(e){ tool = false; console.warn('[usb-key] outil', e); }
    const u = URL.createObjectURL(new Blob([fileHtml(d, T)], { type: 'text/html' })), a = document.createElement('a');
    a.href = u; a.download = fileName(d); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return tool;
  }
  return { supported, newWords, wordsFromEntropy, split, validWords, keyFromWords, message, sign, amount, seal, read, open, fileHtml, fileName, download };
})();
