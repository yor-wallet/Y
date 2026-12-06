'use strict';
/* ============================================================================================
   AMVORA 20.9.0 — « LIQUID GLASS » : la matière de la maquette du propriétaire, côté script.
   (zip « Telco Wallet · Liquid Glass 2 », 05/12/2026 — « exactement comme la maquette,
   les mêmes animations, sans aucun changement, avec les boutons et les réglages du site ».)

   Ce fichier pose ce que le CSS ne peut pas poser seul, repris tel quel de app.js de la maquette :
     1. le fond vivant (quatre taches en « screen » + grain) et les deux filtres SVG de réfraction ;
     2. la détection Chromium — seul lui accepte un filtre SVG dans backdrop-filter ;
     3. la LUMIÈRE : une source qui suit le pointeur, l'inclinaison du téléphone, et qui dérive
        toute seule quand personne ne touche. Chaque surface de verre reçoit --lx / --ly (la lueur
        spéculaire) et --ang (l'angle du liseré conique) ;
     4. la lentille qui glisse sous l'onglet actif de la barre du bas.
   Le choix de la matière vit dans Réglages → Apparence (localStorage « fp_mat »), et l'inline
   script de index.src.html le pose avant le premier rendu pour qu'aucun écran ne clignote.
   ============================================================================================ */
