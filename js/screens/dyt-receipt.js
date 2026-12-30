/* =====================================================================
   Amvora — Composant « Reçu de transaction » v1.0  (vanilla JS, sans dépendance
   sauf ./vendor/qrcode.js pour le QR de vérification)
   Usage :
     DYTReceipt.mount(el, data, { lang:'fr', theme:'dark', entrance:'rise', animate:true })
   ---------------------------------------------------------------------
   19.3.0 — copie du kit du propriétaire (brand/dyt-kit/receipt/dyt-receipt.js, 30/11/2026). Tout ce qui dessine le reçu est INCHANGÉ ; seuls ces points diffèrent
   (tests/ux/receipt-kit.test.mjs compare le rendu pixel par pixel avec la démo du kit) :
     1. une ligne sans donnée n'est pas dessinée (le kit suppose que tous les champs existent) ; aucun motif de refus n'est inventé : sans motif du serveur, pas de ligne « Motif » ;
     2. trois opérations de l'application que les cinq types du kit ne couvrent pas : « topup » (transfert de crédit), « transfer » (anciens transferts d'argent), « credit » (fonds reçus,
        bonus, crédit de l'administrateur) — mêmes mots, mêmes lignes, mêmes animations ;
     3. la contre-valeur en USD est facultative (jamais inventée), le prix d'un échange peut s'écrire dans l'autre sens (le côté qui vaut plus de 1 d'abord) ;
     4. un titre peut être précisé (« Annulé » au lieu de « refusé »), le bouton retour appelle opts.onBack, les identifiants insérés dans le HTML sont échappés ;
     5. image PNG : une valeur longue (nom masqué de 40 signes) est réduite pour tenir sur sa ligne ;
     6. 19.3.1 — AUCUN bloc « Suivi » (la frise Soumis / En cours / Confirmé), à la demande du propriétaire : le statut reste dit par le badge, le titre et la pastille ;
        le ticket commence directement par « Détails ». (Retirés avec lui : la fonction track(), l'aide hm(), les textes « Suivi » et les noms d'étapes, et les règles .rc-track du CSS.)
     7. 19.3.2 — à la demande du propriétaire (captures annotées), quatre éléments du kit n'existent plus : la pastille d'état sous le montant (« Vérifié par le serveur Amvora »…), la note sous le ticket
        (« Rien n'est « confirmé » tant que le serveur ne l'a pas confirmé… »), la ligne « Référence » (la référence reste dans le QR, l'image PNG et le texte de partage) et le bouton de copie du TID.
        (Retirés avec eux : les textes chip / chipNoCredit / legal et les règles .rc-chip / .rc-legal du CSS.)
     8. 19.3.3 — à la demande du propriétaire (captures annotées d'un échange), deux éléments de plus n'existent plus : la ligne « Sécurité — Code à 6 chiffres vérifié » (le champ pin n'est plus lu)
        et la mention « par le serveur · valide 30 s » sous le prix fixé d'un échange (la ligne « Prix fixé » reste). (Retirés avec eux : les textes security / pin / priceNote.)
   ===================================================================== */
