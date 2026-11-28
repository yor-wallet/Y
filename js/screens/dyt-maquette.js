'use strict';

/* 17.7.0 — texts of the DYT mobile mockup (owner's guide, §4 glossary). Arabic is copied as written in the glossary, never machine-translated. */
Object.assign(TR.fr, {
  'dyt.hello':'Bonjour,', 'dyt.today':'aujourd’hui', 'dyt.myAssets':'Mes actifs',
  'dyt.deposit':'Déposer', 'dyt.withdraw':'Retirer', 'dyt.send':'Envoyer', 'dyt.swap':'Échanger',
  'dyt.tabHome':'Accueil', 'dyt.tabMarkets':'Marchés', 'dyt.tabSwap':'Échanger', 'dyt.tabAssets':'Actifs', 'dyt.tabAccount':'Compte'
});
Object.assign(TR.en, {
  'dyt.hello':'Hello,', 'dyt.today':'today', 'dyt.myAssets':'My assets',
  'dyt.deposit':'Deposit', 'dyt.withdraw':'Withdraw', 'dyt.send':'Send', 'dyt.swap':'Swap',
  'dyt.tabHome':'Home', 'dyt.tabMarkets':'Markets', 'dyt.tabSwap':'Swap', 'dyt.tabAssets':'Assets', 'dyt.tabAccount':'Account'
});
Object.assign(TR.ar, {
  'dyt.hello':'مرحبًا،', 'dyt.today':'اليوم', 'dyt.myAssets':'أصولي',
  'dyt.deposit':'إيداع', 'dyt.withdraw':'سحب', 'dyt.send':'إرسال', 'dyt.swap':'مبادلة',
  'dyt.tabHome':'الرئيسية', 'dyt.tabMarkets':'الأسواق', 'dyt.tabSwap':'مبادلة', 'dyt.tabAssets':'الأصول', 'dyt.tabAccount':'الحساب'
});

Object.assign(TR.fr, {
  'dyt.loginTitle':'Bon retour', 'dyt.loginSub':'Connecte-toi pour suivre ton portefeuille.', 'dyt.email':'Adresse e-mail', 'dyt.password':'Mot de passe',
  'dyt.or':'ou', 'dyt.login':'Se connecter', 'dyt.noAccount':'Pas encore de compte ?', 'dyt.signupLink':'Créer un compte', 'dyt.secure':'Connexion chiffrée · double authentification disponible',
  'dyt.step':'Étape 1 sur 3', 'dyt.signupTitle':'Créer un compte', 'dyt.signupSub':'Cela ne prend qu’une minute.', 'dyt.first':'Prénom', 'dyt.last':'Nom',
  'dyt.pwHint':'8 caractères minimum, avec un chiffre et un symbole.', 'dyt.continue':'Continuer', 'dyt.noPhone':'Aucun numéro de téléphone demandé'
});
Object.assign(TR.en, {
  'dyt.loginTitle':'Welcome back', 'dyt.loginSub':'Sign in to follow your wallet.', 'dyt.email':'Email address', 'dyt.password':'Password',
  'dyt.or':'or', 'dyt.login':'Sign in', 'dyt.noAccount':'No account yet?', 'dyt.signupLink':'Create one', 'dyt.secure':'Encrypted connection · two-step verification available',
  'dyt.step':'Step 1 of 3', 'dyt.signupTitle':'Create your account', 'dyt.signupSub':'It only takes a minute.', 'dyt.first':'First name', 'dyt.last':'Last name',
  'dyt.pwHint':'At least 8 characters, with a number and a symbol.', 'dyt.continue':'Continue', 'dyt.noPhone':'No phone number required'
});
Object.assign(TR.ar, {
  'dyt.loginTitle':'مرحبًا بعودتك', 'dyt.loginSub':'سجّل الدخول لمتابعة محفظتك.', 'dyt.email':'البريد الإلكتروني', 'dyt.password':'كلمة المرور',
  'dyt.or':'أو', 'dyt.login':'تسجيل الدخول', 'dyt.noAccount':'ليس لديك حساب؟', 'dyt.signupLink':'أنشئ حسابًا', 'dyt.secure':'اتصال مشفّر · التحقق بخطوتين متاح',
  'dyt.step':'الخطوة 1 من 3', 'dyt.signupTitle':'إنشاء حساب جديد', 'dyt.signupSub':'لا يستغرق الأمر سوى دقيقة واحدة.', 'dyt.first':'الاسم الأول', 'dyt.last':'اسم العائلة',
  'dyt.pwHint':'8 أحرف على الأقل، مع رقم ورمز.', 'dyt.continue':'متابعة', 'dyt.noPhone':'لا حاجة إلى رقم هاتف'
});