const AMVGlass = (() => {
  const root = document.documentElement;
  /* la matière ne vit que sous la peau Amvora : qui choisit le style DYT dans les Réglages
     retrouve exactement le style DYT, sans verre par-dessus (css/amv-glass.css borne ses règles de la même façon). */
  const on = () => root.getAttribute('data-mat') === 'glass' && root.getAttribute('data-skin') === 'amvora';
  const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

  /* ---------- 1. le fond et les filtres : posés une seule fois ---------- */
  const FILTERS = '<defs>'
    + '<filter id="amv-refract" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">'
    + '<feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise"/>'
    + '<feGaussianBlur in="noise" stdDeviation="2" result="soft"/>'
    + '<feDisplacementMap in="SourceGraphic" in2="soft" scale="38" xChannelSelector="R" yChannelSelector="G" result="disp"/>'
    + '<feGaussianBlur in="disp" stdDeviation="9" result="blur"/>'
    + '<feColorMatrix in="blur" type="saturate" values="1.7"/></filter>'
    + '<filter id="amv-refract-strong" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">'
    + '<feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="3" result="noise"/>'
    + '<feGaussianBlur in="noise" stdDeviation="1.5" result="soft"/>'
    + '<feDisplacementMap in="SourceGraphic" in2="soft" scale="60" xChannelSelector="R" yChannelSelector="B" result="disp"/>'
    + '<feGaussianBlur in="disp" stdDeviation="5" result="blur"/>'
    + '<feColorMatrix in="blur" type="saturate" values="1.9"/></filter></defs>';

  function build() {
    if (!document.getElementById('amv-bg')) {
      const bg = document.createElement('div');
      bg.id = 'amv-bg'; bg.setAttribute('aria-hidden', 'true');
      bg.innerHTML = '<span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span><span class="blob b4"></span><div class="grain"></div>';
      document.body.insertBefore(bg, document.body.firstChild);
    }
    if (!document.getElementById('amv-filters')) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.id = 'amv-filters'; s.setAttribute('width', '0'); s.setAttribute('height', '0');
      s.setAttribute('aria-hidden', 'true'); s.style.position = 'absolute';
      s.innerHTML = FILTERS;
      document.body.appendChild(s);
    }
    /* Chromium seulement : la vraie réfraction. Ailleurs, le flou simple de la maquette. */
    try {
      const chromium = !!window.chrome && /Chrome|Chromium|Edg/.test(navigator.userAgent) && !/iPhone|iPad/.test(navigator.userAgent);
      root.classList.toggle('refract', chromium && !RM);
    } catch (e) { /* rien */ }
  }

  /* ---------- 2. la lumière (maquette : paintLight + drift) ---------- */
  let lightX = .3, lightY = -.1, raf = 0;
  const SURFACES = '.mq-card,.tile,.omx-card,.kg,.rv-list,.ds-list,.settings-group,.px-hero,.omx-list,.lt-wallet,.bottom-nav,.omx-sheet,.amv-glass,.gl-orb,.gl-hero,.gl-seg,.gl-op,.gl-list';

  function paintLight() {
    if (!on()) return;
    const lx = lightX * innerWidth, ly = lightY * innerHeight;
    document.querySelectorAll(SURFACES).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > innerHeight + 80 || !r.width) return;
      el.style.setProperty('--lx', (lx - r.left) + 'px');
      el.style.setProperty('--ly', (ly - r.top) + 'px');
      const ang = Math.atan2(ly - (r.top + r.height / 2), lx - (r.left + r.width / 2)) * 180 / Math.PI + 90;
      el.style.setProperty('--ang', ang.toFixed(1));
    });
  }
  const queue = () => { if (!on()) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(paintLight); };

  /* ---------- 3. la lentille de la barre d'onglets (maquette : .tab-lens) ---------- */
  function lens() {
    if (!on()) return;
    const bar = document.getElementById('bottom-nav');
    if (!bar) return;
    const items = [...bar.querySelectorAll('.nav-item')];
    if (!items.length) { const old = document.getElementById('amv-lens'); if (old) old.remove(); return; }
    let el = document.getElementById('amv-lens');
    if (!el) { el = document.createElement('span'); el.id = 'amv-lens'; el.setAttribute('aria-hidden', 'true'); bar.insertBefore(el, bar.firstChild); }
    else if (el.parentNode !== bar) bar.insertBefore(el, bar.firstChild);
    let i = items.findIndex(t => t.getAttribute('aria-current') === 'page' || t.classList.contains('active'));
    if (i < 0) i = 0;
    const br = bar.getBoundingClientRect(), ir = items[i].getBoundingClientRect();
    if (!br.width || !ir.width) return;
    el.style.width = ir.width + 'px';
    el.style.transform = 'translateX(' + (ir.left - br.left - 6) + 'px)';
  }

  /* ---------- 3b. l'apparition des cartes (css/amv-glass.css §14) : à l'ouverture d'un écran, jamais quand il se redessine ----------
     Les écouteurs du routeur passent avant le premier rendu du nouvel écran : la classe posée ici est déjà là quand le navigateur
     peint les cartes, l'animation part donc de son début. Un nouveau rendu du même écran (info.from === info.id) retire la classe :
     les cartes recréées s'affichent à leur place, sans remonter. */
  let enterT = 0;
  function enter(info) {
    clearTimeout(enterT);
    if (!info || info.from === info.id) { root.classList.remove('amv-enter'); return; }
    root.classList.add('amv-enter');
    enterT = setTimeout(() => root.classList.remove('amv-enter'), 900);
  }

  /* ---------- 4. mise en route ---------- */
  let started = false;
  function start() {
    if (!on()) {
      const bg = document.getElementById('amv-bg'); if (bg) bg.style.display = 'none';
      root.classList.remove('refract');
      const l = document.getElementById('amv-lens'); if (l) l.remove();
      return;
    }
    build();
    const bg = document.getElementById('amv-bg'); if (bg) bg.style.display = '';
    lens(); queue();
    if (started) return;
    started = true;
    addEventListener('pointermove', e => { lightX = e.clientX / innerWidth; lightY = e.clientY / innerHeight; idle = false; clearTimeout(it); it = setTimeout(() => { idle = true; }, 3000); queue(); }, { passive: true });
    addEventListener('deviceorientation', e => { if (e.gamma == null) return; lightX = .5 + e.gamma / 60; lightY = .1 + (e.beta - 45) / 90; queue(); }, { passive: true });
    addEventListener('scroll', queue, { passive: true, capture: true });
    addEventListener('resize', () => { queue(); lens(); }, { passive: true });
    if (typeof R !== 'undefined' && R.on) R.on(info => { enter(info); lens(); queue(); });
    /* la lumière dérive toute seule quand personne ne touche : les reflets restent vivants (maquette) */
    if (!RM) { const t0 = performance.now(); (function drift(t) { if (on() && idle) { const k = (t - t0) / 4000; lightX = .5 + Math.cos(k) * .45; lightY = .15 + Math.sin(k * 1.3) * .25; paintLight(); } requestAnimationFrame(drift); })(t0); }
  }
  let idle = true, it = 0;

  /* le choix de la matière, depuis Réglages → Apparence */
  function set(v) {
    const m = v === 'glass' ? 'glass' : 'plain';
    try { localStorage.setItem('fp_mat', m); } catch (e) { /* rien */ }
    root.setAttribute('data-mat', m);
    start();
    if (typeof AMV !== 'undefined' && AMV.restart) AMV.restart();
    if (typeof R !== 'undefined' && R.current && R.current()) R.go(R.current(), { force: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { start, set, lens, light: queue, on };
})();
