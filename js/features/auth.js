'use strict';

/* ============================================================
   AUTH ENGINE — Supabase Auth + Postgres
   ============================================================ */
const AuthEngine = (() => {
  let pendingUid = null, rt = null, queue = Promise.resolve(), refreshTimer = 0;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function hasValidContext(){
    const c = UserContext.get();
    return !!(c && c.uid && c.userId && c.yorId);
  }
  function errorKey(err){
    if (!err) return 'auth.err.unavailable';
    const m = String(err.message || '').toLowerCase(), code = String(err.code || '').toLowerCase();
    if (m.includes('invalid login') || m.includes('invalid credentials')) return 'auth.err.wrongPassword';
    if (m.includes('banned') || code === 'user_banned') return 'auth.err.blocked';
    if (m.includes('email_domain_not_allowed')) return 'auth.err.domain';                                    /* 20.1.1.24 — Sentinelle (serveur) */
    if (m.includes('signup_blocked') || m.includes('signup_rate_limited')) return 'auth.err.tooMany';   /* 20.1.1.23: account blocked */
    if (m.includes('phone') && (m.includes('required') || m.includes('invalid'))) return 'auth.err.phone';
    if (m.includes('already registered') || code === 'user_already_exists') return 'auth.err.emailInUse';
    if (m.includes('password should') || code === 'weak_password') return 'auth.err.weak';
    if (m.includes('not confirmed')) return 'auth.err.emailNotConfirmed';
    if (m.includes('rate limit') || m.includes('too many') || err.status === 429) return 'auth.err.tooMany';
    if (m.includes('invalid') && m.includes('email')) return 'auth.err.invalidEmail';
    if (m.includes('fetch') || m.includes('network')) return 'auth.err.network';
    return 'auth.err.unavailable';
  }
  async function loadContextFromUser(user){
    let profile = null;
    for (let i = 0; i < 8 && !profile; i++){            /* the DB trigger creates it at sign-up */
      profile = await UserDataEngine.readProfile(user.id);
      if (!profile) await sleep(400);
    }
    if (!profile) return null;
    const deviceId = DeviceEngine.ensure(), info = DeviceEngine.describe(), now = Date.now();
    let sessionId = SessionEngine.current(); if (!sessionId) sessionId = SessionEngine.start();
    try {
      await Promise.all([
        UserDataEngine.writeSub(user.id, 'devices', deviceId, { deviceId, platform: info.platform, browser: info.browser, language: info.language, lastSeen: now, status:'active', createdAt: now }),
        UserDataEngine.writeSub(user.id, 'sessions', sessionId, { sessionId, deviceId, uid: user.id, createdAt: now, lastActiveAt: now, status:'active' })
      ]);
    } catch(e){ console.warn('device/session registration failed', e); }
    return { uid: user.id, userId: profile.userId, yorId: profile.yorId, role: profile.role || 'user', deviceId, sessionId };
  }
  async function hydrateRuntime(){
    const c = UserContext.requireCtx(), uid = c.uid;
    const [profile, settingsDoc, securityDoc, accounts, transactions, receipts, notifications, cards, wallets, bankAccounts, contacts, beneficiaries, devices, sessions] = await Promise.all([
      UserDataEngine.readProfile(uid), UserDataEngine.readDoc(uid, 'preferences', {}), UserDataEngine.readDoc(uid, 'security', {}),
      UserDataEngine.readAccounts(uid), UserDataEngine.readTransactions(uid), UserDataEngine.readReceipts(uid),
      UserDataEngine.readNotifications(uid), UserDataEngine.readCards(uid), UserDataEngine.readWallets(uid),
      UserDataEngine.readBankAccounts(uid), UserDataEngine.readContacts(uid), UserDataEngine.readBeneficiaries(uid),
      UserDataEngine.readDevices(uid), UserDataEngine.readSessions(uid)
    ]);
    if (!UserContext.get() || UserContext.get().uid !== uid) return Runtime;   /* signed out meanwhile */
    Runtime.ctx = c; Runtime.profile = profile; Runtime.settings = settingsDoc || {}; Runtime.security = securityDoc || {};
    /* 14.0.0 — the West-African CFA (XOF) wallet is retired from the app: it is not shown, converted or used anywhere. The account and its
       amounts stay untouched in the database (kept apart here, read-only); its past operations stay in the history. */
    Runtime.accounts = (accounts || []).filter(a => String(a.currency || '').toUpperCase() !== 'XOF');
    Runtime.accountsArchived = (accounts || []).filter(a => String(a.currency || '').toUpperCase() === 'XOF');
    Runtime.transactions = transactions || []; Runtime.receipts = receipts || [];
    Runtime.notifications = notifications || []; Runtime.cards = cards || []; Runtime.wallets = wallets || [];
    Runtime.bankAccounts = bankAccounts || []; Runtime.contacts = contacts || []; Runtime.beneficiaries = beneficiaries || [];
    Runtime.devices = devices || []; Runtime.sessions = sessions || [];
    /* 13.3.1 : every session starts with the balance HIDDEN (••••) — only the eye shows it. Later refreshes (after a transfer, a reload of the data) keep the state the person chose. */
    if (!Runtime.__balanceInit){ Runtime.hideBalance = true; Runtime.__balanceInit = true; }
    LANG = Runtime.settings.language || DeviceLang.get();
    try { if (typeof Push !== 'undefined') Push.syncBadge(); } catch(e){}      /* 12.13.0 : pastille de l'icône = alertes non lues */
    return Runtime;
  }
  /* live updates: money received appears instantly, balances refresh */
  function stopRealtime(){ if (rt){ try { sb.removeChannel(rt); } catch(e){} rt = null; } clearTimeout(refreshTimer); }
  function startRealtime(uid){
    stopRealtime();
    try {
      rt = sb.channel('yor-' + uid)
        .on('postgres_changes', { event:'INSERT', schema:'public', table:'notifications', filter:'user_id=eq.' + uid }, p => onLive(p.new))
        .on('postgres_changes', { event:'UPDATE', schema:'public', table:'accounts', filter:'user_id=eq.' + uid }, () => onLive(null))
        .subscribe();
    } catch(e){ console.warn('realtime unavailable', e); }
  }
  function onLive(n){
    if (n && (n.type === 'TRANSFER_RECEIVED' || n.type === 'CRYPTO_RECEIVED' || n.type === 'DEPOSIT' || n.type === 'USB_KEY' || n.type === 'SECURITY_ALERT') && Runtime.settings && Runtime.settings.notifications !== false){
      const v = n.type === 'USB_KEY' || n.type === 'SECURITY_ALERT' ? notifView(n) : n;
      InAppNotif.showCall({ title: v.title, message: v.message, status: n.type === 'SECURITY_ALERT' ? 'error' : 'success', onClick: n.type === 'SECURITY_ALERT' ? () => AdminDY.open('sec') : undefined });
    }
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      try {
        await hydrateRuntime();
        const cur = R.current();
        if (['home','history','notifications','wallet','send-internal-done','receipt'].indexOf(cur) !== -1) R.go(cur, { force:true });   /* 14.2: balances and history refresh at once when Amvora confirms */
      } catch(e){}
    }, 350);
  }
  function subscribe(onChange){
    if (!supabaseReady) return;
    sb.auth.onAuthStateChange((event, session) => {
      /* never await supabase calls inside this callback (deadlock) — defer + serialise */
      queue = queue.then(() => handle(event, session, onChange)).catch(e => console.warn('auth event failed', e));
    });
  }
  async function handle(event, session, onChange){
    if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return;
    const user = session && session.user;
    let loadFailed = false;
    if (user){
      const cur = UserContext.get();
      if (cur && cur.uid === user.id && event !== 'PASSWORD_RECOVERY') return;   /* tab refocus re-fires SIGNED_IN */
      if (pendingUid === user.id) return;
      pendingUid = user.id;
      try {
        /* 16.3.0 — two-step verification: with a verified TOTP factor, nothing is loaded before the code (session aal2) */
        /* an event queued before a sign-out (e.g. INITIAL_SESSION) must not reopen anything: the session must still exist */
        if (typeof Mfa !== 'undefined'){ const cs = await sb.auth.getSession(); if (!cs || !cs.data || !cs.data.session) throw new Error('no_session'); }
        if (typeof Mfa !== 'undefined' && !(await Mfa.gate())){
          try { await sb.auth.signOut(); } catch(e){}
          throw new Error('mfa_cancelled');
        }
        const ctx = await loadContextFromUser(user);
        if (ctx){
          UserContext.set(ctx);
          await Promise.all([hydrateRuntime(), typeof KycLock !== 'undefined' ? KycLock.ready() : null]);   /* 20.1.1.98 — compte neuf : fermé avant le premier écran */
          startRealtime(user.id);
          try { if (typeof Mfa !== 'undefined') Mfa.refresh(); } catch(e){}
          try { if (typeof Push !== 'undefined'){ Push.sync(); Push.autoAsk(); } } catch(e){}           /* 12.13.0 : réenregistre l'appareil des alertes (adresse de livraison renouvelée, autre personne) */
          if (typeof onChange === 'function') onChange(true, event);
          return;
        }
      } catch(e){ console.warn('context load failed', e); loadFailed = true; }
      finally { pendingUid = null; }
    }
    stopRealtime(); UserContext.reset(); resetRuntime(); SessionEngine.end();
    /* 'LOAD_FAILED' : la session existe mais ses données n'ont pas pu être lues (réseau, service) — ce n'est pas une déconnexion */
    if (typeof onChange === 'function') onChange(false, loadFailed ? 'LOAD_FAILED' : event);
  }
  async function signIn(email, password){
    if (!supabaseReady) return { ok:false, error:'auth.err.unavailable' };
    try {
      const { error } = await sb.auth.signInWithPassword({ email: String(email).trim(), password: String(password) });
      if (error) SENTINEL.failed('app', email, error);   /* 20.1.1.95 — connexion refusée : notée par le serveur (jamais le mot de passe) */
      return error ? { ok:false, error: errorKey(error) } : { ok:true };
    } catch(e){ return { ok:false, error: errorKey(e) }; }
  }
  async function signUp(email, password, firstName, lastName, phone, country){
    if (!supabaseReady) return { ok:false, error:'auth.err.unavailable' };
    try {
      const { data, error } = await sb.auth.signUp({
        email: String(email).trim(), password: String(password),
        options: { data: { first_name: (firstName || '').trim(), last_name: (lastName || '').trim(),
          phone: String(phone || '').trim(), country: String(country || '').trim().toUpperCase().slice(0, 2),
          language: (['fr','en','ar'].indexOf(LANG) >= 0 ? LANG : DeviceLang.get()) },
          emailRedirectTo: location.origin + '/' }
      });
      if (error) return { ok:false, error: errorKey(error) };
      /* e-mail confirmation enabled => no session yet */
      return { ok:true, needsConfirm: !data.session };
    } catch(e){ return { ok:false, error: errorKey(e) }; }
  }
  async function signOut(){
    try { if (typeof PinEngine !== 'undefined') PinEngine.forget(); } catch(e){}   /* 12.15.0: the encrypted code never outlives the session */
    if (!supabaseReady) return;
    const c = UserContext.get();
    if (c){ try { await UserDataEngine.writeSub(c.uid, 'sessions', c.sessionId, { status:'signed_out', lastActiveAt: Date.now() }); } catch(e){} }
    stopRealtime();
    try { if (typeof Push !== 'undefined') await Push.forget(); } catch(e){}   /* 12.13.0 : cet appareil ne reçoit plus les alertes de la personne qui part (2 s au plus) */
    try { await sb.auth.signOut(); } catch(e){}
    UserContext.reset(); resetRuntime(); SessionEngine.end();
  }
  async function sendReset(email){
    if (!supabaseReady) return { ok:false, error:'auth.err.unavailable' };
    try {
      const { error } = await sb.auth.resetPasswordForEmail(String(email).trim(), { redirectTo: location.href.split('#')[0] });
      return error ? { ok:false, error: errorKey(error) } : { ok:true };
    } catch(e){ return { ok:false, error: errorKey(e) }; }
  }
  /* 16.2.0 — sends the confirmation link again (sign-up not confirmed yet). Supabase limits how often it can be sent. */
  async function resendConfirm(email){
    if (!supabaseReady) return { ok:false, error:'auth.err.unavailable' };
    try {
      const { error } = await sb.auth.resend({ type:'signup', email: String(email).trim(), options: { emailRedirectTo: location.origin + '/' } });
      return error ? { ok:false, error: errorKey(error) } : { ok:true };
    } catch(e){ return { ok:false, error: errorKey(e) }; }
  }
  async function updatePassword(pw){
    try { const { error } = await sb.auth.updateUser({ password: String(pw) }); return error ? { ok:false, error: errorKey(error) } : { ok:true }; }
    catch(e){ return { ok:false, error: errorKey(e) }; }
  }
  return { subscribe, signIn, signUp, signOut, sendReset, resendConfirm, updatePassword, hasValidContext, hydrateRuntime };
})();

