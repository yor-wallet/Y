/* 20.1.1.103 — le reçu en PDF (demande du propriétaire du 30/12/2026 : bien designé, avec la forme d'Oman, « qu'on peut partager, généré chaque fois ») ; format téléphone depuis 20.1.1.105.
   Un seul fichier pour l'application et pour le site /exchange/ (tools/build-exchange.mjs le reprend). Le modèle, l'écriture et le motif (js/receipt-pdf.js, js/receipt-flow.js, assets/receipt/) sont lus à la
   demande : rien de plus à charger au démarrage. Le PDF est fabriqué sur l'appareil ; rien n'est envoyé.
   ReceiptPdf.soon(d) le prépare ; ReceiptPdf.give(d, partager) → 'shared' | 'closed' | 'saved', ou une erreur (l'écran garde alors ce qu'il faisait avant).
   20.1.1.106 — ReceiptPdf.link(ref) : l'adresse de vérification en ligne (/r/<code>), donnée par le serveur (my_receipt_link) à l'expéditeur ou au destinataire ; '' sans réponse en 3 secondes. */
const ReceiptPdf = (() => {
  const SITE = 'https://y.amvora.workers.dev', made = new Map(), codes = new Map(), version = () => typeof PDFV === 'string' ? PDFV : CONFIG.APP.version;
  let lib = null;
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = () => { s.remove(); rej(new Error('Failed to fetch')); }; document.head.appendChild(s); });
  const read = async () => { await Promise.all([window.qrcode || script('/js/vendor/qrcode.js'), window.AmvFlow || script('/js/receipt-flow.js?v=' + version()), window.AmvReceiptPdf || script('/js/receipt-pdf.js?v=' + version())]); return window.AmvReceiptPdf; };
  const load = () => lib || (lib = read().catch(e => { lib = null; throw e; }));
  const asked = ref => { const a = { p_id: null, p_reference: ref }; return (typeof PDFV === 'string' ? rpc('my_receipt_link', a) : sb.rpc('my_receipt_link', a).then(r => r.data)).then(v => /^[0-9a-f]{16}$/.test((v && v.code) || '') ? SITE + '/r/' + v.code : ''); };
  function link(ref){
    const k = String(ref || ''); if (!k) return Promise.resolve(''); let p = codes.get(k);
    if (!p){ p = Promise.race([new Promise(r => r(asked(k))), new Promise(r => setTimeout(r, 3000, ''))]).catch(() => ''); codes.set(k, p); p.then(v => { if (!v) codes.delete(k); }); }
    return p;
  }
  const KEY = d => LANG + JSON.stringify(d);
  function make(d){
    const key = KEY(d); let m = made.get(key);
    if (!m){
      m = { file: null }; made.set(key, m); if (made.size > 4) made.delete(made.keys().next().value);
      m.job = Promise.all([load(), link(d.ref)]).then(([L1, to]) => { m.weak = !to; return L1.build(d, { lang: LANG, link: to || SITE + '/#/receipt/' + encodeURIComponent(d.ref), check: !!to }); }).then(u => (m.file = new File([u], 'Amvora-' + String(d.ref).replace(/[^0-9A-Za-z-]/g, '') + '.pdf', { type: 'application/pdf' })));
      m.job.catch(() => made.delete(key));
    }
    return m;
  }
  function save(f){ const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'saved'; }
  /* application posée sur l'écran d'un iPhone : « Enregistrer dans Fichiers » se trouve dans le menu de partage, un téléchargement n'y arrive pas toujours */
  const homeScreen = () => navigator.standalone === true;
  async function give(d, share){
    /* fait sans le lien (réseau absent) : on le refait quand il revient */
    if ((made.get(KEY(d)) || {}).weak && navigator.onLine !== false) made.delete(KEY(d));
    const m = make(d), f = m.file || await m.job;
    if ((share || homeScreen()) && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })){
      try { await navigator.share({ files: [f], title: f.name }); return 'shared'; } catch (e){ if (e && e.name === 'AbortError') return 'closed'; }
    }
    return save(f);
  }
  function soon(d){
    const c = navigator.connection; if (c && c.saveData) return;
    const go = () => { make(d).job.catch(() => {}); }; (window.requestIdleCallback || (f => setTimeout(f, 900)))(go, { timeout: 2500 });
  }
  return Object.freeze({ soon, give, link });
})();
