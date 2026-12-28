/* Tartaros — l’explorateur du réseau Amvora (/tartaros), 20.1.1.84 ; nommé par le propriétaire en 20.1.1.85. Lecture seule du registre privé : fil des opérations, preuve d'une opération, blocs.
   Rien n'est inventé : tout vient des fonctions explorer_* du serveur (et amvora_verify pour le propriétaire). La connexion reste dans cet onglet
   (sessionStorage) : ouvrir ce site ne reprend pas la session de l'application, qui a son propre verrou. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, view = $('#view');

const T = {
en: {
  'title':'Tartaros — Amvora network explorer', 'skip':'Skip to content', 'brand.sub':'Amvora network',
  'nav.home':'Home', 'nav.tx':'Transactions', 'nav.blocks':'Blocks', 'nav.verify':'Verify', 'nav.about':'About', 'sections':'Sections',
  'signin':'Sign in', 'mine':'My access', 'theme':'Switch theme', 'lang':'Language',
  'foot':'Amvora private ledger. It is not a public blockchain.', 'foot.app':'Open the app', 'foot.site':'About Amvora',
  'loading':'Loading…', 'home.h':'Check a transaction', 'home.p':'Paste a link, a fingerprint, a block number or your reference. The server recomputes the fingerprint and answers.',
  'q.label':'Link, fingerprint, block or reference', 'q.ph':'Paste here', 'q.go':'Verify', 'q.none':'Nothing matches in the Amvora ledger.', 'q.noneRef':'To search by reference, sign in with the account concerned.',
  'chain.h':'The chain', 'chain.p':'Each block carries the fingerprint of the one before: the same colour appears on both sides.',
  'all.blocks':'All blocks', 'all.tx':'All transactions', 'feed.h':'Latest operations', 'feed.mine':'Your latest operations', 'feed.live':'Live', 'feed.off':'Connection lost', 'feed.empty':'No operation to show.',
  'more':'Show more', 'retry':'Try again', 'blockN':'Block {n}', 'prev':'Previous', 'hash':'Fingerprint', 'genesis':'Origin', 'unsealed':'Not recorded yet',
  'th.type':'Operation', 'th.state':'Status', 'th.amount':'Amount', 'th.block':'Block', 'th.date':'Date',
  'st.CONFIRMED':'Confirmed', 'st.PENDING':'In progress', 'st.REJECTED':'Declined', 'st.REFUNDED':'Refunded',
  'ty.send':'Transfer', 'ty.withdraw':'Withdrawal', 'ty.deposit':'Deposit', 'ty.swap':'Swap', 'ty.buy':'Purchase', 'ty.sell':'Sale', 'ty.bill':'Bill', 'ty.topup':'Top-up', 'ty.service':'Service', 'ty.transfer':'Money transfer', 'ty.vault':'USB key', 'ty.bonus':'Bonus', 'ty.other':'Operation',
  'f.all':'All', 'f.PENDING':'In progress', 'f.CONFIRMED':'Confirmed', 'f.REJECTED':'Declined', 'f.REFUNDED':'Refunded',
  'tx.lead.owner':'Every operation of the network, newest first.', 'tx.lead.member':'Your operations, newest first.', 'tx.lead.visitor':'Operations recorded in the ledger, without names or amounts.',
  'stat.blocks':'sealed blocks', 'stat.entries':'records', 'stat.pending':'in progress',
  'back':'Back', 'v.ok.h':'Authentic', 'v.ok.p':'Recorded in the Amvora ledger and unchanged since.', 'v.refunded.p':'Recorded in the Amvora ledger. The operation was refunded afterwards.',
  'v.bad.h':'Problem detected', 'v.bad.p':'A recomputed fingerprint does not match the ledger. Do not rely on this operation and tell the network owner.',
  'v.wait.h':'In progress', 'v.wait.p':'It will be recorded in the ledger once it is confirmed.', 'v.sealing.h':'Confirmed', 'v.sealing.p':'It is being recorded in the ledger. Come back in a minute.',
  'v.refused.h':'Declined', 'v.refused.p':'This operation was declined. It is not recorded in the ledger.',
  'v.none.h':'Not found', 'v.none.p':'This is not in the Amvora ledger. A proof that is not here is not an Amvora proof.',
  'addr':'Check the address of the page: it must start with {host}.', 'tx.private':'Amounts and names stay private.',
  'tx.type':'Operation', 'tx.state':'Status', 'tx.date':'Date', 'tx.block':'Block', 'tx.amount':'Amount', 'tx.fee':'Fee', 'tx.ref':'Reference',
  'proof.h':'The proof', 'p.fp':'Transaction fingerprint', 'p.fp.ok':'Recomputed by the server: identical.', 'p.fp.bad':'Recomputed by the server: different.',
  'p.block':'Recorded in block {n}', 'p.block.ok':'Block fingerprint recomputed: identical.', 'p.block.bad':'Block fingerprint recomputed: different.',
  'p.prev':'Linked to block {n}', 'p.prev.ok':'Block {n} carries its fingerprint.', 'p.prev.bad':'The link with the previous block is broken.', 'p.genesis':'First block of the chain',
  'p.next':'Followed by block {n}', 'p.next.ok':'The next block carries the fingerprint of this one.', 'p.next.bad':'The next block does not carry its fingerprint.', 'p.last':'Last block of the chain for now',
  'history.h':'Its history in the ledger', 'copy':'Copy', 'copied':'Copied', 'copyfail':'Copy failed: select the text.', 'copylink':'Copy the link', 'share':'Share', 'qr':'QR code', 'share.title':'Tartaros proof',
  'blocks.h':'Blocks', 'blocks.p':'Blocks are sealed in order. Each one carries the fingerprint of the one before.', 'blocks.n':'Operations: {n}', 'ok':'Verified', 'bad':'Problem',
  'bl.ok.h':'Block {n} verified', 'bl.ok.p':'Recomputed fingerprint identical, links with its neighbours intact.', 'bl.bad.h':'Problem on block {n}', 'bl.none':'This block does not exist.',
  'bl.at':'Sealed on', 'bl.count':'Operations', 'bl.hash':'Block fingerprint', 'bl.prev':'Previous block fingerprint', 'bl.items':'Operations of the block', 'bl.mine':'Your operations in this block', 'bl.nomine':'None of your operations is in this block.', 'bl.signin':'Sign in to see your operations in this block.', 'bl.before':'Previous block', 'bl.after':'Next block',
  'lock.h':'For signed-in people', 'lock.p':'The list of operations is not public. Sign in to see yours.',
  'how.h':'How a transaction is checked', 'how.1.h':'A fingerprint', 'how.1.p':'Each confirmed operation gets a fingerprint computed from its data (SHA-256).', 'how.2.h':'A block', 'how.2.p':'Fingerprints are sealed in a block, which gets its own fingerprint.', 'how.3.h':'A chain', 'how.3.p':'Each block carries the fingerprint of the one before: changing the past would break every later block.',
  'about.h':'How it works', 'about.who.h':'Who sees what',
  'about.who.v':'<strong>Visitor</strong>: whether a transaction is authentic, its date, status and block. Never a name or an amount.',
  'about.who.m':'<strong>Signed-in member</strong>: also their own operations, with the amounts.',
  'about.who.o':'<strong>Network owner</strong>: every operation and a check of the whole chain. Names are shown nowhere here.',
  'about.link.h':'The link of a transaction', 'about.link.p':'Every recorded transaction has its own link. Open it in any browser to check it.',
  'about.not.h':'What it is, and what it is not', 'about.not.p':'A private ledger kept by the Amvora server and controlled by the network owner. It is not a public blockchain: nothing is written on Bitcoin, Ethereum or elsewhere.',
  'acc.h':'My access', 'acc.lead':'Sign in with your Amvora account. You stay signed in in this tab only.', 'acc.email':'Email', 'acc.pw':'Password', 'acc.new':'Create an account in the app', 'acc.forgot':'Forgot password',
  'acc.code.h':'Verification code', 'acc.code.p':'Enter the 6-digit code from your authenticator app.', 'acc.code':'Code', 'acc.code.go':'Confirm',
  'acc.owner':'Network owner', 'acc.member':'Member', 'acc.as':'Signed in as', 'acc.out':'Sign out',
  'pub.h':'List open to visitors', 'pub.p':'Visitors then see the type, status, block and fingerprint of operations. Never names or amounts.', 'pub.sure':'Anyone will be able to see the activity of the network, without names or amounts.', 'pub.yes':'Open the list', 'pub.no':'Cancel',
  'check.h':'Chain check', 'check.go':'Check the whole chain', 'check.ok':'Chain intact: {blocks} blocks and {entries} records verified.', 'check.bad':'Problem from block {b}. Changed operations: {a}',
  'err.h':'The server is not answering', 'err.net':'Check your connection and try again.', 'err.login':'Wrong email or password.', 'err.code':'Wrong code.', 'err.generic':'This cannot be done right now.'
},
fr: {
  'title':'Tartaros — Explorateur du réseau Amvora', 'skip':'Aller au contenu', 'brand.sub':'Réseau Amvora',
  'nav.home':'Accueil', 'nav.tx':'Transactions', 'nav.blocks':'Blocs', 'nav.verify':'Vérifier', 'nav.about':'À propos', 'sections':'Rubriques',
  'signin':'Se connecter', 'mine':'Mon accès', 'theme':'Changer de thème', 'lang':'Langue',
  'foot':'Registre privé Amvora. Ce n’est pas une blockchain publique.', 'foot.app':'Ouvrir l’application', 'foot.site':'Présentation d’Amvora',
  'loading':'Chargement…', 'home.h':'Vérifier une transaction', 'home.p':'Collez un lien, une empreinte, un numéro de bloc ou votre référence. Le serveur recalcule l’empreinte et vous répond.',
  'q.label':'Lien, empreinte, bloc ou référence', 'q.ph':'Collez ici', 'q.go':'Vérifier', 'q.none':'Rien ne correspond dans le registre Amvora.', 'q.noneRef':'Pour chercher par référence, connectez-vous avec le compte concerné.',
  'chain.h':'La chaîne', 'chain.p':'Chaque bloc reprend l’empreinte du précédent : la même couleur apparaît des deux côtés.',
  'all.blocks':'Tous les blocs', 'all.tx':'Toutes les transactions', 'feed.h':'Dernières opérations', 'feed.mine':'Vos dernières opérations', 'feed.live':'En direct', 'feed.off':'Connexion perdue', 'feed.empty':'Aucune opération à afficher.',
  'more':'Voir plus', 'retry':'Réessayer', 'blockN':'Bloc {n}', 'prev':'Précédent', 'hash':'Empreinte', 'genesis':'Origine', 'unsealed':'Pas encore inscrite',
  'th.type':'Opération', 'th.state':'État', 'th.amount':'Montant', 'th.block':'Bloc', 'th.date':'Date',
  'st.CONFIRMED':'Confirmée', 'st.PENDING':'En cours', 'st.REJECTED':'Refusée', 'st.REFUNDED':'Remboursée',
  'ty.send':'Envoi', 'ty.withdraw':'Retrait', 'ty.deposit':'Dépôt', 'ty.swap':'Échange', 'ty.buy':'Achat', 'ty.sell':'Vente', 'ty.bill':'Facture', 'ty.topup':'Recharge', 'ty.service':'Service', 'ty.transfer':'Transfert', 'ty.vault':'Clé USB', 'ty.bonus':'Bonus', 'ty.other':'Opération',
  'f.all':'Toutes', 'f.PENDING':'En cours', 'f.CONFIRMED':'Confirmées', 'f.REJECTED':'Refusées', 'f.REFUNDED':'Remboursées',
  'tx.lead.owner':'Toutes les opérations du réseau, la plus récente en premier.', 'tx.lead.member':'Vos opérations, la plus récente en premier.', 'tx.lead.visitor':'Les opérations inscrites au registre, sans noms ni montants.',
  'stat.blocks':'blocs scellés', 'stat.entries':'inscriptions', 'stat.pending':'en cours',
  'back':'Retour', 'v.ok.h':'Authentique', 'v.ok.p':'Inscrite au registre Amvora et inchangée depuis.', 'v.refunded.p':'Inscrite au registre Amvora. L’opération a ensuite été remboursée.',
  'v.bad.h':'Anomalie détectée', 'v.bad.p':'Une empreinte recalculée ne correspond pas au registre. Ne vous fiez pas à cette opération et prévenez le propriétaire du réseau.',
  'v.wait.h':'En cours', 'v.wait.p':'Elle sera inscrite au registre dès sa confirmation.', 'v.sealing.h':'Confirmée', 'v.sealing.p':'Son inscription au registre est en cours. Revenez dans une minute.',
  'v.refused.h':'Refusée', 'v.refused.p':'Cette opération a été refusée. Elle n’est pas inscrite au registre.',
  'v.none.h':'Introuvable', 'v.none.p':'Ceci n’est pas dans le registre Amvora. Une preuve qui n’y figure pas n’est pas une preuve Amvora.',
  'addr':'Vérifiez l’adresse de la page : elle doit commencer par {host}.', 'tx.private':'Les montants et les noms restent privés.',
  'tx.type':'Opération', 'tx.state':'État', 'tx.date':'Date', 'tx.block':'Bloc', 'tx.amount':'Montant', 'tx.fee':'Frais', 'tx.ref':'Référence',
  'proof.h':'La preuve', 'p.fp':'Empreinte de la transaction', 'p.fp.ok':'Recalculée par le serveur : identique.', 'p.fp.bad':'Recalculée par le serveur : différente.',
  'p.block':'Inscrite dans le bloc {n}', 'p.block.ok':'Empreinte du bloc recalculée : identique.', 'p.block.bad':'Empreinte du bloc recalculée : différente.',
  'p.prev':'Reliée au bloc {n}', 'p.prev.ok':'Le bloc {n} reprend son empreinte.', 'p.prev.bad':'Le lien avec le bloc précédent est rompu.', 'p.genesis':'Premier bloc de la chaîne',
  'p.next':'Suivie par le bloc {n}', 'p.next.ok':'Le bloc suivant reprend l’empreinte de celui-ci.', 'p.next.bad':'Le bloc suivant ne reprend pas son empreinte.', 'p.last':'Dernier bloc de la chaîne pour l’instant',
  'history.h':'Son historique dans le registre', 'copy':'Copier', 'copied':'Copié', 'copyfail':'Copie impossible : sélectionnez le texte.', 'copylink':'Copier le lien', 'share':'Partager', 'qr':'Code QR', 'share.title':'Preuve Tartaros',
  'blocks.h':'Blocs', 'blocks.p':'Les blocs sont scellés dans l’ordre. Chacun reprend l’empreinte du précédent.', 'blocks.n':'Opérations : {n}', 'ok':'Vérifié', 'bad':'Anomalie',
  'bl.ok.h':'Bloc {n} vérifié', 'bl.ok.p':'Empreinte recalculée identique, liens avec les blocs voisins intacts.', 'bl.bad.h':'Anomalie sur le bloc {n}', 'bl.none':'Ce bloc n’existe pas.',
  'bl.at':'Scellé le', 'bl.count':'Opérations', 'bl.hash':'Empreinte du bloc', 'bl.prev':'Empreinte du bloc précédent', 'bl.items':'Opérations du bloc', 'bl.mine':'Vos opérations dans ce bloc', 'bl.nomine':'Aucune de vos opérations dans ce bloc.', 'bl.signin':'Connectez-vous pour voir vos opérations de ce bloc.', 'bl.before':'Bloc précédent', 'bl.after':'Bloc suivant',
  'lock.h':'Réservé aux personnes connectées', 'lock.p':'Le fil des opérations n’est pas public. Connectez-vous pour voir les vôtres.',
  'how.h':'Comment une transaction est vérifiée', 'how.1.h':'Une empreinte', 'how.1.p':'Chaque opération confirmée reçoit une empreinte calculée à partir de ses données (SHA-256).', 'how.2.h':'Un bloc', 'how.2.p':'Les empreintes sont scellées dans un bloc, qui reçoit lui aussi une empreinte.', 'how.3.h':'Une chaîne', 'how.3.p':'Chaque bloc reprend l’empreinte du précédent : modifier le passé casserait tous les blocs suivants.',
  'about.h':'Fonctionnement', 'about.who.h':'Qui voit quoi',
  'about.who.v':'<strong>Visiteur</strong> : si une transaction est authentique, sa date, son état et son bloc. Jamais de nom ni de montant.',
  'about.who.m':'<strong>Membre connecté</strong> : en plus, ses propres opérations, avec les montants.',
  'about.who.o':'<strong>Propriétaire du réseau</strong> : toutes les opérations et le contrôle de la chaîne entière. Les noms ne sont affichés nulle part ici.',
  'about.link.h':'Le lien d’une transaction', 'about.link.p':'Chaque transaction inscrite a son lien. Ouvrez-le dans n’importe quel navigateur pour la vérifier.',
  'about.not.h':'Ce que c’est, et ce que ce n’est pas', 'about.not.p':'Un registre privé, tenu par le serveur Amvora et contrôlé par le propriétaire du réseau. Ce n’est pas une blockchain publique : rien n’est écrit sur Bitcoin, Ethereum ou ailleurs.',
  'acc.h':'Mon accès', 'acc.lead':'Connectez-vous avec votre compte Amvora. La connexion reste dans cet onglet seulement.', 'acc.email':'E-mail', 'acc.pw':'Mot de passe', 'acc.new':'Créer un compte dans l’application', 'acc.forgot':'Mot de passe oublié',
  'acc.code.h':'Code de vérification', 'acc.code.p':'Saisissez le code à 6 chiffres de votre application d’authentification.', 'acc.code':'Code', 'acc.code.go':'Valider',
  'acc.owner':'Propriétaire du réseau', 'acc.member':'Membre', 'acc.as':'Connecté en tant que', 'acc.out':'Se déconnecter',
  'pub.h':'Fil ouvert aux visiteurs', 'pub.p':'Les visiteurs voient alors le type, l’état, le bloc et l’empreinte des opérations. Jamais les noms ni les montants.', 'pub.sure':'Tout visiteur pourra voir l’activité du réseau, sans noms ni montants.', 'pub.yes':'Ouvrir le fil', 'pub.no':'Annuler',
  'check.h':'Contrôle de la chaîne', 'check.go':'Contrôler toute la chaîne', 'check.ok':'Chaîne intacte : {blocks} blocs et {entries} inscriptions vérifiés.', 'check.bad':'Anomalie à partir du bloc {b}. Opérations modifiées : {a}',
  'err.h':'Le serveur ne répond pas', 'err.net':'Vérifiez votre connexion et réessayez.', 'err.login':'E-mail ou mot de passe incorrect.', 'err.code':'Code incorrect.', 'err.generic':'Action impossible pour le moment.'
},
ar: {
  'title':'Tartaros — مستكشف شبكة Amvora', 'skip':'انتقل إلى المحتوى', 'brand.sub':'شبكة Amvora',
  'nav.home':'الرئيسية', 'nav.tx':'المعاملات', 'nav.blocks':'الكتل', 'nav.verify':'تحقّق', 'nav.about':'حول', 'sections':'الأقسام',
  'signin':'تسجيل الدخول', 'mine':'حسابي', 'theme':'تغيير المظهر', 'lang':'اللغة',
  'foot':'سجلّ Amvora الخاص. ليس سلسلة كتل عامة.', 'foot.app':'افتح التطبيق', 'foot.site':'تعرّف على Amvora',
  'loading':'جارٍ التحميل…', 'home.h':'تحقّق من معاملة', 'home.p':'الصق رابطاً أو بصمة أو رقم كتلة أو مرجع عمليتك. يعيد الخادم حساب البصمة ويجيبك.',
  'q.label':'رابط أو بصمة أو كتلة أو مرجع', 'q.ph':'الصق هنا', 'q.go':'تحقّق', 'q.none':'لا يوجد ما يطابق ذلك في سجلّ Amvora.', 'q.noneRef':'للبحث بالمرجع، سجّل الدخول بالحساب المعني.',
  'chain.h':'السلسلة', 'chain.p':'كل كتلة تحمل بصمة الكتلة السابقة: يظهر اللون نفسه على الطرفين.',
  'all.blocks':'كل الكتل', 'all.tx':'كل المعاملات', 'feed.h':'آخر العمليات', 'feed.mine':'آخر عملياتك', 'feed.live':'مباشر', 'feed.off':'انقطع الاتصال', 'feed.empty':'لا توجد عمليات للعرض.',
  'more':'عرض المزيد', 'retry':'أعد المحاولة', 'blockN':'الكتلة {n}', 'prev':'السابقة', 'hash':'البصمة', 'genesis':'الأصل', 'unsealed':'لم تُسجَّل بعد',
  'th.type':'العملية', 'th.state':'الحالة', 'th.amount':'المبلغ', 'th.block':'الكتلة', 'th.date':'التاريخ',
  'st.CONFIRMED':'مؤكدة', 'st.PENDING':'قيد التنفيذ', 'st.REJECTED':'مرفوضة', 'st.REFUNDED':'مُستردة',
  'ty.send':'إرسال', 'ty.withdraw':'سحب', 'ty.deposit':'إيداع', 'ty.swap':'مبادلة', 'ty.buy':'شراء', 'ty.sell':'بيع', 'ty.bill':'فاتورة', 'ty.topup':'شحن رصيد', 'ty.service':'خدمة', 'ty.transfer':'تحويل', 'ty.vault':'مفتاح USB', 'ty.bonus':'مكافأة', 'ty.other':'عملية',
  'f.all':'الكل', 'f.PENDING':'قيد التنفيذ', 'f.CONFIRMED':'المؤكدة', 'f.REJECTED':'المرفوضة', 'f.REFUNDED':'المستردة',
  'tx.lead.owner':'كل عمليات الشبكة، الأحدث أولاً.', 'tx.lead.member':'عملياتك، الأحدث أولاً.', 'tx.lead.visitor':'العمليات المسجَّلة في السجلّ، دون أسماء أو مبالغ.',
  'stat.blocks':'كتل مختومة', 'stat.entries':'تسجيلاً', 'stat.pending':'قيد التنفيذ',
  'back':'رجوع', 'v.ok.h':'أصلية', 'v.ok.p':'مسجَّلة في سجلّ Amvora ولم تتغيّر منذ ذلك.', 'v.refunded.p':'مسجَّلة في سجلّ Amvora. استُردّ مبلغ العملية لاحقاً.',
  'v.bad.h':'رُصد خلل', 'v.bad.p':'بصمة أُعيد حسابها لا تطابق السجلّ. لا تعتمد على هذه العملية وأبلغ مالك الشبكة.',
  'v.wait.h':'قيد التنفيذ', 'v.wait.p':'ستُسجَّل في السجلّ فور تأكيدها.', 'v.sealing.h':'مؤكدة', 'v.sealing.p':'جارٍ تسجيلها في السجلّ. عُد بعد دقيقة.',
  'v.refused.h':'مرفوضة', 'v.refused.p':'رُفضت هذه العملية ولم تُسجَّل في السجلّ.',
  'v.none.h':'غير موجودة', 'v.none.p':'هذا غير موجود في سجلّ Amvora. الإثبات الذي لا يوجد هنا ليس إثبات Amvora.',
  'addr':'تأكّد من عنوان الصفحة: يجب أن يبدأ بـ {host}.', 'tx.private':'المبالغ والأسماء تبقى خاصة.',
  'tx.type':'العملية', 'tx.state':'الحالة', 'tx.date':'التاريخ', 'tx.block':'الكتلة', 'tx.amount':'المبلغ', 'tx.fee':'الرسوم', 'tx.ref':'المرجع',
  'proof.h':'الإثبات', 'p.fp':'بصمة المعاملة', 'p.fp.ok':'أعاد الخادم حسابها: مطابقة.', 'p.fp.bad':'أعاد الخادم حسابها: مختلفة.',
  'p.block':'مسجَّلة في الكتلة {n}', 'p.block.ok':'أُعيد حساب بصمة الكتلة: مطابقة.', 'p.block.bad':'أُعيد حساب بصمة الكتلة: مختلفة.',
  'p.prev':'مرتبطة بالكتلة {n}', 'p.prev.ok':'الكتلة {n} تحمل بصمتها.', 'p.prev.bad':'الرابط مع الكتلة السابقة مقطوع.', 'p.genesis':'أول كتلة في السلسلة',
  'p.next':'تليها الكتلة {n}', 'p.next.ok':'الكتلة التالية تحمل بصمة هذه الكتلة.', 'p.next.bad':'الكتلة التالية لا تحمل بصمتها.', 'p.last':'آخر كتلة في السلسلة حتى الآن',
  'history.h':'تاريخها في السجلّ', 'copy':'نسخ', 'copied':'تم النسخ', 'copyfail':'تعذّر النسخ: حدّد النص.', 'copylink':'نسخ الرابط', 'share':'مشاركة', 'qr':'رمز QR', 'share.title':'إثبات Tartaros',
  'blocks.h':'الكتل', 'blocks.p':'تُختم الكتل بالترتيب. وكل كتلة تحمل بصمة سابقتها.', 'blocks.n':'العمليات: {n}', 'ok':'سليمة', 'bad':'خلل',
  'bl.ok.h':'الكتلة {n} سليمة', 'bl.ok.p':'البصمة المعاد حسابها مطابقة، والروابط مع الكتل المجاورة سليمة.', 'bl.bad.h':'خلل في الكتلة {n}', 'bl.none':'هذه الكتلة غير موجودة.',
  'bl.at':'خُتمت في', 'bl.count':'العمليات', 'bl.hash':'بصمة الكتلة', 'bl.prev':'بصمة الكتلة السابقة', 'bl.items':'عمليات الكتلة', 'bl.mine':'عملياتك في هذه الكتلة', 'bl.nomine':'لا توجد عمليات لك في هذه الكتلة.', 'bl.signin':'سجّل الدخول لرؤية عملياتك في هذه الكتلة.', 'bl.before':'الكتلة السابقة', 'bl.after':'الكتلة التالية',
  'lock.h':'للمسجّلين فقط', 'lock.p':'قائمة العمليات ليست عامة. سجّل الدخول لرؤية عملياتك.',
  'how.h':'كيف نتحقق من معاملة', 'how.1.h':'بصمة', 'how.1.p':'تحصل كل عملية مؤكدة على بصمة محسوبة من بياناتها (SHA-256).', 'how.2.h':'كتلة', 'how.2.p':'تُختم البصمات في كتلة، وللكتلة بصمتها أيضاً.', 'how.3.h':'سلسلة', 'how.3.p':'كل كتلة تحمل بصمة سابقتها: تغيير الماضي يكسر كل الكتل التالية.',
  'about.h':'طريقة العمل', 'about.who.h':'من يرى ماذا',
  'about.who.v':'<strong>الزائر</strong>: هل المعاملة أصلية، وتاريخها وحالتها وكتلتها. لا أسماء ولا مبالغ أبداً.',
  'about.who.m':'<strong>العضو المسجّل</strong>: إضافةً إلى ذلك، عملياته الخاصة مع مبالغها.',
  'about.who.o':'<strong>مالك الشبكة</strong>: كل العمليات وفحص السلسلة كاملة. لا تُعرض الأسماء هنا إطلاقاً.',
  'about.link.h':'رابط المعاملة', 'about.link.p':'لكل معاملة مسجَّلة رابطها. افتحه في أي متصفح للتحقق منها.',
  'about.not.h':'ما هو وما ليس هو', 'about.not.p':'سجلّ خاص يحفظه خادم Amvora ويتحكم فيه مالك الشبكة. ليس سلسلة كتل عامة: لا يُكتب شيء على Bitcoin أو Ethereum أو غيرهما.',
  'acc.h':'حسابي', 'acc.lead':'سجّل الدخول بحساب Amvora. يبقى الدخول في هذا التبويب فقط.', 'acc.email':'البريد الإلكتروني', 'acc.pw':'كلمة المرور', 'acc.new':'أنشئ حساباً في التطبيق', 'acc.forgot':'نسيت كلمة المرور',
  'acc.code.h':'رمز التحقق', 'acc.code.p':'أدخل الرمز المكوّن من 6 أرقام من تطبيق المصادقة.', 'acc.code':'الرمز', 'acc.code.go':'تأكيد',
  'acc.owner':'مالك الشبكة', 'acc.member':'عضو', 'acc.as':'مسجّل الدخول بصفة', 'acc.out':'تسجيل الخروج',
  'pub.h':'القائمة مفتوحة للزوار', 'pub.p':'يرى الزوار حينها نوع العمليات وحالتها وكتلتها وبصمتها. لا الأسماء ولا المبالغ أبداً.', 'pub.sure':'سيتمكن أي زائر من رؤية نشاط الشبكة، دون أسماء أو مبالغ.', 'pub.yes':'افتح القائمة', 'pub.no':'إلغاء',
  'check.h':'فحص السلسلة', 'check.go':'افحص السلسلة كاملة', 'check.ok':'السلسلة سليمة: تم فحص الكتل ({blocks}) والتسجيلات ({entries}).', 'check.bad':'خلل ابتداءً من الكتلة {b}. العمليات المعدّلة: {a}',
  'err.h':'الخادم لا يجيب', 'err.net':'تحقّق من اتصالك وأعد المحاولة.', 'err.login':'البريد أو كلمة المرور غير صحيحة.', 'err.code':'الرمز غير صحيح.', 'err.generic':'تعذّر تنفيذ العملية الآن.'
}
};

let L = T[root.lang] ? root.lang : 'en';
const t = (k, v) => { let s = T[L][k] ?? T.en[k] ?? k; if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const P = { check: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12', clock: 'M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', share: 'M12 3v12M8 7l4-4 4 4M5 13v7h14v-7',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 17v3h-3', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z', back: 'M15 18l-6-6 6-6', dot: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z' };
const icon = n => `<svg class="x-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ---------- serveur ---------- */
let db = null;
const client = () => db || (db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: window.sessionStorage, storageKey: 'amvora-explorer' } }));
async function rpc(fn, args) {
  const { data, error } = await client().rpc(fn, args || {});
  if (error) { const e = new Error(error.message || 'rpc'); e.code = error.code; throw e; }
  return data;
}
const signInNeeded = e => /sign_in/.test(e && e.message || '');

