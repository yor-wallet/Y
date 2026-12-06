'use strict';

/* ============================================================
   FULLSCREEN
   ============================================================ */
function requestFullscreen(){
  try {
    const el = document.documentElement;
    const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    if (fn && !document.fullscreenElement && !document.webkitFullscreenElement){ fn.call(el).catch(() => {}); }
  } catch(e){}
}

/* ============================================================
   VIEWPORT ENGINE
   ============================================================ */
const LayoutMode = (() => {
  const KEY = 'yor_layout_mode';   /* UI preference only: no sensitive data */
  const get = () => { try { return localStorage.getItem(KEY) === 'desktop' ? 'desktop' : 'mobile'; } catch(e){ return 'mobile'; } };
  const isDesktop = () => get() === 'desktop';
  function set(mode){
    try { if (mode === 'desktop') localStorage.setItem(KEY, 'desktop'); else localStorage.removeItem(KEY); } catch(e){}
    location.reload();   /* the viewport width is fixed before first paint; the route survives in the URL hash */
  }
  const toggle = () => set(isDesktop() ? 'mobile' : 'desktop');
  return { get, isDesktop, set, toggle };
})();

const ViewportEngine = (() => {
  const root = document.documentElement;
  const vv = window.visualViewport || null;
  let kbOpen = false;
  function setVH(){
    const h = vv ? vv.height : window.innerHeight;
    root.style.setProperty('--vh', (h * 0.01) + 'px');
  }
  function onViewportChange(){
    setVH();
    if (!vv) return;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    root.style.setProperty('--kb', kb + 'px');
    const open = kb > 80;
    if (open !== kbOpen){ kbOpen = open; document.body.classList.toggle('kb-open', kbOpen); }
  }
  function onFocusIn(e){
    const el = e.target;
    if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    /* clavier : « Suivant » tant qu'il reste un champ, « OK » au dernier (le champ qui n'a pas d'avis explicite) */
    try {
      if (el.tagName === 'INPUT' && !el.hasAttribute('enterkeyhint') && !/^(checkbox|radio|button|submit|hidden|file|range)$/.test(el.type)){
        const f = el.form || el.closest('.screen') || document;
        const all = [...f.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled])')].filter(i => i.offsetParent);
        el.setAttribute('enterkeyhint', all.indexOf(el) < all.length - 1 ? 'next' : 'done');
      }
    } catch(err){}
    /* 20.9.9 — on ne fait défiler QUE si le champ est caché (sous le clavier ou hors de l'écran). Avant, chaque toucher d'un champ
       recentrait l'écran, même quand le champ était déjà bien visible, par-dessus le défilement que fait déjà le téléphone :
       deux mouvements à la suite, l'écran « bougeait » à chaque saisie. On mesure après l'ouverture du clavier (~300 ms). */
    setTimeout(() => { try {
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect(), top = vv ? vv.offsetTop : 0, h = vv ? vv.height : window.innerHeight;
      if (r.top < top + 8 || r.bottom > top + h - 8) el.scrollIntoView({ block:'center', behavior:'smooth' });
    } catch(err){} }, 320);
  }
  /* iOS laisse parfois la fenêtre visuelle décalée (gauche / droite / haut) après le clavier : on la ramène à zéro */
  function recenter(){
    try {
      const dx = (vv && vv.offsetLeft) || window.scrollX, dy = (vv && vv.offsetTop) || 0;
      if (Math.abs(dx) > 0.5 || (dy > 0.5 && !kbOpen)) window.scrollTo(0, window.scrollY && !kbOpen ? 0 : window.scrollY);
      const se = document.scrollingElement; if (se && se.scrollLeft) se.scrollLeft = 0;
    } catch(err){}
  }
  function onFocusOut(){ setTimeout(recenter, 160); setTimeout(recenter, 450); }
  function init(){
    setVH();
    window.addEventListener('resize', onViewportChange, { passive:true });
    window.addEventListener('orientationchange', onViewportChange);
    if (vv){ vv.addEventListener('resize', onViewportChange); vv.addEventListener('scroll', onViewportChange); }
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('scroll', () => { const se = document.scrollingElement; if (se && se.scrollLeft) se.scrollLeft = 0; }, { passive:true });
  }
  return { init };
})();

