'use strict';

/* 17.7.0 — texts of the Amvora mobile mockup (owner's guide, §4 glossary). Arabic is copied as written in the glossary, never machine-translated. */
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
  'dyt.type':'Type', 'dyt.ref':'Référence', 'dyt.paid':'Montant payé', 'dyt.date':'Date', 'dyt.pdf':'Télécharger le PDF', 'dyt.share':'Partager', 'dyt.number':'Numéro', 'dyt.to':'Destinataire', 'dyt.from':'Expéditeur',
  'dyt.stOk':'Confirmée', 'dyt.stWait':'En cours', 'dyt.stKo':'Refusée', 'dyt.muscat':'(UTC+4)' });
Object.assign(TR.en, { 'dyt.remember':'Remember me', 'dyt.terms':'I accept the Terms of use and the Privacy policy.', 'dyt.termsErr':'Accept the terms to continue.',
  'dyt.type':'Type', 'dyt.ref':'Reference', 'dyt.paid':'Amount paid', 'dyt.date':'Date', 'dyt.pdf':'Download PDF', 'dyt.share':'Share', 'dyt.number':'Number', 'dyt.to':'Recipient', 'dyt.from':'Sender',
  'dyt.stOk':'Confirmed', 'dyt.stWait':'In progress', 'dyt.stKo':'Declined', 'dyt.muscat':'(UTC+4)' });
Object.assign(TR.ar, { 'dyt.remember':'تذكّرني', 'dyt.terms':'أوافق على شروط الاستخدام وسياسة الخصوصية.', 'dyt.termsErr':'وافق على الشروط للمتابعة.',
  'dyt.type':'نوع العملية', 'dyt.ref':'المرجع', 'dyt.paid':'المبلغ المدفوع', 'dyt.date':'التاريخ', 'dyt.pdf':'تنزيل PDF', 'dyt.share':'مشاركة', 'dyt.number':'الرقم', 'dyt.to':'المستلم', 'dyt.from':'المرسل',
  'dyt.stOk':'تم التأكيد', 'dyt.stWait':'قيد المعالجة', 'dyt.stKo':'مرفوضة', 'dyt.muscat':'(توقيت مسقط)' });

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
  /* 20.1.1.65 — vitesse : le navigateur refaisait un formateur complet à CHAQUE date ou montant (0,1 à 0,4 ms pièce, des centaines par liste).
     Un formateur par langue + options est gardé et réutilisé ; le texte produit est le même. Date sans jour ni heure demandés : fonction d'origine. */
  const memo = new Map(), get = (C, l, op) => { const L = fix(l), k = C.name + '|' + L + '|' + (op ? JSON.stringify(op) : ''); let f = memo.get(k); if (!f) { if (memo.size > 200) memo.clear(); f = new C(L, op); memo.set(k, f); } return f; };
  const DATE = ['weekday', 'year', 'month', 'day'], TIME = ['hour', 'minute', 'second'], DTF = Intl.DateTimeFormat.prototype.constructor, NF = Intl.NumberFormat.prototype.constructor;
  [['toLocaleString', DATE.concat(TIME)], ['toLocaleDateString', DATE], ['toLocaleTimeString', TIME]].forEach(([m, need]) => { const o = Date.prototype[m];
    Date.prototype[m] = function(l, op){ return op && !isNaN(this) && need.some(k => op[k] !== undefined) ? get(DTF, l, op).format(this) : o.call(this, fix(l), op); }; });
  Number.prototype.toLocaleString = function(l, op){ return get(NF, l, op).format(this); };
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
      if (tx && typeof openTxReceipt === 'function') openTxReceipt(tx.id); else if (typeof ReceiptView !== 'undefined') ReceiptView.openRef(ref); else R.go('history', { force: true });
      return;
    }
    setTimeout(tick, 1000);
  };
  setTimeout(tick, 1500);
})();

