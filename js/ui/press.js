'use strict';
/* 20.1.1.20 — retour au toucher unique pour toute l'application (demande du propriétaire : « perfectionne les effets visuels et le toucher »).
   Mesuré avant : sur 8 écrans, 47 commandes sur 66 ne bougeaient pas sous le doigt (l'état CSS :active n'est pas fiable au toucher,
   et la liste de sélecteurs de omw.js datait d'anciennes versions). Ici : une classe posée au contact (pointerdown), retirée au relâcher
   ou dès que le doigt glisse (défilement) ; la feuille css/amvora-touch.css dessine l'effet (enfoncement + retour élastique pour les
   surfaces, teinte cobalt pour les lignes pleine largeur, enfoncement plus marqué pour les petits boutons-icônes). 2D à plat : aucune ombre. */
(function(){
  const D = document;
  const SEL = 'button,a[href],[role="button"],[role="tab"],[data-nav],[data-action],[data-go],.mq-link,.am-link,.mq-asset,.nav-item';
  const SKIP = 'input,textarea,select,[contenteditable],.fk-key,canvas,[data-nopress]';
  let cur = null, x0 = 0, y0 = 0, upT = 0, t0 = 0;
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_){ return false; } };
  function kind(el){
    const r = el.getBoundingClientRect();
    if (r.width >= innerWidth * .7 && r.height <= 96) return 'n-row';
    if (r.width <= 52 && r.height <= 52) return 'n-ico';
    return '';
  }
  function release(el){
    if (!el) return;
    el.classList.remove('n-down');
    el.classList.add('n-up');
    clearTimeout(el.__nUp); el.__nUp = setTimeout(() => el.classList.remove('n-up', 'n-row', 'n-ico'), 460);
  }
  D.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const t = e.target; if (!t || !t.closest || t.closest(SKIP)) return;
    const el = t.closest(SEL);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    if (cur && cur !== el) release(cur);
    cur = el; x0 = e.clientX; y0 = e.clientY; t0 = performance.now();
    clearTimeout(el.__nUp); el.classList.remove('n-up', 'n-row', 'n-ico');
    const k = kind(el); if (k) el.classList.add(k);
    el.classList.add('n-down');
  }, { passive: true, capture: true });
  D.addEventListener('pointermove', e => {
    if (cur && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)){ release(cur); cur = null; }
  }, { passive: true, capture: true });
  const up = () => { if (cur){ release(cur); cur = null; } };
  ['pointerup', 'pointercancel', 'blur'].forEach(t => window.addEventListener(t, up, { passive: true, capture: true }));
  /* un défilement annule l'appui, SAUF le petit recalage (≤ 4 px) d'une rangée à aimantation juste après le toucher (la rangée de services se recale seule : sans cela l'appui s'éteignait aussitôt) */
  D.addEventListener('scroll', e => {
    const s = e.target;
    if (cur && performance.now() - t0 < 400 && s && s.nodeType === 1 && Math.abs(s.scrollLeft) <= 4 && Math.abs(s.scrollTop) <= 4) return;
    up();
  }, { passive: true, capture: true });
  /* bouton principal : un léger retour haptique au relâcher (UIKit.haptic gère iPhone et Android) */
  D.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('.mq-btn-primary,.btn-primary,.sv-go,[data-primary]');
    if (b && !b.disabled && typeof UIKit !== 'undefined' && UIKit.haptic) try { UIKit.haptic('tap'); } catch (_){}
  }, { passive: true, capture: true });
  window.Press = { reduced };
})();
