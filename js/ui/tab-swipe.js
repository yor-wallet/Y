'use strict';
/* 20.1.1.16 — glisser vers la gauche / la droite passe d'un onglet à l'autre (Accueil · Marchés · Échange · Actifs · Compte),
   demande du propriétaire (07/12/2026). L'écran suit le doigt, puis le suivant entre en glissant ; arabe : sens inversé.
   Ignoré : champs, zones qui défilent horizontalement, graphiques, feuilles ouvertes, écrans hors des cinq onglets. */
(function(){
  const NO = 'input,textarea,select,[contenteditable],canvas,svg.omx-chart,.omx-ch,[data-noswipe],.omx-sheet,#bottom-nav';
  let s = null;
  const tabs = () => [...document.querySelectorAll('#bottom-nav .nav-item[data-nav]')].map(a => a.getAttribute('data-nav'));
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function scrollsX(el){
    for (; el && el !== document.body; el = el.parentElement){
      if (el.scrollWidth > el.clientWidth + 2){ const o = getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return true; }
    }
    return false;
  }
  function start(e){
    s = null;
    if (e.touches.length !== 1) return;
    if (R.overlay && R.overlay.isOpen && R.overlay.isOpen()) return;
    const cur = R.current(), list = tabs(), i = list.indexOf(cur); if (i < 0) return;
    const t = e.target; if (t.closest && t.closest(NO)) return; if (scrollsX(t)) return;
    const x = e.touches[0].clientX; if (x < 16 || x > innerWidth - 16) return;   /* bords : geste système (retour) */
    s = { x, y: e.touches[0].clientY, t: performance.now(), dir: 0, dx: 0, list, i, el: document.getElementById(cur) };
  }
  function move(e){
    if (!s) return;
    const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.dir){
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.4){ s = null; return; }
      s.dir = 1; if (s.el) s.el.classList.add('tsw-move');
    }
    if (e.cancelable) e.preventDefault();
    s.dx = dx;
    const rtl = document.documentElement.dir === 'rtl', step = (dx < 0 ? 1 : -1) * (rtl ? -1 : 1), has = s.list[s.i + step] != null;
    const off = has ? dx * .45 : dx * .15;                        /* au bout de la liste : résistance */
    if (s.el && !reduce()){ s.el.style.transform = 'translate3d(' + off + 'px,0,0)'; s.el.style.opacity = String(1 - Math.min(Math.abs(off) / 600, .25)); }
  }
  function end(){
    if (!s || !s.dir){ s = null; return; }
    const g = s; s = null;
    const v = Math.abs(g.dx) / Math.max(1, performance.now() - g.t);
    const rtl = document.documentElement.dir === 'rtl', step = (g.dx < 0 ? 1 : -1) * (rtl ? -1 : 1), next = g.list[g.i + step];
    const el = g.el;
    if (el){ el.classList.remove('tsw-move'); }
    if (next && (Math.abs(g.dx) > 70 || (v > .45 && Math.abs(g.dx) > 28))){
      if (el){ el.style.transform = ''; el.style.opacity = ''; }
      R.go(next);
      if (navigator.vibrate) try { navigator.vibrate(6); } catch (_){}
      if (reduce()) return;
      const n = document.getElementById(next); if (!n) return;
      const from = (g.dx < 0 ? 1 : -1) * 46;
      n.classList.remove('tsw-in'); n.style.transform = 'translate3d(' + from + 'px,0,0)'; n.style.opacity = '.4';
      requestAnimationFrame(() => requestAnimationFrame(() => { n.classList.add('tsw-in'); n.style.transform = ''; n.style.opacity = '';
        setTimeout(() => n.classList.remove('tsw-in'), 400); }));
    } else if (el){
      el.classList.add('tsw-back'); el.style.transform = ''; el.style.opacity = '';
      setTimeout(() => el.classList.remove('tsw-back'), 420);
    }
  }
  document.addEventListener('touchstart', start, { passive: true });
  document.addEventListener('touchmove', move, { passive: false });
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
})();