/* password strength gauge (indicative only, 4 segments: 8+ characters, a digit, a symbol, 12+ characters); the real rule stays « 8 characters minimum » */
document.addEventListener('input', e => {
  const el = e.target; if (!el || el.id !== 'su-pass') return;
  const g = document.getElementById('su-strength'); if (!g) return;
  const v = el.value, n = (v.length >= 8) + /[0-9]/.test(v) + /[^A-Za-z0-9]/.test(v) + (v.length >= 12);
  g.querySelectorAll('i').forEach((i, k) => i.classList.toggle('on', k < n));
});

Object.assign(TR.fr, { 'dyt.max':'Max', 'dyt.fixed':'Prix garanti pendant 30 secondes', 'dyt.rate':'Taux', 'dyt.fees':'Frais', 'dyt.min':'Minimum', 'dyt.review':'Vérifier l’échange', 'dyt.receipt':'Reçu d’opération' });
Object.assign(TR.en, { 'dyt.max':'Max', 'dyt.fixed':'Price locked for 30 seconds', 'dyt.rate':'Rate', 'dyt.fees':'Fees', 'dyt.min':'Minimum', 'dyt.review':'Review swap', 'dyt.receipt':'Transaction receipt' });
Object.assign(TR.ar, { 'dyt.max':'الحد الأقصى', 'dyt.fixed':'السعر ثابت لمدة 30 ثانية', 'dyt.rate':'سعر الصرف', 'dyt.fees':'الرسوم', 'dyt.min':'الحد الأدنى', 'dyt.review':'مراجعة المبادلة', 'dyt.receipt':'إيصال العملية' });

Object.assign(TR.fr, { 'dyt.remember':'Rester connecté', 'dyt.terms':'J’accepte les conditions d’utilisation et la politique de confidentialité.', 'dyt.termsErr':'Accepte les conditions pour continuer.',
  'dyt.type':'Type', 'dyt.ref':'Référence', 'dyt.paid':'Montant payé', 'dyt.date':'Date', 'dyt.pdf':'Télécharger le PDF', 'dyt.share':'Partager', 'dyt.to':'Destinataire', 'dyt.from':'Expéditeur',
  'dyt.stOk':'Confirmée', 'dyt.stWait':'En cours', 'dyt.stKo':'Refusée', 'dyt.muscat':'(UTC+4)' });
Object.assign(TR.en, { 'dyt.remember':'Remember me', 'dyt.terms':'I accept the Terms of use and the Privacy policy.', 'dyt.termsErr':'Accept the terms to continue.',
  'dyt.type':'Type', 'dyt.ref':'Reference', 'dyt.paid':'Amount paid', 'dyt.date':'Date', 'dyt.pdf':'Download PDF', 'dyt.share':'Share', 'dyt.to':'Recipient', 'dyt.from':'Sender',
  'dyt.stOk':'Confirmed', 'dyt.stWait':'In progress', 'dyt.stKo':'Declined', 'dyt.muscat':'(UTC+4)' });
Object.assign(TR.ar, { 'dyt.remember':'تذكّرني', 'dyt.terms':'أوافق على شروط الاستخدام وسياسة الخصوصية.', 'dyt.termsErr':'وافق على الشروط للمتابعة.',
  'dyt.type':'نوع العملية', 'dyt.ref':'المرجع', 'dyt.paid':'المبلغ المدفوع', 'dyt.date':'التاريخ', 'dyt.pdf':'تنزيل PDF', 'dyt.share':'مشاركة', 'dyt.to':'المستلم', 'dyt.from':'المرسل',
  'dyt.stOk':'مؤكَّدة', 'dyt.stWait':'قيد المعالجة', 'dyt.stKo':'مرفوضة', 'dyt.muscat':'(توقيت مسقط)' });

/* « Rester connecté » : the choice is kept; unchecked, the session ends when the browser is closed (see the script at the top of index.src.html) */
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('#au-submit'); if (!b) return;
  const r = document.getElementById('au-remember');
  try { localStorage.setItem('dyt_remember', r && !r.checked ? '0' : '1'); sessionStorage.setItem('dyt_alive', '1'); } catch (er) {}
}, true);

