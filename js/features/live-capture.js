/* Caméra en direct pour la vérification d'identité (demande du propriétaire) : la pièce est « scannée » (prise toute seule quand
   l'image est nette et immobile, ou au bouton) et le visage est filmé. Aucun fichier choisi dans la galerie. Rien n'est jugé ici :
   la décision vient du serveur. window.LiveCapture.open({ kind:'doc'|'face', title, hint, shot, cancel, rec, denied }) → Blob ou null. */
(() => {
  const CSS = '.lc{position:fixed;inset:0;z-index:2147483000;background:#05070F;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:14px;padding:max(18px,env(safe-area-inset-top)) 16px max(20px,env(safe-area-inset-bottom));font:500 15px/1.4 system-ui,sans-serif;text-align:center}'
    + '.lc h2{margin:0;font-size:20px;color:#fff}.lc p{margin:4px 0 0;color:#B8C1DD}.lc-v{position:relative;width:min(100%,520px);flex:1;min-height:0;border-radius:22px;overflow:hidden;background:#000}.lc-v video{width:100%;height:100%;object-fit:cover}.lc-face video{transform:scaleX(-1)}'
    + '.lc-f{position:absolute;inset:50% 6% auto;aspect-ratio:1.586;transform:translateY(-50%);border:3px solid #fff;border-radius:14px;box-shadow:0 0 0 999px rgba(5,7,15,.55)}.lc-face .lc-f{inset:50% 16% auto;aspect-ratio:.76;border-radius:50%}.lc-f.ok{border-color:#35E0C2}'
    + '.lc-b{display:flex;gap:10px;width:min(100%,520px)}.lc-b button{flex:1;min-height:52px;border:0;border-radius:999px;font:600 16px system-ui,sans-serif;color:#fff;background:#1B2340}.lc-b .lc-go{background:linear-gradient(135deg,#3F68F5,#2D4FE8)}.lc-b button:disabled{opacity:.6}';
  const sharp = (d, w, h) => { let s = 0, s2 = 0, n = 0; for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2){ const i = y * w + x, v = 4 * d[i] - d[i - 1] - d[i + 1] - d[i - w] - d[i + w]; s += v; s2 += v * v; n++; } return s2 / n - (s / n) ** 2; };
  function open(o){
    return new Promise(done => {
      if (!document.getElementById('lc-css')){ const st = document.createElement('style'); st.id = 'lc-css'; st.textContent = CSS; document.head.appendChild(st); }
      const face = o.kind === 'face', el = document.createElement('div');
      el.className = 'lc' + (face ? ' lc-face' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.dir = document.documentElement.dir || 'ltr';
      el.innerHTML = '<div><h2></h2><p></p></div><div class="lc-v"><video playsinline muted autoplay></video><div class="lc-f"></div></div><div class="lc-b"><button type="button" class="lc-x"></button><button type="button" class="lc-go" disabled></button></div>';
      const $ = s => el.querySelector(s), v = $('video'), go = $('.lc-go'), hint = $('p');
      $('h2').textContent = o.title; hint.textContent = o.hint; $('.lc-x').textContent = o.cancel; go.textContent = o.shot;
      document.body.appendChild(el);
      let stream = null, timer = 0, rec = null, over = false;
      const end = blob => { if (over) return; over = true; clearInterval(timer); if (rec && rec.state !== 'inactive') try { rec.stop(); } catch(e){} if (stream) stream.getTracks().forEach(t => t.stop()); el.remove(); done(blob || null); };
      $('.lc-x').onclick = () => end(null);
      const photo = () => { if (!v.videoWidth) return; const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => end(b), 'image/jpeg', .88); };
      const film = () => {
        const type = ['video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)), parts = [];
        if (!type){ hint.textContent = o.denied; return; }
        go.disabled = true; rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1500000 });
        rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
        rec.onstop = () => end(new Blob(parts, { type: type.split(';')[0] }));
        let left = 6; go.textContent = o.rec + ' ' + left; rec.start();
        timer = setInterval(() => { left--; go.textContent = o.rec + ' ' + Math.max(left, 0); if (left <= 0){ clearInterval(timer); rec.stop(); } }, 1000);
      };
      const scan = () => {
        const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let prev = null, still = 0;
        timer = setInterval(() => {
          if (!v.videoWidth) return; const w = c.width = 160, h = c.height = Math.max(1, Math.round(160 * v.videoHeight / v.videoWidth)); x.drawImage(v, 0, 0, w, h);
          const p = x.getImageData(0, 0, w, h).data, g = new Uint8ClampedArray(w * h); let moved = 0;
          for (let i = 0; i < g.length; i++){ g[i] = (p[i * 4] * 3 + p[i * 4 + 1] * 6 + p[i * 4 + 2]) / 10; if (prev) moved += Math.abs(g[i] - prev[i]); }
          const good = prev && moved / g.length < 5 && sharp(g, w, h) > 120; prev = g; still = good ? still + 1 : 0;
          $('.lc-f').classList.toggle('ok', !!good); if (still >= 6) photo();
        }, 250);
      };
      const md = navigator.mediaDevices;
      (md && md.getUserMedia ? md.getUserMedia({ audio: false, video: { facingMode: face ? 'user' : { ideal: 'environment' }, width: { ideal: face ? 720 : 1920 } } }) : Promise.reject(new Error('nocam')))
        .then(s => { if (over){ s.getTracks().forEach(t => t.stop()); return; } stream = s; v.srcObject = s; v.play().catch(() => {}); go.disabled = false; go.onclick = face ? film : photo; if (!face) setTimeout(() => { if (!over) scan(); }, 1500); })
        .catch(() => { hint.textContent = o.denied; });
    });
  }
  window.LiveCapture = { open };
})();