const S = { st: null, uid: null, seq: 0, items: [], next: null, filter: '', timer: 0, seen: new Set(), blocks: [], blocksNext: null };
async function status(force) { if (!S.st || force) S.st = await rpc('explorer_status'); return S.st; }

/* ---------- formats ---------- */
const locale = () => L === 'ar' ? 'ar-u-nu-latn' : L === 'fr' ? 'fr-FR' : 'en-GB';
const when = ms => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
function ago(ms) {
  const s = Math.round((ms - Date.now()) / 1000), a = Math.abs(s), f = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  return a < 60 ? f.format(Math.min(0, s), 'second') : a < 3600 ? f.format(Math.round(s / 60), 'minute') : a < 86400 ? f.format(Math.round(s / 3600), 'hour') : a < 604800 ? f.format(Math.round(s / 86400), 'day') : when(ms);
}
const timeTag = ms => ms ? `<time datetime="${new Date(ms).toISOString()}" data-at="${Number(ms)}" title="${esc(when(ms))}">${esc(ago(ms))}</time>` : '';
function money(a, asset) {
  const n = Number(a); if (!Number.isFinite(n)) return '';
  const d = asset === 'OMR' ? [3, 3] : ['USD', 'EUR', 'XOF', 'CFA'].includes(asset) ? [0, 2] : [0, 8];
  return new Intl.NumberFormat(locale(), { minimumFractionDigits: d[0], maximumFractionDigits: d[1] }).format(n) + (asset ? ' ' + asset : '');
}
const amount = x => x.amount == null ? '' : `<bdi dir="ltr">${x.dir === 'out' ? '−' : x.dir === 'in' ? '+' : ''}${esc(money(x.amount, x.asset))}</bdi>`;
const group = h => (String(h).match(/.{1,8}/g) || []).join(' ');
const short = h => esc(String(h).slice(0, 8));
const badge = s => `<span class="x-st ${esc(s)}">${t('st.' + s)}</span>`;
const typeName = k => t('ty.' + (T.en['ty.' + k] ? k : 'other'));
const txHref = key => '#/tx/' + encodeURIComponent(key);
const proofUrl = digest => location.origin + '/tartaros/#/tx/' + digest;
const host = () => esc(location.host);

