/* 20.1.1.28 — « glisser pour confirmer » (demande du propriétaire : « un slide pour confirmer le transfert avec une légère animation de 3 secondes »).
   Le doigt pousse la pastille jusqu'au bout : au-delà de 86 % elle se verrouille, l'envoi part tout de suite et une animation légère de 3 s
   accompagne l'attente (reflet qui court, anneau qui tourne, filet de progression) ; l'écran suivant n'arrive qu'après la réponse du serveur ET les 3 s.
   Relâchée avant : elle revient sur un ressort. Clavier : Entrée / Espace / Fin confirment (accessibilité). Arabe : on glisse de droite à gauche.
   Rien n'est simulé : l'animation ne dit jamais « confirmé », elle s'arrête sur l'écran qui montre la vraie réponse. */
const SlideConfirm = (() => {
  const RUN_MS = 3000;
  function html(id, label, runLabel){
    return '<div class="sc" id="' + id + '" role="button" tabindex="0" aria-label="' + escapeHtml(label) + '" data-run="' + escapeHtml(runLabel || label) + '">' +
      '<span class="sc-fill" aria-hidden="true"></span>' +
      '<span class="sc-label" aria-hidden="true"><span class="sc-txt">' + escapeHtml(label) + '</span><i class="sc-chev">' + icon('chev', 14) + icon('chev', 14) + '</i></span>' +
      '<span class="sc-thumb" aria-hidden="true"><i class="sc-ico sc-go">' + icon('arrowRight', 20) + '</i><svg class="sc-ico sc-spin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg></span><span class="sc-prog" aria-hidden="true"></span></div>';
  }
  const rtl = () => document.documentElement.dir === 'rtl';
  const travel = el => { const th = el.querySelector('.sc-thumb'); return Math.max(1, el.clientWidth - th.offsetWidth - 8); };
  function setX(el, x){ el.style.setProperty('--sc-x', x + 'px'); el.style.setProperty('--sc-p', (x / travel(el)).toFixed(3)); }
  function reset(el){
    if (!el || !el.classList) return;
    el.classList.remove('sc-run', 'sc-lock', 'sc-drag'); el.classList.add('sc-back'); setX(el, 0); el.removeAttribute('aria-busy');
    el.querySelector('.sc-txt').textContent = el.getAttribute('aria-label');
    setTimeout(() => el.classList.remove('sc-back'), 420);
  }
  /* starts the 3 s animation; resolves when it is over (the screen waits for it AND for the server) */
  function start(el){
    if (!el || !el.classList || !el.classList.contains('sc')) return Promise.resolve();
    el.classList.add('sc-lock', 'sc-run'); el.setAttribute('aria-busy', 'true'); setX(el, travel(el));
    el.querySelector('.sc-txt').textContent = el.dataset.run || '';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return new Promise(r => setTimeout(r, reduced ? 600 : RUN_MS));
  }
  function bind(el, onConfirm){
    if (!el || el.__sc) return; el.__sc = true;
    const th = el.querySelector('.sc-thumb'); let x0 = 0, dragging = false, id = null;
    const fire = () => { el.classList.add('sc-lock'); setX(el, travel(el)); try { UIKit.haptic('medium'); } catch (e) {} onConfirm(el); };
    th.addEventListener('pointerdown', e => {
      if (el.classList.contains('sc-lock')) return;
      dragging = true; id = e.pointerId; x0 = e.clientX; el.classList.add('sc-drag'); el.classList.remove('sc-back');
      try { th.setPointerCapture(id); } catch (x) {} e.preventDefault();
    });
    th.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== id) return;
      const d = (e.clientX - x0) * (rtl() ? -1 : 1); setX(el, Math.max(0, Math.min(travel(el), d)));
    });
    const end = e => {
      if (!dragging || (e && e.pointerId !== id)) return; dragging = false; el.classList.remove('sc-drag');
      const p = parseFloat(el.style.getPropertyValue('--sc-p') || '0');
      if (p >= .86) fire(); else reset(el);
    };
    th.addEventListener('pointerup', end); th.addEventListener('pointercancel', end); th.addEventListener('lostpointercapture', end);
    el.addEventListener('keydown', e => { if (['Enter', ' ', 'End'].indexOf(e.key) > -1 && !el.classList.contains('sc-lock')) { e.preventDefault(); fire(); } });
    setX(el, 0);
  }
  return { html, bind, start, reset, RUN_MS };
})();
Object.assign(TR.en, { 'sc.transfer':'Slide to transfer', 'sc.send':'Slide to send', 'sc.run':'Sending…' });
Object.assign(TR.fr, { 'sc.transfer':'Glisser pour transférer', 'sc.send':'Glisser pour envoyer', 'sc.run':'Envoi en cours…' });
Object.assign(TR.ar, { 'sc.transfer':'اسحب للتحويل', 'sc.send':'اسحب للإرسال', 'sc.run':'جارٍ الإرسال…' });
