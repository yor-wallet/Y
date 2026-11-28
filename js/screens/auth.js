'use strict';

/* ============================================================
   RENDER FUNCTIONS — all read from Runtime (current user only)
   ============================================================ */
function mainAccount(){
  return (Runtime.accounts || []).find(a => a.type === 'MAIN') || { balance:0, availableBalance:0, currency:'OMR', name:'Main OMR', id:null };
}

function renderLogin(){
  /* 17.7.0 — maquette DYT, écran 02 : retour (vers le site) · logo · « Bon retour » · e-mail · mot de passe (œil) · « Mot de passe oublié ? » · bouton principal · « ou » · lien vers l'inscription · mention sécurité.
     « Rester connecté » est réel : décoché, la session est oubliée à la fermeture du navigateur (script en tête d'index.src.html). */
  return '<div class="topbar dyt-nav"><a class="dyt-iconbtn" href="/welcome" aria-label="' + t('ui.back') + '"><span class="dir-flip" style="display:inline-flex">' + icon('back', 20) + '</span></a>' +
      '<img class="dyt-logo" src="assets/brand/om-logo-horizontal-white.png" alt="DYT" width="90" height="26"><span style="width:40px"></span></div>' +
    '<div class="screen-body dyt-form">' +
      '<h2 class="dyt-h2">' + t('dyt.loginTitle') + '</h2><p class="dyt-lead">' + t('dyt.loginSub') + '</p>' +
      '<section class="dyt-fields">' +
        '<div class="field"><label class="field-label" for="au-email">' + t('dyt.email') + '</label><div class="field-box">' + icon('mail', 20) + '<input type="email" id="au-email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" class="ltr" placeholder="sajad@exemple.com"></div></div>' +
        '<div class="field"><label class="field-label" for="au-pass">' + t('dyt.password') + '</label><div class="field-box">' + icon('lock', 20) + '<input type="password" id="au-pass" autocomplete="current-password" class="ltr" placeholder="••••••••••"><button type="button" class="field-icon" data-auth-toggle="au-pass" aria-label="' + t('auth.show') + '">' + icon('eye', 20) + '</button></div></div>' +
        '<div class="dyt-row"><label class="dyt-check"><input type="checkbox" id="au-remember" checked><span class="dyt-box" aria-hidden="true">' + icon('check', 14) + '</span><span>' + t('dyt.remember') + '</span></label><button class="dyt-link" id="au-to-reset" type="button">' + t('auth.forgot') + '</button></div>' +
        '<div class="field-err" id="login-err" role="alert"></div>' +
        '<button class="btn btn-primary btn-block" id="au-submit" type="button">' + t('dyt.login') + '</button>' +
      '</section>' +
      '<div class="dyt-divider"><span>' + t('dyt.or') + '</span></div>' +
      '<p class="dyt-alt">' + t('dyt.noAccount') + ' <button class="dyt-link" id="au-to-signup" type="button">' + t('dyt.signupLink') + '</button></p>' +
      '<span class="dyt-sp"></span>' +
      '<p class="dyt-secure">' + icon('shield', 16) + '<span>' + t('dyt.secure') + '</span></p>' +
    '</div>';
}

/* dial-code picker for the mandatory sign-up phone (12.6.0): "OM +968", Oman first */
function signupDialSelect(){
  const data = (typeof COUNTRY_DATA !== 'undefined') ? COUNTRY_DATA : { OM:{ iso:'OM', dial:'+968', en:'Oman' } };
  const lang = (typeof LANG !== 'undefined' && data.OM && data.OM[LANG]) ? LANG : 'en';
  const rows = Object.keys(data).map(k => data[k]).filter(c => c && c.dial);
  return '<select id="su-dial" class="su-dial" aria-label="' + t('auth.dial') + '">' + rows.map(c =>
    '<option value="' + escapeHtml(c.iso) + '" data-dial="' + escapeHtml(c.dial) + '"' + (c.iso === 'OM' ? ' selected' : '') + '>' + escapeHtml(c.iso + ' ' + c.dial) + '</option>').join('') + '</select>';
}