/* 18.1.0 — fidélité à la maquette (owner, 28/11 : « exactement comme dans la maquette ») */
/* 1. the board's own icon drawings (24 px grid, outline): tabs, the four actions, the bell, the share / file / copy glyphs */
if (typeof IC !== 'undefined') Object.assign(IC, {
  home:'<path d="M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10"/>',
  chart:'<path d="M3 20h18M6 16l4-5 3 3 5-7"/>',
  swap:'<path d="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4"/>',
  wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.2"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  receive:'<path d="M12 4v13M6 11l6 6 6-6M5 20h14"/>',
  withdraw:'<path d="M12 20V7M6 13l6-6 6 6M5 4h14"/>',
  send:'<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z"/>',
  bell:'<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2zM10 21h4"/>',
  share:'<path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>'
});
/* 2. the glossary's coin names (Arabic: بيتكوين / إيثريوم / تيثر) */
Object.assign(TR.ar, { 'dyt.coin.BTC':'بيتكوين', 'dyt.coin.ETH':'إيثريوم', 'dyt.coin.USDT':'تيثر' });
/* 3. the guide (§3) : Western digits (0-9) everywhere, Arabic included — every date / number formatted with an Arabic locale gets « -u-nu-latn » */
(function(){
  const DTF0 = Intl.DateTimeFormat;
  const add = s => /^ar\b/i.test(s) && !/-nu-/i.test(s) ? s + (/-u-/i.test(s) ? '-nu-latn' : '-u-nu-latn') : s;
  const fix = l => {
    if (Array.isArray(l)) return l.map(fix);
    if (l == null) { try { const d = new DTF0().resolvedOptions().locale; return /^ar\b/i.test(d) ? add(d) : l; } catch (e) { return l; } }
    return add(String(l));
  };
  const wrap = (C) => { const W = function(l, o){ return new C(fix(l), o); }; W.prototype = C.prototype; W.supportedLocalesOf = C.supportedLocalesOf; return W; };
  try { Intl.DateTimeFormat = wrap(Intl.DateTimeFormat); Intl.NumberFormat = wrap(Intl.NumberFormat); } catch (e) {}
  ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'].forEach(m => { const o = Date.prototype[m]; Date.prototype[m] = function(l, op){ return o.call(this, fix(l), op); }; });
  const n = Number.prototype.toLocaleString; Number.prototype.toLocaleString = function(l, op){ return n.call(this, fix(l), op); };
})();
/* 4. the terms sentence with its two underlined parts, as on the board (03). The legal pages are not published yet: the parts are underlined text, not links. */
Object.assign(TR.fr, { 'dyt.termsA':'J’accepte les ', 'dyt.termsT':'conditions d’utilisation', 'dyt.termsB':' et la ', 'dyt.termsP':'politique de confidentialité', 'dyt.termsC':'.' });
Object.assign(TR.en, { 'dyt.termsA':'I accept the ', 'dyt.termsT':'Terms of use', 'dyt.termsB':' and the ', 'dyt.termsP':'Privacy policy', 'dyt.termsC':'.' });
Object.assign(TR.ar, { 'dyt.termsA':'أوافق على ', 'dyt.termsT':'شروط الاستخدام', 'dyt.termsB':' و', 'dyt.termsP':'سياسة الخصوصية', 'dyt.termsC':'.' });
function dytTerms(){ return escapeHtml(t('dyt.termsA')) + '<u>' + escapeHtml(t('dyt.termsT')) + '</u>' + escapeHtml(t('dyt.termsB')) + '<u>' + escapeHtml(t('dyt.termsP')) + '</u>' + escapeHtml(t('dyt.termsC')); }
/* 5. (owner, 28/11) the cryptos keep their real, official logos — only the size follows the board (36 px in the list, 26 px in the swap pills) */
function dytCoin(sym, size){ return omxLogo(sym, size); }
const DYT_HOME_ASSETS = ['BTC', 'ETH', 'USDT', 'XRP'];
/* 6. the receipt model (18.2.0) */
Object.assign(TR.fr, { 'rc2.debited':'Montant débité', 'rc2.credited':'Montant reçu', 'rc2.print':'Imprimer / enregistrer', 'rc2.copy':'Copier la référence' });
Object.assign(TR.en, { 'rc2.debited':'Amount debited', 'rc2.credited':'Amount received', 'rc2.print':'Print / save', 'rc2.copy':'Copy reference' });
Object.assign(TR.ar, { 'rc2.debited':'المبلغ المخصوم', 'rc2.credited':'المبلغ المستلم', 'rc2.print':'طباعة / حفظ', 'rc2.copy':'نسخ المرجع' });
/* 7. « Voir mon reçu » (e-mail of the model): APP_URL/#/receipt/<reference> opens that operation's receipt once the person is signed in
   and their operations are loaded (the reference is kept for the session, so signing in first still lands on the receipt) */
(function(){
  const K = 'dyt_open_receipt';
  try { const m = /^#\/receipt\/([A-Za-z0-9._-]{4,60})/.exec(location.hash); if (m) sessionStorage.setItem(K, decodeURIComponent(m[1])); } catch (e) {}
  let tries = 0;
  const tick = () => {
    let ref = null; try { ref = sessionStorage.getItem(K); } catch (e) {}
    if (!ref || ++tries > 600) return;
    const list = (typeof Runtime !== 'undefined' && Array.isArray(Runtime.transactions)) ? Runtime.transactions : null;
    const ready = list && list.length && typeof R !== 'undefined' && R.current && R.current() && !/^(login|signup|reset)$/.test(R.current());
    if (ready) {
      const norm = v => (typeof dispId === 'function' ? dispId(String(v || '')) : String(v || '')).toUpperCase();
      const tx = list.find(x => norm(x.reference) === norm(ref) || String(x.id) === ref);
      try { sessionStorage.removeItem(K); } catch (e) {}
      if (tx && typeof openTxReceipt === 'function') openTxReceipt(tx.id); else R.go('history', { force: true });
      return;
    }
    setTimeout(tick, 1000);
  };
  setTimeout(tick, 1500);
})();
