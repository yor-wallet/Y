/* 20.1.1.24 — Sentinelle (demande du propriétaire, 09/12/2026 : « tout compte qui n'est pas Gmail / iCloud … protège des faux comptes ou des hackeurs … les bloque »).
   Le contrôle réel est sur le serveur (crochet Supabase Auth « before user created » = public.hook_signup_guard, tâche pg_cron sentinel-sweep) :
   - inscription refusée si l'e-mail n'est ni Gmail (gmail.com, googlemail.com) ni iCloud (icloud.com, me.com, mac.com) ;
   - une adresse (IP) qui insiste (3 refus en 1 h) ou crée des comptes en rafale (3e en 1 h, 5e en 24 h) est mise en quarantaine 72 h ;
   - tout compte existant hors règle est bloqué (jamais supprimé), chaque minute.
   20.1.1.95 — neuf sentinelles (migration 20261231_sentinels) : ici les mots de chaque événement, dits de la même façon dans la console (admin-watch.js) et dans les
   notifications (notifView), et le signalement d'une connexion refusée.
   Aussi : contrôle immédiat dans le formulaire (pour la personne honnête) et piège à robots (champ invisible : un robot le remplit, il attend alors 15 s pour rien,
   et aucune requête ne part). */
const SENTINEL = (function(){
  const DOMAINS = ['gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'mac.com'];
  const allowed = email => DOMAINS.indexOf(String(email || '').trim().toLowerCase().split('@')[1] || '') !== -1;
  /* piège : vrai si le champ invisible a été rempli (un humain ne le voit pas, un lecteur d'écran l'ignore) */
  const trapped = () => { const h = document.getElementById('su-hp'); return !!(h && h.value); };
  const stall = () => new Promise(r => setTimeout(r, 15000));

  const say = a => a[LANG === 'fr' ? 1 : LANG === 'ar' ? 2 : 0];
  const KINDS = {
    SIGNUP_OK: ['Account created', 'Compte créé', 'أُنشئ حساب'], SIGNUP_DOMAIN: ['Sign-up refused (e-mail)', 'Inscription refusée (e-mail)', 'تسجيل مرفوض (البريد)'], SIGNUP_QUARANTINE: ['Sign-up refused (quarantine)', 'Inscription refusée (quarantaine)', 'تسجيل مرفوض (الحجر)'],
    IP_QUARANTINED: ['Address put in quarantine', 'Adresse mise en quarantaine', 'عنوان وُضع في الحجر'], IP_RELEASED: ['Address released', 'Adresse libérée', 'عنوان أُطلق'], SENTINEL_BLOCK: ['Account blocked by the sentinel', 'Compte bloqué par la sentinelle', 'حساب حظره الحارس'],
    LOGIN_OK: ['Sign-in accepted', 'Connexion acceptée', 'دخول مقبول'], LOGIN_FAILED: ['Sign-in refused', 'Connexion refusée', 'دخول مرفوض'], LOGIN_NEW_DEVICE: ['Sign-in from a new device', 'Connexion depuis un nouvel appareil', 'دخول من جهاز جديد'],
    LOGIN_QUARANTINED: ['Sign-in from an address in quarantine', 'Connexion depuis une adresse en quarantaine', 'دخول من عنوان في الحجر'], LOGIN_ATTACK: ['Repeated wrong passwords', 'Mots de passe faux répétés', 'كلمات مرور خاطئة متكررة'],
    LOGIN_STUCK: ['Cannot sign in: e-mail not confirmed', 'N’arrive pas à entrer : e-mail non confirmé', 'لا يستطيع الدخول: البريد غير مؤكد'], MULTI_ACCOUNT: ['Several accounts on one address', 'Plusieurs comptes sur une même adresse', 'عدة حسابات من عنوان واحد'],
    PIN_LOCKED: ['Personal code locked', 'Code personnel bloqué', 'الرمز الشخصي مقفل'], PIN_FAILS: ['Wrong personal codes', 'Codes personnels faux', 'رموز شخصية خاطئة'],
    WD_BIG: ['Large withdrawal requested', 'Gros retrait demandé', 'طلب سحب كبير'], WD_BURST: ['Withdrawals requested in a burst', 'Retraits demandés en rafale', 'طلبات سحب متتالية'], WD_NEW_DEVICE: ['Withdrawal requested from a new device', 'Retrait demandé depuis un nouvel appareil', 'طلب سحب من جهاز جديد'],
    WD_SHARED: ['Withdrawal address used by another account', 'Adresse de retrait déjà utilisée par un autre compte', 'عنوان سحب يستخدمه حساب آخر'], WD_WAITING: ['Withdrawal waiting for more than 24 hours', 'Retrait en attente depuis plus de 24 heures', 'سحب ينتظر منذ أكثر من 24 ساعة'],
    CREDIT_MANUAL: ['Balance added by hand', 'Solde ajouté à la main', 'رصيد أُضيف يدوياً'], TX_BIG: ['Large operation', 'Grosse opération', 'عملية كبيرة'], TX_BURST: ['Operations in a burst', 'Opérations en rafale', 'عمليات متتالية'],
    CHAIN_BROKEN: ['The ledger no longer matches', 'Le registre ne correspond plus', 'السجل لم يعد مطابقاً'], BALANCE_ODD: ['Inconsistent balance', 'Solde incohérent', 'رصيد غير متسق'], LEDGER_GAP: ['A balance changed without an entry', 'Un solde a changé sans écriture', 'رصيد تغيّر دون قيد'],
    ADMIN_ADDED: ['New administrator', 'Nouvel administrateur', 'مدير جديد'], ADMIN_REMOVED: ['Administrator removed', 'Administrateur retiré', 'أُزيل مدير'], ADMIN_SECRET: ['An administrator’s access was changed', 'Accès d’un administrateur modifié', 'تغيّر وصول أحد المديرين'], SETTING_CHANGED: ['Setting changed', 'Réglage modifié', 'تغيّر إعداد'],
    VISIT_FLOOD: ['Too many pages opened from one address', 'Trop de pages ouvertes depuis une adresse', 'صفحات كثيرة من عنوان واحد'],
    CRON_FAILED: ['An automatic task failed', 'Une tâche automatique a échoué', 'فشلت مهمة تلقائية'], EMAIL_STUCK: ['E-mails not sent', 'E-mails non envoyés', 'رسائل بريد لم تُرسل'], SEAL_LATE: ['Operations not yet in the ledger', 'Opérations pas encore au registre', 'عمليات لم تدخل السجل بعد'],
    KYC_WAITING: ['Identity check waiting for more than 48 hours', 'Vérification d’identité en attente depuis plus de 48 heures', 'تحقق من الهوية ينتظر منذ أكثر من 48 ساعة'], SERVICE_WAITING: ['Service request waiting for more than 24 hours', 'Demande de service en attente depuis plus de 24 heures', 'طلب خدمة ينتظر منذ أكثر من 24 ساعة']
  };
  /* « Essais : 5 » : la même forme pour un ou plusieurs, dans les trois langues */
  const COUNT = { LOGIN_ATTACK: ['Attempts', 'Essais', 'المحاولات'], LOGIN_STUCK: ['Attempts', 'Essais', 'المحاولات'], PIN_FAILS: ['Wrong codes', 'Codes faux', 'الرموز الخاطئة'], MULTI_ACCOUNT: ['Accounts', 'Comptes', 'الحسابات'],
    VISIT_FLOOD: ['Pages in 30 minutes', 'Pages en 30 minutes', 'الصفحات خلال 30 دقيقة'], EMAIL_STUCK: ['E-mails', 'E-mails', 'الرسائل'], SEAL_LATE: ['Operations', 'Opérations', 'العمليات'] };
  const label = (a, v) => say(a) + (LANG === 'fr' ? ' : ' : ': ') + v;
  const WHAT = { SEC_PASSWORD_CHANGED: ['Password', 'Mot de passe', 'كلمة المرور'], SEC_EMAIL_CHANGED: ['E-mail address', 'Adresse e-mail', 'البريد الإلكتروني'], SEC_PIN_CHANGED: ['Personal code', 'Code personnel', 'الرمز الشخصي'] };
  const WHY = { password: ['Wrong password', 'Mot de passe faux', 'كلمة مرور خاطئة'], unconfirmed: ['E-mail not confirmed', 'E-mail non confirmé', 'البريد غير مؤكد'], blocked: ['Account blocked', 'Compte bloqué', 'الحساب محظور'] };
  const SITE = { app: ['App', 'Application', 'التطبيق'], exchange: ['Amvora site', 'Site Amvora', 'موقع Amvora'], tartaros: ['Tartaros', 'Tartaros', 'Tartaros'] };
  const loc = () => (LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB');
  const time = iso => { try { return new Date(iso).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch(e){ return ''; } };
  const qty = (n, a) => { const c = String(a || '').toUpperCase(), v = Number(n); if (!isFinite(v) || !c) return ''; return /^(OMR|USD|AED|XOF|SAR)$/.test(c) ? CurrencyEngine.format(v, c) : omxQty(v, c); };
  const device = d => (!d || d.charAt(0) === '?') ? say(['Unknown device', 'Appareil inconnu', 'جهاز غير معروف']) : d;
  const title = k => KINDS[k] ? say(KINDS[k]) : String(k || '');
  /* les faits enregistrés avec l'événement, rien d'autre : une valeur absente n'est pas écrite */
  function parts(k, d){
    d = d || {}; const o = [], id = v => o.push({ t: String(v), id: 1 }), num = v => { if (v) o.push({ t: v, ltr: 1 }); }, w = v => { if (v) o.push({ t: v }); };
    if (d.n != null && COUNT[k]) w(label(COUNT[k], d.n));
    if (k === 'LEDGER_GAP'){ w(label(['Shown', 'Affiché', 'المعروض'], '\u2066' + qty(d.amount, d.asset) + '\u2069')); w(label(['Written', 'Écrit', 'المكتوب'], '\u2066' + qty(d.book, d.asset) + '\u2069')); }
    else if (d.amount != null) num(qty(d.amount, d.asset));
    if (d.usd != null && !/^(USD|USDT|USDC)$/i.test(d.asset || '')) num('≈ $' + Number(d.usd).toLocaleString('en-US', { maximumFractionDigits: 0 }));
    if (d.device) w(device(d.device));
    if (d.what) w(WHAT[d.what] ? say(WHAT[d.what]) : d.what);
    if (d.why && k !== 'CRON_FAILED') w(WHY[d.why] ? say(WHY[d.why]) : d.why);
    if (d.key) id(d.key);
    if (d.job) id(d.job + (d.why ? ' : ' + d.why : ''));
    if (k === 'CHAIN_BROKEN') w(d.block != null ? label(['Block', 'Bloc', 'الكتلة'], d.block) : label(['Altered operations', 'Opérations modifiées', 'العمليات المعدّلة'], d.altered));
    if (d.to) id(d.to);
    if (d.accounts) w(label(['Accounts targeted', 'Comptes visés', 'الحسابات المستهدفة'], d.accounts));
    if (Array.isArray(d.ids)) id(d.ids.map(dispId).join(', '));
    if (d.ref) id(d.ref);
    if (d.since) w(say(['since', 'depuis le', 'منذ']) + ' ' + time(d.since));
    if (d.until) w(say(['until', 'jusqu’au', 'حتى']) + ' ' + time(d.until));
    return o;
  }
  /* la même chose en une phrase (notifications) ; en arabe, chaque valeur est isolée */
  const line = (k, d) => parts(k, d).map(x => (x.id || x.ltr) && LANG === 'ar' ? '\u2066' + x.t + '\u2069' : x.t).join(' · ');
  /* une connexion refusée par le serveur est signalée (demande du propriétaire : « un tableau qui me montre ceux qui ont essayé de se connecter ») : le serveur lit lui-même
     l'adresse IP et l'appareil, et ne répond rien. Jamais le mot de passe. Une panne de réseau n'est pas un refus : rien n'est envoyé. */
  function failed(site, email, error){
    const m = String(error && (error.message || error.code) || error || '').toLowerCase();
    const why = /not confirmed|not_confirmed/.test(m) ? 'unconfirmed' : /banned/.test(m) ? 'blocked' : /invalid login|invalid_credentials|invalid credentials/.test(m) ? 'password' : null;
    if (!why || typeof sb === 'undefined' || !sb) return;
    try { sb.rpc('login_failed', { p_site: site, p_email: String(email || '').trim().slice(0, 120), p_why: why }).then(() => {}, () => {}); } catch(e){}
  }
  return { DOMAINS, allowed, trapped, stall, title, parts, line, device, failed, say, qty, time, WHY, SITE };
})();

Object.assign(TR.en, {
  'auth.err.domain':'Only Gmail or iCloud addresses can open an account.', 'su.domainHint':'Gmail or iCloud address only',
  'adm.sec':'Sentinels', 'sec.rules':'Sign-up rules',
  'sec.r1':'Sign-up only with a Gmail or iCloud address, checked by the server (cannot be bypassed from the app).',
  'sec.r2':'An internet address that tries 3 times in 1 hour with another e-mail is put in quarantine for 72 hours.',
  'sec.r3':'More than 2 accounts in 1 hour, or 4 in 24 hours, from the same internet address: quarantine for 72 hours.',
  'sec.r4':'Every minute, any account outside the rule is blocked (never deleted); you can reactivate it from its page.',
  'sec.quarT':'Quarantine', 'sec.noQuar':'No address in quarantine.', 'sec.until':'until', 'sec.free':'Release',
  'sec.why.domain_attempts':'Repeated sign-ups with another e-mail', 'sec.why.signup_burst':'Accounts created in a burst',
});
Object.assign(TR.fr, {
  'auth.err.domain':'Seules les adresses Gmail ou iCloud peuvent ouvrir un compte.', 'su.domainHint':'Adresse Gmail ou iCloud uniquement',
  'adm.sec':'Sentinelles', 'sec.rules':'Règles d’inscription',
  'sec.r1':'Inscription seulement avec une adresse Gmail ou iCloud, contrôlée par le serveur (impossible à contourner depuis l\'application).',
  'sec.r2':'Une adresse internet qui essaie 3 fois en 1 heure avec un autre e-mail est mise en quarantaine 72 heures.',
  'sec.r3':'Plus de 2 comptes en 1 heure, ou 4 en 24 heures, depuis la même adresse internet : quarantaine de 72 heures.',
  'sec.r4':'Chaque minute, tout compte hors règle est bloqué (jamais supprimé) ; vous pouvez le réactiver depuis sa fiche.',
  'sec.quarT':'Quarantaine', 'sec.noQuar':'Aucune adresse en quarantaine.', 'sec.until':'jusqu\'au', 'sec.free':'Libérer',
  'sec.why.domain_attempts':'Inscriptions répétées avec un autre e-mail', 'sec.why.signup_burst':'Comptes créés en rafale',
});
Object.assign(TR.ar, {
  'auth.err.domain':'يمكن فتح حساب بعنوان Gmail أو iCloud فقط.', 'su.domainHint':'عنوان Gmail أو iCloud فقط',
  'adm.sec':'الحرّاس', 'sec.rules':'قواعد التسجيل',
  'sec.r1':'التسجيل بعنوان Gmail أو iCloud فقط، ويتحقق منه الخادم (لا يمكن تجاوزه من التطبيق).',
  'sec.r2':'عنوان إنترنت يحاول 3 مرات خلال ساعة ببريد آخر يوضع في الحجر 72 ساعة.',
  'sec.r3':'أكثر من حسابين خلال ساعة، أو 4 خلال 24 ساعة، من عنوان الإنترنت نفسه: حجر 72 ساعة.',
  'sec.r4':'كل دقيقة يُحظر أي حساب مخالف للقاعدة (دون حذفه)، ويمكنك إعادة تفعيله من صفحته.',
  'sec.quarT':'الحجر', 'sec.noQuar':'لا يوجد عنوان في الحجر.', 'sec.until':'حتى', 'sec.free':'إطلاق',
  'sec.why.domain_attempts':'محاولات تسجيل متكررة ببريد آخر', 'sec.why.signup_burst':'حسابات أُنشئت دفعة واحدة',
});