(function (global) {
  'use strict';

  /* ---------------- Textes (FR / EN / AR) ---------------- */
  var I18N = {
    fr: {
      receipt: 'Reçu', back: 'Retour', share: 'Partager', download: 'Télécharger',
      title: {
        swap: { submitted: 'Échange soumis', pending: 'Échange en cours', confirmed: 'Échange confirmé', failed: 'Échange refusé' },
        deposit: { submitted: 'Dépôt détecté', pending: 'Dépôt en vérification', confirmed: 'Dépôt crédité', failed: 'Dépôt refusé' },
        send: { submitted: 'Envoi soumis', pending: 'Envoi en cours', confirmed: 'Envoi confirmé', failed: 'Envoi échoué' },
        withdraw_bank: { submitted: 'Retrait demandé', pending: 'Retrait en vérification', confirmed: 'Retrait effectué', failed: 'Retrait refusé' },
        withdraw_crypto: { submitted: 'Retrait demandé', pending: 'Retrait en vérification', confirmed: 'Retrait envoyé', failed: 'Retrait refusé' }
      },
      type: { swap: 'Échange', deposit: 'Dépôt crypto', send: 'Envoi à un utilisateur', withdraw_bank: 'Retrait bancaire', withdraw_crypto: 'Retrait crypto' },
      k: { type: 'Type', date: 'Date et heure', ref: 'Référence', pay: 'Vous payez', get: 'Vous recevez', price: 'Prix fixé',
        fee: 'Frais', network: 'Réseau', from: 'Adresse d’origine', to: 'Adresse de destination', hash: 'Hash de transaction', recipient: 'Destinataire',
        bank: 'Banque', iban: 'Compte (IBAN)', beneficiary: 'Bénéficiaire', netFee: 'Frais de réseau', total: 'Total débité',
        reason: 'Motif', conf: 'Confirmations', details: 'Détails', account: 'Compte crédité' },
      free: 'Gratuit · 0 %', copied: 'Copié dans le presse-papiers', shared: 'Résumé copié — prêt à partager', saved: 'Image du reçu téléchargée',
      seal: 'Reçu authentique', sealP: 'Scannez le QR pour vérifier cette opération dans l’app Amvora.', sealL: 'Scannez ou touchez le QR pour vérifier cette opération en ligne.',
      approx: '≈', yourWallet: 'Votre portefeuille Amvora'
    },
    en: {
      receipt: 'Receipt', back: 'Back', share: 'Share', download: 'Download',
      title: {
        swap: { submitted: 'Swap submitted', pending: 'Swap in progress', confirmed: 'Swap confirmed', failed: 'Swap declined' },
        deposit: { submitted: 'Deposit detected', pending: 'Deposit being checked', confirmed: 'Deposit credited', failed: 'Deposit declined' },
        send: { submitted: 'Send submitted', pending: 'Send in progress', confirmed: 'Send confirmed', failed: 'Send failed' },
        withdraw_bank: { submitted: 'Withdrawal requested', pending: 'Withdrawal being checked', confirmed: 'Withdrawal completed', failed: 'Withdrawal declined' },
        withdraw_crypto: { submitted: 'Withdrawal requested', pending: 'Withdrawal being checked', confirmed: 'Withdrawal sent', failed: 'Withdrawal declined' }
      },
      type: { swap: 'Swap', deposit: 'Crypto deposit', send: 'Send to a user', withdraw_bank: 'Bank withdrawal', withdraw_crypto: 'Crypto withdrawal' },
      k: { type: 'Type', date: 'Date & time', ref: 'Reference', pay: 'You pay', get: 'You receive', price: 'Fixed price',
        fee: 'Fees', network: 'Network', from: 'From address', to: 'To address', hash: 'Transaction hash', recipient: 'Recipient',
        bank: 'Bank', iban: 'Account (IBAN)', beneficiary: 'Beneficiary', netFee: 'Network fee', total: 'Total debited',
        reason: 'Reason', conf: 'Confirmations', details: 'Details', account: 'Credited to' },
      free: 'Free · 0%', copied: 'Copied to clipboard', shared: 'Summary copied — ready to share', saved: 'Receipt image downloaded',
      seal: 'Authentic receipt', sealP: 'Scan the QR code to verify this operation in the Amvora app.', sealL: 'Scan or tap the QR code to verify this operation online.',
      approx: '≈', yourWallet: 'Your Amvora wallet'
    },
    ar: {
      receipt: 'الإيصال', back: 'رجوع', share: 'مشاركة', download: 'تنزيل',
      title: {
        swap: { submitted: 'تم إرسال التحويل', pending: 'التحويل قيد التنفيذ', confirmed: 'تم تأكيد التحويل', failed: 'تم رفض التحويل' },
        deposit: { submitted: 'تم رصد الإيداع', pending: 'جارٍ التحقق من الإيداع', confirmed: 'تمت إضافة الإيداع', failed: 'تم رفض الإيداع' },
        send: { submitted: 'تم إرسال الطلب', pending: 'الإرسال قيد التنفيذ', confirmed: 'تم تأكيد الإرسال', failed: 'فشل الإرسال' },
        withdraw_bank: { submitted: 'تم طلب السحب', pending: 'جارٍ التحقق من السحب', confirmed: 'تم السحب', failed: 'تم رفض السحب' },
        withdraw_crypto: { submitted: 'تم طلب السحب', pending: 'جارٍ التحقق من السحب', confirmed: 'تم إرسال السحب', failed: 'تم رفض السحب' }
      },
      type: { swap: 'تحويل', deposit: 'إيداع عملة رقمية', send: 'إرسال إلى مستخدم', withdraw_bank: 'سحب بنكي', withdraw_crypto: 'سحب عملة رقمية' },
      k: { type: 'النوع', date: 'التاريخ والوقت', ref: 'المرجع', pay: 'تدفع', get: 'تستلم', price: 'السعر الثابت',
        fee: 'الرسوم', network: 'الشبكة', from: 'عنوان المصدر', to: 'عنوان الوجهة', hash: 'معرّف المعاملة', recipient: 'المستلم',
        bank: 'البنك', iban: 'الحساب (IBAN)', beneficiary: 'المستفيد', netFee: 'رسوم الشبكة', total: 'إجمالي الخصم',
        reason: 'السبب', conf: 'التأكيدات', details: 'التفاصيل', account: 'أُضيف إلى' },
      free: 'مجاني · 0٪', copied: 'تم النسخ', shared: 'تم نسخ الملخص للمشاركة', saved: 'تم تنزيل صورة الإيصال',
      seal: 'إيصال موثّق', sealP: 'امسح رمز QR للتحقق من هذه العملية في تطبيق Amvora.', sealL: 'امسح رمز QR أو المسه للتحقق من هذه العملية عبر الإنترنت.',
      approx: '≈', yourWallet: 'محفظتك في Amvora'
    }
  };

  /* 19.3.0 — operations of the app that the five kit types do not cover (same wording style as the kit) */
  var XT = {
    fr: { title: { topup: { submitted: 'Transfert de crédit soumis', pending: 'Transfert de crédit en cours', confirmed: 'Crédit transféré', failed: 'Transfert de crédit refusé' },
                   transfer: { submitted: 'Transfert soumis', pending: 'Transfert en cours', confirmed: 'Transfert effectué', failed: 'Transfert refusé' },
                   bill: { submitted: 'Facture soumise', pending: 'Facture en cours', confirmed: 'Facture payée', failed: 'Facture refusée' },
                   gift: { submitted: 'Carte cadeau soumise', pending: 'Carte cadeau en cours', confirmed: 'Carte cadeau achetée', failed: 'Carte cadeau refusée' },
                   credit: { submitted: 'Crédit détecté', pending: 'Crédit en cours', confirmed: 'Fonds reçus', failed: 'Crédit refusé' } },
          type: { topup: 'Transfert de crédit', transfer: 'Transfert d’argent', bill: 'Paiement de facture', gift: 'Carte cadeau', credit: 'Fonds reçus' },
          k: { operator: 'Opérateur', number: 'Numéro', name: 'Nom', tid: 'TID', service: 'Service', card: 'Carte', sender: 'Expéditeur', source: 'Source', amountPaid: 'Montant' } },
    en: { title: { topup: { submitted: 'Credit transfer submitted', pending: 'Credit transfer in progress', confirmed: 'Credit transferred', failed: 'Credit transfer declined' },
                   transfer: { submitted: 'Transfer submitted', pending: 'Transfer in progress', confirmed: 'Transfer completed', failed: 'Transfer declined' },
                   bill: { submitted: 'Bill submitted', pending: 'Bill in progress', confirmed: 'Bill paid', failed: 'Bill declined' },
                   gift: { submitted: 'Gift card submitted', pending: 'Gift card in progress', confirmed: 'Gift card purchased', failed: 'Gift card declined' },
                   credit: { submitted: 'Credit detected', pending: 'Credit in progress', confirmed: 'Funds received', failed: 'Credit declined' } },
          type: { topup: 'Credit transfer', transfer: 'Money transfer', bill: 'Bill payment', gift: 'Gift card', credit: 'Funds received' },
          k: { operator: 'Operator', number: 'Number', name: 'Name', tid: 'TID', service: 'Service', card: 'Card', sender: 'Sender', source: 'Source', amountPaid: 'Amount' } },
    ar: { title: { topup: { submitted: 'تم إرسال تحويل الرصيد', pending: 'تحويل الرصيد قيد التنفيذ', confirmed: 'تم تحويل الرصيد', failed: 'تم رفض تحويل الرصيد' },
                   transfer: { submitted: 'تم إرسال التحويل', pending: 'التحويل قيد التنفيذ', confirmed: 'تم تنفيذ التحويل', failed: 'تم رفض التحويل' },
                   bill: { submitted: 'تم إرسال الفاتورة', pending: 'الفاتورة قيد التنفيذ', confirmed: 'تم دفع الفاتورة', failed: 'تم رفض الفاتورة' },
                   gift: { submitted: 'تم إرسال بطاقة الهدية', pending: 'بطاقة الهدية قيد التنفيذ', confirmed: 'تم شراء بطاقة الهدية', failed: 'تم رفض بطاقة الهدية' },
                   credit: { submitted: 'تم رصد الرصيد', pending: 'الإضافة قيد التنفيذ', confirmed: 'تم استلام الأموال', failed: 'تم رفض الإضافة' } },
          type: { topup: 'تحويل رصيد', transfer: 'تحويل أموال', bill: 'دفع فاتورة', gift: 'بطاقة هدية', credit: 'أموال مستلمة' },
          k: { operator: 'المشغّل', number: 'الرقم', name: 'الاسم', tid: 'TID', service: 'الخدمة', card: 'البطاقة', sender: 'المرسل', source: 'المصدر', amountPaid: 'المبلغ' } }
  };
  ['fr', 'en', 'ar'].forEach(function (l) { Object.assign(I18N[l].title, XT[l].title); Object.assign(I18N[l].type, XT[l].type); Object.assign(I18N[l].k, XT[l].k); });

  /* ---------------- Données d'exemple ---------------- */
  var NOW = Date.UTC(2026, 10, 30, 9, 42, 18);
  var SAMPLES = {
    swap: { type: 'swap', direction: 'in', amount: 0.02512, asset: 'BTC', decimals: 5, fiat: 2384.10, ref: 'DYT-SW-7F3K-29QX',
      pay: { amount: 2384.10, asset: 'USDT', decimals: 2 }, price: 94908.12, priceAsset: 'USDT', fee: 0, pin: true,
      times: [NOW, NOW + 2000, NOW + 9000] },
    deposit: { type: 'deposit', direction: 'in', amount: 250, asset: 'USDT', decimals: 2, fiat: 250, ref: 'DYT-DP-4M8A-11ZT',
      network: 'Ethereum (ERC-20)', from: '0x8f3C9a1b5e2D7c40A61f9B2e3d4C5b6A7e81D2aF', hash: '0x5a1e9c7b3f0d2e8a4c6b1f9e7d3a5c2b8e0f4a6d1c3b5e7f9a2d4c6e8b0a1f3e',
      conf: '12 / 12', fee: 0, times: [NOW, NOW + 60000, NOW + 240000] },
    send: { type: 'send', direction: 'out', amount: 0.35, asset: 'ETH', decimals: 4, fiat: 1158.58, ref: 'DYT-TR-9C2D-60LM',
      recipient: { name: 'Youssef A.', id: 'DYT-482 107', email: 'y•••@gmail.com' }, fee: 0, pin: true,
      times: [NOW, NOW + 1500, NOW + 4000] },
    withdraw_bank: { type: 'withdraw_bank', direction: 'out', amount: 150, asset: 'OMR', decimals: 3, fiat: 389.6, ref: 'DYT-WB-2H7P-83RS',
      bank: 'Bank Muscat', iban: 'OM81 0270 •••• •••• 4821', beneficiary: 'Sajad Ajmi', fee: 0.5, feeAsset: 'OMR', pin: true,
      times: [NOW, NOW + 3600000, NOW + 7200000] },
    withdraw_crypto: { type: 'withdraw_crypto', direction: 'out', amount: 120, asset: 'XRP', decimals: 2, fiat: 208.0, ref: 'DYT-WC-6T1N-47BV',
      network: 'XRP Ledger', to: 'rPEPPER7kfTD9w2To4CQk6UCfuHM9c6GDY', hash: 'E3FE6EA3D48F0C2B639448020EA4F03D4F4F8FFDB243A852A0F59177921B4879',
      fee: 0.2, feeAsset: 'XRP', pin: true, times: [NOW, NOW + 30000, NOW + 90000] }
  };

  /* ---------------- Icônes ---------------- */
  var IC = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    share: '<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 002 2h10a2 2 0 002-2v-5"/>',
    down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    x: '<path d="M7 7l10 10M17 7L7 17"/>',
    dots: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>'
  };
  /* 20.1.1.77 — une icône par ligne : des tracés seuls, dessinés à l'écran (svg) comme sur l'image téléchargée (Path2D) */
  var P = {
    tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', cal: 'M4 6.5h16V20H4zM4 10.5h16M8 3.5V8M16 3.5V8', price: 'M4 18l5-6 4 3 7-9M15 6h5v5', pct: 'M6 18 18 6M7 5a2 2 0 100 4 2 2 0 000-4zM17 15a2 2 0 100 4 2 2 0 000-4z',
    net: 'M12 4a2 2 0 100 4 2 2 0 000-4zM5 16a2 2 0 100 4 2 2 0 000-4zM19 16a2 2 0 100 4 2 2 0 000-4zM12 8v4M12 12l-6 4.5M12 12l6 4.5', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4.5 20.5c.7-4 3.5-6 7.5-6s6.800 2 7.5 6',
    wallet: 'M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 7l11-3v3M16 13.5h.01', bank: 'M3 9.5 12 4l9 5.5zM6 12.5V17M12 12.5V17M18 12.5V17M3.5 20.5h17', hash: 'M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16',
    phone: 'M9 2.5h6A2.5 2.5 0 0117.5 5v14a2.5 2.5 0 01-2.5 2.5H9A2.5 2.5 0 016.5 19V5A2.5 2.5 0 019 2.5zM11 18.5h2', signal: 'M5 20v-3M10 20v-7M15 20V9M20 20V4', sum: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
    card: 'M3 6h18v12H3zM3 10h18M7 14.5h3', ok: 'M5 12.5l4.5 4.5L19 7.5', info: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM12 11v5M12 8h.01'
  };
  var KI = { type: 'tag', date: 'cal', price: 'price', fee: 'pct', netFee: 'pct', network: 'net', from: 'wallet', to: 'wallet', account: 'wallet', conf: 'ok', hash: 'hash', recipient: 'user', beneficiary: 'user', name: 'user', sender: 'user', bank: 'bank', iban: 'card', total: 'sum', amountPaid: 'sum', operator: 'signal', number: 'phone', tid: 'hash', service: 'bank', card: 'card', source: 'wallet', reason: 'info' };
  function icOf(label, T) { for (var k in KI) if (T.k[k] === label) return P[KI[k]]; return P.info; }
  function svg(name, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + IC[name] + '</svg>'; }
  var SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3zm-1.2 13.6l6-6-1.4-1.4-4.6 4.6-2.2-2.2-1.4 1.4 3.6 3.6z"/></svg>';

  /* ---------------- Formatage ---------------- */
  function loc(lang) { return lang === 'ar' ? 'ar-OM-u-nu-latn' : (lang === 'fr' ? 'fr-FR' : 'en-GB'); }
  function fmt(n, dec, lang) { return new Intl.NumberFormat(loc(lang), { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n); }
  function usd(n, lang) { return new Intl.NumberFormat(loc(lang), { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }).format(n); }
  function dt(t, lang) { return new Intl.DateTimeFormat(loc(lang), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Muscat' }).format(t); }
  function mid(s, a, b) { return s.length > a + b + 3 ? s.slice(0, a) + '…' + s.slice(-b) : s; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------- Lignes par type ---------------- */
  /* a row without data is not drawn (19.3.0); the kit's rows and order are kept */
  function rows(d, T, lang) {
    var r = [];
    function add(k, v, o) { if (v == null || v === '') return; r.push({ k: k, v: v, ic: icOf(k, T), copy: o && o.copy, mono: o && o.mono, cls: o && o.cls, op: o && o.op, sub: o && o.sub, wrap: o && o.wrap }); }
    var feeTxt = function (n, dec, asset) { return fmt(n, dec, lang) + ' ' + asset; };
    add(T.k.type, T.type[d.type]);
    if (d.times && d.times[0]) add(T.k.date, dt(d.times[0], lang));
    if (d.type === 'swap') {
      if (d.price) add(T.k.price, '1 ' + (d.priceBase || d.asset) + ' = ' + fmt(d.price, d.priceDec != null ? d.priceDec : 2, lang) + ' ' + d.priceAsset);
      add(T.k.fee, d.fee > 0 ? feeTxt(d.fee, d.feeDec != null ? d.feeDec : 2, d.feeAsset || d.asset) : T.free, { cls: d.fee > 0 ? '' : 'hl' });
    }
    if (d.type === 'deposit') {
      add(T.k.network, d.network);
      if (d.from) add(T.k.from, mid(d.from, 6, 4), { copy: d.from, mono: 1 });
      if (d.status !== 'failed') add(T.k.account, T.yourWallet);
      if (d.status !== 'failed' && d.conf) add(T.k.conf, d.status === 'confirmed' ? d.conf : (d.confNow || ''), { cls: d.status === 'confirmed' ? 'ok' : '' });
      if (d.hash) add(T.k.hash, mid(d.hash, 6, 4), { copy: d.hash, mono: 1 });
    }
    if (d.type === 'send') {
      if (d.recipient) add(T.k.recipient, d.recipient.name, { sub: [d.recipient.id, d.recipient.email].filter(Boolean).join(' · ') });
      add(T.k.fee, d.fee > 0 ? feeTxt(d.fee, d.feeDec != null ? d.feeDec : 2, d.feeAsset || d.asset) : T.free, { cls: d.fee > 0 ? '' : 'hl' });
    }
    if (d.type === 'withdraw_bank') {
      add(T.k.bank, d.bank);
      add(T.k.beneficiary, d.beneficiary);
      add(T.k.iban, d.iban, { mono: 1 });
      add(T.k.fee, feeTxt(d.fee || 0, 3, d.feeAsset || d.asset));
      add(T.k.total, fmt(d.amount + (d.fee || 0), 3, lang) + ' ' + d.asset);
    }
    if (d.type === 'withdraw_crypto') {
      add(T.k.network, d.network);
      if (d.to) add(T.k.to, mid(d.to, 6, 4), { copy: d.to, mono: 1 });
      add(T.k.netFee, feeTxt(d.fee || 0, d.decimals, d.feeAsset || d.asset));
      add(T.k.total, fmt(d.amount + (d.fee || 0), d.decimals, lang) + ' ' + d.asset);
      if (d.status === 'confirmed' && d.hash) add(T.k.hash, mid(d.hash, 6, 4), { copy: d.hash, mono: 1 });
    }
    if (d.type === 'topup') {
      add(T.k.operator, d.operator, { op: 1 });
      add(T.k.number, d.number, { mono: 1 });
      add(T.k.name, d.name, { wrap: 1 });
      add(T.k.tid, d.tid, { mono: 1 });
    }
    if (d.type === 'transfer') {
      add(T.k.beneficiary, d.name);
      add(T.k.number, d.number, { mono: 1 });
      add(T.k.service, d.service);
      if (d.fee > 0) add(T.k.fee, feeTxt(d.fee, d.feeDec != null ? d.feeDec : 3, d.feeAsset || d.asset));
      if (d.total != null && Math.abs(d.total - d.amount) > 1e-9) add(T.k.total, fmt(d.total, d.decimals, lang) + ' ' + d.asset);
    }
    if (d.type === 'bill') {                                    /* 20.0.4 — a bill paid by the administrator: operator and number / account, nothing else */
      add(T.k.operator, d.operator, { op: 1 });
      add(T.k.number, d.number, { mono: 1 });
    }
    if (d.type === 'gift') {                                    /* 20.1.1.19 — a gift card bought for the person: the service and the card, nothing else */
      add(T.k.service, d.operator);
      add(T.k.card, d.card, { wrap: 1 });
    }
    if (d.type === 'credit') {
      add(T.k.source, d.source);
    }
    if (d.status === 'failed' && d.reason) add(T.k.reason, d.reason);
    return r;
  }

  /* logo officiel de l'opérateur (js/data/brand-marks.js) ; aucun logo connu : rien */
  function opMark(name) { var id = String(name || '').toUpperCase().replace(/ /g, '_'); try { return BrandMarks.plate(id, 'rc-op'); } catch (e) { return ''; } }

  function glyphFor(status) {
    if (status === 'confirmed') return '<svg class="glyph" viewBox="0 0 24 24"><path style="--len:22" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    if (status === 'failed') return '<svg class="glyph" viewBox="0 0 24 24"><path style="--len:15" d="M7 7l10 10"/><path style="--len:15" d="M17 7L7 17"/></svg>';
    if (status === 'pending') return '<svg class="glyph" viewBox="0 0 24 24" style="width:30px;height:30px"><path style="--len:24" d="M12 7.5V12l3 2"/><circle cx="12" cy="12" r="8.5" style="stroke-width:2.4"/></svg>';
    return '<svg class="glyph" viewBox="0 0 24 24" style="width:30px;height:30px"><path style="--len:24" d="M12 17V7M7.5 11.5L12 7l4.5 4.5"/></svg>';
  }

  function qrSVG(text) {
    if (!global.qrcode) return '';
    var q = global.qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), p = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) p += 'M' + x + ' ' + y + 'h1v1h-1z';
    return '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"><path fill="#090B09" d="' + p + '"/></svg>';
  }

  var WAVES = '<svg class="rc-waves" viewBox="0 0 420 90" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rcw" x1="0" x2="1"><stop stop-color="#7B61FF" stop-opacity="0"/><stop offset=".6" stop-color="#7B61FF" stop-opacity=".35"/><stop offset="1" stop-color="#7B61FF" stop-opacity="0"/></linearGradient></defs><g fill="none" stroke="url(#rcw)"><path d="M0 70C70 52 110 56 170 66s100 12 150-8 70-26 100-14" stroke-width="1.6"/><path d="M0 82c60-22 120-16 180-6s100 10 150-6 60-20 90-10" opacity=".6"/></g></svg>';

  /* ---------------- Rendu HTML ---------------- */
  function html(d, o) {
    var lang = o.lang, T = I18N[lang], st = d.status;
    var sign = d.direction === 'in' ? '+' : '−';
    d.times = d.times || [];
    var R = rows(d, T, lang), i = 0;
    var h = '';
    h += '<div class="rc-top"><button class="rc-icon-btn" type="button" data-act="back" aria-label="' + T.back + '">' + svg('back', 'rc-flip') + '</button>'
      + '<h2>' + T.receipt + '</h2><button class="rc-icon-btn" type="button" data-act="share" aria-label="' + T.share + '">' + svg('share') + '</button></div>';
    var rid = String(d.ref).replace(/[^A-Za-z0-9_-]/g, '');
    h += '<article class="rc-ticket" aria-labelledby="rc-t-' + rid + '"><div class="rc-shine" aria-hidden="true"></div>';
    h += '<header class="rc-head">' + WAVES
      + '<div class="rc-badge" aria-hidden="true"><span class="ring"></span><span class="ring r2"></span>'
      + '<svg class="arc" viewBox="0 0 84 84"><circle cx="42" cy="42" r="39"/></svg><span class="core">' + glyphFor(st) + '</span></div>'
      + '<p class="rc-title" id="rc-t-' + rid + '"><span class="dot"></span>' + esc(d.titleOverride || T.title[d.type][st]) + '</p>'
      + '<p class="rc-amount num" aria-label="' + sign + fmt(d.amount, d.decimals, lang) + ' ' + d.asset + '"><bdi><span class="' + (d.direction === 'in' ? 'sign-in' : '') + '">' + sign + '</span><span class="cnt" data-to="' + d.amount + '" data-dec="' + d.decimals + '">' + fmt(d.amount, d.decimals, lang) + '</span></bdi><span class="unit">' + d.asset + '</span></p>'
      + (d.fiat != null ? '<p class="rc-fiat num">' + T.approx + ' ' + usd(d.fiat, lang) + '</p>' : '');
    if (d.type === 'swap' && d.pay) {
      h += '<div class="rc-pair"><div class="side"><small>' + T.k.pay + '</small><b class="num"><bdi>' + fmt(d.pay.amount, d.pay.decimals, lang) + ' ' + d.pay.asset + '</bdi></b></div>'
        + '<span class="swap-ic">' + svg('swap', 'rc-flip') + '</span>'
        + '<div class="side"><small>' + T.k.get + '</small><b class="num"><bdi>' + fmt(d.amount, d.decimals, lang) + ' ' + d.asset + '</bdi></b></div></div>';
    }
    h += '</header>';
    h += '<div class="rc-perf" aria-hidden="true"><i></i></div>';
    h += '<div class="rc-body"><p class="rc-section" style="--i:' + (i++) + '">' + T.k.details + '</p><dl style="margin:0">';
    R.forEach(function (r) {
      var lg = !r.mono && /#{5,}/.test(String(r.v));   /* 20.1.1.64 : un nom long tient sur une ligne, sous son libellé */
      h += '<div class="rc-row' + (lg ? ' rc-long' : '') + '" style="--i:' + (i++) + ';--nl:' + String(r.v).length + '"><dt><i class="rc-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + r.ic + '"/></svg></i>' + esc(r.k) + '</dt><dd>' + (r.op ? opMark(r.v) : '') + '<span><span class="' + (r.mono ? 'mono ' : '') + (r.wrap ? 'rc-wrap ' : '') + (r.cls || '') + '"><bdi>' + esc(r.v) + '</bdi></span>'
        + (r.sub ? '<small><bdi>' + esc(r.sub) + '</bdi></small>' : '') + '</span>'
        + (r.copy ? '<button class="rc-copy" type="button" data-copy="' + esc(r.copy) + '" aria-label="' + esc(r.k) + '">' + svg('copy', 'i-cp') + svg('ok', 'i-ok') + '</button>' : '') + '</dd></div>';
    });
    h += '</dl></div><div class="rc-perf" aria-hidden="true"><i></i></div>';
    h += '<footer class="rc-foot" style="--i:' + (i++) + '"><div class="rc-qr" role="img" aria-label="QR ' + esc(d.ref) + '">' + qrSVG('https://y.amvora.workers.dev/#/receipt/' + d.ref) + '</div>'
      + '<div class="rc-seal"><b>' + SHIELD + T.seal + '</b>' + T.sealP + '</div></footer></article>';
    h += '<div class="rc-actions"><button class="rc-btn" type="button" data-act="share">' + svg('share') + T.share + '</button>'
      + '<button class="rc-btn primary" type="button" data-act="png">' + svg('down') + T.download + '</button></div>';
    h += '<div class="rc-toast" role="status" aria-live="polite"></div>';
    return h;
  }

  /* ---------------- Animations JS ---------------- */
  var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(el, lang) {
    var to = +el.dataset.to, dec = +el.dataset.dec, t0 = null, dur = 900, delay = 380;
    if (reduce) return;
    el.textContent = fmt(0, dec, lang);
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, Math.max(0, (t - t0 - delay) / dur)), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(to * e, dec, lang);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function sparks(root) {
    if (reduce) return;
    var badge = root.querySelector('.rc-badge'), tk = root.querySelector('.rc-ticket');
    var br = badge.getBoundingClientRect(), tr = tk.getBoundingClientRect();
    var cx = br.left - tr.left + br.width / 2, cy = br.top - tr.top + br.height / 2;
    for (var i = 0; i < 14; i++) {
      var s = document.createElement('span'), a = (i / 14) * Math.PI * 2 + Math.random() * .4, dist = 60 + Math.random() * 50;
      s.className = 'rc-spark';
      s.style.left = cx + 'px'; s.style.top = cy + 'px';
      s.style.setProperty('--x', Math.cos(a) * dist + 'px'); s.style.setProperty('--y', Math.sin(a) * dist + 'px');
      s.style.setProperty('--r', (Math.random() * 360) + 'deg'); s.style.setProperty('--d', (640 + Math.random() * 120) + 'ms');
      if (i % 3 === 0) { s.style.borderRadius = '50%'; s.style.background = '#fff'; s.style.width = s.style.height = '5px'; }
      tk.appendChild(s);
      requestAnimationFrame(function (el) { return function () { el.classList.add('go'); }; }(s));
      setTimeout(function (el) { return function () { el.remove(); }; }(s), 2000);
    }
  }
  function haptic(st) { try { if (navigator.vibrate) navigator.vibrate(st === 'confirmed' ? [12, 40, 18] : st === 'failed' ? [30, 50, 30] : 8); } catch (e) {} }

  /* ---------------- Image PNG (dessin canvas natif) ---------------- */
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function toPNG(d, o) {
    var T = I18N[o.lang], lang = o.lang, R = rows(d, T, lang), light = o.theme === 'light', rtl = lang === 'ar';
    /* 20.1.1.50 : image téléchargée aux couleurs de l'application (plus de vert citron) */
    var col = light ? { bg: '#F2F5FB', s: '#FFFFFF', t: '#0B1226', m: '#4A5573', f: '#6B7794', l: 'rgba(11,18,38,.10)' } : { bg: '#070A13', s: '#0E1426', t: '#F4F7FF', m: '#AAB6CF', f: '#7D89A6', l: 'rgba(244,247,255,.12)' };
    var stc = { confirmed: '#2F6CF6', pending: '#F5C451', submitted: '#8FB8FF', failed: '#FF6B6B' }[d.status];
    var W = 1080, pad = 70, rowH = 92, H = 760 + R.length * rowH + 260;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var c = cv.getContext('2d'), F = rtl ? "'IBM Plex Sans Arabic', sans-serif" : "Satoshi, system-ui, sans-serif";
    c.fillStyle = col.bg; c.fillRect(0, 0, W, H);
    var g = c.createRadialGradient(W / 2, 120, 10, W / 2, 120, 520); g.addColorStop(0, stc + '55'); g.addColorStop(1, stc + '00');
    rrect(c, 40, 40, W - 80, H - 80, 56); c.fillStyle = col.s; c.fill(); c.save(); c.clip(); c.fillStyle = g; c.fillRect(0, 0, W, 700); c.restore();
    c.strokeStyle = col.l; c.lineWidth = 2; rrect(c, 40, 40, W - 80, H - 80, 56); c.stroke();
    // badge
    c.beginPath(); c.arc(W / 2, 200, 80, 0, Math.PI * 2); c.fillStyle = stc; c.fill();
    c.strokeStyle = d.status === 'confirmed' ? '#FFFFFF' : '#0B1226'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    if (d.status === 'confirmed') { c.moveTo(W / 2 - 34, 202); c.lineTo(W / 2 - 8, 228); c.lineTo(W / 2 + 36, 176); }
    else if (d.status === 'failed') { c.moveTo(W / 2 - 28, 172); c.lineTo(W / 2 + 28, 228); c.moveTo(W / 2 + 28, 172); c.lineTo(W / 2 - 28, 228); }
    else { c.moveTo(W / 2, 160); c.lineTo(W / 2, 205); c.lineTo(W / 2 + 28, 222); }
    c.stroke();
    c.textAlign = 'center'; c.direction = rtl ? 'rtl' : 'ltr';
    c.fillStyle = col.m; c.font = '700 38px ' + F; c.fillText(d.titleOverride || T.title[d.type][d.status], W / 2, 350);
    c.fillStyle = col.t; c.font = '900 104px ' + F;
    var amt = (d.direction === 'in' ? '+' : '−') + fmt(d.amount, d.decimals, lang) + ' ' + d.asset;
    c.save(); c.direction = 'ltr'; c.fillText(amt, W / 2, 470); c.restore();
    if (d.fiat != null) { c.fillStyle = col.f; c.font = '500 36px ' + F; c.fillText('≈ ' + usd(d.fiat, lang), W / 2, 530); }
    // perforation
    var py = 610; c.fillStyle = col.bg; [40, W - 40].forEach(function (x) { c.beginPath(); c.arc(x, py, 30, 0, Math.PI * 2); c.fill(); });
    c.setLineDash([14, 12]); c.strokeStyle = col.l; c.lineWidth = 4; c.beginPath(); c.moveTo(100, py); c.lineTo(W - 100, py); c.stroke(); c.setLineDash([]);
    // lignes
    var y = 700, xs = rtl ? W - pad - 40 : pad + 40, xe = rtl ? pad + 40 : W - pad - 40;
    R.forEach(function (r, k) {
      var bx = rtl ? xs - 56 : xs, lx = rtl ? xs - 76 : xs + 76;
      rrect(c, bx, y - 40, 56, 56, 18); c.fillStyle = light ? 'rgba(17,72,216,.10)' : 'rgba(47,108,246,.26)'; c.fill();
      c.save(); c.translate(bx + 12, y - 28); c.scale(32 / 24, 32 / 24); c.strokeStyle = light ? '#1148D8' : '#93BEFF'; c.lineWidth = 1.8; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(new Path2D(r.ic)); c.restore();
      c.textAlign = rtl ? 'right' : 'left'; c.fillStyle = col.f; c.font = '500 34px ' + F; c.fillText(r.k, lx, y);
      c.textAlign = rtl ? 'left' : 'right'; c.fillStyle = r.cls === 'ok' ? (light ? '#1F9D55' : '#5BE38A') : (r.cls === 'hl' ? (light ? '#1148D8' : '#93BEFF') : col.t);
      var vf = (r.mono ? '600 30px ui-monospace, Menlo, monospace' : '700 34px ' + F), room = W - 2 * (pad + 40) - 76 - c.measureText(r.k).width - 36;
      c.font = vf; var vw = c.measureText(r.v).width;
      if (vw > room) { var px = Math.max(18, Math.floor((r.mono ? 30 : 34) * room / vw)); c.font = vf.replace(/\d+px/, px + 'px'); }
      /* un numéro se lit de gauche à droite, même en arabe (sinon « 0117 7934 968+ ») */
      c.save(); if (r.mono) c.direction = 'ltr'; c.fillText(r.v, xe, y); c.restore();
      if (k < R.length - 1) { c.fillStyle = col.l; c.fillRect(pad + 40, y + 36, W - 2 * pad - 80, 2); }
      y += rowH;
    });
    // QR + sceau
    y += 10; var qx = rtl ? W - pad - 40 - 190 : pad + 40;
    rrect(c, qx, y, 190, 190, 24); c.fillStyle = '#fff'; c.fill();
    if (global.qrcode) { var q = global.qrcode(0, 'M'); q.addData(d.link || 'https://y.amvora.workers.dev/#/receipt/' + d.ref); q.make(); var n = q.getModuleCount(), ms = 166 / n; c.fillStyle = '#090B09';
      for (var a = 0; a < n; a++) for (var b = 0; b < n; b++) if (q.isDark(a, b)) c.fillRect(qx + 12 + b * ms, y + 12 + a * ms, ms + .5, ms + .5); }
    c.textAlign = rtl ? 'right' : 'left'; var tx = rtl ? qx - 36 : qx + 226;
    c.fillStyle = col.t; c.font = '700 36px ' + F; c.fillText(T.seal, tx, y + 70);
    c.fillStyle = col.f; c.font = '500 28px ' + F; c.fillText('Amvora · ' + d.ref, tx, y + 118); c.fillText(dt(d.times[0], lang), tx, y + 158);
    return cv;
  }

  /* ---------------- Montage ---------------- */
  function mount(root, data, opts) {
    var o = Object.assign({ lang: 'fr', theme: 'dark', entrance: 'rise', animate: true }, opts || {});
    var d = Object.assign({ status: 'confirmed' }, data);
    var T = I18N[o.lang];
    root.classList.add('dyt-rc');
    root.dataset.status = d.status; root.dataset.theme = o.theme; root.dataset.entrance = o.entrance;
    root.lang = o.lang; root.dir = o.lang === 'ar' ? 'rtl' : 'ltr';
    root.classList.remove('is-anim');
    root.innerHTML = html(d, o);
    var toastT;
    function toast(msg) { var t = root.querySelector('.rc-toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 1800); }
    function copy(text) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).catch(function () { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); }); }
    /* 20.1.1.106 — le lien de vérification donné par le serveur (/r/…) : le QR l'ouvre pour tout le monde, sans compte, et au toucher */
    function setLink(url) {
      var q = root.querySelector('.rc-qr'), s = root.querySelector('.rc-seal'); if (!url || !q || !s) return;
      d.link = url; q.innerHTML = qrSVG(url); s.lastChild.nodeValue = T.sealL; q.setAttribute('role', 'link'); q.setAttribute('tabindex', '0'); q.setAttribute('aria-label', T.sealL); q.style.cursor = 'pointer';
      q.onclick = function () { window.open(url, '_blank', 'noopener'); }; q.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); q.onclick(); } };
    }
    root.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.act === 'back') { if (o.onBack) o.onBack(); return; }
      if (b.dataset.copy) { copy(b.dataset.copy); b.classList.add('done'); setTimeout(function () { b.classList.remove('done'); }, 1400); toast(T.copied); }
      /* 20.1.1.103 — un PDF quand l'application en donne un (o.onFile) ; sinon, ou en cas d'échec, l'image et le résumé d'avant */
      if (o.onFile && (b.dataset.act === 'share' || b.dataset.act === 'png')) { o.onFile(b.dataset.act, toast, plain); return; }
      plain(b.dataset.act);
    };
    function plain(act, after) {
      if (act === 'share') {
        var txt = 'Amvora — ' + (d.titleOverride || T.title[d.type][d.status]) + '\n' + (d.direction === 'in' ? '+' : '−') + fmt(d.amount, d.decimals, o.lang) + ' ' + d.asset + '\n' + T.k.ref + ' : ' + d.ref + '\n' + dt(d.times[0], o.lang);
        if (navigator.share) navigator.share({ title: 'Amvora', text: txt }).catch(function () {}); else { copy(txt); toast(T.shared); }
      }
      if (act === 'png') {
        var cv = toPNG(d, o);
        cv.toBlob(function (bl) { var a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'recu-' + d.ref + '.png'; document.body.appendChild(a); a.click(); a.remove(); toast(T.saved); if (after) setTimeout(after, 1900); });
      }
    }
    if (o.animate) {
      void root.offsetWidth; root.classList.add('is-anim');
      countUp(root.querySelector('.cnt'), o.lang);
      if (d.status === 'confirmed') setTimeout(function () { sparks(root); }, 0);
      setTimeout(function () { haptic(d.status); }, 640);
    }
    return { root: root, setLink: setLink, toPNG: function () { return toPNG(d, o); } };
  }

  global.DYTReceipt = { mount: mount, samples: SAMPLES, i18n: I18N, toPNG: toPNG };
})(window);
