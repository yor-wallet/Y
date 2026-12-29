/* ============================================================
   Retraits externes : export chiffré + outil Windows (déchiffrement).
   Demande du propriétaire (29/12/2026) : « que tout soit chiffré, uniquement mon système peut lire ça ».
   La paire de clés RSA est créée DANS l'outil, sur l'ordinateur du propriétaire ; l'application ne reçoit
   que la clé publique. Chiffrement : AES-256-GCM, clé enveloppée par RSA-OAEP 3072 (SHA-256).
   ============================================================ */
const SecureExport = (() => {
  /* la page de l'outil : autonome, sans réseau. Elle est écrite à partir de cette fonction, qui ne doit
     rien lire en dehors d'elle-même. */
  const TOOL = function(){
    const L = {
      fr: { title: 'Amvora · Outil de déchiffrement', off: 'Fonctionne hors ligne. Rien n’est envoyé sur Internet.',
        how: 'Installation et utilisation', steps: ['Aucune installation : double-cliquez sur ce fichier, il s’ouvre dans Microsoft Edge (Windows 10 ou 11).', 'Une seule fois : « 1. Créer mes clés ». Gardez la clé privée sur votre clé USB et notez le mot de passe sur papier. Sans les deux, personne ne peut lire vos exports, vous non plus.', 'Dans Amvora, console → Retraits crypto ou bancaires → « Exporter chiffré », et choisissez le fichier de clé PUBLIQUE.', 'Ici : « 2. Déchiffrer », choisissez la clé privée et le fichier exporté, saisissez le mot de passe. Copiez chaque valeur vers l’autre plateforme, ou enregistrez un tableau CSV.', 'Le tableau CSV n’est plus chiffré : supprimez-le après usage.'],
        k: '1. Créer mes clés', pw: 'Mot de passe (10 caractères au moins)', pw2: 'Répétez le mot de passe', make: 'Créer les deux fichiers', made: 'Deux fichiers téléchargés : la clé privée (à garder) et la clé publique (à donner à Amvora). Empreinte : ',
        d: '2. Déchiffrer', priv: 'Fichier de clé privée', file: 'Fichier exporté (.amvx)', pwd: 'Mot de passe', open: 'Déchiffrer', copy: 'Copier', csv: 'Enregistrer en CSV', close: 'Effacer de l’écran', n: ' retrait(s), exportés le ',
        e1: 'Mot de passe trop court, ou les deux ne sont pas identiques.', e2: 'Mot de passe faux, ou ce fichier n’est pas pour cette clé.', e3: 'Choisissez les deux fichiers.' },
      en: { title: 'Amvora · Decryption tool', off: 'Works offline. Nothing is sent to the Internet.',
        how: 'Installation and use', steps: ['Nothing to install: double-click this file, it opens in Microsoft Edge (Windows 10 or 11).', 'Once only: “1. Create my keys”. Keep the private key on your USB stick and write the password on paper. Without both, nobody can read your exports, not even you.', 'In Amvora, console → Crypto or bank withdrawals → “Encrypted export”, and choose the PUBLIC key file.', 'Here: “2. Decrypt”, choose the private key and the exported file, type the password. Copy each value to the other platform, or save a CSV table.', 'The CSV table is no longer encrypted: delete it after use.'],
        k: '1. Create my keys', pw: 'Password (at least 10 characters)', pw2: 'Repeat the password', make: 'Create both files', made: 'Two files downloaded: the private key (keep it) and the public key (give it to Amvora). Fingerprint: ',
        d: '2. Decrypt', priv: 'Private key file', file: 'Exported file (.amvx)', pwd: 'Password', open: 'Decrypt', copy: 'Copy', csv: 'Save as CSV', close: 'Clear the screen', n: ' withdrawal(s), exported on ',
        e1: 'Password too short, or the two differ.', e2: 'Wrong password, or this file is not for this key.', e3: 'Choose both files.' },
      ar: { title: 'Amvora · أداة فك التشفير', off: 'تعمل دون إنترنت. لا يُرسل أي شيء.',
        how: 'التثبيت وطريقة الاستعمال', steps: ['لا يحتاج إلى تثبيت: انقر مرتين على الملف فيفتح في Microsoft Edge (ويندوز 10 أو 11).', 'مرة واحدة فقط: « 1. إنشاء مفاتيحي ». احفظ المفتاح الخاص على ذاكرة USB واكتب كلمة المرور على ورقة. دون الاثنين لا يستطيع أحد قراءة الملفات، ولا أنت.', 'في Amvora، لوحة الإدارة ← سحوبات العملات الرقمية أو البنكية ← « تصدير مشفّر »، واختر ملف المفتاح العام.', 'هنا: « 2. فك التشفير »، اختر المفتاح الخاص والملف المصدَّر واكتب كلمة المرور. انسخ كل قيمة إلى المنصة الأخرى أو احفظ جدول CSV.', 'جدول CSV غير مشفّر: احذفه بعد الاستعمال.'],
        k: '1. إنشاء مفاتيحي', pw: 'كلمة المرور (10 أحرف على الأقل)', pw2: 'أعد كلمة المرور', make: 'إنشاء الملفين', made: 'تم تنزيل ملفين: المفتاح الخاص (احتفظ به) والمفتاح العام (أعطه لـ Amvora). البصمة: ',
        d: '2. فك التشفير', priv: 'ملف المفتاح الخاص', file: 'الملف المصدَّر (.amvx)', pwd: 'كلمة المرور', open: 'فك التشفير', copy: 'نسخ', csv: 'حفظ بصيغة CSV', close: 'مسح الشاشة', n: ' سحب، تم التصدير في ',
        e1: 'كلمة المرور قصيرة أو غير متطابقة.', e2: 'كلمة المرور خاطئة أو الملف ليس لهذا المفتاح.', e3: 'اختر الملفين.' } };
    let lang = (navigator.language || 'en').slice(0, 2); if (!L[lang]) lang = 'en';
    const $ = i => document.getElementById(i), E = new TextEncoder(), C = crypto.subtle;
    const b64 = b => { const a = new Uint8Array(b); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
    const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const save = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
    const passKey = async (pw, salt) => C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, await C.importKey('raw', E.encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const print = async n => Array.from(new Uint8Array(await C.digest('SHA-256', E.encode(n)))).slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{4})(?!$)/g, '$1 ');
    const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
    let rows = null;
    function paint(){
      const t = L[lang]; document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = t.title;
      document.querySelectorAll('[data-t]').forEach(n => { n.textContent = t[n.dataset.t]; });
      document.querySelectorAll('[data-p]').forEach(n => { n.placeholder = t[n.dataset.p]; n.setAttribute('aria-label', t[n.dataset.p]); });
      $('steps').textContent = ''; t.steps.forEach(x => $('steps').appendChild(el('li', x)));
    }
    document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { lang = b.dataset.lang; paint(); }; });
    paint();
    $('mk').onsubmit = async e => {
      e.preventDefault(); const t = L[lang], a = $('p1').value; $('m1').textContent = '';
      if (a.length < 10 || a !== $('p2').value){ $('m1').textContent = t.e1; return; }
      $('mkb').disabled = true;
      const k = await C.generateKey({ name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
      const pub = await C.exportKey('jwk', k.publicKey), salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await C.encrypt({ name: 'AES-GCM', iv }, await passKey(a, salt), await C.exportKey('pkcs8', k.privateKey));
      const id = await print(pub.n);
      save('amvora-cle-privee.json', JSON.stringify({ app: 'amvora', type: 'private', id, salt: b64(salt), iv: b64(iv), data: b64(data) }));
      setTimeout(() => save('amvora-cle-publique.json', JSON.stringify({ app: 'amvora', type: 'public', id, key: { kty: 'RSA', n: pub.n, e: pub.e } })), 400);
      $('p1').value = $('p2').value = ''; $('mkb').disabled = false; $('m1').textContent = t.made + id;
    };
    $('dc').onsubmit = async e => {
      e.preventDefault(); const t = L[lang], f1 = $('f1').files[0], f2 = $('f2').files[0]; $('m2').textContent = ''; $('out').textContent = ''; rows = null;
      if (!f1 || !f2){ $('m2').textContent = t.e3; return; }
      try {
        const priv = JSON.parse(await f1.text()), x = JSON.parse(await f2.text());
        const pkcs8 = await C.decrypt({ name: 'AES-GCM', iv: un(priv.iv) }, await passKey($('p3').value, un(priv.salt)), un(priv.data));
        const rsa = await C.importKey('pkcs8', pkcs8, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
        const raw = await C.decrypt({ name: 'RSA-OAEP' }, rsa, un(x.key));
        const clear = await C.decrypt({ name: 'AES-GCM', iv: un(x.iv) }, await C.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), un(x.data));
        const d = JSON.parse(new TextDecoder().decode(clear)); rows = d.rows; $('p3').value = '';
        const out = $('out'); out.appendChild(el('p', rows.length + t.n + String(d.at).slice(0, 16).replace('T', ' ')));
        const bar = el('p'); const c = el('button', t.csv), z = el('button', t.close, 'alt'); c.type = z.type = 'button'; bar.appendChild(c); bar.appendChild(z); out.appendChild(bar);
        z.onclick = () => { rows = null; out.textContent = ''; };
        c.onclick = () => { const cols = [...new Set(rows.flatMap(r => Object.keys(r)))], q = v => { let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s)) s = '\'' + s; return '"' + s.replace(/"/g, '""') + '"'; }; save('amvora-retraits.csv', '\ufeff' + [cols.map(q).join(';'), ...rows.map(r => cols.map(k => q(r[k])).join(';'))].join('\r\n'), 'text/csv'); };
        rows.forEach(r => { const card = el('dl'); Object.keys(r).forEach(k => { const v = r[k]; if (v == null || v === '') return; const s = typeof v === 'object' ? JSON.stringify(v) : String(v); const line = el('div'); line.appendChild(el('dt', k)); line.appendChild(el('dd', s)); const b = el('button', t.copy, 'alt'); b.type = 'button'; b.onclick = () => navigator.clipboard.writeText(s); line.appendChild(b); card.appendChild(line); }); out.appendChild(card); });
      } catch(err){ $('m2').textContent = t.e2; }
    };
  };
  function toolHtml(){
    return '<!doctype html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
      '<title>Amvora</title><style>body{font:16px/1.55 "Segoe UI",system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px;background:#05070f;color:#f4f6ff}h1{font-size:24px;font-weight:400}h2{font-size:18px;margin-top:34px;border-bottom:1px solid #1d2440;padding-bottom:8px}' +
      'input,button{font:inherit;padding:10px 14px;border-radius:10px;border:1px solid #2a3356;background:#0e1426;color:inherit}button{background:#2d4fe8;border:0;cursor:pointer;margin-inline-end:8px}button.alt{background:#1a2342}form{display:grid;gap:10px;max-width:460px}label{display:grid;gap:4px;color:#aeb7d4;font-size:14px}' +
      'dl{background:#0e1426;border:1px solid #1d2440;border-radius:14px;padding:12px 16px}dl div{display:flex;gap:12px;align-items:center;padding:6px 0}dt{width:150px;color:#aeb7d4;font-size:13px;flex:none}dd{margin:0;flex:1;font:14px Consolas,monospace;overflow-wrap:anywhere;direction:ltr}dl button{padding:5px 10px;font-size:13px;margin:0}#m1,#m2{color:#c9a86a}</style></head><body>' +
      '<p><button type="button" class="alt" data-lang="fr">Français</button><button type="button" class="alt" data-lang="en">English</button><button type="button" class="alt" data-lang="ar">العربية</button></p>' +
      '<h1 data-t="title"></h1><p data-t="off"></p><h2 data-t="how"></h2><ol id="steps"></ol>' +
      '<h2 data-t="k"></h2><form id="mk"><input id="p1" type="password" autocomplete="new-password" data-p="pw"><input id="p2" type="password" autocomplete="new-password" data-p="pw2"><button id="mkb" type="submit" data-t="make"></button></form><p id="m1" role="status"></p>' +
      '<h2 data-t="d"></h2><form id="dc"><label><span data-t="priv"></span><input id="f1" type="file" accept=".json"></label><label><span data-t="file"></span><input id="f2" type="file" accept=".amvx"></label><input id="p3" type="password" autocomplete="off" data-p="pwd"><button type="submit" data-t="open"></button></form><p id="m2" role="alert"></p><div id="out"></div>' +
      '<script>(' + TOOL.toString() + ')()</scr' + 'ipt></body></html>\n';
  }
  const TOOL_NAME = 'Amvora-Outil-Windows.html';

  const te = new TextEncoder();
  const b64 = b => { const a = new Uint8Array(b); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const fingerprint = async n => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(n)))).slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{4})(?!$)/g, '$1 ');
  /* seul un fichier de clé PUBLIQUE d'au moins 3072 bits est accepté */
  function readPublic(text){
    try { const d = JSON.parse(text), k = d && d.key; return d.app === 'amvora' && d.type === 'public' && k && k.kty === 'RSA' && !k.d && k.n.length >= 500 ? { kty: 'RSA', n: k.n, e: k.e } : null; } catch(e){ return null; }
  }
  async function encrypt(rows, pub){
    const rsa = await crypto.subtle.importKey('jwk', pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, te.encode(JSON.stringify({ at: new Date().toISOString(), rows })));
    const key = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, await crypto.subtle.exportKey('raw', aes));
    return JSON.stringify({ app: 'amvora', type: 'export', v: 1, id: await fingerprint(pub.n), key: b64(key), iv: b64(iv), data: b64(data) });
  }
  function save(name, text, type){
    const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  const downloadTool = () => save(TOOL_NAME, toolHtml(), 'text/html');
  const STORE = 'amvora-export-pub';
  const stored = () => { try { return readPublic(localStorage.getItem(STORE) || ''); } catch(e){ return null; } };
  const pickPublic = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { const f = i.files[0], text = f ? await f.text() : '', k = readPublic(text); if (k) try { localStorage.setItem(STORE, text); } catch(e){} res(k); }; i.click(); });
  /* ask : redemander le fichier de clé publique. Renvoie l'empreinte de la clé utilisée. */
  async function exportRows(rows, ask){
    const pub = (!ask && stored()) || await pickPublic();
    if (!pub) return null;
    save('amvora-retraits-' + new Date().toISOString().slice(0, 10) + '.amvx', await encrypt(rows, pub), 'application/octet-stream');
    return fingerprint(pub.n);
  }
  return { toolHtml, TOOL_NAME, downloadTool, encrypt, readPublic, fingerprint, exportRows, stored };
})();