function renderSignup(){
  /* 17.7.0 — maquette DYT, écran 03 : « Étape 1 sur 3 » (compte · e-mail vérifié · code à 6 chiffres), prénom / nom côte à côte, e-mail, mot de passe avec jauge, « Continuer », « Aucun numéro de téléphone demandé ».
     La case des conditions est obligatoire ; la règle du mot de passe (8 caractères, un chiffre, un symbole) est vérifiée avant l'envoi. */
  return '<div class="topbar dyt-nav"><button class="dyt-iconbtn" data-action="back" aria-label="' + t('ui.back') + '"><span class="dir-flip" style="display:inline-flex">' + icon('back', 20) + '</span></button>' +
      '<span class="dyt-small">' + t('dyt.step') + '</span><span style="width:40px"></span></div>' +
    '<div class="screen-body dyt-form">' +
      '<div class="dyt-steps" aria-hidden="true"><i class="on"></i><i></i><i></i></div>' +
      '<h2 class="dyt-h2" style="margin-top:20px">' + t('dyt.signupTitle') + '</h2><p class="dyt-lead">' + t('dyt.signupSub') + '</p>' +
      '<div class="dyt-two">' +
        '<div class="field"><label class="field-label" for="su-first">' + t('dyt.first') + '</label><div class="field-box"><input type="text" id="su-first" autocomplete="given-name"></div></div>' +
        '<div class="field"><label class="field-label" for="su-last">' + t('dyt.last') + '</label><div class="field-box"><input type="text" id="su-last" autocomplete="family-name"></div></div>' +
      '</div>' +
      '<div class="field"><label class="field-label" for="su-email">' + t('dyt.email') + '</label><div class="field-box">' + icon('mail', 20) + '<input type="email" id="su-email" autocomplete="email" autocapitalize="off" spellcheck="false" class="ltr" placeholder="sajad@exemple.com"></div></div>' +
      /* 16.2.0 — the phone number is no longer asked at sign-up (owner, 26/11): first name, last name, e-mail, password */
      '<div class="field"><label class="field-label" for="su-pass">' + t('dyt.password') + '</label><div class="field-box">' + icon('lock', 20) + '<input type="password" id="su-pass" autocomplete="new-password" minlength="8" class="ltr" placeholder="••••••••••••"><button type="button" class="field-icon" data-auth-toggle="su-pass" aria-label="' + t('auth.show') + '">' + icon('eye', 20) + '</button></div>' +
        '<div class="dyt-strength" id="su-strength" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="dyt-small" style="margin-top:6px">' + t('dyt.pwHint') + '</p></div>' +
      '<label class="dyt-check dyt-terms"><input type="checkbox" id="su-terms"><span class="dyt-box" aria-hidden="true">' + icon('check', 14) + '</span><span>' + t('dyt.terms') + '</span></label>' +
      '<div class="field-err" id="signup-err" role="alert"></div>' +
      '<button class="btn btn-primary btn-block" id="su-submit" type="button">' + t('dyt.continue') + '</button>' +
      '<button class="dyt-link dyt-center" id="su-to-login" type="button">' + t('auth.haveAccount') + '</button>' +
      '<span class="dyt-sp"></span>' +
      '<p class="dyt-secure">' + icon('shield', 16) + '<span>' + t('dyt.noPhone') + '</span></p>' +
    '</div>';
}

function renderReset(){
  return '<div class="topbar"><button class="topbar-back" data-action="back" aria-label="' + t('ui.back') + '"><span class="dir-flip" style="display:inline-flex">' + icon('back', 20) + '</span></button><span class="topbar-title">' + t('auth.resetTitle') + '</span><span style="width:calc(44px*var(--ui))"></span></div>' +
    '<div class="screen-body" style="padding-top:var(--sp-4);max-width:calc(460px*var(--ui));margin:0 auto;width:100%">' +
      '<div class="field"><label class="field-label" for="rs-email">' + t('auth.username') + '</label><div class="field-box"><input type="email" id="rs-email" autocomplete="email" class="ltr"></div></div>' +
      '<div class="field-err" id="reset-err" role="alert"></div>' +
      '<button class="btn btn-primary" id="rs-submit" type="button">' + t('auth.resetSend') + '</button>' +
    '</div>';
}

