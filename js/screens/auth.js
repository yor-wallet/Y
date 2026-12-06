'use strict';

/* ============================================================
   RENDER FUNCTIONS — all read from Runtime (current user only)
   ============================================================ */
function mainAccount(){
  return (Runtime.accounts || []).find(a => a.type === 'MAIN') || { balance:0, availableBalance:0, currency:'OMR', name:'Main OMR', id:null };
}

function renderLogin(){
  /* 19.1.0 — Amvora board, screen 02, pixel for pixel: the board's own markup and values (css/dyt-mq.css), with real fields.
     « Rester connecté » is real: unticked, the session is forgotten when the browser closes (script at the top of index.src.html). */
  const I = (k) => '!important';
  return '<div class="mq mq-nobar">' + MQ_WAVES + '<div class="mq-body screen-body">' +
    '<div class="mq-topnav"><a class="mq-iconbtn" href="/welcome" aria-label="' + escapeHtml(t('ui.back')) + '">' + mqI('back', 'flip') + '</a>' +
      /* 20.9.0 — le signe et le mot de la marque dans une même enveloppe. Le mot était écrit en `::after` sur
         `.mq-logo` dans css/amvora.css : un navigateur ne dessine pas de pseudo-élément sur une image, donc il
         n'apparaissait jamais. C'est un vrai élément, masqué sous la peau DYT (qui a son propre logotype dans
         l'image). L'enveloppe est nécessaire : `.mq-topnav` répartit ses enfants (`space-between`), et sans elle
         le mot partait à l'autre bout de la barre. */
      '<span class="mq-brand">' +
        '<img class="mq-logo mq-lg-d" src="assets/brand/om-logo-horizontal-white.webp" alt="Amvora" width="111" height="26"><img class="mq-logo mq-lg-l" src="assets/brand/om-logo-horizontal.png" alt="" width="111" height="26">' +
        '<span class="mq-wordmark" aria-hidden="true">Amvora</span></span>' +
      '<span style="width:40px' + I() + '"></span></div>' +
    '<h2 class="mq-h2" style="margin-top:26px' + I() + '">' + escapeHtml(mqT('loginTitle')) + '</h2>' +
    '<p class="mq-lead" style="margin-top:4px' + I() + '">' + escapeHtml(mqT('loginSub')) + '</p>' +
    '<div style="margin-top:26px' + I() + '"><label class="mq-label" for="au-email">' + escapeHtml(mqT('email')) + '</label>' +
      '<div class="mq-field">' + mqI('mail') + '<input type="email" id="au-email" class="ltr" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="nom@exemple.com"></div></div>' +
    '<div style="margin-top:16px' + I() + '"><label class="mq-label" for="au-pass">' + escapeHtml(mqT('password')) + '</label>' +
      '<div class="mq-field">' + mqI('lock') + '<input type="password" id="au-pass" class="ltr" autocomplete="current-password" placeholder="••••••••••">' +
      '<button type="button" data-auth-toggle="au-pass" aria-label="' + escapeHtml(t('auth.show')) + '">' + mqI('eye') + '</button></div></div>' +
    '<div class="mq-row mq-between" style="margin-top:12px' + I() + '">' +
      '<label class="mq-check" style="align-items:center' + I() + '"><input type="checkbox" id="au-remember" checked><span class="mq-box">' + mqI('check') + '</span><span>' + escapeHtml(mqT('remember')) + '</span></label>' +
      '<button type="button" class="mq-link" id="au-to-reset">' + escapeHtml(mqT('forgot')) + '</button></div>' +
    '<div class="mq-err field-err" id="login-err" role="alert"></div>' +
    '<button type="button" class="mq-btn mq-btn-primary mq-btn-block" id="au-submit" style="margin-top:24px' + I() + '">' + escapeHtml(mqT('login')) + '</button>' +
    '<div class="mq-divider" style="margin-top:22px' + I() + '"><span>' + escapeHtml(mqT('or')) + '</span></div>' +
    '<p style="text-align:center' + I() + ';margin-top:14px' + I() + ';font-size:14px' + I() + ';color:var(--muted)' + I() + '"><span>' + escapeHtml(mqT('noAccount')) + '</span> <span class="mq-link" role="button" tabindex="0" id="au-to-signup">' + escapeHtml(mqT('signupLink')) + '</span></p>' +
    '<span class="mq-sp"></span>' +
    '<p class="mq-secure" style="margin-bottom:10px' + I() + '">' + mqI('shield') + '<span>' + escapeHtml(mqT('secure')) + '</span></p>' +
  '</div></div>';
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
  /* 19.1.0 — Amvora board, screen 03, pixel for pixel. Step 1 of 3 (account · verified e-mail · 6-digit code); the terms box is required and the
     password rule (8 characters, a digit, a symbol) is checked before sending (js/wire.js). */
  const I = () => '!important';
  return '<div class="mq mq-nobar">' + MQ_WAVES + '<div class="mq-body screen-body">' +
    '<div class="mq-topnav"><button type="button" class="mq-iconbtn" data-action="back" aria-label="' + escapeHtml(t('ui.back')) + '">' + mqI('back', 'flip') + '</button>' +
      '<span class="mq-small">' + escapeHtml(mqT('step')) + '</span><span style="width:40px' + I() + '"></span></div>' +
    '<div class="mq-steps" aria-hidden="true"><i class="on"></i><i></i><i></i></div>' +
    '<h2 class="mq-h2" style="margin-top:20px' + I() + '">' + escapeHtml(mqT('signupTitle')) + '</h2>' +
    '<p class="mq-lead" style="margin-top:4px' + I() + '">' + escapeHtml(mqT('signupSub')) + '</p>' +
    '<div style="display:grid' + I() + ';grid-template-columns:1fr 1fr' + I() + ';gap:10px' + I() + ';margin-top:20px' + I() + '">' +
      '<div><label class="mq-label" for="su-first">' + escapeHtml(mqT('first')) + '</label><div class="mq-field"><input type="text" id="su-first" autocomplete="given-name"></div></div>' +
      '<div><label class="mq-label" for="su-last">' + escapeHtml(mqT('last')) + '</label><div class="mq-field"><input type="text" id="su-last" autocomplete="family-name"></div></div></div>' +
    '<div style="margin-top:14px' + I() + '"><label class="mq-label" for="su-email">' + escapeHtml(mqT('email')) + '</label>' +
      '<div class="mq-field">' + mqI('mail') + '<input type="email" id="su-email" class="ltr" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="nom@exemple.com"></div></div>' +
    '<div style="margin-top:14px' + I() + '"><label class="mq-label" for="su-pass">' + escapeHtml(mqT('password')) + '</label>' +
      '<div class="mq-field">' + mqI('lock') + '<input type="password" id="su-pass" class="ltr" autocomplete="new-password" minlength="8" placeholder="••••••••••••">' +
      '<button type="button" data-auth-toggle="su-pass" aria-label="' + escapeHtml(t('auth.show')) + '">' + mqI('eye') + '</button></div>' +
      '<div class="mq-strength" id="su-strength" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<p class="mq-small" style="margin-top:6px' + I() + '">' + escapeHtml(mqT('pwHint')) + '</p></div>' +
    '<label class="mq-check" style="margin-top:16px' + I() + '"><input type="checkbox" id="su-terms"><span class="mq-box">' + mqI('check') + '</span><span>' + mqT('terms') + '</span></label>' +
    '<div class="mq-err field-err" id="signup-err" role="alert"></div>' +
    '<button type="button" class="mq-btn mq-btn-primary mq-btn-block" id="su-submit" style="margin-top:20px' + I() + '">' + escapeHtml(mqT('continue')) + '</button>' +
    '<span class="mq-sp"></span>' +
    '<p class="mq-secure" style="margin-bottom:10px' + I() + '">' + mqI('shield') + '<span>' + escapeHtml(mqT('noPhone')) + '</span></p>' +
  '</div></div>';
}

function renderReset(){
  return '<div class="topbar"><button class="topbar-back" data-action="back" aria-label="' + t('ui.back') + '"><span class="dir-flip" style="display:inline-flex">' + icon('back', 20) + '</span></button><span class="topbar-title">' + t('auth.resetTitle') + '</span><span style="width:calc(44px*var(--ui))"></span></div>' +
    '<div class="screen-body" style="padding-top:var(--sp-4);max-width:calc(460px*var(--ui));margin:0 auto;width:100%">' +
      '<div class="field"><label class="field-label" for="rs-email">' + t('auth.username') + '</label><div class="field-box"><input type="email" id="rs-email" autocomplete="email" class="ltr"></div></div>' +
      '<div class="field-err" id="reset-err" role="alert"></div>' +
      '<button class="btn btn-primary" id="rs-submit" type="button">' + t('auth.resetSend') + '</button>' +
    '</div>';
}

