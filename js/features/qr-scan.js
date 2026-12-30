/* 20.1.1.109 — lecteur de QR (demande du propriétaire, 30/12/2026). Bouton à l'accueil et à côté de l'adresse d'un retrait crypto.
   Ce qui est lu n'est qu'un texte : un reçu d'Amvora s'ouvre, une adresse remplit un champ, tout le reste est montré avec « Copier ».
   Un autre site n'est jamais ouvert et rien n'est jamais envoyé. L'image de la caméra ne quitte pas le téléphone.
   Android : BarcodeDetector du navigateur ; iPhone : js/vendor/jsqr.js, chargé seulement au premier scan. window.QrScan.{open, classify}. */
(() => {
  const TX = {
    fr: { t: 'Scanner un QR code', h: 'Placez le code dans le cadre', x: 'Fermer', d: 'Caméra refusée ou absente. Autorisez la caméra pour ce site.', r: 'Contenu du code', c: 'Copier', ok: 'Copié', na: 'Ce code n’est pas une adresse.' },
    en: { t: 'Scan a QR code', h: 'Fit the code in the frame', x: 'Close', d: 'Camera refused or missing. Allow the camera for this site.', r: 'Code content', c: 'Copy', ok: 'Copied', na: 'This code is not an address.' },
    ar: { t: 'مسح رمز QR', h: 'ضع الرمز داخل الإطار', x: 'إغلاق', d: 'الكاميرا مرفوضة أو غير موجودة. اسمح بالكاميرا لهذا الموقع.', r: 'محتوى الرمز', c: 'نسخ', ok: 'تم النسخ', na: 'هذا الرمز ليس عنوانًا.' }
  };
  const T = () => TX[String(document.documentElement.lang || 'fr').slice(0, 2)] || TX.en;
  const CSS = '.qs{position:fixed;inset:0;z-index:2147483000;background:#05070F;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:14px;padding:max(18px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom));text-align:center}'
    + '.qs h2{margin:0;font-size:20px;color:#fff}.qs p{margin:4px 0 0;color:#B8C1DD}.qs-v{position:relative;width:min(100%,520px);flex:1;min-height:0;border-radius:22px;overflow:hidden;background:#000}.qs-v video{width:100%;height:100%;object-fit:cover}'
    + '.qs-f{position:absolute;left:50%;top:50%;width:min(70%,300px);aspect-ratio:1;transform:translate(-50%,-50%);border:3px solid #fff;border-radius:22px;box-shadow:0 0 0 999px rgba(5,7,15,.55)}'
    + '.qs-out{width:min(100%,520px);margin:auto 0;padding:18px;border-radius:18px;background:#131A33;font:500 15px/1.5 ui-monospace,monospace;word-break:break-all;direction:ltr;user-select:text}'
    + '.qs-b{display:flex;gap:10px;width:min(100%,520px)}.qs-b button{flex:1;min-height:52px;border:0;border-radius:999px;font:600 16px system-ui,sans-serif;color:#fff;background:#1B2340}.qs-b [data-qs=copy]{background:#4f3fe0}';
  const HOST = /^https:\/\/y\.amvora\.workers\.dev$/;
  const ADDR = /^(0x[0-9a-fA-F]{40}|T[1-9A-HJ-NP-Za-km-z]{33}|(bc1|ltc1)[0-9a-z]{25,70}|[13LMD9rXA][1-9A-HJ-NP-Za-km-z]{25,45}|addr1[0-9a-z]{50,110}|[1-9A-HJ-NP-Za-km-z]{32,44}|[EU]Q[A-Za-z0-9_-]{46})$/;
  function classify(raw){
    const text = String(raw || '').trim().slice(0, 600);
    let u = null; try { u = /^https?:/i.test(text) ? new URL(text) : null; } catch (e) {}
    if (u && (u.origin === location.origin || HOST.test(u.origin))){
      const m = /^#\/receipt\/([A-Za-z0-9._-]{4,60})$/.exec(u.hash); if (m) return { kind: 'receipt', ref: m[1], text };
      const p = /^\/r\/([A-Za-z0-9_-]{6,64})$/.exec(u.pathname); if (p) return { kind: 'page', path: '/r/' + p[1], text };
    }
    const a = text.replace(/^(bitcoin|litecoin|dogecoin|ethereum|tron|solana|ton|ripple):(\/\/)?/i, '').replace(/[?@].*$/, '');
    return ADDR.test(a) ? { kind: 'address', address: a, text } : { kind: 'text', text };
  }
  let lib = null;
  const decoder = async () => {
    if ('BarcodeDetector' in window){ try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')){ const d = new BarcodeDetector({ formats: ['qr_code'] }); return async v => ((await d.detect(v))[0] || {}).rawValue || ''; } } catch (e) {} }
    if (!window.jsQR) await (lib = lib || new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/js/vendor/jsqr.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('jsqr')); }; document.head.appendChild(s); }));
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    return async v => { const k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); x.drawImage(v, 0, 0, c.width, c.height);
      const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); return r ? r.data : ''; };
  };
  let close = null;
  /* rend le texte lu, ou null ; keep(texte) → true : le texte reste affiché avec « Copier » au lieu d'être rendu */
  function open(keep){
    if (close) close();
    return new Promise(done => {
      if (!document.getElementById('qs-css')){ const st = document.createElement('style'); st.id = 'qs-css'; st.textContent = CSS; document.head.appendChild(st); }
      const x = T(), el = document.createElement('div'); el.className = 'qs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', x.t); el.dir = document.documentElement.dir || 'ltr';
      el.innerHTML = '<div><h2></h2><p role="status"></p></div><div class="qs-v"><video playsinline muted autoplay></video><div class="qs-f"></div></div><div class="qs-b"><button type="button" data-qs="close"></button></div>';
      const $ = s => el.querySelector(s), v = $('video'), hint = $('p'); $('h2').textContent = x.t; hint.textContent = x.h; $('[data-qs=close]').textContent = x.x;
      let stream = null, timer = 0, over = false, found = false;
      const stop = () => { clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
      const end = value => { if (over) return; over = true; stop(); el.remove(); window.removeEventListener('hashchange', gone); document.removeEventListener('visibilitychange', hidden); document.removeEventListener('keydown', key); close = null; done(value); };
      const gone = () => end(null), hidden = () => { if (document.hidden) end(null); }, key = e => { if (e.key === 'Escape') end(null); };
      close = gone; window.addEventListener('hashchange', gone); document.addEventListener('visibilitychange', hidden); document.addEventListener('keydown', key);
      document.body.appendChild(el); $('[data-qs=close]').onclick = gone; $('[data-qs=close]').focus({ preventScroll: true });
      const show = text => {
        stop(); hint.textContent = x.r; const out = document.createElement('div'); out.className = 'qs-out'; out.textContent = text; $('.qs-v').replaceWith(out);
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-qs', 'copy'); b.textContent = x.c; $('.qs-b').appendChild(b);
        b.onclick = async () => { try { await navigator.clipboard.writeText(text); b.textContent = x.ok; } catch (e) {} };
      };
      (async () => {
        try {
          const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
          if (over){ s.getTracks().forEach(t => t.stop()); return; }
          stream = s; v.srcObject = s; v.play().catch(() => {});
          const read = await decoder();
          const tick = async () => {
            if (over || found) return; let text = '';
            if (v.videoWidth) try { text = await read(v); } catch (e) {}
            if (over) return;
            if (!text){ timer = setTimeout(tick, 120); return; }
            found = true; try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
            if (keep && keep(text)) show(text); else end(text);
          };
          tick();
        } catch (e) { if (!over) hint.textContent = x.d; }
      })();
    });
  }
  function receipt(ref){
    const norm = v => (typeof dispId === 'function' ? dispId(String(v || '')) : String(v || '')).toUpperCase();
    const tx = (Runtime.transactions || []).find(q => norm(q.reference) === norm(ref) || String(q.id) === ref);
    if (tx && typeof openTxReceipt === 'function') openTxReceipt(tx.id); else if (typeof ReceiptView !== 'undefined') ReceiptView.openRef(ref);
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-scan]'); if (!b) return;
    e.preventDefault(); const field = b.getAttribute('data-scan');
    const text = await open(v => !field && ['address', 'text'].includes(classify(v).kind)); if (text == null) return;
    const r = classify(text);
    if (field){
      const i = document.querySelector('.screen.active #' + field);
      if (r.kind !== 'address') { toast(T().na, 'error'); return; }
      if (i){ i.value = r.address; i.dispatchEvent(new Event('input', { bubbles: true })); }
    } else if (r.kind === 'receipt') receipt(r.ref); else if (r.kind === 'page') location.assign(r.path);
  });
  window.QrScan = Object.freeze({ open, classify, label: () => T().t });
})();
