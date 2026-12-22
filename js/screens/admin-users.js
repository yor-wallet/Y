/* 20.1.1.23 — Comptes des utilisateurs (demande du propriétaire du 09/12/2026 : « consulter la page des nouveaux utilisateurs, soit les bloquer,
   soit restreindre l'accès à leur compte, connaître leur activité »).
   - Console → Utilisateurs → toucher une personne : écran « admin-user » (RPC admin_user_activity : profil, connexion, soldes, opérations,
     demandes, journal des statuts).
   - Accès : Actif · Restreint (consultation seulement : le serveur refuse tout envoi, retrait, échange, demande de service) · Bloqué (connexion
     refusée par Supabase Auth + mêmes refus). RPC admin_user_set_status ; motif exigé pour Restreint / Bloqué ; un compte administrateur ne change pas.
   - Côté de la personne : AccountGate lit my_account_status() ; Restreint = bandeau permanent ; Bloqué = déconnexion. Le mot « administrateur »
     n'apparaît jamais. Les noms sont masqués (maskName). */
Object.assign(TR.en, {
  'au.k.FIAT_EXTERNAL':'Transfer','au.k.ADMIN_DIRECT':'Transfer','au.k.ADMIN_BILL':'Bill','au.k.SERVICE':'Service','au.k.CRYPTO_TRANSFER':'Crypto sent','au.k.CRYPTO_SWAP':'Swap','au.k.CREDIT_TOPUP':'Credit top-up','au.k.DEPOSIT':'Deposit','au.k.CRYPTO_DEPOSIT':'Crypto deposit','au.k.CRYPTO_WITHDRAWAL':'Crypto withdrawal','au.k.FIAT_INTERNAL':'Internal transfer','au.k.REWARD':'Reward',
  'au.title':'User', 'au.status.ACTIVE':'Active', 'au.status.RESTRICTED':'Restricted', 'au.status.SUSPENDED':'Blocked',
  'au.email':'E-mail', 'au.phone':'Phone', 'au.country':'Country', 'au.joined':'Joined', 'au.last':'Last sign-in', 'au.never':'Never',
  'au.confirmed':'E-mail confirmed', 'au.yes':'Yes', 'au.no':'No', 'au.kyc':'Identity', 'au.devices':'Phones with alerts',
  'au.balances':'Balances', 'au.noBal':'No account yet.', 'au.access':'Access to the account',
  'au.d.ACTIVE':'Normal use of the account.', 'au.d.RESTRICTED':'The person can sign in and look, but nothing can be sent, withdrawn, exchanged or requested.',
  'au.d.SUSPENDED':'Sign-in refused and every operation refused.', 'au.reason':'Reason (required to restrict or block)', 'au.apply':'Apply',
  'au.adminLock':'Administrator account: access cannot be changed here.', 'au.done':'Access updated', 'au.activity':'Activity',
  'au.c.tx':'Operations', 'au.c.svc':'Service requests', 'au.c.wd':'Withdrawals', 'au.noTx':'No operation yet.', 'au.log':'Access history',
  'au.in':'In', 'au.out':'Out', 'au.pending':'To confirm', 'au.confirm':'Confirm the account', 'au.confirmedDone':'Account confirmed', 'au.loc':'Location', 'au.noLoc':'Location not shared yet.', 'au.map':'Open the map', 'au.load':'Could not load this account.', 'au.retry':'Retry',
  'au.e.reason_required':'Write a reason (3 characters at least).', 'au.e.cannot_change_admin':'An administrator account cannot be changed.',
  'au.e.generic':'The change was not saved. Try again.',
  'acc.restricted':'Your account is restricted: you can look at it, but no operation can be made. Contact support.',
  'acc.blocked':'This account is blocked. Contact support.', 'auth.err.blocked':'This account is blocked. Contact support.',
});
Object.assign(TR.fr, {
  'au.k.FIAT_EXTERNAL':'Transfert','au.k.ADMIN_DIRECT':'Transfert','au.k.ADMIN_BILL':'Facture','au.k.SERVICE':'Service','au.k.CRYPTO_TRANSFER':'Envoi crypto','au.k.CRYPTO_SWAP':'Échange','au.k.CREDIT_TOPUP':'Transfert de crédit','au.k.DEPOSIT':'Dépôt','au.k.CRYPTO_DEPOSIT':'Dépôt crypto','au.k.CRYPTO_WITHDRAWAL':'Retrait crypto','au.k.FIAT_INTERNAL':'Transfert interne','au.k.REWARD':'Récompense',
  'au.title':'Utilisateur', 'au.status.ACTIVE':'Actif', 'au.status.RESTRICTED':'Restreint', 'au.status.SUSPENDED':'Bloqué',
  'au.email':'E-mail', 'au.phone':'Téléphone', 'au.country':'Pays', 'au.joined':'Inscrit le', 'au.last':'Dernière connexion', 'au.never':'Jamais',
  'au.confirmed':'E-mail confirmé', 'au.yes':'Oui', 'au.no':'Non', 'au.kyc':'Identité', 'au.devices':'Téléphones avec alertes',
  'au.balances':'Soldes', 'au.noBal':'Pas encore de compte.', 'au.access':'Accès au compte',
  'au.d.ACTIVE':'Utilisation normale du compte.', 'au.d.RESTRICTED':'La personne se connecte et consulte, mais ne peut rien envoyer, retirer, échanger ni demander.',
  'au.d.SUSPENDED':'Connexion refusée et toute opération refusée.', 'au.reason':'Motif (obligatoire pour restreindre ou bloquer)', 'au.apply':'Appliquer',
  'au.adminLock':'Compte administrateur : l’accès ne se change pas ici.', 'au.done':'Accès mis à jour', 'au.activity':'Activité',
  'au.c.tx':'Opérations', 'au.c.svc':'Demandes de service', 'au.c.wd':'Retraits', 'au.noTx':'Aucune opération pour l’instant.', 'au.log':'Historique de l’accès',
  'au.in':'Entrée', 'au.out':'Sortie', 'au.pending':'À confirmer', 'au.confirm':'Confirmer le compte', 'au.confirmedDone':'Compte confirmé', 'au.loc':'Position', 'au.noLoc':'Position pas partagée pour l’instant.', 'au.map':'Voir sur la carte', 'au.load':'Impossible de charger ce compte.', 'au.retry':'Réessayer',
  'au.e.reason_required':'Écrivez un motif (3 caractères au moins).', 'au.e.cannot_change_admin':'Un compte administrateur ne peut pas être modifié.',
  'au.e.generic':'Le changement n’a pas été enregistré. Réessayez.',
  'acc.restricted':'Votre compte est restreint : vous pouvez le consulter, mais aucune opération n’est possible. Contactez le support.',
  'acc.blocked':'Ce compte est bloqué. Contactez le support.', 'auth.err.blocked':'Ce compte est bloqué. Contactez le support.',
});
Object.assign(TR.ar, {
  'au.k.FIAT_EXTERNAL':'تحويل','au.k.ADMIN_DIRECT':'تحويل','au.k.ADMIN_BILL':'فاتورة','au.k.SERVICE':'خدمة','au.k.CRYPTO_TRANSFER':'إرسال عملة رقمية','au.k.CRYPTO_SWAP':'تبديل','au.k.CREDIT_TOPUP':'تحويل رصيد','au.k.DEPOSIT':'إيداع','au.k.CRYPTO_DEPOSIT':'إيداع عملة رقمية','au.k.CRYPTO_WITHDRAWAL':'سحب عملة رقمية','au.k.FIAT_INTERNAL':'تحويل داخلي','au.k.REWARD':'مكافأة',
  'au.title':'المستخدم', 'au.status.ACTIVE':'نشط', 'au.status.RESTRICTED':'مقيّد', 'au.status.SUSPENDED':'محظور',
  'au.email':'البريد الإلكتروني', 'au.phone':'الهاتف', 'au.country':'الدولة', 'au.joined':'تاريخ التسجيل', 'au.last':'آخر تسجيل دخول', 'au.never':'لم يسجّل الدخول',
  'au.confirmed':'البريد مؤكَّد', 'au.yes':'نعم', 'au.no':'لا', 'au.kyc':'الهوية', 'au.devices':'هواتف التنبيهات',
  'au.balances':'الأرصدة', 'au.noBal':'لا يوجد حساب بعد.', 'au.access':'الوصول إلى الحساب',
  'au.d.ACTIVE':'استخدام عادي للحساب.', 'au.d.RESTRICTED':'يمكن للشخص الدخول والاطلاع فقط، دون إرسال أو سحب أو تبديل أو طلب.',
  'au.d.SUSPENDED':'يُرفض تسجيل الدخول وتُرفض كل العمليات.', 'au.reason':'السبب (إلزامي للتقييد أو الحظر)', 'au.apply':'تطبيق',
  'au.adminLock':'حساب مدير: لا يمكن تغيير الوصول هنا.', 'au.done':'تم تحديث الوصول', 'au.activity':'النشاط',
  'au.c.tx':'العمليات', 'au.c.svc':'طلبات الخدمات', 'au.c.wd':'السحوبات', 'au.noTx':'لا توجد عمليات بعد.', 'au.log':'سجل الوصول',
  'au.in':'وارد', 'au.out':'صادر', 'au.pending':'بانتظار التأكيد', 'au.confirm':'تأكيد الحساب', 'au.confirmedDone':'تم تأكيد الحساب', 'au.loc':'الموقع', 'au.noLoc':'لم تتم مشاركة الموقع بعد.', 'au.map':'عرض على الخريطة', 'au.load':'تعذّر تحميل هذا الحساب.', 'au.retry':'إعادة المحاولة',
  'au.e.reason_required':'اكتب السبب (3 أحرف على الأقل).', 'au.e.cannot_change_admin':'لا يمكن تعديل حساب مدير.',
  'au.e.generic':'لم يُحفظ التغيير. حاول مرة أخرى.',
  'acc.restricted':'حسابك مقيّد: يمكنك الاطلاع عليه فقط دون إجراء أي عملية. تواصل مع الدعم.',
  'acc.blocked':'هذا الحساب محظور. تواصل مع الدعم.', 'auth.err.blocked':'هذا الحساب محظور. تواصل مع الدعم.',
});

