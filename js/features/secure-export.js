/* ============================================================
   Retraits externes : export chiffré + outil Windows (déchiffrement).
   Demande du propriétaire (29/12/2026) : « que tout soit chiffré, uniquement mon système peut lire ça ».
   La paire de clés RSA est créée DANS l'outil, sur l'ordinateur du propriétaire ; l'application ne reçoit
   que la clé publique. Chiffrement : AES-256-GCM, clé enveloppée par RSA-OAEP 3072 (SHA-256).
   ============================================================ */
const SecureExport = (() => {
  /* l'outil est une page autonome (tools/windows-tool/, assemblée par tools/build.mjs) : elle n'est pas dans le paquet, elle est lue quand on l'enregistre ou
     quand une clé USB est créée. Une page d'erreur n'est jamais prise pour l'outil. */
  let page = '', asked = null;
  const tool = () => page ? Promise.resolve(page) : asked || (asked = fetch('/assets/tool/amvora-outil-windows.txt?v=' + CONFIG.APP.version).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
    .then(x => { if (!/^<!doctype html>/i.test(x) || x.indexOf('id="dc"') < 0) throw new Error('tool'); return page = x; }).finally(() => { asked = null; }));
  const toolHtml = () => page;
  const TOOL_NAME = 'Amvora-Outil-Windows.html';

  const te = new TextEncoder();
  const b64 = b => { const a = new Uint8Array(b); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const fingerprint = async n => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(n)))).slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{4})(?!$)/g, '$1 ');
  /* seul un fichier de clé PUBLIQUE d'au moins 3072 bits est accepté */
  function readPublic(text){
    try { const d = JSON.parse(text), k = d && d.key; return d.app === 'amvora' && d.type === 'public' && k && k.kty === 'RSA' && !k.d && k.n.length >= 500 ? { kty: 'RSA', n: k.n, e: k.e } : null; } catch(e){ return null; }
  }
  /* code de contrôle : la même empreinte est affichée ici et dans l'outil ; un fichier remplacé en route n'a pas le même code */
  const code = text => fingerprint(text);
  /* more : { px, px_at } = cours du moment, pour que l'outil, hors ligne, donne une valeur en dollars datée */
  async function encrypt(rows, pub, more){
    const rsa = await crypto.subtle.importKey('jwk', pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, te.encode(JSON.stringify(Object.assign({ at: new Date().toISOString(), rows }, more))));
    const key = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, await crypto.subtle.exportKey('raw', aes));
    return JSON.stringify({ app: 'amvora', type: 'export', v: 1, id: await fingerprint(pub.n), key: b64(key), iv: b64(iv), data: b64(data) });
  }
  /* cours en direct (Binance, comme dans l'application) et parité officielle du rial ; rien si le marché n'a pas répondu */
  async function prices(rows){
    try {
      const need = [...new Set(rows.filter(r => r.type === 'crypto').map(r => String(r.asset || '').toUpperCase()))]; if (need.some(a => !OMXMarket.get(a))) await OMXMarket.refresh();
      const px = { OMR: OMX_FIAT_USD.OMR }; need.forEach(a => { const q = OMXMarket.get(a); if (q && q.price > 0) px[a] = q.price; });
      return { px, px_at: new Date().toISOString() };
    } catch(e){ return undefined; }
  }
  function save(name, text, type){
    const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  const downloadTool = () => tool().then(x => { save(TOOL_NAME, x, 'text/html'); return true; });
  const STORE = 'amvora-export-pub';
  const stored = () => { try { return readPublic(localStorage.getItem(STORE) || ''); } catch(e){ return null; } };
  const pickPublic = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { const f = i.files[0], text = f ? await f.text() : '', k = readPublic(text); if (k) try { localStorage.setItem(STORE, text); } catch(e){} res(k); }; i.click(); });
  /* la clé se choisit AVANT de lire les retraits : un navigateur n'ouvre le choix d'un fichier que juste après un geste. ask : la redemander. */
  const publicKey = async ask => (!ask && stored()) || pickPublic();
  /* renvoie ce que la console affiche : empreinte de la clé, code de contrôle, nombre, heure */
  const LAST = 'amvora-export-last';
  async function exportRows(rows, pub){
    const text = await encrypt(rows, pub, await prices(rows)), at = new Date().toISOString(), out = { id: await fingerprint(pub.n), code: await code(text), n: rows.length, at };
    save('amvora-retraits-' + at.slice(0, 16).replace(/[T:]/g, '-') + '.amvx', text, 'application/octet-stream');
    try { localStorage.setItem(LAST, JSON.stringify(out)); } catch(e){ /* le code reste affiché jusqu'au prochain écran */ }
    return out;
  }
  const lastExport = () => { try { const x = JSON.parse(localStorage.getItem(LAST) || 'null'); return x && x.code && x.at ? x : null; } catch(e){ return null; } };
  return { tool, toolHtml, TOOL_NAME, downloadTool, encrypt, code, readPublic, fingerprint, publicKey, exportRows, stored, lastExport };
})();
