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
