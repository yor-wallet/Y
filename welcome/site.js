/* Amvora — vitrine (/welcome), 20.1.1.59.
   Langues fr / en / ar (de droite à gauche) : la page est écrite en anglais (langue par défaut d'un nouveau visiteur, 18.0.0), le français et l'arabe sont des dictionnaires.
   Cours en direct : API publique de Binance, jamais inventés (s'ils ne peuvent pas être lus, la page le dit et le cours du héros disparaît).
   Installation : Android = l'APK signé (téléchargement direct) ; iPhone = Safari, « Sur l'écran d'accueil » ; ordinateur = le vrai bouton du navigateur,
   montré seulement quand le navigateur le propose (beforeinstallprompt). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* anglais : le texte de la page (lu une fois) + les textes qui ne vivent que dans ce script */
  const EN = {
    'title':'Amvora — Simple and safe crypto wallet',
    'mk.live':'Live · updated at {t}','mk.off':'Prices unavailable right now','mk.stale':'Last price read at {t}',
    'live.now':'Live','live.stale':'Last price','mb':'MB',
    'menu':'Menu','lang':'Language','facts':'Amvora in brief','screens':'Screens','device':'Device',
    'alt.hero':'A woman smiles at her phone by a window in Muscat','alt.shot':'The Amvora app on a phone',
    'alt.bills':'A man pours coffee in a majlis, his phone in hand','alt.home':'A man on the phone in a street of Muscat',
    'alt.markets':'A woman checks her phone in a café'
  };
  $$('[data-i]').forEach(el => { const k = el.getAttribute('data-i'); if (!(k in EN)) EN[k] = el.hasAttribute('data-html') ? el.innerHTML : el.textContent; });

  const FR = {
    'title':'Amvora — Portefeuille crypto simple et sûr','skip':'Aller au contenu',
    'nav.services':'Services','nav.markets':'Marchés','nav.install':'Installer','nav.help':'Aide','nav.faq':'Questions','nav.support':'Assistance',
    'cta.login':'Se connecter','cta.signup':'Créer un compte','cta.install':'Installer l’application','cta.discover':'Découvrir les services',
    'hero.eyebrow':'Votre compte en quelques minutes','hero.title':'Un portefeuille privé, <em>sécurisé.</em>','pv.title':'Votre confidentialité d’abord','pv.lead':'Votre nom reste caché aux autres membres, un lien de portefeuille partagé ne montre aucune identité, et vos pièces restent dans un dossier privé.',
    'hero.lead':'Discrétion et sécurité pour vos cryptos : votre nom reste caché, chaque opération est vérifiée.','hero.skip':'Passer l’intro','live.now':'En direct','live.stale':'Dernier cours','mb':'Mo',
    'menu':'Menu','lang':'Langue','facts':'Amvora en bref','screens':'Écrans','device':'Appareil',
    'fx.1.t':'Arabe, français, anglais','fx.1.p':'L’application et ses e-mails dans votre langue',
    'fx.2.t':'Cours en direct, 24 h/24','fx.2.p':'Données publiques des marchés, en temps réel',
    'fx.3.t':'Vérifié avant d’être crédité','fx.3.p':'« En cours » jusqu’à la vraie confirmation',
    'fx.4.t':'Un code à 6 chiffres','fx.4.p':'Demandé pour les opérations sensibles',
    'sv.title':'Ce que vous pouvez faire avec Amvora','sv.lead':'Chaque service ci-dessous existe dans l’application aujourd’hui.',
    'st.bills.t':'Payez vos factures','st.bills.p':'Ooredoo, Omantel et Awasr, directement depuis votre solde en rials. Vous suivez chaque paiement jusqu’à sa confirmation.','st.bills.a':'Payer une facture, pas à pas',
    'st.mm.t':'Envoyez vers le mobile money','st.mm.p':'Orange Money et Wave en Côte d’Ivoire, au Sénégal et au Mali, OPay, Kuda et d’autres au Nigeria, Zelle aux États-Unis.','st.mm.a':'Envoyer du mobile money, pas à pas',
    'st.cr.t':'Suivez vos cryptos en direct','st.cr.p':'Bitcoin, Ethereum, USDT et d’autres : votre propre adresse de dépôt, des cours en direct, le Spot et des échanges à un prix fixé par notre serveur.','st.cr.a':'Déposer et échanger, pas à pas',
    'sv.pay.t':'Tous les services de paiement','sv.pay.p':'Choisissez le service, saisissez le numéro et le montant, puis vérifiez le récapitulatif. La demande affiche « En cours », puis « Confirmé » ou « Refusé » ; le montant est mis de côté en attendant et revient si elle est refusée.',
    'sv.pay.bill':'Facture','sv.pay.mm':'Mobile money','sv.pay.k':'Les noms et logos appartiennent à leurs propriétaires et servent uniquement à nommer le service.',
    'mk.title':'Les marchés, en direct','mk.loading':'Chargement des cours…','mk.live':'En direct · mis à jour à {t}','mk.off':'Cours indisponibles pour le moment','mk.stale':'Dernier cours relevé à {t}',
    'mk.note':'Cours publics en direct (paires contre USDT), actualisés toutes les 15 secondes. Les cryptomonnaies sont volatiles : leur valeur peut baisser comme monter.',
    'sh.title':'Pensée pour le téléphone','sh.lead':'Votre solde, vos services et vos cryptos au même endroit, avec l’état de chaque opération toujours visible.',
    'tab.home':'Accueil','tab.markets':'Marchés','tab.spot':'Spot','tab.swap':'Échange',
    'in.title':'Installer Amvora','in.lead':'Sur Android, iPhone ou ordinateur. Choisissez votre appareil.','in.android':'Android','in.ios':'iPhone','in.pc':'Ordinateur',
    'in.a.name':'Amvora pour Android','in.a.ver':'Version','in.a.min':'Android 8.0 ou plus récent','in.a.btn':'Télécharger l’APK',
    'in.a.s1':'Touchez « Télécharger l’APK », puis ouvrez le fichier une fois téléchargé.',
    'in.a.s2':'Si Android le demande, autorisez votre navigateur à installer des applications (Paramètres › Installer des applis inconnues), puis revenez.',
    'in.a.s3':'Touchez Installer, ouvrez Amvora et connectez-vous avec votre compte.',
    'in.a.inside':'Dans l’application Android : portefeuille crypto, marchés, Spot, échanges, dépôts et retraits. Les factures et le mobile money sont dans l’application web.',
    'in.a.web':'Vous préférez l’application web, avec les factures et le mobile money ?','in.web.btn':'Installer l’application web',
    'in.a.check':'Vérifier le fichier','in.a.fp':'Empreinte SHA-256 du certificat de signature :','in.a.cmd':'Pour la comparer, sur un ordinateur avec le SDK Android :',
    'in.i.p':'Sur iPhone et iPad, Amvora s’installe depuis Safari, sans App Store.','in.i.s1':'Ouvrez l’application dans Safari avec le bouton ci-dessous.',
    'in.i.s2':'Touchez Partager','in.i.s2b':'en bas de l’écran.','in.i.s3':'Choisissez « Sur l’écran d’accueil »','in.i.s3b':', puis « Ajouter ».',
    'in.open':'Ouvrir l’application','in.i.note':'Amvora s’ouvre ensuite en plein écran depuis votre écran d’accueil, comme une application.',
    'in.c.p':'Installez-la depuis Chrome ou Edge : Amvora s’ouvre dans sa propre fenêtre.','in.c.btn':'Installer Amvora',
    'in.c.s1':'Ouvrez l’application dans Chrome ou Edge.','in.c.s2':'Cliquez sur l’icône d’installation au bout de la barre d’adresse, ou ouvrez le menu et choisissez « Installer Amvora ».',
    'in.c.s3':'Sur Mac avec Safari : Fichier › Ajouter au Dock.','in.done':'Amvora est installée sur cet appareil.',
    'in.qr.t':'Continuer sur votre téléphone','in.qr.p':'Scannez ce code avec l’appareil photo de votre téléphone pour y ouvrir cette page.',
    'sc.title':'Votre argent n’est crédité qu’une fois vérifié','sc.lead':'Nous préférons une opération « en cours » honnête à une fausse confirmation.',
    'k1.t':'Vérification avant crédit','k1.p':'Envois, échanges et retraits restent « en cours » jusqu’à leur vérification ; un seul crédit, un seul e-mail de confirmation.',
    'k2.t':'Un code au-delà de 500 USD','k2.p':'Au-delà de 500 USD (ou leur équivalent), et pour chaque envoi ou retrait de crypto, votre code à 6 chiffres est vérifié par notre serveur.',
    'k3.t':'Prix fixés côté serveur','k3.p':'Le prix d’un échange vient du marché en direct et est fixé par notre serveur, jamais par l’appareil.',
    'k4.t':'Adresses réelles uniquement','k4.p':'Une adresse de dépôt n’est jamais inventée : si le serveur n’en a pas, l’application le dit clairement.',
    'k5.t':'Chaque compte ne voit que ses données','k5.p':'Les règles d’accès de la base de données limitent chaque compte à ses propres informations.',
    'k7.t':'Vérification en deux étapes','k7.p':'Facultative : un code d’application d’authentification à chaque connexion, vérifié par le serveur, sans numéro de téléphone.',
    'gd.title':'Guides pas à pas','gd.lead':'De courts guides avec des captures, pour chaque partie de l’application.','gd.all':'Tous les guides',
    'gd.1.t':'Bien démarrer','gd.1.p':'Créer votre compte et le protéger.','gd.2.t':'Installer l’application','gd.2.p':'Android, iPhone ou ordinateur.',
    'gd.3.t':'Déposer des cryptos','gd.3.p':'Votre adresse, son QR code et le bon réseau.','gd.4.t':'Payer une facture','gd.4.p':'Ooredoo, Omantel et Awasr.',
    'gd.5.t':'Échanger','gd.5.p':'Un prix fixé pour 30 secondes.','gd.6.t':'Sécurité','gd.6.p':'Votre code à 6 chiffres et la vérification en deux étapes.',
    'fq.title':'Questions fréquentes',
    'q1':'Comment créer un compte ?','a1':'Touchez « Créer un compte », indiquez votre prénom, votre nom, votre e-mail et un mot de passe d’au moins 8 caractères, puis ouvrez le lien de confirmation envoyé par e-mail.',
    'q2':'Quelles cryptomonnaies puis-je utiliser ?','a2':'Dépôts en Bitcoin, Ethereum, USDT et XRP. Échanges et marchés : BTC, ETH, USDT, USDC, BNB, SOL, XRP et LTC.',
    'q3':'Y a-t-il des frais ?','a3':'Les échanges sont sans frais. Pour un retrait, les frais éventuels (par exemple les frais de réseau) sont affichés avant que vous confirmiez.',
    'q4':'Pourquoi mon opération est-elle « en cours » ?','a4':'Chaque opération est vérifiée avant d’être créditée. Elle passe ensuite à « Confirmé », et vous recevez un e-mail dans votre langue.',
    'q5':'Existe-t-il une application Android ?','a5':'Oui : téléchargez-la depuis cette page, dans « Installer Amvora ». Elle contient le portefeuille crypto, les marchés, le Spot, les échanges, les dépôts et les retraits. Les factures et le mobile money restent dans l’application web, qui s’installe aussi sur iPhone et sur ordinateur.',
    'q6':'J’ai oublié mon mot de passe.','a6':'Sur l’écran de connexion, touchez « Mot de passe oublié » et indiquez votre e-mail : vous recevez un lien pour en choisir un nouveau.',
    'q7':'Quelles langues sont disponibles ?','a7':'Arabe, anglais et français, y compris pour les e-mails ; l’arabe s’affiche de droite à gauche.',
    'q8':'Puis-je explorer sans créer de compte ?','a8':'Oui : ce site présente les services, les guides et les cours en direct sans inscription. Un compte n’est nécessaire que pour utiliser votre portefeuille.',
    'q9':'Je ne reconnais pas une activité sur mon compte.','a9':'Changez votre mot de passe, puis contactez immédiatement le support par e-mail.',
    'q10':'Comment contacter le support ?','a10':'Par e-mail à yordigitalefinance@gmail.com, ou depuis l’écran Aide de l’application.',
    'su.title':'Une question ? Écrivez-nous.','su.p':'Le support répond par e-mail. Les guides répondent aux questions les plus courantes.','su.btn':'Écrire au support',
    'fn.title':'Prêt à commencer ?','fn.p':'Créez votre compte en quelques minutes.',
    'ftr.p':'Confidentialité et sécurité, en arabe, français et anglais.','ftr.contact':'Nous contacter','ftr.privacy':'Confidentialité','ftr.terms':'Conditions','ftr.explorer':'Explorateur Tartaros',
    'ftr.risk':'Les cryptomonnaies sont des actifs volatils : leur valeur peut baisser. N’investissez que ce que vous pouvez vous permettre de perdre. Cours affichés : API publique de Binance.',
    'alt.hero':'Une femme sourit en regardant son téléphone près d’une fenêtre, à Mascate','alt.shot':'L’application Amvora sur un téléphone',
    'alt.bills':'Un homme sert le café dans un majlis, son téléphone à la main','alt.home':'Un homme au téléphone dans une rue de Mascate',
    'alt.markets':'Une femme consulte son téléphone dans un café'
  };

  const AR = {
    'title':'Amvora — محفظة عملات رقمية بسيطة وآمنة','skip':'انتقل إلى المحتوى',
    'nav.services':'الخدمات','nav.markets':'الأسواق','nav.install':'التثبيت','nav.help':'المساعدة','nav.faq':'الأسئلة','nav.support':'الدعم',
    'cta.login':'تسجيل الدخول','cta.signup':'إنشاء حساب','cta.install':'ثبّت التطبيق','cta.discover':'استكشاف الخدمات',
    'hero.eyebrow':'حسابك جاهز في دقائق','hero.title':'محفظة خاصة، <em>مؤمَّنة.</em>','pv.title':'خصوصيتك أولاً','pv.lead':'اسمك مخفي عن بقية الأعضاء، ورابط المحفظة المشترك لا يُظهر أي هوية، ووثائقك تبقى في مجلد خاص.',
    'hero.lead':'الكتمان والأمان لعملاتك الرقمية: اسمك يبقى مخفياً، وكل عملية يتم التحقق منها.','hero.skip':'تخطّي المقدّمة','live.now':'مباشر','live.stale':'آخر سعر','mb':'ميغابايت',
    'menu':'القائمة','lang':'اللغة','facts':'Amvora باختصار','screens':'الشاشات','device':'الجهاز',
    'fx.1.t':'العربية والفرنسية والإنجليزية','fx.1.p':'التطبيق ورسائله البريدية بلغتك',
    'fx.2.t':'أسعار مباشرة على مدار الساعة','fx.2.p':'بيانات الأسواق العامة لحظة بلحظة',
    'fx.3.t':'تحقّق قبل الإضافة','fx.3.p':'« قيد التنفيذ » حتى التأكيد الفعلي',
    'fx.4.t':'رمز من 6 أرقام','fx.4.p':'يُطلب للعمليات الحساسة',
    'sv.title':'ما يمكنك فعله مع Amvora','sv.lead':'كل خدمة أدناه متاحة في التطبيق اليوم.',
    'st.bills.t':'ادفع فواتيرك','st.bills.p':'أوريدو وعمانتل وأوصر، مباشرةً من رصيدك بالريال. تتابع كل دفعة حتى تأكيدها.','st.bills.a':'طريقة دفع فاتورة خطوة بخطوة',
    'st.mm.t':'أرسل إلى المحافظ المتنقلة','st.mm.p':'Orange Money وWave في كوت ديفوار والسنغال ومالي، وOPay وKuda وغيرها في نيجيريا، وZelle في الولايات المتحدة.','st.mm.a':'طريقة الإرسال خطوة بخطوة',
    'st.cr.t':'تابِع عملاتك الرقمية مباشرةً','st.cr.p':'بيتكوين وإيثيريوم وUSDT وغيرها: عنوان إيداع خاص بك، وأسعار مباشرة، وسوق سبوت، وتبديل بسعر يحدّده خادمنا.','st.cr.a':'طريقة الإيداع والتبديل خطوة بخطوة',
    'sv.pay.t':'كل خدمات الدفع','sv.pay.p':'اختر الخدمة وأدخل الرقم والمبلغ، ثم راجع الملخّص. يظهر الطلب « قيد التنفيذ » ثم « مؤكَّد » أو « مرفوض »؛ ويُحجز المبلغ في الأثناء ويعود إليك إن رُفض الطلب.',
    'sv.pay.bill':'فاتورة','sv.pay.mm':'المحفظة المتنقلة','sv.pay.k':'الأسماء والشعارات ملك لأصحابها وتُستعمل للإشارة إلى الخدمة فقط.',
    'mk.title':'الأسواق مباشرة','mk.loading':'جارٍ تحميل الأسعار…','mk.live':'مباشر · آخر تحديث {t}','mk.off':'الأسعار غير متاحة حالياً','mk.stale':'آخر سعر مسجَّل عند {t}',
    'mk.note':'الأسعار العامة المباشرة (مقابل USDT)، تُحدَّث كل 15 ثانية. العملات الرقمية متقلبة: قد تنخفض قيمتها كما قد ترتفع.',
    'sh.title':'مصمَّم للهاتف','sh.lead':'رصيدك وخدماتك وعملاتك الرقمية في مكان واحد، مع حالة كل عملية أمام عينيك.',
    'tab.home':'الرئيسية','tab.markets':'الأسواق','tab.spot':'سبوت','tab.swap':'تبديل',
    'in.title':'ثبّت Amvora','in.lead':'على أندرويد أو آيفون أو الكمبيوتر. اختر جهازك.','in.android':'أندرويد','in.ios':'آيفون','in.pc':'كمبيوتر',
    'in.a.name':'Amvora لأندرويد','in.a.ver':'الإصدار','in.a.min':'أندرويد 8.0 أو أحدث','in.a.btn':'نزّل ملف APK',
    'in.a.s1':'اضغط « نزّل ملف APK »، ثم افتح الملف بعد اكتمال التنزيل.',
    'in.a.s2':'إذا طلب أندرويد ذلك، اسمح لمتصفحك بتثبيت التطبيقات (الإعدادات › تثبيت التطبيقات غير المعروفة)، ثم عُد.',
    'in.a.s3':'اضغط « تثبيت »، ثم افتح Amvora وسجّل الدخول بحسابك.',
    'in.a.inside':'في تطبيق أندرويد: محفظة العملات الرقمية والأسواق وسبوت والتبديل والإيداع والسحب. أما الفواتير والمحافظ المتنقلة ففي تطبيق الويب.',
    'in.a.web':'تفضّل تطبيق الويب، مع الفواتير والمحافظ المتنقلة؟','in.web.btn':'ثبّت تطبيق الويب',
    'in.a.check':'تحقّق من الملف','in.a.fp':'بصمة SHA-256 لشهادة التوقيع:','in.a.cmd':'لمقارنتها، على كمبيوتر مثبَّت عليه Android SDK:',
    'in.i.p':'على آيفون وآيباد، يُثبَّت Amvora من Safari، دون App Store.','in.i.s1':'افتح التطبيق في Safari بالزر أدناه.',
    'in.i.s2':'اضغط « مشاركة »','in.i.s2b':'أسفل الشاشة.','in.i.s3':'اختر « إضافة إلى الشاشة الرئيسية »','in.i.s3b':'، ثم « إضافة ».',
    'in.open':'افتح التطبيق','in.i.note':'بعدها يفتح Amvora بملء الشاشة من شاشتك الرئيسية، مثل أي تطبيق.',
    'in.c.p':'ثبّته من Chrome أو Edge: يفتح Amvora في نافذته الخاصة.','in.c.btn':'ثبّت Amvora',
    'in.c.s1':'افتح التطبيق في Chrome أو Edge.','in.c.s2':'انقر على أيقونة التثبيت في آخر شريط العنوان، أو افتح القائمة واختر « تثبيت Amvora ».',
    'in.c.s3':'على ماك مع Safari: ملف › إضافة إلى Dock.','in.done':'تم تثبيت Amvora على هذا الجهاز.',
    'in.qr.t':'تابِع على هاتفك','in.qr.p':'امسح هذا الرمز بكاميرا هاتفك لفتح هذه الصفحة عليه.',
    'sc.title':'لا يُضاف المبلغ إلى رصيدك إلا بعد التحقق','sc.lead':'نفضّل حالة « قيد التنفيذ » الصادقة على تأكيد غير صحيح.',
    'k1.t':'تحقق قبل الإضافة','k1.p':'تبقى عمليات الإرسال والتبديل والسحب « قيد التنفيذ » حتى التحقق منها؛ إضافة واحدة ورسالة تأكيد واحدة.',
    'k2.t':'رمز فوق 500 دولار','k2.p':'فوق 500 دولار (أو ما يعادلها)، ولكل إرسال أو سحب للعملات الرقمية، يتحقق خادمنا من رمزك المكوّن من 6 أرقام.',
    'k3.t':'أسعار يحددها الخادم','k3.p':'سعر التبديل مصدره السوق المباشر ويثبّته خادمنا، وليس الجهاز.',
    'k4.t':'عناوين حقيقية فقط','k4.p':'لا يُختلق عنوان إيداع أبداً: إن لم يتوفر لدى الخادم، يوضح التطبيق ذلك.',
    'k5.t':'كل حساب يرى بياناته فقط','k5.p':'تقصر قواعد الوصول في قاعدة البيانات كل حساب على معلوماته الخاصة.',
    'k7.t':'التحقق بخطوتين','k7.p':'اختياري: رمز من تطبيق مصادقة عند كل تسجيل دخول يتحقق منه الخادم، دون الحاجة إلى رقم هاتف.',
    'gd.title':'أدلّة خطوة بخطوة','gd.lead':'أدلّة قصيرة مع لقطات شاشة لكل جزء من التطبيق.','gd.all':'كل الأدلّة',
    'gd.1.t':'البداية','gd.1.p':'أنشئ حسابك واحمِه.','gd.2.t':'تثبيت التطبيق','gd.2.p':'أندرويد أو آيفون أو كمبيوتر.',
    'gd.3.t':'إيداع العملات الرقمية','gd.3.p':'عنوانك ورمز QR الخاص به والشبكة الصحيحة.','gd.4.t':'دفع فاتورة','gd.4.p':'أوريدو وعمانتل وأوصر.',
    'gd.5.t':'التبديل','gd.5.p':'سعر ثابت لمدة 30 ثانية.','gd.6.t':'الأمان','gd.6.p':'رمزك المكوّن من 6 أرقام والتحقق بخطوتين.',
    'fq.title':'الأسئلة الشائعة',
    'q1':'كيف أنشئ حساباً؟','a1':'اضغط « إنشاء حساب »، وأدخل اسمك الأول واسم العائلة وبريدك الإلكتروني وكلمة مرور من 8 أحرف على الأقل، ثم افتح رابط التأكيد المرسل إلى بريدك.',
    'q2':'ما العملات الرقمية المتاحة؟','a2':'الإيداع بالبيتكوين والإيثريوم وUSDT وXRP. التبديل والأسواق: BTC وETH وUSDT وUSDC وBNB وSOL وXRP وLTC.',
    'q3':'هل توجد رسوم؟','a3':'التبديل مجاني. وفي السحب تُعرض أي رسوم (مثل رسوم الشبكة) قبل أن تؤكد.',
    'q4':'لماذا عمليتي « قيد التنفيذ »؟','a4':'يتم التحقق من كل عملية قبل إضافتها. ثم تصبح « مؤكدة » وتصلك رسالة بلغتك.',
    'q5':'هل يوجد تطبيق أندرويد؟','a5':'نعم: نزّله من هذه الصفحة، في قسم « ثبّت Amvora ». يضم محفظة العملات الرقمية والأسواق وسبوت والتبديل والإيداع والسحب. أما الفواتير والمحافظ المتنقلة فتبقى في تطبيق الويب، الذي يُثبَّت أيضاً على آيفون والكمبيوتر.',
    'q6':'نسيت كلمة المرور.','a6':'في شاشة الدخول اضغط « نسيت كلمة المرور » وأدخل بريدك الإلكتروني: ستصلك رسالة برابط لاختيار كلمة مرور جديدة.',
    'q7':'ما اللغات المتاحة؟','a7':'العربية والإنجليزية والفرنسية، بما فيها رسائل البريد؛ وتُعرض العربية من اليمين إلى اليسار.',
    'q8':'هل أستطيع الاستكشاف دون حساب؟','a8':'نعم: يعرض هذا الموقع الخدمات والأدلّة والأسعار المباشرة دون تسجيل. لا تحتاج إلى حساب إلا لاستخدام محفظتك.',
    'q9':'لا أتعرف على نشاط في حسابي.','a9':'غيّر كلمة المرور ثم تواصل فوراً مع الدعم عبر البريد الإلكتروني.',
    'q10':'كيف أتواصل مع الدعم؟','a10':'عبر البريد الإلكتروني yordigitalefinance@gmail.com أو من شاشة المساعدة في التطبيق.',
    'su.title':'لديك سؤال؟ راسلنا.','su.p':'يردّ الدعم عبر البريد الإلكتروني. وتجيب الأدلّة عن الأسئلة الأكثر شيوعاً.','su.btn':'راسل الدعم',
    'fn.title':'جاهز للبدء؟','fn.p':'أنشئ حسابك في دقائق.',
    'ftr.p':'الخصوصية والأمان، بالعربية والفرنسية والإنجليزية.','ftr.contact':'تواصل معنا','ftr.privacy':'الخصوصية','ftr.terms':'الشروط','ftr.explorer':'مستكشف Tartaros',
    'ftr.risk':'العملات الرقمية أصول متقلبة: قد تنخفض قيمتها. لا تستثمر إلا ما يمكنك تحمّل خسارته. الأسعار المعروضة: واجهة Binance العامة.',
    'alt.hero':'امرأة تبتسم وهي تنظر إلى هاتفها بجانب نافذة في مسقط','alt.shot':'تطبيق Amvora على هاتف',
    'alt.bills':'رجل يصبّ القهوة في مجلس وهاتفه في يده','alt.home':'رجل يتحدث في الهاتف في أحد شوارع مسقط',
    'alt.markets':'امرأة تتصفح هاتفها في مقهى'
  };
  const T = { en: EN, fr: FR, ar: AR };
  const NAMES = { ar: { BTC: 'بيتكوين', ETH: 'إيثيريوم', SOL: 'سولانا', LTC: 'لايتكوين' } };

  const store = { get(){ try { return localStorage.getItem('omw.site.lang'); } catch(e){ return null; } }, set(v){ try { localStorage.setItem('omw.site.lang', v); } catch(e){} } };
  const pick = () => { const q = (new URLSearchParams(location.search).get('lang') || '').slice(0, 2); if (T[q]) { store.set(q); return q; } const s = store.get(); if (s && T[s]) return s; return 'en'; };   /* 18.0.0 : anglais par défaut pour un nouveau visiteur */
  let lang = pick(), shot = 'home';
  const t = k => (T[lang] && T[lang][k] != null ? T[lang][k] : EN[k]) || '';
  const loc = () => lang === 'ar' ? 'ar-OM-u-nu-latn' : lang === 'fr' ? 'fr-FR' : 'en-US';

  function apply(){
    const d = document.documentElement;
    d.lang = lang; d.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i]').forEach(el => { const v = t(el.getAttribute('data-i')); if (!v) return; if (el.hasAttribute('data-html')) { if (el.innerHTML !== v) el.innerHTML = v; } else if (el.textContent !== v) el.textContent = v; });
    document.title = t('title');
    $$('[data-aria]').forEach(el => { const v = t(el.getAttribute('data-aria')); if (v) el.setAttribute('aria-label', v); });
    $$('[data-alt]').forEach(el => { el.alt = t(el.getAttribute('data-alt')); });
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang)));
    $$('img[data-shot]').forEach(img => { img.src = '/welcome/img/' + img.getAttribute('data-shot') + '-' + lang + '.webp'; });
    const si = $('#show-img'); if (si) si.src = '/welcome/img/' + shot + '-' + lang + '.webp';
    const qr = $('#qr-img'); if (qr) qr.src = '/welcome/img/qr-' + lang + '.svg';
    const meta = $('#apk-meta'), sz = meta && $('[data-size]', meta);
    if (sz){ const mb = Number(meta.getAttribute('data-bytes')) / 1e6; sz.textContent = new Intl.NumberFormat(loc(), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(mb) + ' ' + t('mb'); }
    paintStatus(); paintTicker(true);
  }
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => { lang = b.getAttribute('data-lang'); store.set(lang); apply(); }));

  /* onglets avec flèches du clavier (inversées en arabe), Début / Fin */
  function tablist(tabs, onSelect){
    const select = (b, focus) => { tabs.forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; }); if (focus) b.focus(); onSelect(b); };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => select(b, false));
      b.addEventListener('keydown', e => {
        let n = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') n = (i + ((e.key === 'ArrowRight') === (lang !== 'ar') ? 1 : -1) + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1;
        if (n >= 0){ e.preventDefault(); select(tabs[n], true); }
      });
    });
    return select;
  }
  /* captures de l'application */
  tablist($$('[data-tab]'), b => {
    const next = b.getAttribute('data-tab'); if (next === shot) return; shot = next;
    const si = $('#show-img'); if (!si) return;
    si.style.opacity = '0';
    setTimeout(() => { si.onload = () => { si.style.opacity = '1'; }; si.src = '/welcome/img/' + shot + '-' + lang + '.webp'; }, 160);
  });

  /* installation : l'appareil du visiteur est choisi d'office */
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const dev0 = /Android/i.test(ua) ? 'android' : isIOS ? 'ios' : 'pc';
  const devTabs = $$('[data-dev]');
  const selectDev = tablist(devTabs, b => { devTabs.forEach(x => { const p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = x !== b; }); });
  const first = devTabs.find(b => b.getAttribute('data-dev') === dev0); if (first) selectDev(first, false);
  let bip = null, installed = false;
  const syncInstall = () => {
    const ready = !!bip && !installed;
    const c = $('#in-c-ready'), s = $('#in-c-steps'), w = $('#in-a-web'), done = $('#in-done');
    if (c) c.hidden = !ready; if (s) s.hidden = ready; if (w) w.hidden = !ready; if (done) done.hidden = !installed;
  };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; syncInstall(); });
  window.addEventListener('appinstalled', () => { bip = null; installed = true; syncInstall(); });
  $$('[data-install]').forEach(b => b.addEventListener('click', async () => {
    const e = bip; if (!e) return; bip = null; syncInstall();
    try { await e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') installed = true; } catch (err) { /* the browser refused: the manual steps come back */ }
    syncInstall();
  }));
  try { if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { installed = true; syncInstall(); } } catch (e) {}

  /* marché en direct : uniquement de vrais cours publics */
  const SYMS = [['BTC', 'Bitcoin'], ['ETH', 'Ethereum'], ['BNB', 'BNB'], ['SOL', 'Solana'], ['XRP', 'XRP'], ['LTC', 'Litecoin']];
  const M = { rows: null, at: 0, state: 'wait', prev: {} };
  const dp = v => v >= 1 ? 2 : v >= 0.01 ? 4 : 6;
  const nf = {}; const fmt = v => { const d = dp(v); return (nf[d] || (nf[d] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }))).format(v); };
  const hhmm = ms => new Date(ms).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const nameOf = (sym, n) => (NAMES[lang] && NAMES[lang][sym]) || n;
  const flash = (el, up) => { el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth; el.classList.add(up ? 'flash-up' : 'flash-down'); };
  function paintStatus(){
    const el = $('#mk-status'); if (!el) return;
    const cls = M.state === 'live' ? '' : M.state === 'off' ? ' off' : ' wait';
    const txt = M.state === 'live' ? t('mk.live').replace('{t}', hhmm(M.at)) : M.state === 'stale' ? t('mk.stale').replace('{t}', hhmm(M.at)) : M.state === 'off' ? t('mk.off') : t('mk.loading');
    el.innerHTML = '<span class="dot' + cls + '"></span><span></span>'; el.lastChild.textContent = txt;
  }
  function paintHero(relabel){
    const box = $('#hx-live'); if (!box) return;
    const r = M.rows && M.rows.find(x => x.sym === 'BTC');
    if (!r || M.state === 'off' || M.state === 'wait'){ box.hidden = true; return; }
    box.hidden = false; box.classList.toggle('stale', M.state === 'stale');
    $('#hx-live-s').textContent = t(M.state === 'stale' ? 'live.stale' : 'live.now');
    $('b', $('.hx-live-n', box)).textContent = nameOf('BTC', 'Bitcoin');
    const p = $('#hx-live-p'), c = $('#hx-live-c'), text = '$' + fmt(r.price), was = M.prev.BTC;
    if (p.textContent !== text){ p.textContent = text; if (!relabel && was != null && was !== r.price) flash(p, r.price > was); }
    c.className = 'hx-live-c ' + (r.pct >= 0 ? 'up' : 'down'); c.textContent = (r.pct >= 0 ? '+' : '') + r.pct.toFixed(2) + '%';
  }
  function paintTicker(relabel){
    const box = $('#ticker'); if (!box) return;
    if (!M.rows){
      if (M.state === 'off') box.innerHTML = '';
      else if (!box.children.length) box.innerHTML = SYMS.map(() => '<div class="tk sk" role="listitem" aria-hidden="true"></div>').join('');
      paintHero(relabel); return;
    }
    const built = box.querySelectorAll('.tk[data-sym]').length === M.rows.length;
    if (!built){
      box.innerHTML = M.rows.map(r => '<div class="tk" role="listitem" data-sym="' + r.sym + '"><div class="tk-h"><img src="/assets/crypto/kit/dark/' + r.sym + '.svg" alt="" width="32" height="32" loading="lazy"><div><b>' + r.sym + '</b><small></small></div></div>' +
        '<div class="tk-p"></div><div class="tk-c"></div></div>').join('');
    }
    M.rows.forEach(r => {                           /* mise à jour sur place : la carte reste, le chiffre bouge */
      const card = box.querySelector('.tk[data-sym="' + r.sym + '"]'); if (!card) return;
      const nm = $('small', card), p = $('.tk-p', card), c = $('.tk-c', card), up = r.pct >= 0;
      const name = nameOf(r.sym, r.name); if (nm.textContent !== name) nm.textContent = name;
      const text = '$' + fmt(r.price), was = M.prev[r.sym];
      if (p.textContent !== text){ p.textContent = text; if (built && !relabel && was != null && was !== r.price) flash(p, r.price > was); }
      c.className = 'tk-c ' + (up ? 'up' : 'down'); c.textContent = (up ? '+' : '') + r.pct.toFixed(2) + '%';
    });
    paintHero(relabel);
  }
  async function load(){
    if (document.visibilityState === 'hidden') return;
    try {
      const q = encodeURIComponent(JSON.stringify(SYMS.map(s => s[0] + 'USDT')));
      const r = await fetch('https://data-api.binance.vision/api/v3/ticker/24hr?symbols=' + q, { cache: 'no-store' });
      if (!r.ok) throw new Error('http ' + r.status);
      const j = await r.json(); const by = {}; j.forEach(x => { by[x.symbol] = x; });
      const rows = SYMS.map(([s, n]) => { const x = by[s + 'USDT']; return x ? { sym: s, name: n, price: +x.lastPrice, pct: +x.priceChangePercent } : null; }).filter(x => x && x.price > 0);
      if (!rows.length) throw new Error('empty');
      if (M.rows) M.rows.forEach(x => { M.prev[x.sym] = x.price; });
      M.rows = rows; M.at = Date.now(); M.state = 'live';
    } catch (e) {
      M.state = M.rows ? 'stale' : 'off';         /* garde les derniers vrais cours, datés comme tels ; n'en invente jamais */
    }
    paintStatus(); paintTicker(false);
  }
  load(); setInterval(load, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });

  /* en-tête : un filet apparaît dès que la page défile */
  (function header(){
    const top = $('#top'); if (!top) return; let tick = false;
    const sync = () => { tick = false; top.classList.toggle('scrolled', window.scrollY > 4); };
    window.addEventListener('scroll', () => { if (!tick){ tick = true; requestAnimationFrame(sync); } }, { passive: true }); sync();
  })();
  /* téléphone : les deux actions restent à portée du pouce une fois le héros passé (sauf à la fin de la page, qui a les siennes) */
  (function mobileCta(){
    const bar = $('.m-cta'), ctas = $('.hx-ctas'), fin = $('.final'); if (!bar || !ctas || !('IntersectionObserver' in window)) return;
    let heroVis = true, finVis = false, seen = false;
    const sync = () => { const on = seen && !heroVis && !finVis; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', on ? 'false' : 'true'); $$('a', bar).forEach(a => { a.tabIndex = on ? 0 : -1; }); };
    new IntersectionObserver(es => { const e = es[es.length - 1]; heroVis = e.isIntersecting; if (!heroVis && e.boundingClientRect.top < 0) seen = true; if (heroVis) seen = false; sync(); }).observe(ctas);
    if (fin) new IntersectionObserver(es => { finVis = es[es.length - 1].isIntersecting; sync(); }).observe(fin);
  })();
  /* menu du téléphone : se ferme après un choix, avec Échap, ou en touchant ailleurs */
  (function menu(){
    const m = $('.menu'); if (!m) return;
    m.addEventListener('click', e => { if (e.target.closest('.menu-p a')) m.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && m.open){ m.open = false; $('summary', m).focus(); } });
    document.addEventListener('click', e => { if (m.open && !m.contains(e.target)) m.open = false; });
  })();

  /* ouverture du héros (ordinateur, une fois par session, jamais en mouvement réduit : voir le petit script du <head>) : la photo, l'aperçu de
     l'application puis le cours arrivent en 1,2 s au plus ; le titre et les boutons sont là dès la première image. « Passer l'intro » finit tout de suite. */
  (function heroIntro(){
    const root = document.documentElement, skip = $('.hx-skip');
    if (!skip || !root.classList.contains('hx-intro')) return;
    skip.hidden = false;
    let done = false;
    const finish = focusMain => {
      if (done) return; done = true;
      root.classList.remove('hx-intro');
      const had = document.activeElement === skip; skip.hidden = true;
      if (had || focusMain){ const main = $$('.hx-copy .btn-primary').filter(b => b.offsetParent !== null)[0]; if (main) main.focus({ preventScroll: true }); }
    };
    skip.addEventListener('click', () => finish(true));
    setTimeout(() => finish(false), 1300);
  })();
  const yr = $('#yr'); if (yr) yr.textContent = String(new Date().getFullYear());
  apply();
})();

/* la vidéo « confidentialité » suit la langue de la page */
(() => { const v = document.getElementById('pv-v'); if (!v) return; const set = () => { const l = (document.documentElement.lang || 'en').slice(0, 2), k = /^(fr|ar)$/.test(l) ? l : 'en', src = '/welcome/video/privacy-' + k + '.mp4'; if (v.getAttribute('src') !== src){ v.poster = '/welcome/video/privacy-' + k + '.jpg'; v.src = src; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {}); } }; if (matchMedia('(prefers-reduced-motion: reduce)').matches){ v.autoplay = false; v.pause(); } new MutationObserver(set).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); set(); })();
