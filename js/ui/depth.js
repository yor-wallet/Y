'use strict';
/* 20.1.1.14 — « qualité 3D, 5 % » : une surface pressée s'incline vers le doigt, au plus 5 % d'un quart de tour (4,5°), et revient à plat
   au relâcher. Rien en mouvement réduit. Un défilement annule le geste (pointercancel). Le transform est écrit
   en ligne en `important` (les écrans posent des transform en !important) puis retiré : au repos la surface n'a aucun transform. */
(() => {
  const SURF = '.mq-card,.mq-asset,.omx-card,.kg,.k-me', MAX = 4.5, PERSP = 900;
  const rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let cur = null, id = -1, raf = 0, px = 0, py = 0;
  const off = () => rm.matches;   /* pas d'arrêt en w-lite : une seule surface transformée, coût négligeable même sur un petit téléphone */
  const set = (el, ax, ay, ms) => {
    el.style.setProperty('transition', 'transform ' + ms + 'ms cubic-bezier(.2,.8,.2,1)', 'important');
    el.style.setProperty('transform', 'perspective(' + PERSP + 'px) rotateX(' + ax.toFixed(2) + 'deg) rotateY(' + ay.toFixed(2) + 'deg)', 'important');
  };
  const aim = () => {
    raf = 0; if (!cur) return;
    const r = cur.getBoundingClientRect(); if (!r.width || !r.height) return;
    const nx = Math.max(-1, Math.min(1, (px - r.left) / r.width * 2 - 1)), ny = Math.max(-1, Math.min(1, (py - r.top) / r.height * 2 - 1));
    set(cur, -ny * MAX, nx * MAX, 140);
  };
  const release = () => {
    const el = cur; cur = null; id = -1; if (!el) return;
    set(el, 0, 0, 220);
    setTimeout(() => {
      if (cur === el) return;
      /* sans transition pendant le retrait : sinon la transition de l'écran rejoue « à plat → rien » et laisse un reste de matrice */
      el.style.setProperty('transition', 'none', 'important'); el.style.removeProperty('transform'); el.classList.remove('d3-tilt');
      requestAnimationFrame(() => requestAnimationFrame(() => { if (cur !== el) el.style.removeProperty('transition'); }));
    }, 240);
  };
  document.addEventListener('pointerdown', e => {
    if (off() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = e.target && e.target.closest ? e.target.closest(SURF) : null;
    if (!el || !el.closest('.screen.active')) return;
    if (cur && cur !== el) release();
    cur = el; id = e.pointerId; px = e.clientX; py = e.clientY; el.classList.add('d3-tilt'); aim();
  }, { capture: true, passive: true });
  document.addEventListener('pointermove', e => {
    if (!cur || e.pointerId !== id) return;
    px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(aim);
  }, { capture: true, passive: true });
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => { if (e.pointerId === id) release(); }, { capture: true, passive: true });
  window.addEventListener('blur', release);
})();