const AdminUsers = (() => {
  const S = { id: '', data: null, loc: null, err: false, pick: '', busy: false };
  const ST = ['ACTIVE', 'RESTRICTED', 'SUSPENDED'];
  const norm = st => { const v = String(st || 'ACTIVE').toUpperCase(); return ST.indexOf(v) === -1 ? 'ACTIVE' : v; };
  const chip = st => { const v = norm(st); return '<span class="wd-chip au-chip ' + (v === 'ACTIVE' ? 's-success' : v === 'RESTRICTED' ? 's-pending' : 's-failed') + '">' + escapeHtml(t('au.status.' + v)) + '</span>'; };
  const lang = () => ((typeof LANG !== 'undefined' && LANG) ? LANG : 'fr');
  const loc = () => lang() === 'ar' ? 'ar-OM' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
  const when = v => { if (!v) return ''; try { return new Date(v).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return String(v); } };
  const amt = (n, cur) => { const x = Number(n); if (!isFinite(x)) return ''; const c = String(cur || '').toUpperCase(); return x.toFixed(c === 'OMR' ? 3 : c === 'USDT' || c === 'USDC' || c === 'USD' ? 2 : x >= 1 ? 4 : 6) + ' ' + c; };
  const row = (k, v, cls) => '<div><dt>' + escapeHtml(k) + '</dt><dd' + (cls ? ' class="' + cls + '" dir="ltr"' : '') + '>' + escapeHtml(v == null || v === '' ? '—' : String(v)) + '</dd></div>';
  const kindOf = x => { const k = String(x.kind || ''), f = String(x.flow || ''); const key = TR.en['au.k.' + f] ? 'au.k.' + f : TR.en['au.k.' + k] ? 'au.k.' + k : ''; return key ? t(key) : k.replace(/_/g, ' ').toLowerCase(); };

  async function load(){
    S.err = false;
    try {
      const [r, l] = await Promise.all([sb.rpc('admin_user_activity', { p_yor_id: S.id }), sb.rpc('admin_user_location', { p_yor_id: S.id })]);
      if (r.error) throw r.error;
      S.loc = (!l.error && l.data) || null;
      S.data = r.data || null; S.pick = norm(S.data && S.data.profile && S.data.profile.status);
    } catch (e) { S.data = null; S.err = true; }
    if (R.current() === 'admin-user') R.go('admin-user', { force: true });
  }
  function open(id){ S.id = String(id || ''); S.data = null; S.err = false; S.pick = ''; R.go('admin-user'); load(); }

  function place(l){
    const lat = Number(l && l.lat), lng = Number(l && l.lng);
    if (!l || l.lat == null || l.lng == null || !isFinite(lat) || !isFinite(lng)) return '<p class="dy-desc">' + escapeHtml(t('au.noLoc')) + '</p>';
    return '<p class="dy-desc"><span class="ltr" dir="ltr">' + escapeHtml(lat + ', ' + lng + (l.accuracy ? ' · ± ' + Math.round(l.accuracy) + ' m' : '')) + '</span><br>' + escapeHtml(when(l.updated_at)) + '</p>' +
      '<a class="btn btn-secondary btn-block" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps?q=' + encodeURIComponent(lat) + ',' + encodeURIComponent(lng) + '">' + escapeHtml(t('au.map')) + '</a>';
  }
  async function confirmAccount(){
    if (S.busy || !S.data) return;
    S.busy = true; const b = document.getElementById('au-confirm'); if (b) b.disabled = true;
    let r; try { r = await sb.rpc('admin_user_confirm', { p_yor_id: S.id }); } catch (e) { r = { error: e }; }
    S.busy = false;
    if (r.error || !r.data || r.data.ok !== true){ if (b) b.disabled = false; toast(t('au.e.generic'), 'error'); try { UIKit.haptic('error'); } catch (x) {} return; }
    try { UIKit.haptic('success'); } catch (x) {}
    toast(t('au.confirmedDone'), 'success');
    await load();
  }
  function render(){
    const head = refTop(t('au.title'));
    if (S.err) return head + '<div class="screen-body omx-page au-page"><section class="omx-card au-sec"><p class="dy-desc">' + escapeHtml(t('au.load')) + '</p><button type="button" class="btn btn-secondary" data-au-act="retry">' + escapeHtml(t('au.retry')) + '</button></section></div>';
    if (!S.data) return head + '<div class="screen-body omx-page au-page"><section class="omx-card au-sec au-skel" aria-busy="true"><span></span><span></span><span></span></section></div>';
    const d = S.data, p = d.profile || {}, a = d.auth || {}, c = d.counts || {}, st = norm(p.status), admin = p.role === 'admin';
    const full = [p.first_name, p.last_name].filter(Boolean).join(' ');
    const nm = maskName(full) || dispId(p.yor_id || '');
    const ini = (typeof Recipient !== 'undefined' ? Recipient.initials(full) : full.slice(0, 2)) || '?';
    const accs = d.accounts || [], txs = d.transactions || [], log = d.log || [];
    const access = admin ? '<p class="dy-desc">' + escapeHtml(t('au.adminLock')) + '</p>' :
      '<div class="au-seg" role="radiogroup" aria-label="' + escapeHtml(t('au.access')) + '">' + ST.map(v => '<button type="button" role="radio" class="au-opt s-' + v.toLowerCase() + (S.pick === v ? ' on' : '') + '" aria-checked="' + (S.pick === v) + '" data-au-st="' + v + '"><b>' + escapeHtml(t('au.status.' + v)) + '</b><small>' + escapeHtml(t('au.d.' + v)) + '</small></button>').join('') + '</div>' +
      '<label class="ad-lbl" for="au-reason">' + escapeHtml(t('au.reason')) + '</label><input class="input" id="au-reason" maxlength="300" autocomplete="off" dir="auto">' +
      '<p class="wd-err" id="au-err" role="alert"></p><button type="button" class="btn btn-primary btn-block" id="au-apply" data-au-act="apply"' + (S.pick === st ? ' disabled' : '') + '>' + escapeHtml(t('au.apply')) + '</button>';
    return head + '<div class="screen-body omx-page au-page">' +
      '<section class="omx-card au-hero"><span class="rc-av au-av" aria-hidden="true">' + escapeHtml(ini) + '</span><div class="au-who"><b dir="ltr">' + escapeHtml(nm) + '</b><small class="ltr" dir="ltr">' + escapeHtml(dispId(p.yor_id || '')) + '</small></div>' + chip(st) + '</section>' +
      '<section class="omx-card au-sec"><dl class="ad-dl au-dl">' +
        row(t('au.email'), p.email, 'ltr') + row(t('au.phone'), p.phone ? (typeof formatPhoneIntl === 'function' ? formatPhoneIntl(p.phone) : p.phone) : '', 'ltr') + row(t('au.country'), p.country) +
        row(t('au.joined'), when(p.created_at)) + row(t('au.last'), a.last_sign_in_at ? when(a.last_sign_in_at) : t('au.never')) +
        row(t('au.confirmed'), a.email_confirmed ? t('au.yes') : t('au.no')) + row(t('au.kyc'), p.kyc || '—') + row(t('au.devices'), String(c.devices || 0)) +
      '</dl>' + (a.email_confirmed ? '' : '<button type="button" class="btn btn-primary btn-block" id="au-confirm" data-au-act="confirm">' + escapeHtml(t('au.confirm')) + '</button>') + '</section>' +
      '<section class="omx-card au-sec" id="au-loc"><h2 class="au-h">' + escapeHtml(t('au.loc')) + '</h2>' + place(S.loc) + '</section>' +
      '<section class="omx-card au-sec"><h2 class="au-h">' + escapeHtml(t('au.access')) + '</h2>' + access + '</section>' +
      '<section class="omx-card au-sec"><h2 class="au-h">' + escapeHtml(t('au.balances')) + '</h2>' + (accs.length ? '<dl class="ad-dl au-dl">' + accs.map(x => row(x.currency, amt(x.balance, x.currency), 'ltr')).join('') + '</dl>' : '<p class="dy-desc">' + escapeHtml(t('au.noBal')) + '</p>') + '</section>' +
      '<section class="omx-card au-sec"><h2 class="au-h">' + escapeHtml(t('au.activity')) + '</h2><div class="au-counts">' +
        [['au.c.tx', c.tx], ['au.c.svc', c.services], ['au.c.wd', c.withdrawals]].map(k => '<div><b class="ltr">' + escapeHtml(String(k[1] || 0)) + '</b><small>' + escapeHtml(t(k[0])) + '</small></div>').join('') + '</div>' +
        (txs.length ? '<ul class="au-tx">' + txs.map(x => '<li><span class="au-dir ' + (x.outgoing ? 'out' : 'in') + '" aria-label="' + escapeHtml(t(x.outgoing ? 'au.out' : 'au.in')) + '">' + icon(x.outgoing ? 'send' : 'receive', 16) + '</span><div class="au-tm"><b>' + escapeHtml(kindOf(x)) + '</b><small>' + escapeHtml(when(x.created_at)) + (x.reference ? ' · ' : '') + '<span class="ltr" dir="ltr">' + escapeHtml(x.reference || '') + '</span></small></div><div class="au-ta"><b class="ltr" dir="ltr">' + escapeHtml((x.outgoing ? '−' : '+') + amt(x.amount, x.asset)) + '</b><small>' + escapeHtml(String(x.status || '')) + '</small></div></li>').join('') + '</ul>' : '<p class="dy-desc">' + escapeHtml(t('au.noTx')) + '</p>') +
      '</section>' +
      (log.length ? '<section class="omx-card au-sec"><h2 class="au-h">' + escapeHtml(t('au.log')) + '</h2><ul class="au-log">' + log.map(l => '<li>' + chip(l.new_status) + '<div><small>' + escapeHtml(when(l.created_at)) + '</small>' + (l.reason ? '<p dir="auto">' + escapeHtml(l.reason) + '</p>' : '') + '</div></li>').join('') + '</ul></section>' : '') +
    '</div>';
  }

  async function apply(){
    if (S.busy || !S.data) return;
    const reason = (document.getElementById('au-reason') || {}).value || '', err = document.getElementById('au-err');
    if (S.pick !== 'ACTIVE' && reason.trim().length < 3){ if (err) err.textContent = t('au.e.reason_required'); try { UIKit.haptic('error'); } catch (x) {} return; }
    S.busy = true; const b = document.getElementById('au-apply'); if (b) b.disabled = true;
    let r; try { r = await sb.rpc('admin_user_set_status', { p_yor_id: S.id, p_status: S.pick, p_reason: reason.trim() || null }); } catch (e) { r = { error: e }; }
    S.busy = false;
    if (r.error || !r.data || r.data.ok !== true){
      const k = (String((r.error && (r.error.message || r.error.code)) || '').match(/[a-z]+(?:_[a-z]+)+/) || [])[0];
      if (err) err.textContent = TR[lang()] && TR[lang()]['au.e.' + k] ? t('au.e.' + k) : t('au.e.generic');
      if (b) b.disabled = false; try { UIKit.haptic('error'); } catch (x) {} return;
    }
    try { UIKit.haptic('success'); } catch (x) {}
    toast(t('au.done'), 'success');
    await load();
  }

  function bind(info){
    if (!info || info.id !== 'admin-user') return;
    const el = document.getElementById('admin-user') || document.querySelector('[data-screen="admin-user"]') || document.getElementById('main');
    if (!el || el.__auBound) return; el.__auBound = true;
    el.addEventListener('click', e => {
      const o = e.target.closest && e.target.closest('[data-au-st]');
      if (o){ S.pick = o.getAttribute('data-au-st'); const st = norm(S.data && S.data.profile && S.data.profile.status);
        el.querySelectorAll('[data-au-st]').forEach(x => { const on = x === o; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
        const b = document.getElementById('au-apply'); if (b) b.disabled = S.pick === st; const er = document.getElementById('au-err'); if (er) er.textContent = '';
        try { UIKit.haptic('tap'); } catch (x) {} return; }
      const a = e.target.closest && e.target.closest('[data-au-act]');
      if (!a) return;
      if (a.getAttribute('data-au-act') === 'retry'){ S.err = false; R.go('admin-user', { force: true }); load(); }
      else if (a.getAttribute('data-au-act') === 'confirm') confirmAccount();
      else apply();
    });
  }
  /* a person of the console list opens their page (the list lives in admin-dy.js) */
  document.addEventListener('click', e => { const u = e.target.closest && e.target.closest('[data-au]'); if (u && u.getAttribute('data-au')) open(u.getAttribute('data-au')); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const u = e.target.closest && e.target.closest('[data-au]'); if (u){ e.preventDefault(); open(u.getAttribute('data-au')); } });

  R.register({ 'admin-user': render });
  R.on(info => { try { bind(info); } catch (e) { console.error('[admin-user]', e); } });
  return { open, chip };
})();

/* The person's side: a restricted account shows a permanent notice; a blocked one is signed out. Read once per session start and on return. */
const AccountGate = (() => {
  let last = 0, status = 'ACTIVE';
  function paint(){
    let bar = document.getElementById('acc-gate');
    if (status !== 'RESTRICTED'){ if (bar) bar.remove(); return; }
    if (!bar){ bar = document.createElement('div'); bar.id = 'acc-gate'; bar.className = 'acc-gate'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
    bar.innerHTML = icon('lock', 16) + '<span>' + escapeHtml(t('acc.restricted')) + '</span>';
  }
  async function check(){
    if (Date.now() - last < 30000) return; last = Date.now();
    try {
      const s = await sb.auth.getSession(); if (!s || !s.data || !s.data.session) { status = 'ACTIVE'; paint(); return; }
      const r = await sb.rpc('my_account_status'); if (r.error) return;
      status = String(r.data || 'ACTIVE').toUpperCase();
      if (status === 'SUSPENDED'){ toast(t('acc.blocked'), 'error'); try { await sb.auth.signOut(); } catch (e) {} status = 'ACTIVE'; }
      paint();
    } catch (e) { /* the server refuses any operation anyway */ }
  }
  R.on(info => { if (info && /^(home|account|wallet|markets)$/.test(info.id)) check(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { last = 0; check(); } });
  return { check };
})();
