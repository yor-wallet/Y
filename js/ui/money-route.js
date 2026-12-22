'use strict';
/* 20.1.1.68 — trajet de l'argent (moi → destination) : se dessine au récapitulatif, points qui avancent tant que c'est en cours,
   trait vert quand c'est confirmé, rouge quand c'est refusé ou annulé. Décoratif (aria-hidden) : le statut est toujours écrit à côté. */
const MoneyRoute = (() => {
  const initials = name => String(name || '').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';
  /* state : ready | wait | done | fail ; from / to : balisage déjà échappé (logo ou initiales) ; plate : 'light' | 'dark' sous un logo de banque */
  function html(state, from, to, plate) {
    const badge = state === 'done' || state === 'fail' ? '<em class="am-rt-badge">' + icon(state === 'done' ? 'check' : 'close', 11) + '</em>' : '';
    return '<div class="am-route is-' + state + '" aria-hidden="true"><span class="am-rt-end am-rt-from">' + from + '</span>' +
      '<span class="am-rt-track"><i></i><i></i><i></i></span><span class="am-rt-end am-rt-to' + (plate ? ' on-' + plate : '') + '">' + to + badge + '</span></div>';
  }
  return { html, initials };
})();
