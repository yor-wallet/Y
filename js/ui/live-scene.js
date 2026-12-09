'use strict';
/* ============================================================
   LIVE SCENE (20.1.1.10) — « film en temps réel » et animations de vie (demande du propriétaire, 06/12/2026).
   1. Scène vivante : un canvas derrière l'application (dans #aurora). Des particules montent, une orbite Amvora tourne ; la
      vitesse et la teinte suivent l'humeur du marché (moyenne des variations 24 h de OMXMarket : vert si ça monte, rouge si ça baisse).
      Rien n'est inventé : sans données de marché, l'humeur est neutre.
   2. Film d'ouverture : 4,5 s, une fois par session, sautable d'un toucher (assets/film/amvora-open.*).
   3. Entrée des écrans : chaque nouvel écran fait apparaître ses cartes en cascade (classe life-enter, retirée au bout de 1 s).
   Mouvement réduit, mode économie (html.w-lite), économiseur de données, onglet caché : tout est coupé ; aucune erreur ne remonte.
   ============================================================ */
const LiveScene = (() => {
  const root = document.documentElement;
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e){ return false; } };
  const saveData = () => { try { return !!(navigator.connection && navigator.connection.saveData); } catch(e){ return false; } };
  const off = () => reduced() || saveData() || root.classList.contains('w-lite');

  /* ---------- 1. scène vivante ---------- */
  let cv = null, g = null, W = 0, H = 0, dpr = 1, raf = 0, last = 0, mood = 0, moodT = 0, P = [];
  const rnd = (() => { let s = 20260; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  function marketMood(){
    try {
      const all = (typeof OMXMarket !== 'undefined' && OMXMarket.all) ? Object.values(OMXMarket.all()) : [];
      const v = all.map(x => x && Number(x.pct)).filter(x => isFinite(x));
      if (!v.length) return 0;
      return Math.max(-1, Math.min(1, v.reduce((a, b) => a + b, 0) / v.length / 3));
    } catch(e){ return 0; }
  }
  function resize(){
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const n = W < 500 ? 38 : 64;
    P = [...Array(n)].map(() => ({ x: rnd() * W, y: rnd() * H, r: .6 + rnd() * 2, s: 8 + rnd() * 26, p: rnd() * 6.28, h: rnd() }));
  }
  function draw(now){
    raf = requestAnimationFrame(draw);
    if (document.hidden || off()) return;
    if (now - last < 33) return;                       /* 30 images par seconde suffisent */
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (now - moodT > 4000){ moodT = now; mood = marketMood(); }
    const dark = root.getAttribute('data-theme') !== 'light', t = now / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const speed = 1 + Math.abs(mood) * 1.2, dir = mood < -.15 ? -1 : 1;   /* le marché baisse : les particules descendent */
    const hue = mood > .15 ? '43,217,159' : mood < -.15 ? '255,107,125' : dark ? '143,170,255' : '36,71,216';   /* 20.1.1.18 : menthe / corail / bleu cobalt (plus de lime) */
    P.forEach(p => {
      p.y -= p.s * speed * dir * dt; if (p.y < -6) p.y = H + 6; if (p.y > H + 6) p.y = -6;
      const a = (.16 + .3 * (.5 + .5 * Math.sin(t * 1.6 + p.p))) * (dark ? 1 : .55);
      g.fillStyle = p.h < .55 ? 'rgba(' + hue + ',' + a + ')' : dark ? 'rgba(150,118,255,' + a * .9 + ')' : 'rgba(47,92,240,' + a * .7 + ')';
      g.beginPath(); g.arc(p.x + Math.sin(t * .9 + p.p) * 9, p.y, p.r, 0, 6.2832); g.fill();
    });
    /* l'orbite d'Amvora : une ellipse inclinée qui tourne lentement, avec sa petite planète */
    const cx = W * .78, cy = H * .17, rx = Math.min(W, 520) * .34, ry = rx * .3, rot = -.38 + Math.sin(t * .15) * .08;
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.strokeStyle = dark ? 'rgba(143,170,255,.18)' : 'rgba(36,71,216,.14)'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 6.2832); g.stroke();
    const k = t * .45, px = Math.cos(k) * rx, py = Math.sin(k) * ry, depth = .5 + .5 * Math.sin(k);
    const gr = g.createRadialGradient(px, py, 0, px, py, 14); gr.addColorStop(0, dark ? 'rgba(143,170,255,' + (.55 + .3 * depth) + ')' : 'rgba(36,71,216,.5)'); gr.addColorStop(1, dark ? 'rgba(143,170,255,0)' : 'rgba(36,71,216,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, 14, 0, 6.2832); g.fill();
    g.fillStyle = dark ? '#8FAAFF' : '#2447D8'; g.beginPath(); g.arc(px, py, 2.6 + depth * 1.2, 0, 6.2832); g.fill();
    g.restore();
  }
  function startScene(){
    const host = document.getElementById('aurora'); if (!host || cv) return;
    cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.className = 'life-canvas';
    host.appendChild(cv); g = cv.getContext('2d'); if (!g){ cv.remove(); cv = null; return; }
    resize(); window.addEventListener('resize', resize, { passive: true });
    raf = requestAnimationFrame(draw);
  }

  /* ---------- 2. film d'ouverture ---------- */
  function film(){
    if (off()) return;
    try { if (sessionStorage.getItem('amv_film_seen') === '1') return; sessionStorage.setItem('amv_film_seen', '1'); } catch(e){ /* tant pis : on le montre */ }
    const el = document.createElement('div'); el.id = 'amv-film'; el.setAttribute('role', 'presentation');
    const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.poster = 'assets/film/amvora-open-poster.webp'; v.preload = 'auto';
    [['assets/film/amvora-open.webm', 'video/webm; codecs=vp9'], ['assets/film/amvora-open.mp4', 'video/mp4']].forEach(([src, type]) => { const s = document.createElement('source'); s.src = src; s.type = type; v.appendChild(s); });
    el.appendChild(v); document.body.appendChild(el);
    let done = false;
    const end = () => { if (done) return; done = true; el.classList.add('is-out'); setTimeout(() => { try { v.pause(); } catch(e){} el.remove(); }, 650); };
    v.addEventListener('ended', end); v.addEventListener('error', end, true);
    el.addEventListener('pointerdown', end);
    setTimeout(end, 5600);                               /* filet : jamais plus de 5,6 s */
    const pr = v.play(); if (pr && pr.catch) pr.catch(end);   /* lecture refusée : on passe directement à l'application */
  }

  /* ---------- 3. entrée des écrans ---------- */
  let lastId = null, tmr = 0;
  function onRoute(info){
    const id = info && (info.id || info.route) || null;
    if (!id || id === lastId) return; lastId = id;
    if (off()) return;
    const scr = document.querySelector('.screen.active'); if (!scr) return;
    scr.classList.remove('life-enter'); void scr.offsetWidth; scr.classList.add('life-enter');
    clearTimeout(tmr); tmr = setTimeout(() => scr.classList.remove('life-enter'), 1100);
  }

  function init(){
    try { startScene(); } catch(e){ console.error(e); }
    try { film(); } catch(e){ console.error(e); }
    try { if (typeof R !== 'undefined' && R.on) R.on(onRoute); } catch(e){ console.error(e); }
  }
  return { init, mood: () => mood };
})();
LiveScene.init();