/* ---------- morceaux ---------- */
const findForm = () => `<form class="x-find" id="find" autocomplete="off"><input name="q" aria-label="${esc(t('q.label'))}" placeholder="${esc(t('q.ph'))}" spellcheck="false" autocapitalize="off" autocorrect="off"><button type="submit" class="x-btn">${t('q.go')}</button></form><p class="x-note" id="findMsg" role="alert"></p>`;
const howList = () => `<ol class="x-how">${[1, 2, 3].map(i => `<li><h3>${t('how.' + i + '.h')}</h3><p>${t('how.' + i + '.p')}</p></li>`).join('')}</ol>`;
const verdict = (kind, ic, h, p) => `<section class="x-verdict ${kind}"><span class="x-seal">${icon(ic)}</span><div><h1>${h}</h1><p>${p}</p></div></section>`;
const facts = list => `<dl class="x-facts">${list.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const copyBtn = (v, label) => `<button type="button" class="x-copy" data-act="copy" data-v="${esc(v)}">${icon('copy')}${label || t('copy')}</button>`;
const empty = msg => `<div class="x-list"><p class="x-empty">${msg}</p></div>`;
const lockHtml = () => verdict('wait', 'clock', t('lock.h'), t('lock.p')) + `<div class="x-actions"><a class="x-btn" href="#/account">${t('signin')}</a><a class="x-btn2" href="#/verify">${t('nav.verify')}</a></div>`;
const errorHtml = () => verdict('wait', 'clock', t('err.h'), t('err.net')) + `<div class="x-actions"><button type="button" class="x-btn2" data-act="retry">${t('retry')}</button></div>`;
const backLink = href => `<a class="x-back" href="${href}">${icon('back')}${t('back')}</a>`;

/* ---------- fil des opérations ---------- */
const idOf = x => x.reference || x.digest || x.key;
function rowsHtml(items, visitor, fresh) {
  const head = `<li aria-hidden="true"><div class="x-row head${visitor ? ' narrow' : ''}"><span>${t('th.type')}</span><span>${t('th.state')}</span>${visitor ? '' : `<span>${t('th.amount')}</span>`}<span>${t('th.block')}</span><span class="d">${t('th.date')}</span></div></li>`;
  return `<ul class="x-list">${head}${items.map(x => `<li><a class="x-row${visitor ? ' narrow' : ''}${fresh.has(idOf(x)) ? ' x-new' : ''}" href="${txHref(x.key || x.digest)}">` +
    `<span class="t">${typeName(x.type)}</span>${badge(x.state)}${visitor ? '' : `<span class="m${x.dir === 'in' ? ' in' : ''}">${amount(x)}</span>`}` +
    `<span class="b">${x.block != null ? t('blockN', { n: Number(x.block) }) : t('unsealed')}</span><span class="d">${timeTag(x.at)}</span></a></li>`).join('')}</ul>`;
}
function liveState(on) { const el = $('#live'); if (!el) return; el.classList.toggle('off', !on); el.innerHTML = '<i></i>' + (on ? t('feed.live') : t('feed.off')); }
const refreshTimes = box => $$('time[data-at]', box).forEach(el => { el.textContent = ago(Number(el.dataset.at)); });

async function loadFeed(seq, { limit = 8, poll = false, more = false } = {}) {
  const box = $('#feed'); if (!box) return;
  const visitor = S.st.role === 'visitor';
  const args = { p_limit: limit };
  if (S.filter && !visitor) args.p_state = S.filter;
  if (more && S.next) { args.p_before = S.next.at; args.p_before_id = S.next.id; }
  let r;
  try { r = await rpc('explorer_feed', args); }
  catch (e) {
    if (seq !== S.seq) return;
    if (signInNeeded(e)) { box.innerHTML = lockHtml(); return; }
    liveState(false); if (!poll && !more) box.innerHTML = errorHtml(); if (more) say(t('err.net'));
    return;
  }
  if (seq !== S.seq) return;
  liveState(true);
  const before = S.seen, got = r.items || [];
  if (more) S.items = S.items.concat(got.filter(x => !S.items.some(y => idOf(y) === idOf(x))));
  else if (poll && S.items.length > got.length) { const ids = new Set(got.map(idOf)); S.items = got.concat(S.items.filter(x => !ids.has(idOf(x)))); }
  else { S.items = got; S.next = r.next || null; }
  if (more) S.next = r.next || null;
  const fresh = new Set(poll && before.size ? S.items.map(idOf).filter(i => !before.has(i)) : []);
  S.seen = new Set(S.items.map(idOf));
  const sig = JSON.stringify([L, S.filter, !!(S.next), S.items.map(x => [idOf(x), x.state, x.block, x.amount])]);
  if (box.dataset.sig === sig) { refreshTimes(box); return; }
  box.dataset.sig = sig;
  box.innerHTML = (S.items.length ? rowsHtml(S.items, visitor, fresh) : empty(t('feed.empty'))) +
    (S.next && route().page === 'transactions' ? `<div class="x-more"><button type="button" class="x-btn2" data-act="more">${t('more')}</button></div>` : '');
}

/* ---------- la chaîne ---------- */
const tone = h => Number(h) % 2 ? 'b' : 'a';
const sound = b => b.block_ok && b.prev_ok && b.next_ok !== false;
function chainHtml(blocks) {
  return `<ol class="x-chain">${[...blocks].reverse().map(b => `<li class="x-blk"><a href="#/block/${Number(b.height)}"><h3>${t('blockN', { n: Number(b.height) })}</h3><dl>` +
    `<div><dt>${t('prev')}</dt><dd>${Number(b.height) === 0 ? t('genesis') : `<span class="x-pair ${tone(b.height - 1)}">${short(b.prev)}</span>`}</dd></div>` +
    `<div><dt>${t('hash')}</dt><dd><span class="x-pair ${tone(b.height)}">${short(b.hash)}</span></dd></div></dl>${sound(b) ? '' : `<span class="x-st REJECTED">${t('bad')}</span>`}${timeTag(b.at)}</a></li>`).join('')}</ol>`;
}
async function loadChain(seq) {
  const box = $('#chain'); if (!box) return;
  try {
    const r = await rpc('explorer_blocks', { p_limit: 4 });
    if (seq !== S.seq) return;
    const sig = JSON.stringify([L, (r.blocks || []).map(b => [b.height, b.hash, sound(b)])]);
    if (box.dataset.sig === sig) { refreshTimes(box); return; }
    box.dataset.sig = sig; box.innerHTML = chainHtml(r.blocks || []);
  } catch (e) { if (seq === S.seq && !box.dataset.sig) box.innerHTML = signInNeeded(e) ? '' : empty(t('err.net')); }
}
function statsHtml(st) {
  if (st.role !== 'owner') return '';
  return `<ul class="x-stats"><li><b>${Number(st.blocks)}</b>${t('stat.blocks')}</li><li><b>${Number(st.entries)}</b>${t('stat.entries')}</li><li><b>${Number(st.pending)}</b>${t('stat.pending')}</li></ul>`;
}

function poll(seq, fn) {
  clearInterval(S.timer);
  S.timer = setInterval(() => { if (seq !== S.seq) return clearInterval(S.timer); if (!document.hidden) fn(); }, 10000);
}

/* ---------- écrans ---------- */
const VIEWS = {
  async home(seq) {
    const st = await status(true); if (seq !== S.seq) return;
    const visitor = st.role === 'visitor', open = !visitor || st.public_feed;
    view.innerHTML = `<section class="x-hero"><h1>${t('home.h')}</h1><p>${t('home.p')}</p>${findForm()}</section>` + (open
      ? `<div id="stats">${statsHtml(st)}</div><h2 class="x-h2"><span>${t('chain.h')}</span><a href="#/blocks">${t('all.blocks')}</a></h2><p class="x-lead">${t('chain.p')}</p><div id="chain"></div>` +
        `<h2 class="x-h2"><span>${st.role === 'member' ? t('feed.mine') : t('feed.h')}</span><span class="x-live" id="live"><i></i>${t('feed.live')}</span></h2><div id="feed"></div><div class="x-actions"><a class="x-btn2" href="#/transactions">${t('all.tx')}</a></div>`
      : `<h2 class="x-h2">${t('how.h')}</h2>${howList()}<p class="x-private">${t('lock.p')}</p><div class="x-actions"><a class="x-btn" href="#/account">${t('signin')}</a><a class="x-btn2" href="#/about">${t('nav.about')}</a></div>`);
    if (!open) return;
    await Promise.all([loadChain(seq), loadFeed(seq, { limit: 8 })]);
    poll(seq, async () => {
      loadChain(seq); loadFeed(seq, { limit: 8, poll: true });
      if (st.role === 'owner') { try { const s = await status(true); if (seq === S.seq && $('#stats')) $('#stats').innerHTML = statsHtml(s); } catch (e) { /* le fil dit déjà que la connexion est perdue */ } }
    });
  },

  async transactions(seq) {
    const st = await status(true); if (seq !== S.seq) return;
    if (st.role === 'visitor' && !st.public_feed) { view.innerHTML = lockHtml(); return; }
    view.innerHTML = `<h1 class="x-title">${t('nav.tx')}</h1><p class="x-lead">${t('tx.lead.' + st.role)}</p>` +
      (st.role === 'visitor' ? '' : `<div class="x-filters" role="group" aria-label="${esc(t('th.state'))}">${['', 'PENDING', 'CONFIRMED', 'REJECTED', 'REFUNDED'].map(f => `<button type="button" data-act="filter" data-v="${f}" aria-pressed="${S.filter === f}">${t('f.' + (f || 'all'))}</button>`).join('')}</div>`) +
      `<h2 class="x-h2"><span class="x-live" id="live"><i></i>${t('feed.live')}</span></h2><div id="feed"></div>`;
    await loadFeed(seq, { limit: 20 });
    poll(seq, () => loadFeed(seq, { limit: 20, poll: true }));
  },

  async tx(seq, key) {
    const r = await rpc('explorer_tx', { p_key: key }); if (seq !== S.seq) return;
    const st = await status(); if (seq !== S.seq) return;
    const back = backLink(st.role !== 'visitor' || st.public_feed ? '#/transactions' : '#/');
    if (!r.found) {
      const ref = st.role === 'visitor' && !/^[0-9a-f]{64}$/i.test(key);
      view.innerHTML = back + verdict('bad', 'x', t('v.none.h'), t('v.none.p')) + `<p class="x-private">${ref ? t('q.noneRef') : t('addr', { host: host() })}</p>` + findForm();
      return;
    }
    const hist = r.history || [], last = hist[hist.length - 1];
    const broken = hist.some(e => !e.intact || !sound(e));
    let v;
    if (broken) v = verdict('bad', 'x', t('v.bad.h'), t('v.bad.p'));
    else if (r.sealed) v = verdict('ok', 'check', t('v.ok.h'), t(r.state === 'REFUNDED' ? 'v.refunded.p' : 'v.ok.p'));
    else if (r.state === 'REJECTED') v = verdict('bad', 'x', t('v.refused.h'), t('v.refused.p'));
    else if (r.state === 'CONFIRMED' || r.state === 'REFUNDED') v = verdict('wait', 'clock', t('v.sealing.h'), t('v.sealing.p'));
    else v = verdict('wait', 'clock', t('v.wait.h'), t('v.wait.p'));
    const pr = r.private;
    let html = back + v + facts([
      [t('tx.type'), typeName(r.type)], [t('tx.state'), badge(r.state)], [t('tx.date'), esc(when(r.at))],
      last && r.sealed ? [t('tx.block'), t('blockN', { n: Number(last.height) })] : null]);
    html += pr ? facts([[t('tx.amount'), amount(pr)], Number(pr.fee) > 0 ? [t('tx.fee'), `<bdi dir="ltr">${esc(money(pr.fee, pr.asset))}</bdi>`] : null, pr.reference ? [t('tx.ref'), `<bdi dir="ltr">${esc(pr.reference)}</bdi>`] : null])
      : `<p class="x-private">${t('tx.private')}</p>`;
    if (last) {
      const n = Number(last.height), blockHref = st.role === 'visitor' && !st.public_feed ? '#/hash/' + esc(last.hash) : '#/block/' + n;
      const step = (ok, h, body) => `<li class="x-step"><span class="x-dot${ok === false ? ' no' : ok === null ? ' idle' : ''}">${icon(ok === false ? 'x' : ok === null ? 'dot' : 'check')}</span><div><h3>${h}</h3>${body}</div></li>`;
      html += `<h2 class="x-h2">${t('proof.h')}</h2><ol class="x-proof">` +
        step(!!last.intact, t('p.fp'), `<code class="x-hash">${group(esc(last.digest))}</code><p>${t(last.intact ? 'p.fp.ok' : 'p.fp.bad')}</p>${copyBtn(last.digest)}`) +
        step(!!last.block_ok, `<a href="${blockHref}">${t('p.block', { n })}</a>`, `<code class="x-hash">${group(esc(last.hash))}</code><p>${t(last.block_ok ? 'p.block.ok' : 'p.block.bad')}</p>`) +
        step(!!last.prev_ok, n === 0 ? t('p.genesis') : t('p.prev', { n: n - 1 }), n === 0 ? '' : `<code class="x-hash">${group(esc(last.prev))}</code><p>${last.prev_ok ? t('p.prev.ok', { n }) : t('p.prev.bad')}</p>`) +
        step(last.next_ok === true ? true : last.next_ok === false ? false : null, last.next_ok == null ? t('p.last') : t('p.next', { n: n + 1 }), last.next_ok == null ? '' : `<p>${t(last.next_ok ? 'p.next.ok' : 'p.next.bad')}</p>`) +
        `</ol>`;
      if (hist.length > 1) html += `<h2 class="x-h2">${t('history.h')}</h2><ul class="x-list">${hist.map(e => `<li><div class="x-row narrow"><span class="t">${t('blockN', { n: Number(e.height) })}</span>${badge(e.state)}<span class="b">${e.intact ? t('ok') : t('bad')}</span><span class="d">${timeTag(e.at)}</span></div></li>`).join('')}</ul>`;
    }
    if (last && r.sealed) {
      const url = proofUrl(last.digest);
      html += `<div class="x-actions"><button type="button" class="x-btn" data-act="copy" data-v="${esc(url)}">${icon('link')}${t('copylink')}</button>` +
        (navigator.share ? `<button type="button" class="x-btn2" data-act="share" data-v="${esc(url)}">${icon('share')}${t('share')}</button>` : '') +
        `<button type="button" class="x-btn2" data-act="qr" data-v="${esc(url)}" aria-expanded="false">${icon('qr')}${t('qr')}</button></div><div id="qr"></div>`;
    }
    view.innerHTML = html;
    if (!r.sealed && r.state === 'PENDING') poll(seq, async () => { const x = await rpc('explorer_tx', { p_key: key }).catch(() => null); if (seq === S.seq && x && (x.sealed || x.state !== 'PENDING')) render(); });
  },

  async blocks(seq) {
    const st = await status(true); if (seq !== S.seq) return;
    if (st.role === 'visitor' && !st.public_feed) { view.innerHTML = lockHtml(); return; }
    view.innerHTML = `<h1 class="x-title">${t('blocks.h')}</h1><p class="x-lead">${t('blocks.p')}</p><div id="blocks"></div>`;
    S.blocks = []; S.blocksNext = null;
    await loadBlocks(seq, false);
  },

  async block(seq, key) { await blockView(seq, { p_height: Number(key) }, /^\d{1,9}$/.test(key)); },
  async hash(seq, key) { await blockView(seq, { p_hash: key }, /^[0-9a-f]{64}$/i.test(key)); },

  async verify(seq) {
    view.innerHTML = `<section class="x-hero"><h1>${t('home.h')}</h1><p>${t('home.p')}</p>${findForm()}</section><p class="x-private">${t('addr', { host: host() })}</p><h2 class="x-h2">${t('how.h')}</h2>${howList()}`;
    const i = $('#find input'); if (i && matchMedia('(pointer:fine)').matches) i.focus();
  },

  async about() {
    view.innerHTML = `<h1 class="x-title">${t('about.h')}</h1>${howList()}<div class="x-prose"><h2>${t('about.who.h')}</h2><ul><li>${t('about.who.v')}</li><li>${t('about.who.m')}</li><li>${t('about.who.o')}</li></ul>` +
      `<h2>${t('about.link.h')}</h2><p>${t('about.link.p')} ${t('addr', { host: host() })}</p><h2>${t('about.not.h')}</h2><p>${t('about.not.p')}</p></div>`;
  },

  async account(seq) {
    const { data } = await client().auth.getSession(); if (seq !== S.seq) return;
    if (!data || !data.session) {
      view.innerHTML = `<h1 class="x-title">${t('signin')}</h1><p class="x-lead">${t('acc.lead')}</p><div class="x-card"><form class="x-form" id="login">` +
        `<label>${t('acc.email')}<input type="email" name="email" autocomplete="username" required></label><label>${t('acc.pw')}<input type="password" name="password" autocomplete="current-password" required></label>` +
        `<p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('signin')}</button></form><p><a href="/#/signup">${t('acc.new')}</a></p><p><a href="/#/reset">${t('acc.forgot')}</a></p></div>`;
      return;
    }
    const aal = await client().auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null); if (seq !== S.seq) return;
    if (aal && aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') {
      view.innerHTML = `<h1 class="x-title">${t('acc.code.h')}</h1><p class="x-lead">${t('acc.code.p')}</p><div class="x-card"><form class="x-form" id="code">` +
        `<label>${t('acc.code')}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('acc.code.go')}</button></form>` +
        `<div class="x-actions"><button type="button" class="x-btn2" data-act="signout">${t('acc.out')}</button></div></div>`;
      return;
    }
    const st = await status(true); if (seq !== S.seq) return;
    const owner = st.role === 'owner';
    view.innerHTML = `<h1 class="x-title">${t('acc.h')}</h1><div class="x-card"><p>${t('acc.as')} <strong>${t(owner ? 'acc.owner' : 'acc.member')}</strong><br><bdi dir="ltr">${esc(data.session.user && data.session.user.email || '')}</bdi></p>` +
      `<div class="x-actions"><a class="x-btn" href="#/transactions">${t('nav.tx')}</a><button type="button" class="x-btn2" data-act="signout">${t('acc.out')}</button></div></div>` +
      (owner ? `<div class="x-card"><div class="x-switch"><div><h3 id="pubh">${t('pub.h')}</h3><p>${t('pub.p')}</p></div><button type="button" role="switch" aria-checked="${!!st.public_feed}" aria-labelledby="pubh" data-act="public"></button></div><div id="sure"></div></div>` +
        `<div class="x-card"><h3>${t('check.h')}</h3><button type="button" class="x-btn2" data-act="check">${t('check.go')}</button><p id="checked" role="status"></p></div>` : '');
  }
};

async function loadBlocks(seq, more) {
  const box = $('#blocks'); if (!box) return;
  let r;
  try { r = await rpc('explorer_blocks', more && S.blocksNext != null ? { p_before: S.blocksNext, p_limit: 12 } : { p_limit: 12 }); }
  catch (e) { if (seq === S.seq) { if (more) say(t('err.net')); else box.innerHTML = signInNeeded(e) ? lockHtml() : errorHtml(); } return; }
  if (seq !== S.seq) return;
  S.blocks = more ? S.blocks.concat(r.blocks || []) : (r.blocks || []);
  S.blocksNext = r.next == null ? null : r.next;
  box.innerHTML = `<ul class="x-list">${S.blocks.map(b => `<li><a class="x-row" href="#/block/${Number(b.height)}"><span class="t">${t('blockN', { n: Number(b.height) })}</span><span class="x-st ${sound(b) ? 'CONFIRMED' : 'REJECTED'}">${t(sound(b) ? 'ok' : 'bad')}</span>` +
    `<span class="m"><span class="x-pair ${tone(b.height)}">${short(b.hash)}</span></span><span class="b">${b.n != null ? t('blocks.n', { n: Number(b.n) }) : ''}</span><span class="d">${timeTag(b.at)}</span></a></li>`).join('')}</ul>` +
    (S.blocksNext != null && S.blocksNext > 0 ? `<div class="x-more"><button type="button" class="x-btn2" data-act="moreblocks">${t('more')}</button></div>` : '');
}

async function blockView(seq, args, valid) {
  const st = await status(); if (seq !== S.seq) return;
  let r = { found: false };
  if (valid) {
    try { r = await rpc('explorer_block', args); }
    catch (e) { if (seq !== S.seq) return; if (signInNeeded(e)) { view.innerHTML = lockHtml(); return; } throw e; }
  }
  if (seq !== S.seq) return;
  const back = backLink(st.role !== 'visitor' || st.public_feed ? '#/blocks' : '#/');
  if (!r.found) { view.innerHTML = back + verdict('bad', 'x', t('v.none.h'), t('bl.none')) + findForm(); return; }
  const n = Number(r.height), ok = sound(r);
  let html = back + (ok ? verdict('ok', 'check', t('bl.ok.h', { n }), t('bl.ok.p')) : verdict('bad', 'x', t('bl.bad.h', { n }), t('v.bad.p'))) +
    facts([[t('bl.at'), esc(when(r.at))], r.n != null ? [t('bl.count'), String(Number(r.n))] : null]) +
    `<h2 class="x-h2">${t('bl.hash')}</h2><code class="x-hash"><span class="x-pair ${tone(n)}">${short(r.hash)}</span> ${group(esc(String(r.hash).slice(8)))}</code>${copyBtn(r.hash)}` +
    (n > 0 ? `<h2 class="x-h2">${t('bl.prev')}</h2><code class="x-hash"><span class="x-pair ${tone(n - 1)}">${short(r.prev)}</span> ${group(esc(String(r.prev).slice(8)))}</code>` : '');
  if (r.items === null) html += `<p class="x-private">${t('bl.signin')}</p><div class="x-actions"><a class="x-btn2" href="#/account">${t('signin')}</a></div>`;
  else {
    const withAmount = (r.items || []).some(x => x.amount != null);
    html += `<h2 class="x-h2">${t(st.role === 'member' ? 'bl.mine' : 'bl.items')}</h2>` + ((r.items || []).length ? `<ul class="x-list">${r.items.map(x => `<li><a class="x-row${withAmount ? '' : ' narrow'}" href="${txHref(x.digest)}"><span class="t">${typeName(x.type)}</span>${badge(x.state)}` +
      `${withAmount ? `<span class="m${x.dir === 'in' ? ' in' : ''}">${amount(x)}</span>` : ''}<span class="b">${x.intact ? t('ok') : t('bad')}</span><span class="d"><bdi dir="ltr">${short(x.digest)}</bdi></span></a></li>`).join('')}</ul>`
      : empty(t(st.role === 'member' ? 'bl.nomine' : 'feed.empty')));
    html += `<div class="x-actions">${n > 0 ? `<a class="x-btn2" href="#/block/${n - 1}">${t('bl.before')}</a>` : ''}${r.next_ok != null ? `<a class="x-btn2" href="#/block/${n + 1}">${t('bl.after')}</a>` : ''}</div>`;
  }
  view.innerHTML = html;
}

/* ---------- navigation ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('/');
  let arg = i < 0 ? '' : h.slice(i + 1);
  try { arg = decodeURIComponent(arg); } catch (e) { /* lien abîmé : « introuvable » */ }
  return { page: (i < 0 ? h : h.slice(0, i)) || 'home', arg };
}
let first = true;
async function render() {
  const seq = ++S.seq, { page, arg } = route(), key = VIEWS[page] ? page : 'home';
  clearInterval(S.timer); S.items = []; S.next = null; S.seen = new Set();
  const tab = { tx: 'transactions', block: 'blocks', hash: 'blocks' }[key] || key;
  $$('[data-page]').forEach(a => a.dataset.page === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (!view.firstChild) view.innerHTML = `<p class="x-empty">${t('loading')}</p>`;
  try { await VIEWS[key](seq, arg); }
  catch (e) { if (seq === S.seq) view.innerHTML = errorHtml(); }
  if (seq !== S.seq) return;
  if (!first) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
  first = false;
  try { const { data } = await client().auth.getSession(); $('#accountText').textContent = t(data && data.session ? 'mine' : 'signin'); } catch (e) { /* rien */ }
}

/* une connexion est annoncée deux fois (par le formulaire et par la bibliothèque) : un seul affichage, sinon une saisie en cours serait effacée */
let renderTimer = 0;
function schedule() { clearTimeout(renderTimer); renderTimer = setTimeout(render, 0); }

/* ---------- recherche ---------- */
function parseQuery(s) {
  s = String(s || '').trim();
  const m = s.match(/#\/(?:tx|receipt|hash|block)\/([^?#\s]+)/i);
  if (m) { try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; } }
  s = s.replace(/[\s\u200B\u200E\u200F]+/g, '');
  return /^[0-9a-f]{64}$/i.test(s) ? s.toLowerCase() : s;
}
async function find(form) {
  const q = parseQuery(form.q.value), msg = $('#findMsg'), btn = form.querySelector('button');
  if (!q) { form.q.focus(); return; }
  btn.disabled = true; if (msg) msg.textContent = '';
  try {
    const r = await rpc('explorer_find', { p_q: q });
    if (r.type === 'tx') location.hash = txHref(r.key);
    else if (r.type === 'block') location.hash = '#/block/' + Number(r.key);
    else if (r.type === 'block_hash') location.hash = '#/hash/' + encodeURIComponent(r.key);
    else if (msg) { const st = await status().catch(() => null); msg.textContent = t(st && st.role === 'visitor' && !/^[0-9a-f]{64}$|^\d+$/.test(q) ? 'q.noneRef' : 'q.none'); }
  } catch (e) { if (msg) msg.textContent = t('err.net'); }
  btn.disabled = false;
}

/* ---------- gestes ---------- */
let sayTimer = 0;
function say(m) { const el = $('#say'); el.textContent = m; clearTimeout(sayTimer); sayTimer = setTimeout(() => { el.textContent = ''; }, 2600); }
async function copy(v) { try { await navigator.clipboard.writeText(v); say(t('copied')); } catch (e) { say(t('copyfail')); } }
function loadQr() {
  if (typeof window.qrcode === 'function') return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/js/vendor/qrcode.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
async function publicSet(on) {
  try { await rpc('explorer_public_set', { p_on: on }); S.st = null; render(); }
  catch (e) { say(t('err.generic')); }
}
const ACT = {
  skip(b, e) { e.preventDefault(); view.focus(); },
  theme() { const next = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = next; try { localStorage.setItem('amvora-explorer-theme', next); } catch (e) { /* rien */ } chrome(); },
  copy(b) { copy(b.dataset.v); },
  async share(b) { try { await navigator.share({ title: t('share.title'), url: b.dataset.v }); } catch (e) { if (e && e.name !== 'AbortError') copy(b.dataset.v); } },
  async qr(b) {
    const box = $('#qr'); if (!box) return;
    if (box.firstChild) { box.innerHTML = ''; b.setAttribute('aria-expanded', 'false'); return; }
    try { await loadQr(); const q = window.qrcode(0, 'M'); q.addData(b.dataset.v); q.make(); box.innerHTML = `<div class="x-qr">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>`; b.setAttribute('aria-expanded', 'true'); }
    catch (e) { say(t('err.generic')); }
  },
  retry() { S.st = null; render(); },
  more() { loadFeed(S.seq, { limit: 20, more: true }); },
  moreblocks() { loadBlocks(S.seq, true); },
  filter(b) { S.filter = b.dataset.v; $$('[data-act="filter"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); S.items = []; S.next = null; S.seen = new Set(); const box = $('#feed'); if (box) delete box.dataset.sig; loadFeed(S.seq, { limit: 20 }); },
  async signout() { try { await client().auth.signOut({ scope: 'local' }); } catch (e) { /* la session locale est retirée de toute façon */ } S.st = null; S.filter = ''; schedule(); },
  public(b) {
    if (b.getAttribute('aria-checked') === 'true') return publicSet(false);
    $('#sure').innerHTML = `<p class="x-err">${t('pub.sure')}</p><div class="x-actions"><button type="button" class="x-btn" data-act="publicyes">${t('pub.yes')}</button><button type="button" class="x-btn2" data-act="publicno">${t('pub.no')}</button></div>`;
  },
  publicyes() { publicSet(true); },
  publicno() { $('#sure').innerHTML = ''; },
  async check(b) {
    const out = $('#checked'); b.disabled = true; out.className = ''; out.textContent = t('loading');
    try {
      const r = await rpc('amvora_verify');
      out.className = r.ok ? 'x-private' : 'x-err';
      out.textContent = r.ok ? t('check.ok', { blocks: r.blocks, entries: r.entries }) : t('check.bad', { b: r.bad_block ?? '-', a: (r.altered || []).join(', ') || '-' });
    } catch (e) { out.className = 'x-err'; out.textContent = t('err.generic'); }
    b.disabled = false;
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b, e); });
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'find') return find(f);
  const err = $('#err'), btn = f.querySelector('button[type=submit]');
  btn.disabled = true; if (err) err.textContent = '';
  try {
    if (f.id === 'login') {
      const { error } = await client().auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) { if (err) err.textContent = t(/fetch|network/i.test(error.message) ? 'err.net' : 'err.login'); btn.disabled = false; return; }
    } else if (f.id === 'code') {
      const list = await client().auth.mfa.listFactors();
      const factor = ((list.data && list.data.totp) || []).find(x => x.status === 'verified');
      const res = factor ? await client().auth.mfa.challengeAndVerify({ factorId: factor.id, code: f.code.value.trim() }) : { error: true };
      if (res.error) { if (err) err.textContent = t('err.code'); btn.disabled = false; return; }
    }
    S.st = null; schedule();
  } catch (x) { if (err) err.textContent = t('err.net'); btn.disabled = false; }
});

/* ---------- habillage ---------- */
function chrome() {
  root.lang = L; root.dir = L === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  $('#accountText').textContent = t(S.uid ? 'mine' : 'signin');
  document.title = t('title');
  $('#nav').setAttribute('aria-label', t('sections'));
  $('#lang').setAttribute('aria-label', t('lang')); $('#lang').value = L;
  const dark = root.dataset.theme === 'dark';
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon'); $('#theme').setAttribute('aria-label', t('theme'));
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = dark ? '#070A13' : '#F2F5FB';
}
$('#lang').addEventListener('change', e => { L = T[e.target.value] ? e.target.value : 'en'; try { localStorage.setItem('amvora-explorer-lang', L); } catch (x) { /* rien */ } chrome(); render(); });
window.addEventListener('hashchange', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden) $$('time[data-at]').forEach(el => { el.textContent = ago(Number(el.dataset.at)); }); });

function start() {
  chrome();
  if (!window.supabase || !window.supabase.createClient || typeof SUPABASE_URL === 'undefined') { view.innerHTML = errorHtml(); return; }
  client().auth.onAuthStateChange((event, session) => {
    const uid = session && session.user ? session.user.id : null;
    if (event === 'INITIAL_SESSION') { S.uid = uid; return; }
    if (uid !== S.uid) { S.uid = uid; S.st = null; S.filter = ''; schedule(); }
  });
  render();
}
start();
})();
