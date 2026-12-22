'use strict';

/* ============================================================
   APP LOCK — Amvora 12.9.0
   Ouverture de l'application (démarrage à froid, rechargement, ou retour après plus de GRACE_MS) :
     - appareil compatible, Face ID déjà activé  -> confirmation Face ID (obligatoire), sans saisie du code ;
     - appareil compatible, Face ID pas encore activé -> code à 6 chiffres puis activation de Face ID (obligatoire) ;
     - appareil sans biométrie -> code à 6 chiffres, comme avant.
   Après une nouvelle connexion : le code doit exister (création obligatoire), puis Face ID est demandé (confirmation de connexion).
   « Face ID ne marche pas ? » : le code est demandé (vérifié par le serveur) puis la clé Face ID est recréée.
   Pendant le verrouillage l'application dessous est couverte et rendue inerte. Le code est contrôlé par le serveur
   (verify_pin) et n'est jamais conservé.
   ============================================================ */
const AppLock = (() => {
  const GRACE_MS = 5000;
  const L = {
    en:{ unlockTitle:'Enter your PIN', unlockSub:'Enter your 6-digit code to open Amvora', createTitle:'Create your PIN', createSub:'Choose a 6-digit code. It opens the app and confirms operations above 500 USD and crypto sends.', confirmTitle:'Confirm your PIN', confirmSub:'Enter the same code again', mismatch:'Codes do not match. Try again.', weak:'This code is too easy to guess. Choose another one.', logout:'Log out', error:'Something went wrong. Try again.', del:'Delete' },
    fr:{ unlockTitle:'Entrez votre code', unlockSub:'Saisissez votre code à 6 chiffres pour ouvrir Amvora', createTitle:'Créez votre code', createSub:'Choisissez un code à 6 chiffres. Il ouvre l’application et confirme les opérations au-delà de 500 USD et les envois de crypto.', confirmTitle:'Confirmez votre code', confirmSub:'Saisissez de nouveau le même code', mismatch:'Les codes ne correspondent pas. Réessayez.', weak:'Ce code est trop facile à deviner. Choisissez-en un autre.', logout:'Se déconnecter', error:'Une erreur est survenue. Réessayez.', del:'Effacer' },
    ar:{ unlockTitle:'أدخل رمز PIN', unlockSub:'أدخل رمزك المكوّن من 6 أرقام لفتح Amvora', createTitle:'أنشئ رمز PIN', createSub:'اختر رمزاً من 6 أرقام. يفتح التطبيق ويؤكد العمليات التي تتجاوز 500 دولار وإرسال العملات الرقمية.', confirmTitle:'أكّد رمز PIN', confirmSub:'أدخل الرمز نفسه مرة أخرى', mismatch:'الرمزان غير متطابقين. حاول مرة أخرى.', weak:'هذا الرمز سهل التخمين. اختر رمزاً آخر.', logout:'تسجيل الخروج', error:'حدث خطأ. حاول مرة أخرى.', del:'حذف' }
  };
  /* 20.1.1.49 — ouverture par le mot de passe du compte (demande du propriétaire du 18/12/2026) */
  const LP = {
    en:{ hi:'Welcome back', pw:'Password', show:'Show password', hide:'Hide password', go:'Unlock', other:'Not you? Switch account', forgot:'Forgot password?', empty:'Enter your password.' },
    fr:{ hi:'Bon retour', pw:'Mot de passe', show:'Afficher le mot de passe', hide:'Masquer le mot de passe', go:'Déverrouiller', other:'Ce n’est pas vous ? Changer de compte', forgot:'Mot de passe oublié ?', empty:'Saisissez votre mot de passe.' },
    ar:{ hi:'مرحباً بعودتك', pw:'كلمة المرور', show:'إظهار كلمة المرور', hide:'إخفاء كلمة المرور', go:'فتح القفل', other:'لست أنت؟ تبديل الحساب', forgot:'نسيت كلمة المرور؟', empty:'أدخل كلمة المرور.' }
  };
  const tp = (k) => (LP[LANG] || LP.en)[k] || LP.en[k];
  const tx = (k) => (L[LANG] || L.en)[k] || L.en[k];
  let signedIn = false, pinKnown = false, hiddenAt = 0, ov = null, cover = null, keyHandler = null, faceBusy = false;

  function css(){
    if (document.getElementById('yl-css')) return;
    const s = document.createElement('style'); s.id = 'yl-css';
    s.textContent =
      '.yl,.yl-cover{position:fixed;inset:0;z-index:1000;box-sizing:border-box;background:var(--bg,#F4FAF9);color:var(--text,#0B1F1D);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(16px + env(safe-area-inset-top,0px)) 20px calc(16px + env(safe-area-inset-bottom,0px));overflow-y:auto}' +
      '.yl-title{font-size:22px;font-weight:700;margin:14px 0 6px;text-align:center}' +
      '.yl-sub{font-size:14px;opacity:.7;text-align:center;max-width:320px;line-height:1.5;margin:0 0 18px}' +
      '.yl-err{min-height:20px;font-size:13px;color:var(--danger,#ef4444);text-align:center;margin-bottom:10px;max-width:320px}' +
      '.yl-out{margin-top:18px;background:none;border:0;color:var(--accent,#0B7F75);font-size:15px;font-weight:600;padding:12px 16px;cursor:pointer;min-height:44px}' +
      '@keyframes ylshake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}' +
      '.yl-shake{animation:ylshake .35s}' +
      '@media (max-height:640px){.yl-title{margin-top:6px}}' +
      '@media (prefers-reduced-motion:reduce){.yl-shake{animation:none}}';
    document.head.appendChild(s);
  }
  function setInert(on){
    const r = document.getElementById('app'); if (!r) return;
    try { r.inert = on; } catch(e){}
    if (on) r.setAttribute('aria-hidden', 'true'); else r.removeAttribute('aria-hidden');
  }
  function removeCover(){ if (cover){ cover.remove(); cover = null; } }
  function close(){
    if (keyHandler){ document.removeEventListener('keydown', keyHandler); keyHandler = null; }
    if (ov){ ov.remove(); ov = null; }
    removeCover(); setInert(false);
    if (R.current()) R.arm();      /* the phone's back pressed on the lock has used the entry that keeps the application open */
  }
  function showCover(){
    if (cover || ov) return; css();
    cover = document.createElement('div'); cover.className = 'yl-cover'; cover.setAttribute('aria-hidden', 'true');
    cover.innerHTML = logoLockup(72);
    document.body.appendChild(cover);
  }
  async function logout(){ close(); pinKnown = false; try { await AuthEngine.signOut(); } catch(e){} }

  /* Pavé du code : mode 'unlock' (vérifier), 'create' (créer + confirmer). onDone() peut renvoyer une promesse :
     la feuille du code reste affichée jusqu'à la fin de la suite (ex. activation de Face ID). */
  function open(mode, onDone){
    css(); close(); setInert(true);
    let entry = '', first = null, step = mode === 'create' ? 1 : 0, busy = false;
    ov = document.createElement('div'); ov.className = 'yl'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div id="yl-logo">' + logoLockup(56) + '</div>' +
      '<div class="yl-title" id="yl-title"></div><p class="yl-sub" id="yl-sub"></p>' +
      '<div class="yl-dots fk-dots" id="yl-dots">' + '<i class="yl-dot"></i>'.repeat(6) + '</div>' +
      '<div class="yl-err" id="yl-err" role="alert"></div>' +
      Keypad.padHtml('yl') +
      '<button type="button" class="yl-out" id="yl-out">' + escapeHtml(tx('logout')) + '</button>';
    document.body.appendChild(ov);
    const me = ov;
    const $ = (id) => me.querySelector('#' + id);
    function paint(){
      $('yl-title').textContent = step === 0 ? tx('unlockTitle') : step === 1 ? tx('createTitle') : tx('confirmTitle');
      $('yl-sub').textContent = step === 0 ? tx('unlockSub') : step === 1 ? tx('createSub') : tx('confirmSub');
      me.querySelectorAll('.yl-dot').forEach((d, i) => d.classList.toggle('on', i < entry.length));
    }
    function fail(msg){
      $('yl-err').textContent = msg || tx('error');
      const d = $('yl-dots'); d.classList.remove('yl-shake'); void d.offsetWidth; d.classList.add('yl-shake');
      try { UIKit.haptic('error'); } catch(e){}
      entry = ''; busy = false; paint();
    }
    async function success(){
      pinKnown = true; try { UIKit.haptic('success'); } catch(e){}
      let r; try { r = onDone ? onDone() : null; } catch(e){ r = null; }
      try { await Promise.resolve(r); } catch(e){}
      if (ov === me) close();
    }
    async function submit(){
      busy = true;
      if (step === 0){
        let r; try { r = await PinEngine.verify(entry); } catch(e){ r = { ok:false, msg:tx('error') }; }
        if (r.ok){ success(); return; }
        fail(r.msg); return;
      }
      if (step === 1){ first = entry; entry = ''; step = 2; busy = false; $('yl-err').textContent = ''; paint(); return; }
      if (entry !== first){ first = null; step = 1; fail(tx('mismatch')); return; }
      const r = await sb.rpc('set_pin', { p_pin: entry });
      if (r.error){
        const m = String(r.error.message || '').toLowerCase();
        if (m.includes('weak_pin')){ first = null; step = 1; fail(tx('weak')); return; }
        if (!m.includes('pin_exists')){ fail(tx('error')); return; }
      }
      success();
    }
    function press(k, btn){
      if (busy) return;
      $('yl-err').textContent = '';
      if (k === 'del'){ entry = entry.slice(0, -1); paint(); return; }
      if (entry.length >= 6) return;
      entry += k; try { UIKit.haptic('tap'); } catch(e){} paint();
      if (entry.length === 6) submit();
    }
    Keypad.bind(me, press);
    $('yl-out').onclick = logout;
    keyHandler = (e) => { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    document.addEventListener('keydown', keyHandler);
    paint();
  }

  function maskMail(m){
    m = String(m || ''); const at = m.indexOf('@'); if (at < 1) return m;
    const u = m.slice(0, at), d = m.slice(at);
    return u.slice(0, Math.min(2, u.length)) + '•••' + (u.length > 4 ? u.slice(-1) : '') + d;
  }
  function who(){
    let name = '', email = '';
    try { const p = Runtime.profile || {}; name = ((p.firstName || '') + ' ' + (p.lastName || '')).trim(); } catch(e){}
    try { const c = UserContext.get(); email = (c && c.email) || sessMail || ''; if (!name && c && c.name) name = c.name; } catch(e){ email = sessMail; }
    return { name, email };
  }
  const EYE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e-o" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle class="e-o" cx="12" cy="12" r="3"/><path class="e-x" d="M4 4l16 16"/></svg>';
  /* Ouverture : « Bon retour », nom du compte, e-mail masqué, mot de passe vérifié par Supabase (signInWithPassword) */
  function openPw(onDone){
    css(); close(); setInert(true);
    const w = who(), ini = (w.name || w.email || 'A').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    ov = document.createElement('div'); ov.className = 'yl yl-lock'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'yl-name');
    ov.innerHTML = '<i class="yl-liq l1" aria-hidden="true"></i><i class="yl-liq l2" aria-hidden="true"></i><i class="yl-liq l3" aria-hidden="true"></i>' +
      '<div class="yl-top"><span class="yl-sym">' + appSymbol(30) + '</span><b>AMVORA</b></div>' +
      '<form class="yl-glass" id="yl-form" novalidate autocomplete="on">' +
        '<span class="yl-av" aria-hidden="true">' + escapeHtml(ini) + '</span>' +
        '<p class="yl-hi">' + escapeHtml(tp('hi')) + '</p>' +
        '<h1 class="yl-name" id="yl-name" dir="auto">' + escapeHtml(w.name || w.email) + '</h1>' +
        '<p class="yl-mail" dir="ltr">' + escapeHtml(maskMail(w.email)) + '</p>' +
        '<input type="email" name="username" autocomplete="username" value="' + escapeHtml(w.email) + '" tabindex="-1" aria-hidden="true" class="yl-user" readonly>' +
        '<label class="yl-field"><span class="yl-lb">' + escapeHtml(tp('pw')) + '</span>' +
          '<input type="password" id="yl-pw" name="password" autocomplete="current-password" enterkeyhint="go" spellcheck="false" autocapitalize="off" dir="ltr" required>' +
          '<button type="button" class="yl-eye" id="yl-eye" aria-label="' + escapeHtml(tp('show')) + '" aria-pressed="false">' + EYE + '</button></label>' +
        '<div class="yl-err" id="yl-err" role="alert"></div>' +
        '<button type="submit" class="yl-go" id="yl-go"><span>' + escapeHtml(tp('go')) + '</span><i class="yl-spin" aria-hidden="true"></i></button>' +
      '</form>' +
      '<button type="button" class="yl-out" id="yl-out">' + escapeHtml(tp('other')) + '</button>';
    document.body.appendChild(ov);
    const me = ov, $ = (id) => me.querySelector('#' + id), pw = $('yl-pw');
    let busy = false;
    $('yl-eye').onclick = () => { const on = pw.type === 'password'; pw.type = on ? 'text' : 'password'; $('yl-eye').setAttribute('aria-pressed', on ? 'true' : 'false'); $('yl-eye').setAttribute('aria-label', tp(on ? 'hide' : 'show')); me.classList.toggle('yl-shown', on); try { pw.focus({ preventScroll: true }); } catch(e){} };
    pw.addEventListener('input', () => { $('yl-err').textContent = ''; me.classList.remove('yl-bad'); });
    $('yl-form').addEventListener('submit', async (ev) => {
      ev.preventDefault(); if (busy) return;
      const v = pw.value;
      if (!v){ $('yl-err').textContent = tp('empty'); return; }
      busy = true; me.classList.add('yl-busy'); $('yl-go').disabled = true;
      let r; try { r = await AuthEngine.signIn(w.email, v); } catch(e){ r = { ok:false, error:'auth.err.unavailable' }; }
      busy = false; me.classList.remove('yl-busy'); $('yl-go').disabled = false;
      if (r && r.ok){
        pinKnown = true; try { UIKit.haptic('success'); } catch(e){}
        me.classList.add('yl-done');
        setTimeout(() => { if (ov === me) close(); if (onDone) onDone(); }, 380);
        return;
      }
      $('yl-err').textContent = t((r && r.error) || 'auth.err.unavailable');
      me.classList.remove('yl-bad'); void me.offsetWidth; me.classList.add('yl-bad');
      try { UIKit.haptic('error'); } catch(e){}
      pw.select();
    });
    $('yl-out').onclick = logout;
    requestAnimationFrame(() => { me.classList.add('yl-in'); try { pw.focus({ preventScroll: true }); } catch(e){} });
  }

  async function hasPin(){
    try { const r = await PinEngine.hasPin(); return r; } catch(e){ return null; }
  }
  /* 16.5.0 — no Face ID any more (owner, 27/11): the 6-digit code alone opens the app */
  function afterPin(purpose, next){ close(); if (next) next(); }
  /* l'e-mail du compte vient de la session Supabase (UserContext ne le porte pas) */
  let sessMail = '';
  async function sessionMail(){
    if (sessMail) return sessMail;
    try { const r = await sb.auth.getSession(); const u = r && r.data && r.data.session && r.data.session.user; sessMail = (u && u.email) || ''; } catch(e){}
    return sessMail;
  }
  async function unlockFlow(purpose, next){
    css(); setInert(true);
    const m = await sessionMail();
    if (m) openPw(() => { if (next) next(); }); else open('unlock', () => afterPin(purpose, next));
  }
  /* App start with an existing session: Face ID / the code is asked BEFORE anything is shown. */
  async function gate(next){
    if (!signedIn){ next(); return; }
    css(); showCover(); setInert(true);
    /* 20.1.1.49 : l'ouverture demande le mot de passe du compte ; le code à 6 chiffres reste celui des opérations (créé après une connexion) */
    pinKnown = true;
    unlockFlow('unlock', next);
  }
  /* After a fresh sign-in / sign-up (password, and the TOTP code when it is on): the 6-digit code must exist */
  async function ensurePin(){
    if (!signedIn || ov) return;
    const has = await hasPin();
    if (has === false){ pinKnown = false; open('create', () => afterPin('login', null)); return; }
    if (has === true) pinKnown = true;
  }
  function setSignedIn(v){ signedIn = !!v; if (!signedIn){ sessMail = ''; pinKnown = false; faceBusy = false; close(); } }
  function onHide(){ hiddenAt = Date.now(); if (signedIn && pinKnown) showCover(); }
  function onShow(){
    if (!signedIn || !pinKnown){ removeCover(); return; }
    if (ov || faceBusy){ removeCover(); return; }
    if (hiddenAt && Date.now() - hiddenAt >= GRACE_MS){ showCover(); unlockFlow('unlock', null); }
    else removeCover();
  }
  function init(){
    /* 16.5.0 — Face ID removed: keys and the encrypted code left by older versions are erased from this device */
    try { ['friendly_faceid_v1', 'friendly_pin_vault_v1', 'friendly_prf_upgrade_v1'].forEach(k => localStorage.removeItem(k)); } catch(e){}
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') onHide(); else onShow(); });
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', (e) => { if (e.persisted) onShow(); });
  }
  return { init, gate, ensurePin, setSignedIn };
})();
