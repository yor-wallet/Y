/* AMVORA 20.3.0 — the owner's « Amvora Pay · Maquette » applied to the app (css/amvora.css).
   Skin = <html data-skin="amvora"> (default) or « dyt » (previous look), kept in localStorage « fp_skin » ; the inline script of index.html sets it before the first paint.
   This file: the animated galaxy behind every screen (canvas #gxs) and Settings → Appearance → Style.

   20.8.0 (demande du propriétaire, 05/12/2026 : « arrière plan niveau god ») — la galaxie est refaite.
   Ce qui coûte cher est CUIT UNE FOIS, hors écran, et seulement redessiné :
     · NEB          deux masques de nuages en bruit fractal à coordonnées tordues (filaments, pas des taches) — à l'ouverture
     · SPR          lutins d'étoile : halo doux, halo chaud, étoile à branches de diffraction, tête de comète — au premier thème
     · sky / vig     fond + poussière d'étoiles fixe, et vignette — à chaque redimensionnement
   Par image il ne reste que : 1 fond, 2 nuages en parallaxe, ~110 étoiles qui scintillent, les bras en fillRect,
   le bulbe et son reflet, la comète, la vignette et un grain de film. 30 im/s, et la qualité retombe toute seule
   si l'appareil n'arrive pas à suivre. « Mouvement réduit » : une seule image, fixe. */
