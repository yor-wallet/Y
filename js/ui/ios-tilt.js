'use strict';
/* 20.1.1.6 — le reflet du verre suit l'inclinaison du téléphone (comme le « Liquid Glass » d'iOS 26).
   Seulement quand le navigateur donne l'inclinaison SANS demander d'autorisation (Android) : sur iPhone, Safari exigerait une
   fenêtre d'autorisation ; on ne la montre pas, le reflet y « respire » tout seul (css/ios-glass.css).
   Écrit --ig-x / --ig-y sur les 3 surfaces concernées seulement (pas sur la racine : pas de recalcul de toute la page), une fois par image. */
(() => {
  try {
    if (typeof DeviceOrientationEvent === 'undefined' || typeof DeviceOrientationEvent.requestPermission === 'function') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, gx = 0, gy = 0, seen = false;
    const paint = () => {
      raf = 0;
      if (document.documentElement.classList.contains('w-lite')) return;
      const x = Math.max(0, Math.min(100, 50 + gx * 1.6)), y = Math.max(-20, Math.min(40, 10 + (gy - 45) * .8));
      document.querySelectorAll('.screen.active :is(.mq-balance,.lt-wbal),#bottom-nav').forEach(el => {
        el.style.setProperty('--ig-x', x.toFixed(1) + '%'); el.style.setProperty('--ig-y', y.toFixed(1) + '%');
      });
    };
    window.addEventListener('deviceorientation', e => {
      if (e.gamma == null || e.beta == null) return;
      if (!seen){ seen = true; document.documentElement.classList.add('ig-tilt'); }
      gx = e.gamma; gy = e.beta;
      if (!raf) raf = requestAnimationFrame(paint);
    }, { passive: true });
  } catch (e) { /* rien : le reflet respire tout seul */ }
})();