/* 19.1.0 — the board's own wording (dyt-maquette/index.html, object T), copied as is: key « mq.<name> » in each language */
Object.assign(TR.fr, {"mq.signup":"Créer un compte","mq.login":"Se connecter","mq.eyebrow":"Ton compte en quelques minutes","mq.title":"Ton wallet crypto, <em>simple et sûr.</em>","mq.lead":"Dépose, échange et suis tes cryptos au même endroit. Chaque opération est vérifiée avant d’être créditée.","mq.live":"Prix en direct","mq.swapDone":"Échange confirmé","mq.fee":"Frais d’échange","mq.st1":"frais d’échange","mq.st2":"langues","mq.st3":"marchés en direct","mq.loginTitle":"Bon retour","mq.loginSub":"Connecte-toi pour suivre ton portefeuille.","mq.email":"Adresse e-mail","mq.password":"Mot de passe","mq.remember":"Rester connecté","mq.forgot":"Mot de passe oublié ?","mq.or":"ou","mq.noAccount":"Pas encore de compte ?","mq.signupLink":"Créer un compte","mq.secure":"Connexion chiffrée · double authentification disponible","mq.step":"Étape 1 sur 3","mq.signupTitle":"Créer un compte","mq.signupSub":"Cela ne prend qu’une minute.","mq.first":"Prénom","mq.last":"Nom","mq.pwHint":"8 caractères minimum, avec un chiffre et un symbole.","mq.terms":"J’accepte les <a>conditions d’utilisation</a> et la <a>politique de confidentialité</a>.","mq.continue":"Continuer","mq.noPhone":"Aucun numéro de téléphone demandé","mq.hello":"Bonjour,","mq.total":"Solde total","mq.today":"aujourd’hui","mq.deposit":"Déposer","mq.withdraw":"Retirer","mq.send":"Envoyer","mq.swap":"Échanger","mq.myAssets":"Mes actifs","mq.seeAll":"Tout voir","mq.btc":"Bitcoin","mq.eth":"Ethereum","mq.usdt":"Tether","mq.tHome":"Accueil","mq.tMarkets":"Marchés","mq.tAssets":"Actifs","mq.tAccount":"Compte","mq.pay":"Vous payez","mq.avail":"Disponible :","mq.max":"Max","mq.receive":"Vous recevez","mq.fixed":"Prix garanti pendant 30 secondes","mq.rate":"Taux","mq.fees":"Frais","mq.min":"Minimum","mq.review":"Vérifier l’échange","mq.receipt":"Reçu d’opération","mq.confirmed":"Confirmée","mq.swapLine":"Échange USDT → BTC","mq.type":"Type","mq.typeVal":"Échange","mq.ref":"Référence","mq.paid":"Montant payé","mq.date":"Date","mq.dateVal":"28 nov. 2026, 14:30 (UTC+4)","mq.pdf":"Télécharger le PDF","mq.share":"Partager","mq.specimen":"Spécimen · données fictives"});
Object.assign(TR.en, {"mq.signup":"Create account","mq.login":"Sign in","mq.eyebrow":"Your account in minutes","mq.title":"Your crypto wallet, <em>simple and safe.</em>","mq.lead":"Deposit, swap and track your crypto in one place. Every operation is checked before it is credited.","mq.live":"Live prices","mq.swapDone":"Swap confirmed","mq.fee":"Swap fees","mq.st1":"swap fees","mq.st2":"languages","mq.st3":"live markets","mq.loginTitle":"Welcome back","mq.loginSub":"Sign in to follow your wallet.","mq.email":"Email address","mq.password":"Password","mq.remember":"Remember me","mq.forgot":"Forgot password?","mq.or":"or","mq.noAccount":"No account yet?","mq.signupLink":"Create one","mq.secure":"Encrypted connection · two-step verification available","mq.step":"Step 1 of 3","mq.signupTitle":"Create your account","mq.signupSub":"It only takes a minute.","mq.first":"First name","mq.last":"Last name","mq.pwHint":"At least 8 characters, with a number and a symbol.","mq.terms":"I accept the <a>Terms of use</a> and the <a>Privacy policy</a>.","mq.continue":"Continue","mq.noPhone":"No phone number required","mq.hello":"Hello,","mq.total":"Total balance","mq.today":"today","mq.deposit":"Deposit","mq.withdraw":"Withdraw","mq.send":"Send","mq.swap":"Swap","mq.myAssets":"My assets","mq.seeAll":"See all","mq.btc":"Bitcoin","mq.eth":"Ethereum","mq.usdt":"Tether","mq.tHome":"Home","mq.tMarkets":"Markets","mq.tAssets":"Assets","mq.tAccount":"Account","mq.pay":"You pay","mq.avail":"Available:","mq.max":"Max","mq.receive":"You receive","mq.fixed":"Price locked for 30 seconds","mq.rate":"Rate","mq.fees":"Fees","mq.min":"Minimum","mq.review":"Review swap","mq.receipt":"Transaction receipt","mq.confirmed":"Confirmed","mq.swapLine":"Swap USDT → BTC","mq.type":"Type","mq.typeVal":"Swap","mq.ref":"Reference","mq.paid":"Amount paid","mq.date":"Date","mq.dateVal":"28 Nov 2026, 14:30 (UTC+4)","mq.pdf":"Download PDF","mq.share":"Share","mq.specimen":"Specimen · sample data"});
Object.assign(TR.ar, {"mq.signup":"إنشاء حساب","mq.login":"تسجيل الدخول","mq.eyebrow":"حسابك جاهز في دقائق","mq.title":"محفظتك للعملات الرقمية، <em>بسيطة وآمنة.</em>","mq.lead":"أودِع عملاتك الرقمية وبادِلها وتابِعها في مكان واحد. نتحقّق من كل عملية قبل إضافتها إلى رصيدك.","mq.live":"أسعار مباشرة","mq.swapDone":"تمّت المبادلة","mq.fee":"رسوم المبادلة","mq.st1":"رسوم المبادلة","mq.st2":"لغات","mq.st3":"أسواق مباشرة","mq.loginTitle":"مرحبًا بعودتك","mq.loginSub":"سجّل الدخول لمتابعة محفظتك.","mq.email":"البريد الإلكتروني","mq.password":"كلمة المرور","mq.remember":"تذكّرني","mq.forgot":"نسيت كلمة المرور؟","mq.or":"أو","mq.noAccount":"ليس لديك حساب؟","mq.signupLink":"أنشئ حسابًا","mq.secure":"اتصال مشفّر · التحقق بخطوتين متاح","mq.step":"الخطوة 1 من 3","mq.signupTitle":"إنشاء حساب جديد","mq.signupSub":"لا يستغرق الأمر سوى دقيقة واحدة.","mq.first":"الاسم الأول","mq.last":"اسم العائلة","mq.pwHint":"8 أحرف على الأقل، مع رقم ورمز.","mq.terms":"أوافق على <a>شروط الاستخدام</a> و<a>سياسة الخصوصية</a>.","mq.continue":"متابعة","mq.noPhone":"لا حاجة إلى رقم هاتف","mq.hello":"مرحبًا،","mq.total":"الرصيد الإجمالي","mq.today":"اليوم","mq.deposit":"إيداع","mq.withdraw":"سحب","mq.send":"إرسال","mq.swap":"مبادلة","mq.myAssets":"أصولي","mq.seeAll":"عرض الكل","mq.btc":"بيتكوين","mq.eth":"إيثريوم","mq.usdt":"تيثر","mq.tHome":"الرئيسية","mq.tMarkets":"الأسواق","mq.tAssets":"الأصول","mq.tAccount":"الحساب","mq.pay":"تدفع","mq.avail":"المتاح:","mq.max":"الحد الأقصى","mq.receive":"تستلم","mq.fixed":"السعر ثابت لمدة 30 ثانية","mq.rate":"سعر الصرف","mq.fees":"الرسوم","mq.min":"الحد الأدنى","mq.review":"مراجعة المبادلة","mq.receipt":"إيصال العملية","mq.confirmed":"تم التأكيد","mq.swapLine":"مبادلة من USDT إلى BTC","mq.type":"نوع العملية","mq.typeVal":"مبادلة","mq.ref":"المرجع","mq.paid":"المبلغ المدفوع","mq.date":"التاريخ","mq.dateVal":"28 نوفمبر 2026، 14:30 (توقيت مسقط)","mq.pdf":"تنزيل PDF","mq.share":"مشاركة","mq.specimen":"نموذج توضيحي · بيانات غير حقيقية"});
/* the board's icons (its own <symbol> drawings, 24 px grid, 2 px stroke): mqI('back', 'flip') */
const MQ_ICONS = {
  trend:'<path d="m3 17 6-6 4 4 8-8m-5 0h5v5"/>',
  down:'<path d="M12 4v13M6 11l6 6 6-6M5 20h14"/>', up:'<path d="M12 20V7M6 13l6-6 6 6M5 4h14"/>', send:'<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z"/>',
  swap:'<path d="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4"/>', home:'<path d="M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10"/>', chart:'<path d="M3 20h18M6 16l4-5 3 3 5-7"/>',
  wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.2"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  bell:'<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2zM10 21h4"/>', eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  back:'<path d="M15 5l-7 7 7 7"/>', check:'<path d="M5 12.5 10 17l9-10"/>', lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', plus:'<path d="M12 5v14M5 12h14"/>', login:'<path d="M15 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  shield:'<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3z"/><path d="m9 12 2 2 4-4"/>', share:'<path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6"/>',
  file:'<path d="M14 3H6v18h12V7l-4-4zM14 3v4h4M9 13h6M9 17h6"/>', chev:'<path d="m6 9 6 6 6-6"/>', copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>', clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
function mqI(name, cls, style){ return '<svg class="mq-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"' + (style ? ' style="' + style + '"' : '') + '>' + (MQ_ICONS[name] || '') + '</svg>'; }
const mqT = k => t('mq.' + k);
const MQ_WAVES = '<img class="mq-waves" src="assets/brand/dyt-vagues.svg" alt="" aria-hidden="true">';
/* board links drawn as text (span role=button): Enter and Space click them, like a button */
document.addEventListener('keydown', e => {
  const el = e.target; if (!el || !el.matches || !el.matches('.mq [role="button"]')) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
});
/* the board's balance « $4,560<small>.68</small> » and coin (official logo, dark-theme file: the owner's only exception to the board) */
function mqBal(txt){ const m = /^(.*?)(\.\d+)$/.exec(String(txt)); return m ? escapeHtml(m[1]) + '<small>' + escapeHtml(m[2]) + '</small>' : escapeHtml(txt); }
function mqCoin(sym, size){
  const S = escapeHtml(String(sym).toUpperCase()), z = size || 36;
  const kit = typeof OMX_KIT_LOGOS !== 'undefined' && OMX_KIT_LOGOS.indexOf(S) !== -1;
  const im = (cls, src) => '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + src + '" alt="" width="' + z + '" height="' + z + '" decoding="async">';
  /* 20.1.0 (white theme): both files of the kit are drawn, the one for the current theme is shown (dyt-ios26.css) */
  const inner = kit ? im('mq-kl-d', 'assets/crypto/kit/dark/' + S + '.svg') + im('mq-kl-l', 'assets/crypto/kit/light/' + S + '.svg') : im('', 'assets/crypto/tokens/' + S + '.svg');
  return '<span class="mq-coin mq-coin-logo"' + (z !== 36 ? ' style="width:' + z + 'px!important;height:' + z + 'px!important"' : '') + '>' + inner + '</span>';
}
/* the board's quantities: « 810.00 USDT », « 0.004194 BTC » (at least two decimals) */
function mqQty(v, sym){
  const n = Number(v); if (!isFinite(n)) return '—';
  const a = typeof omxAsset === 'function' ? omxAsset(sym) : null, dp = a ? Math.min(a.dp, n >= 1000 ? 2 : n >= 1 ? 4 : 8) : 6;
  return n.toLocaleString('en-US', { minimumFractionDigits: Math.min(2, dp), maximumFractionDigits: Math.max(2, dp) }) + ' ' + String(sym || '').toUpperCase();
}
/* board screen 06: « 28 nov. 2026, 14:30 (UTC+4) » / « 28 نوفمبر 2026، 14:30 (توقيت مسقط) » — always Muscat time */
function mqWhen(ts){
  try { const d = new Date(ts); if (isNaN(d.getTime())) return '';
    const loc = LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB';
    const day = d.toLocaleDateString(loc, { timeZone: 'Asia/Muscat', day: 'numeric', month: LANG === 'ar' ? 'long' : 'short', year: 'numeric' });
    const hm = d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Muscat', hour: '2-digit', minute: '2-digit', hour12: false });
    return day + (LANG === 'ar' ? '، ' : ', ') + hm + ' ' + t('dyt.muscat');
  } catch(e){ return ''; }
}
/* board screen 06 « Taux » : the price of the coin in the stablecoin (« 59,598.22 USDT »), from the amounts the server fixed */
function mqRate(sw){
  const fa = String(sw.from_asset || '').toUpperCase(), ta = String(sw.to_asset || '').toUpperCase(), fA = Number(sw.from_amount), tA = Number(sw.to_amount);
  const px = Number(sw.price) > 0 ? Number(sw.price) : fA > 0 && tA > 0 ? tA / fA : 0;      /* the quoted price: 1 from = price to */
  if (!(px > 0)) return '';
  const ST = /^(USDT|USDC|DAI|FDUSD|TUSD)$/;
  if (ST.test(fa) && !ST.test(ta)) return mqQty(1 / px, fa);
  if (ST.test(ta) && !ST.test(fa)) return mqQty(px, ta);
  return '1 ' + fa + ' = ' + mqQty(px, ta);
}
Object.assign(TR.fr, { 'mq.swapLineX':'Échange {a} → {b}' });
Object.assign(TR.en, { 'mq.swapLineX':'Swap {a} → {b}' });
Object.assign(TR.ar, { 'mq.swapLineX':'مبادلة من {a} إلى {b}' });
/* board fields: the text box is one line tall (as the board's text), the whole 52 px field stays the tap target */
document.addEventListener('pointerdown', e => {
  const t0 = e.target, f = t0 && t0.closest && t0.closest('.mq .mq-field'); if (!f || t0.closest('input,button,a,[role="button"]')) return;
  const i = f.querySelector('input'); if (!i || i.disabled) return;
  e.preventDefault(); i.focus({ preventScroll: true });
  try { const n = i.value.length; i.setSelectionRange(n, n); } catch(err){ /* e-mail fields have no selection API */ }
});