const AMV = (() => {
  const root = document.documentElement;
  /* `on()` = la PEAU Amvora (les écrans s'en servent pour choisir l'avatar à initiales, les icônes, les libellés) :
     elle ne dépend que de data-skin, jamais de la matière.
     20.9.0 — `gx()` = la GALAXIE tourne-t-elle : sous la matière « Liquid Glass », c'est le fond vivant de la maquette
     (js/features/amv-glass.js) qui tient le fond ; deux fonds animés l'un sur l'autre, ce serait deux fois la dépense
     pour un seul écran. (Au début de 20.9.0 cette condition était dans `on()` : elle a rendu la mascotte DYT à l'accueil
     sous le verre — `on()` répondait « non » à des écrans qui demandaient la peau, pas la galaxie.) */
  const on = () => root.getAttribute('data-skin') === 'amvora';
  const gx = () => on() && root.getAttribute('data-mat') !== 'glass';
  const set = v => { try { localStorage.setItem('fp_skin', v); } catch (e) { /* rien */ } root.setAttribute('data-skin', v === 'amvora' ? 'amvora' : 'dyt'); if (typeof applyTheme === 'function') applyTheme(typeof savedThemeMode === 'function' ? savedThemeMode() : 'light'); start(); if (typeof AMVGlass !== 'undefined' && AMVGlass.start) AMVGlass.start(); const n = document.getElementById('bottom-nav'); if (n) n.removeAttribute('data-v12'); if (typeof R !== 'undefined' && R.current && R.current()) R.go(R.current(), { force: true }); };
  const tone = () => root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const rnd = (() => { let s = 20261203; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

  /* ---------- 1. qualité : un petit téléphone peu gourmand garde une galaxie, en moins dense ---------- */
  let Q = (() => { try { return (navigator.hardwareConcurrency || 4) <= 4 && Math.min(innerWidth, innerHeight) < 520 ? 1 : 2; } catch (e) { return 2; } })();
  const N_ARM = () => Q === 2 ? 640 : 300, N_TWK = () => Q === 2 ? 112 : 58, N_DUST = () => Q === 2 ? 280 : 150;

  /* ---------- 2. le ciel (positions déterministes : la galaxie est toujours la même) ---------- */
  /* TWK scintille (redessiné), DUST est cuit dans le fond. c = teinte, s = vitesse, k = étoile à branches. */
  const TWK = [...Array(112)].map(() => ({ x: rnd(), y: rnd(), r: .35 + rnd() * 1.25, p: rnd() * 6.28, s: .5 + rnd() * 1.8, c: rnd(), z: rnd(), k: rnd() > .955 }));
  const DUST = [...Array(280)].map(() => ({ x: rnd(), y: rnd(), r: .3 + rnd() * .75, a: .35 + rnd() * .65 }));
  /* Les bras : spirale logarithmique (l'angle croît avec le rayon) + voies de poussière (lane) qui éclaircissent
     et assombrissent la traînée, comme les bandes sombres d'une vraie galaxie. */
  const ARMS = [...Array(640)].map((_, i) => {
    const arm = i % 2, d = Math.pow(rnd(), .72), sp = (1 - d) * .2 + .05;
    return {
      d, a: arm * Math.PI + d * 5.4 + (rnd() - .5) * sp * 3.4, o: (rnd() - .5) * sp * 1.6,
      r: .5 + rnd() * 1.7 * (1 - d * .3), c: rnd(), p: rnd() * 6.28,
      lane: .45 + .55 * Math.pow(Math.abs(Math.sin(d * 9.5 + arm * 1.7)), .55),
      blob: rnd() > .93 && d > .18,
    };
  });

  /* Les bandes de gaz : [masque, échelle, inclinaison, décalage x, décalage y (en R), opacité sombre, opacité claire, vitesse de dérive, parallaxe] */
  const CLOUD = [
    [0, 2.6, -.42, 0, 0, .62, .40, 1, 22],
    [1, 1.9, -.10, -.58, .30, .46, .26, -.7, 38],
    [0, 2.1, -1.0, .66, .52, .34, .18, 1.6, 54],
    [1, 3.0, .22, -.12, 1.15, .26, .13, -.5, 72],
  ];

  /* ---------- 3. outils ---------- */
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  const PAL = {
    dark: { page: '#050506', dust: '#FFFFFF', white: [255, 255, 255], warm: [255, 214, 214], red: [255, 107, 107] },
    light: { page: '#F5F5F7', dust: '#2E2E34', white: [46, 46, 52], warm: [229, 20, 27], red: [255, 107, 107] },
  };

  /* ---------- 4. bruit fractal : les nuages ---------- */
  function grid(n, seed) { const a = new Float32Array(n * n); let s = seed >>> 0; for (let i = 0; i < n * n; i++) { s = (s * 1664525 + 1013904223) >>> 0; a[i] = s / 4294967296; } return a; }
  function at(a, n, x, y) {               /* valeur bilinéaire adoucie, bouclée : pas de couture visible */
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const i0 = ((xi % n) + n) % n, j0 = ((yi % n) + n) % n, i1 = (i0 + 1) % n, j1 = (j0 + 1) % n;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (a[j0 * n + i0] * (1 - u) + a[j0 * n + i1] * u) * (1 - v) + (a[j1 * n + i0] * (1 - u) + a[j1 * n + i1] * u) * v;
  }
  function fbm(a, n, x, y, oct) { let v = 0, amp = .5, f = 1; for (let o = 0; o < oct; o++) { v += amp * at(a, n, x * f, y * f); amp *= .5; f *= 2; } return v; }
  function nebMask(seed, warp, oct) {
    /* La tuile est une BANDE (atténuation elliptique, deux fois plus large que haute) : posée dans le repère du disque,
       elle devient la voie lactée de la galaxie, pas une tache ronde. */
    const n = 224, g1 = grid(32, seed), g2 = grid(32, (seed ^ 0x9e3779b9) >>> 0);
    const c = cvs(n, n), ctx = c.getContext('2d'), im = ctx.createImageData(n, n), d = im.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * 7, v = y / n * 7;
      const q = fbm(g2, 32, u + 1.7, v + 4.2, 3);                                  /* on tord les coordonnées : des filaments, pas des ronds flous */
      let f = fbm(g1, 32, u + q * warp, v + q * warp, oct);
      f = Math.max(0, (f - .44) * 2.6);                                             /* seuil : du vide entre les nuages */
      const dx = (x / n - .5) / .5, dy = (y / n - .5) / .3;
      const fall = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));                   /* les bords s'éteignent : la tuile se pose sans cadre */
      const i = (y * n + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = Math.min(255, Math.pow(f, 1.4) * Math.pow(fall, 1.5) * 330) | 0;
    }
    ctx.putImageData(im, 0, 0); return c;
  }
  let NEB = null;                                                                   /* construits à la première image, jamais au chargement : le démarrage ne paie pas le bruit */
  function tinted(mask, cols) {                                                      /* le masque reçoit un dégradé : la couleur varie dans le nuage */
    const c = cvs(mask.width, mask.height), g = c.getContext('2d');
    const lg = g.createLinearGradient(0, 0, c.width, c.height);
    cols.forEach((s, i) => lg.addColorStop(i / (cols.length - 1), s));
    g.fillStyle = lg; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
    return c;
  }

  /* ---------- 5. lutins ---------- */
  function star(col, spike) {
    const n = 64, m = 32, c = cvs(n, n), g = c.getContext('2d');
    const rg = g.createRadialGradient(m, m, 0, m, m, m);
    rg.addColorStop(0, rgba(col, 1)); rg.addColorStop(.09, rgba(col, .92)); rg.addColorStop(.24, rgba(col, .24));
    rg.addColorStop(.55, rgba(col, .055)); rg.addColorStop(1, rgba(col, 0));
    g.fillStyle = rg; g.fillRect(0, 0, n, n);
    if (spike) {                                                                     /* branches de diffraction : l'étoile devient un point de lumière, pas une bille */
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      [[1, 0, m, .5, 1.25], [0, 1, m, .5, 1.25], [.7, .7, m * .5, .2, .9], [-.7, .7, m * .5, .2, .9]].forEach(b => {
        const lg = g.createLinearGradient(m - b[0] * b[2], m - b[1] * b[2], m + b[0] * b[2], m + b[1] * b[2]);
        lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(.5, rgba(col, b[3])); lg.addColorStop(1, rgba(col, 0));
        g.strokeStyle = lg; g.lineWidth = b[4];
        g.beginPath(); g.moveTo(m - b[0] * b[2], m - b[1] * b[2]); g.lineTo(m + b[0] * b[2], m + b[1] * b[2]); g.stroke();
      });
    }
    return c;
  }
  const grain = (() => {                                                             /* grain de film : une tuile de 96, posée en « overlay » très faible */
    const n = 96, c = cvs(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data; let s = 7919;
    for (let i = 0; i < n * n; i++) { s = (s * 1103515245 + 12345) >>> 0; const v = 112 + (s >>> 24) % 32, j = i * 4; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  })();

  /* ---------- 6. caches ---------- */
  let SPR = null, sprTone = '', sky = null, vig = null, skyKey = '';
  function sprites(t) {
    if (SPR && sprTone === t) return SPR;
    if (!NEB) NEB = [nebMask(1312, 1.35, 4), nebMask(90210, 2.1, 5)];               /* deux masques = deux plans de nuages */
    const P = PAL[t];
    SPR = { white: star(P.white, false), warm: star(P.warm, false), spike: star(P.white, true), head: star(P.warm, true),
      neb: [tinted(NEB[0], t === 'dark' ? ['#E5141B', '#8C0010', '#FF3B3B'] : ['#FF8A80', '#E5141B', '#FFB3B3']),
        tinted(NEB[1], t === 'dark' ? ['#6B0009', '#FF6B6B', '#3A0006'] : ['#FFD6D6', '#FF8A80', '#F3F3F5'])] };
    sprTone = t; return SPR;
  }
  function layers(W, H, t) {
    const key = W + 'x' + H + '|' + t + '|' + Q;
    if (sky && skyKey === key) return;
    const P = PAL[t], dark = t === 'dark';
    sky = cvs(W, H); const g = sky.getContext('2d');
    g.fillStyle = P.page; g.fillRect(0, 0, W, H);
    if (dark) {                                                                      /* la poussière ne scintille pas à l'œil : cuite une fois.
                                                                                        En clair elle passerait pour de la saleté sur une page blanche : on ne la pose pas. */
      const nd = N_DUST(); g.fillStyle = P.dust;
      for (let i = 0; i < nd; i++) { const s = DUST[i]; g.globalAlpha = .3 * s.a; g.beginPath(); g.arc(s.x * W, s.y * H, s.r * (W > 900 ? 1.5 : 1.1), 0, 6.283); g.fill(); }
    }
    vig = cvs(W >> 1, H >> 1); const v = vig.getContext('2d'), VW = vig.width, VH = vig.height;
    const rg = v.createRadialGradient(VW * .5, VH * .34, 0, VW * .5, VH * .34, Math.max(VW, VH) * .92);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(.58, dark ? 'rgba(0,0,0,.03)' : 'rgba(0,0,0,0)');
    rg.addColorStop(1, dark ? 'rgba(0,0,0,.5)' : 'rgba(11,11,13,.1)');
    v.fillStyle = rg; v.fillRect(0, 0, VW, VH);
    skyKey = key;
  }

  /* ---------- 7. l'image ---------- */
  let cv = null, raf = 0, last = 0, pxT = 0, pyT = 0, px = 0, py = 0, shoot = null, nextShoot = 2400, acc = 0, frames = 0;
  function draw(t) {
    if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'), dark = tone() === 'dark', S = sprites(dark ? 'dark' : 'light');
    layers(W, H, dark ? 'dark' : 'light');
    px += (pxT - px) * .07; py += (pyT - py) * .07;                                  /* la parallaxe glisse vers la souris, elle ne saute pas */

    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(sky, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = w * .5 + px * 12, cy = h * .235 + py * 10, R = w * .95, k = t * .00006;

    /* 7a. les nuages : quatre bandes posées le long du disque, chacune à sa vitesse et à sa profondeur.
       Le volume vient de leur décalage ; la dernière descend sous le bulbe pour que le bas ne soit pas un trou noir. */
    g.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (let i = 0; i < CLOUD.length; i++) {
      const c = CLOUD[i], s = R * c[1];
      g.save(); g.globalAlpha = dark ? c[5] : c[6];
      g.translate(cx + c[3] * R + Math.cos(k * c[7]) * R * .1 + px * c[8], cy + c[4] * R + Math.sin(k * c[7] * 1.4) * R * .06 + py * c[8]);
      g.rotate(c[2] + k * c[7] * .5);
      g.drawImage(S.neb[c[0]], -s * .5, -s * .25, s, s * .5);
      g.restore();
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;

    /* 7b. les étoiles qui scintillent, sur trois profondeurs (z) : chacune glisse à sa vitesse */
    const nt = N_TWK();
    for (let i = 0; i < nt; i++) {
      const s = TWK[i], a = .18 + .82 * Math.abs(Math.sin(t * .0011 * s.s + s.p));
      const depth = .35 + s.z * 1.65, x = s.x * w + px * depth * 9, y = s.y * h + py * depth * 7;
      const sp = dark ? (s.k ? S.spike : s.c > .8 ? S.warm : S.white) : S.warm, sz = s.r * (dark && s.k ? 22 : 11) * (dark ? 1 : .62);
      g.globalAlpha = a * (dark ? .95 : .3);
      g.drawImage(sp, x - sz * .5, y - sz * .5, sz, sz);
    }
    g.globalAlpha = 1;

    /* 7c. les bras */
    g.save(); g.translate(cx, cy); g.rotate(-.42 + t * .0000028);
    if (dark) g.globalCompositeOperation = 'lighter';
    const na = N_ARM();
    for (let i = 0; i < na; i++) {
      const p = ARMS[i], a = p.a + t * .000028 / (p.d + .22), rr = p.d * R * (1 + p.o);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * .5;
      const al = (1 - p.d * .5) * (.6 + .4 * Math.sin(t * .0021 + p.p)) * p.lane * (dark ? 1 : .55);
      if (p.blob) { const z = p.r * 13; g.globalAlpha = al * .4; g.drawImage(p.c > .5 ? S.warm : S.white, x - z * .5, y - z * .5, z, z); continue; }
      g.globalAlpha = al;
      g.fillStyle = dark ? (p.d < .16 ? '#FFFFFF' : p.c > .55 ? '#FF3B3B' : p.c > .25 ? '#FF8A80' : '#FFFFFF')
        : (p.d < .14 ? '#E5141B' : p.c > .5 ? '#FF3B3B' : p.c > .22 ? '#FFB3B3' : '#FF8A80');
      g.fillRect(x, y, p.r, p.r);
    }
    /* 7d. le bulbe : un halo écrasé dans l'axe des bras. On APLATIT LE REPÈRE au lieu de découper une ellipse —
       un dégradé rond découpé en ellipse laisse un bord net sur les côtés plats. Ici il s'éteint partout. */
    const pulse = .92 + .08 * Math.sin(t * .0009), br = R * .36 * pulse;
    g.globalAlpha = 1;
    const bulb = (sy, rad, stops) => {
      g.save(); g.scale(1, sy);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, rad);
      stops.forEach(s => rg.addColorStop(s[0], s[1]));
      g.fillStyle = rg; g.fillRect(-rad, -rad, rad * 2, rad * 2); g.restore();
    };
    bulb(.42, br, dark
      ? [[0, 'rgba(255,244,244,.72)'], [.12, 'rgba(255,120,120,.4)'], [.34, 'rgba(229,20,27,.16)'], [.7, 'rgba(163,0,8,.05)'], [1, 'rgba(163,0,8,0)']]
      : [[0, 'rgba(255,255,255,.95)'], [.16, 'rgba(255,180,180,.3)'], [.45, 'rgba(255,107,107,.1)'], [1, 'rgba(229,20,27,0)']]);
    if (dark) bulb(.075, R * .46, [[0, 'rgba(255,224,224,.11)'], [.45, 'rgba(255,107,107,.035)'], [1, 'rgba(255,107,107,0)']]);   /* reflet d'objectif : à peine un souffle de lumière le long du disque */
    g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;

    /* 7e. la comète : une courbe, pas une barre — la queue s'affine et s'éteint derrière la tête */
    if (shoot) {
      const q = (t - shoot.t0) / shoot.ms;
      if (q >= 1) shoot = null;
      else {
        const pt = u => { const i = 1 - u; return [i * i * shoot.x0 + 2 * i * u * shoot.mx + u * u * shoot.x1, i * i * shoot.y0 + 2 * i * u * shoot.my + u * u * shoot.y1]; };
        const fade = Math.sin(Math.min(1, q) * Math.PI), N = 28;
        g.globalCompositeOperation = 'lighter'; g.fillStyle = dark ? '#FFD6D6' : '#E5141B';
        for (let i = N; i >= 1; i--) {
          const u = q - i * .0115; if (u < 0) continue;
          const kk = 1 - i / N, pp = pt(u);
          g.globalAlpha = fade * kk * kk * (dark ? .55 : .3);
          g.beginPath(); g.arc(pp[0], pp[1], .45 + kk * 1.8, 0, 6.283); g.fill();
        }
        const hp = pt(q), hz = 40 * shoot.big;
        g.globalAlpha = fade; g.drawImage(S.head, hp[0] - hz * .5, hp[1] - hz * .5, hz, hz);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
    }

    /* 7f. vignette puis grain : l'image se referme sur le centre et cesse d'être « propre » */
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(vig, 0, 0, W, H);
    if (Q === 2) {
      g.globalCompositeOperation = 'overlay'; g.globalAlpha = dark ? .055 : .03;
      const pat = g.createPattern(grain, 'repeat');
      if (pat) { g.save(); g.translate((t * .04 % 96) | 0, (t * .07 % 96) | 0); g.fillStyle = pat; g.fillRect(-96, -96, W + 192, H + 192); g.restore(); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (document.hidden || t - last < 32) return;
    const dt = t - last; last = t;
    if (!shoot && t > nextShoot && !RM && cv) {
      const w = cv.clientWidth, h = cv.clientHeight, dir = Math.random() > .5 ? 1 : -1;
      const x0 = w * (dir > 0 ? .06 + Math.random() * .34 : .6 + Math.random() * .34), y0 = h * (.03 + Math.random() * .22);
      const dx = dir * w * (.42 + Math.random() * .26), dy = h * (.16 + Math.random() * .16);
      shoot = { t0: t, ms: 1050 + Math.random() * 500, x0, y0, x1: x0 + dx, y1: y0 + dy, mx: x0 + dx * .55, my: y0 + dy * .18, big: Math.random() > .82 ? 1.6 : 1 };
      nextShoot = t + 3200 + Math.random() * 5200;
    }
    const t0 = performance.now(); draw(t);
    if (Q === 2 && dt < 120) { acc += performance.now() - t0; if (++frames >= 40) { if (acc / frames > 11) { Q = 1; skyKey = ''; } acc = 0; frames = 0; } }
  }
  function start() {
    if (!gx()) { if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; } return; }
    if (!cv) { cv = document.getElementById('gxs') || document.createElement('canvas'); cv.id = 'gxs'; cv.setAttribute('aria-hidden', 'true'); if (!cv.isConnected) document.body.insertBefore(cv, document.body.firstChild); }
    if (RM) { requestAnimationFrame(t => draw(t)); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  document.addEventListener('pointermove', e => { pxT = e.clientX / innerWidth - .5; pyT = e.clientY / innerHeight - .5; }, { passive: true });
  addEventListener('resize', () => { skyKey = ''; draw(performance.now()); });
  new MutationObserver(() => { skyKey = ''; if (gx() && RM) draw(performance.now()); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  return { on, gx, set, start, restart: start };
})();
