'use strict';
/* ============================================================
   20.1.1.36 — Refonte « OMPay » (demande du propriétaire du 16/12/2026, quatre captures d'OMPay : accueil, Transferts,
   « nouveau transfert local », écran du montant) : « applique à l'identique ces images dans l'application ».
   - Deux zones : la zone PRINCIPALE (portefeuille, transferts, recharges, factures) et la zone CRYPTO, entièrement à part
     (« la partie portefeuille crypto sera une seconde zone entièrement dédiée »). L'ancien accueil crypto est l'écran « crypto »
     (js/screens/omx.js) ; le menu du bas change avec la zone (js/features/v12.js, OMZone ci-dessous).
   - Accueil : bandeau indigo (Bonjour, cloche, solde OMR réel avec l'œil, Recharger · Envoyer · Recevoir), carte blanche = entrée
     de la zone crypto (total réel en USD), transferts récents (vrais numéros), « Nouveautés » = les vrais services (SvcHub).
   - Transferts (administrateur) : recherche, International / Local, transferts récents, bénéficiaires (Tous · Local · International),
     « Ajouter un bénéficiaire » ; Local ouvre la feuille « Nouveau transfert local » (Numéro / Compte bancaire).
   - Bannière façon iOS à la confirmation d'un transfert (montant + numéro), seulement quand le serveur l'a confirmé.
   Rien d'inventé : pas d'« Invitez et gagnez » (aucun parrainage), pas de bouton QR (aucun lecteur de QR dans l'application),
   pas de « note » (le serveur n'en garde pas). css/amvora-zone.css.
   ============================================================ */
Object.assign(TR.en, {
  'om.hello':'Hello {n}!', 'om.balance':'Balance', 'om.topup':'Top up', 'om.send':'Send', 'om.receive':'Receive', 'om.pay':'Pay',
  'om.crypto':'Crypto wallet', 'om.cryptoTab':'Crypto', 'om.recent':'Recent transfers', 'om.news':'What’s new', 'om.viewAll':'View all',
  'om.tTransfers':'Transfers', 'om.tActivity':'Activity', 'om.tMore':'More', 'om.tHome':'Home', 'om.tPay':'Payments', 'om.tWallet':'Wallet', 'om.tTel':'Telecom', 'om.tHist':'History', 'om.tMe':'Profile',
  'om.search':'Search by name or number', 'om.newT':'New transfer', 'om.intl':'International transfer', 'om.intlD':'Send money abroad',
  'om.local':'Local transfer', 'om.localD':'Banks and wallets of Oman', 'om.benef':'Beneficiaries', 'om.all':'All', 'om.lc':'Local', 'om.it':'International',
  'om.addBen':'Add new beneficiary', 'om.noMatch':'No beneficiary matches', 'om.history':'Transfer history', 'om.bills':'Bills',
  'om.newLocal':'New local transfer', 'om.byPhone':'Phone number', 'om.byBank':'Bank account', 'om.phone':'Phone number', 'om.phoneH':'Enter the phone number',
  'om.contacts':'Choose from contacts', 'om.next':'Next', 'om.pickBank':'Choose the bank', 'om.myWallet':'My wallet',
  'om.sentT':'Transfer sent', 'om.now':'now', 'om.close':'Close'
});
Object.assign(TR.fr, {
  'om.hello':'Bonjour {n} !', 'om.balance':'Solde', 'om.topup':'Recharger', 'om.send':'Envoyer', 'om.receive':'Recevoir', 'om.pay':'Payer',
  'om.crypto':'Portefeuille crypto', 'om.cryptoTab':'Crypto', 'om.recent':'Transferts récents', 'om.news':'Nouveautés', 'om.viewAll':'Tout voir',
  'om.tTransfers':'Transferts', 'om.tActivity':'Activité', 'om.tMore':'Plus', 'om.tHome':'Accueil', 'om.tPay':'Paiements', 'om.tWallet':'Wallet', 'om.tTel':'Télécom', 'om.tHist':'Historique', 'om.tMe':'Profil',
  'om.search':'Rechercher par nom ou numéro', 'om.newT':'Nouveau transfert', 'om.intl':'Transfert international', 'om.intlD':'Envoyer de l’argent à l’étranger',
  'om.local':'Transfert local', 'om.localD':'Banques et portefeuilles d’Oman', 'om.benef':'Bénéficiaires', 'om.all':'Tous', 'om.lc':'Local', 'om.it':'International',
  'om.addBen':'Ajouter un bénéficiaire', 'om.noMatch':'Aucun bénéficiaire ne correspond', 'om.history':'Historique des transferts', 'om.bills':'Factures',
  'om.newLocal':'Nouveau transfert local', 'om.byPhone':'Téléphone', 'om.byBank':'Compte bancaire', 'om.phone':'Numéro de téléphone', 'om.phoneH':'Saisissez le numéro',
  'om.contacts':'Choisir dans les contacts', 'om.next':'Suivant', 'om.pickBank':'Choisissez la banque', 'om.myWallet':'Mon portefeuille',
  'om.sentT':'Transfert envoyé', 'om.now':'maintenant', 'om.close':'Fermer'
});
Object.assign(TR.ar, {
  'om.hello':'مرحبا {n}!', 'om.balance':'الرصيد', 'om.topup':'شحن الرصيد', 'om.send':'إرسال', 'om.receive':'استلام', 'om.pay':'الدفع',
  'om.crypto':'محفظة العملات الرقمية', 'om.cryptoTab':'الكريبتو', 'om.recent':'التحويلات الأخيرة', 'om.news':'جديدنا', 'om.viewAll':'عرض الكل',
  'om.tTransfers':'التحويلات', 'om.tActivity':'النشاط', 'om.tMore':'المزيد', 'om.tHome':'الرئيسية', 'om.tPay':'المدفوعات', 'om.tWallet':'المحفظة', 'om.tTel':'الاتصالات', 'om.tHist':'السجل', 'om.tMe':'حسابي',
  'om.search':'ابحث بالاسم أو الرقم', 'om.newT':'تحويل جديد', 'om.intl':'تحويل دولي', 'om.intlD':'أرسل الأموال إلى الخارج',
  'om.local':'تحويل محلي', 'om.localD':'بنوك ومحافظ عُمان', 'om.benef':'المستفيدون', 'om.all':'الكل', 'om.lc':'محلي', 'om.it':'دولي',
  'om.addBen':'إضافة مستفيد جديد', 'om.noMatch':'لا يوجد مستفيد مطابق', 'om.history':'سجل التحويلات', 'om.bills':'الفواتير',
  'om.newLocal':'تحويل محلي جديد', 'om.byPhone':'رقم الهاتف', 'om.byBank':'حساب بنكي', 'om.phone':'رقم الهاتف', 'om.phoneH':'أدخل رقم الهاتف',
  'om.contacts':'اختر من جهات الاتصال', 'om.next':'التالي', 'om.pickBank':'اختر البنك', 'om.myWallet':'محفظتي',
  'om.sentT':'تم إرسال التحويل', 'om.now':'الآن', 'om.close':'إغلاق'
});
/* 20.1.1.37 (phase 2) — « À la une » : cartes vers de VRAIES fonctions de l'application, jamais d'offre, de chiffre ni de promesse inventés */
Object.assign(TR.en, {
  'om.feat':'Featured', 'om.open':'Open',
  'om.p.bills':'Pay your bills', 'om.p.billsD':'Mobile, internet and landline', 'om.p.billsC':'Pay a bill',
  'om.p.credit':'Credit transfer', 'om.p.creditD':'Top up an Oman number', 'om.p.creditC':'Top up',
  'om.p.cash':'Withdraw in rials', 'om.p.cashD':'To your bank in Oman', 'om.p.cashC':'Withdraw',
  'om.p.pay':'Payments', 'om.p.payD':'Bills and mobile money', 'om.p.payC':'View',
  'om.p.crypto':'Your crypto space', 'om.p.cryptoD':'Balances, deposit addresses and history, kept apart',
  'om.p.swap':'Convert your crypto', 'om.p.swapD':'{n} assets at live prices',
  'om.p.vault':'Crypto vault', 'om.p.vaultD':'Set part of your crypto aside, take it back any time',
  'om.p.sec':'Account security', 'om.p.secD':'PIN code, two-step verification, devices', 'om.p.secC':'Review'
});
Object.assign(TR.fr, {
  'om.feat':'À la une', 'om.open':'Ouvrir',
  'om.p.bills':'Payez vos factures', 'om.p.billsD':'Mobile, internet et ligne fixe', 'om.p.billsC':'Payer une facture',
  'om.p.credit':'Transfert de crédit', 'om.p.creditD':'Rechargez un numéro d’Oman', 'om.p.creditC':'Recharger',
  'om.p.cash':'Retirez en rials', 'om.p.cashD':'Vers votre banque à Oman', 'om.p.cashC':'Retirer',
  'om.p.pay':'Paiements', 'om.p.payD':'Factures et mobile money', 'om.p.payC':'Voir',
  'om.p.crypto':'Votre espace crypto', 'om.p.cryptoD':'Soldes, adresses de dépôt et historique, à part',
  'om.p.swap':'Convertissez vos cryptos', 'om.p.swapD':'{n} actifs au cours en direct',
  'om.p.vault':'Coffre crypto', 'om.p.vaultD':'Mettez de côté une partie de vos cryptos, reprenez-la quand vous voulez',
  'om.p.sec':'Sécurité du compte', 'om.p.secD':'Code PIN, double vérification, appareils', 'om.p.secC':'Vérifier'
});
Object.assign(TR.ar, {
  'om.feat':'أبرز الخدمات', 'om.open':'افتح',
  'om.p.bills':'ادفع فواتيرك', 'om.p.billsD':'الهاتف والإنترنت والخط الثابت', 'om.p.billsC':'ادفع فاتورة',
  'om.p.credit':'تحويل الرصيد', 'om.p.creditD':'اشحن رقمًا عُمانيًا', 'om.p.creditC':'اشحن',
  'om.p.cash':'اسحب بالريال العُماني', 'om.p.cashD':'إلى حسابك البنكي في عُمان', 'om.p.cashC':'اسحب',
  'om.p.pay':'المدفوعات', 'om.p.payD':'الفواتير والمحافظ المتنقلة', 'om.p.payC':'عرض',
  'om.p.crypto':'مساحتك للعملات الرقمية', 'om.p.cryptoD':'الأرصدة وعناوين الإيداع والسجل، في مساحة مستقلة',
  'om.p.swap':'حوّل عملاتك الرقمية', 'om.p.swapD':'{n} عملة بالسعر المباشر',
  'om.p.vault':'خزنة العملات الرقمية', 'om.p.vaultD':'ضع جزءًا من عملاتك الرقمية جانبًا واسترجعه متى شئت',
  'om.p.sec':'أمان الحساب', 'om.p.secD':'رمز PIN، التحقق بخطوتين، الأجهزة', 'om.p.secC':'راجع'
});

/* ---------- les deux zones : un écran crypto met le menu crypto, un écran principal le menu principal ; les autres (dépôt, retrait,
   activité, reçu, compte, réglages…) gardent la zone d'où l'on vient ---------- */
const OMZone = (() => {
  const CRYPTO_RE = /^(crypto|wallet|markets|exchange|asset|spot|networks|amvora-net|usb|usb-new|usb-load|usb-use|ext-wallets|ext-wallet-add|ext-wallet-proof|trade-review|trade-done|vault|send-internal(-review|-done)?)$/;
  /* 20.1.1.65 — seuls les écrans communs aux deux zones (dépôt, retrait, reçu) gardent la zone d'où l'on vient ; tous les autres sont du menu
     principal. Avant, Activité, Plus ou Profil ouverts depuis la crypto gardaient la barre crypto, sans aucun onglet allumé. */
  const BOTH_RE = /^(deposit|withdraw(-.*)?|receipt|verify|tx-detail)$/;
  let zone = 'main';
  const of = id => CRYPTO_RE.test(id) ? 'crypto' : (BOTH_RE.test(id) ? zone : 'main');
  return { of, set: id => (zone = of(id)), get: () => zone };
})();

/* ---------- bannière façon iOS (en haut, glisse, disparaît seule) : uniquement après une réponse confirmée du serveur ---------- */
const OMBanner = (() => {
  /* 20.1.1.48 — façon iPhone : descend du haut, reste ~5 s, remonte seule ; le doigt la retient, glisser vers le haut la ferme,
     un toucher ouvre l'écran prévu (par défaut : Notifications). Une seule à la fois. */
  const STAY = 5000;
  let el = null, timer = 0;
  function hide(e) {
    e = e || el; if (!e) return; if (e === el) { clearTimeout(timer); el = null; }
    e.classList.remove('in'); e.style.transform = '';
    setTimeout(() => { if (e.parentNode) e.parentNode.removeChild(e); }, 420);
  }
  function arm() { clearTimeout(timer); timer = setTimeout(() => hide(), STAY); }
  function show(o) {
    o = o || {};
    if (el) { const old = el; el = null; clearTimeout(timer); if (old.parentNode) old.parentNode.removeChild(old); }
    const e = document.createElement('div');
    e.className = 'om-banner'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite');
    e.innerHTML = '<span class="om-bn-ic" aria-hidden="true">' + appSymbol(24) + '</span><span class="om-bn-tx">' +
      '<span class="om-bn-h"><b class="om-bn-t" dir="auto">' + escapeHtml(o.title || '') + '</b><small class="om-bn-time">' + escapeHtml(t('om.now')) + '</small></span>' +
      (o.body ? '<span class="om-bn-b" dir="auto">' + escapeHtml(o.body) + '</span>' : '') + '</span>';
    document.body.appendChild(e); el = e;
    let y0 = null, dy = 0, moved = false, pid = null;
    e.addEventListener('pointerdown', ev => { y0 = ev.clientY; dy = 0; moved = false; pid = ev.pointerId; clearTimeout(timer); e.classList.add('drag'); try { e.setPointerCapture(ev.pointerId); } catch (x) {} });
    e.addEventListener('pointermove', ev => {
      if (y0 == null) return; const d = ev.clientY - y0; if (Math.abs(d) > 6) moved = true;
      dy = d < 0 ? d : Math.sqrt(d) * 2; e.style.transform = 'translateY(' + dy + 'px)';
    });
    const up = () => {
      if (y0 == null) return; y0 = null; e.classList.remove('drag'); try { e.releasePointerCapture(pid); } catch (x) {}
      if (dy < -30) { hide(e); return; }
      e.style.transform = ''; if (e === el) arm();
    };
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    e.addEventListener('click', ev => {
      ev.preventDefault(); if (moved) return; hide(e);
      try { if (typeof o.onClick === 'function') o.onClick(); else if (o.go !== false) R.go(o.go || 'notifications'); } catch (x) {}
    });
    try { void getComputedStyle(e).transform; } catch (x) {}
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in')));
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (x) {}
    arm();
    return e;
  }
  return { show, hide: () => hide() };
})();

const OMHome = (() => {
  const E = s => escapeHtml(s);
  const isAdmin = () => { try { return !!(Runtime && Runtime.ctx && Runtime.ctx.role === 'admin'); } catch (e) { return false; } };
  const S = { q: '', f: 'all', close: null, tab: 'phone', phone: '' };
  const more = n => '<svg width="' + n + '" height="' + n + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><circle cx="8.2" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="15.8" cy="12" r=".9" fill="currentColor"/></svg>';
  const contactsIc = n => '<svg width="' + n + '" height="' + n + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="3.5" width="15" height="17" rx="3.2"/><circle cx="12" cy="10.2" r="2.6"/><path d="M8 16.6c.8-1.7 2.2-2.5 4-2.5s3.2.8 4 2.5M2.6 8h2.2M2.6 12h2.2M2.6 16h2.2"/></svg>';

  /* ---------- données réelles ---------- */
  function omrAcc() { return (Runtime.accounts || []).find(a => String(a.currency || '').toUpperCase() === 'OMR') || null; }
  function omrAvail() { const a = omrAcc(); if (!a) return 0; return Number(a.availableBalance != null ? a.availableBalance : a.balance) || 0; }
  const money = v => moneyHtml(CurrencyEngine.format(v, 'OMR'));
  const local8 = raw => { const p = (typeof AdminTransfer !== 'undefined') ? AdminTransfer.phoneOf(raw) : ''; return p ? p.slice(3) : ''; };
  const showOM = d => d ? '+968' + d : '';
  /* derniers numéros servis (transferts et factures de l'administrateur), du plus récent, sans doublon */
  function recent() {
    const seen = new Set(), out = [];
    (Runtime.transactions || []).forEach(x => { if (out.length >= 10 || (typeof isCryptoTx === 'function' && isCryptoTx(x))) return;
      const ph = x && x.beneficiary && x.beneficiary.phone, d = local8(ph); if (!d || seen.has(d)) return; seen.add(d); out.push(d); });
    return out;
  }
  const digitsOf = v => String(v || '').replace(/\D/g, '');
  const nameOf = c => String((c && (c.name || c.fullName)) || '').trim();
  function benefs() {
    let l = []; try { l = ContactsEngine.all(); } catch (e) {}
    return l.filter(c => nameOf(c)).map(c => { const d = digitsOf(c.digits || c.number), lc = local8(d);
      return { c, name: nameOf(c), d, lc, kind: lc ? 'local' : (/^[0-9]{9,15}$/.test(d) && !/[A-Za-z]/.test(String(c.number || '')) ? 'intl' : 'acct') }; })
      .sort((p, q) => Number(q.c.createdAt || 0) - Number(p.c.createdAt || 0));
  }
  function savedName(lc) { try { const c = ContactsEngine.byExactNumber('968' + lc); return c ? nameOf(c) : ''; } catch (e) { return ''; } }

  /* ---------- démarrer un transfert vers un numéro d'Oman : bénéficiaire enregistré → écran du montant, sinon la page du numéro ---------- */
  function startLocal(lc) {
    if (typeof AdminTransfer === 'undefined') return;
    const S2 = AdminTransfer.state, nm = savedName(lc);
    S2.f = { country: 'OM', svc: '', phone: lc, name: nm }; S2.idem = ''; S2.step = nm ? 'amt' : 'num';
    R.go('admin-transfer', { force: true });
  }
  function startIntl(d) {
    if (typeof AdminTransfer === 'undefined') return;
    const cs = AdminTransfer.countries().filter(c => c.iso !== 'OM' && c.dial && d.startsWith(c.dial)).sort((p, q) => q.dial.length - p.dial.length), c = cs[0];
    const S2 = AdminTransfer.state;
    if (!c) { S2.step = 'num'; R.go('admin-transfer-pick'); return; }
    const cnt = (() => { try { return ContactsEngine.all().find(x => digitsOf(x.digits || x.number) === d); } catch (e) { return null; } })();
    S2.f = { country: c.iso, svc: '', phone: d.slice(c.dial.length), name: nameOf(cnt) }; S2.idem = ''; S2.step = nameOf(cnt) ? 'amt' : 'num';
    R.go('admin-transfer', { force: true });
  }

  /* ---------- accueil ---------- */
  function circles(list) {
    return '<div class="om-rc" role="list">' + list.map(d => '<button type="button" class="om-rc-it" role="listitem" data-om-start="' + E(d) + '" aria-label="' + E(showOM(d)) + '">' +
      '<span class="om-av">' + E(d.slice(0, 2)) + '</span><small class="ltr" dir="ltr">' + E(showOM(d)) + '</small></button>').join('') + '</div>';
  }
  function news() {
    if (typeof SvcHub === 'undefined') return '';
    return '<div class="om-sh"><h2>' + E(t('om.news')) + '</h2><button type="button" class="om-link" data-nav="svc">' + E(t('om.viewAll')) + '</button></div>' +
      '<div class="sv-strip om-news" role="group" aria-label="' + E(t('om.news')) + '">' +
      SvcHub.ORDER.map((id, i) => { const s = SvcHub.SV[id]; return '<button type="button" class="sv-chip om-nw k-' + E(s.kind) + '" data-svc-open="' + E(id) + '" style="--i:' + i + '">' + SvcHub.logoHtml(id) +
        '<small>' + E(t('sv.k.' + s.kind)) + '</small><span>' + E(s.name) + '</span></button>'; }).join('') + '</div>';
  }
  /* ---------- « À la une » (20.1.1.37) : grandes cartes qui défilent, chacune ouvre une vraie fonction ; logos officiels seulement ---------- */
  /* plaque ronde à la couleur de la marque + logo officiel */
  const opLogo = id => BrandMarks.plate(id, 'om-pl');
  function promoCards(admin) {
    const coin = s => { try { return '<span class="om-pl om-pl-c">' + omxLogo(s, 30) + '</span>'; } catch (e) { return ''; } };
    const svcLogos = () => ['ORANGE_MONEY', 'WAVE', 'OOREDOO'].map(opLogo).join('');
    const ic = n => '<span class="om-pr-ic" aria-hidden="true">' + icon(n, 30) + '</span>';
    const l = [];
    if (admin) {
      l.push({ k: 'bills', th: 'indigo', go: 'admin-bills', vis: opLogo('OMANTEL') + opLogo('OOREDOO') + opLogo('AWASR'), cta: 'om.p.billsC' });
      l.push({ k: 'credit', th: 'white', go: 'topup', vis: opLogo('OOREDOO') + opLogo('OMANTEL') + opLogo('VODAFONE'), cta: 'om.p.creditC' });
    } else if (typeof SvcHub !== 'undefined') {
      l.push({ k: 'pay', th: 'indigo', go: 'svc', vis: svcLogos(), cta: 'om.p.payC' });
    }
    /* 20.1.1.76 : symbole officiel du rial. Jamais de photo de billets ici : la Banque centrale d'Oman exige son accord pour toute image de la
       monnaie dans une publicité (avis du 15/02/2026, article 43 de la loi bancaire, décret royal 2/2025). */
    l.push({ k: 'cash', th: 'wine', go: 'withdraw-bank', vis: '<i class="om-cash"></i>', cta: 'om.p.cashC' });
    if (!admin) l.push({ k: 'swap', th: 'indigo', go: 'exchange', vis: coin('USDT') + coin('BTC') + coin('SOL'), cta: 'ad.swapC' });
    l.push({ k: 'crypto', th: 'ink', go: 'crypto', vis: coin('BTC') + coin('ETH') + coin('USDT'), cta: 'om.open' });
    l.push({ k: 'vault', th: 'lav', go: 'vault', vis: ic('lock'), cta: 'om.open' });
    l.push({ k: 'sec', th: 'white', go: 'settings#sec', vis: ic('shield'), cta: 'om.p.secC' });
    return l;
  }
  /* fond en mouvement de chaque couleur de carte (js/ui/ribbons.js) */
  const RB = { indigo: 'blue', ink: 'black', wine: 'maroon' };
  function promos(admin) {
    const l = promoCards(admin);
    return '<div class="om-sh"><h2>' + E(t('om.feat')) + '</h2></div>' +
      '<div class="om-prs" role="list" aria-label="' + E(t('om.feat')) + '">' + l.map((c, i) =>
        '<button type="button" role="listitem" class="om-pr t-' + c.th + '" data-om-go="' + E(c.go) + '" style="--i:' + i + '">' + (RB[c.th] ? Ribbons.html(RB[c.th], true) : '') +
          '<span class="om-pr-tx"><b>' + E(t('om.p.' + c.k)) + '</b><small>' + E(tf('om.p.' + c.k + 'D', { n: OMX_ASSETS.length })) + '</small>' +
            '<span class="om-pr-cta">' + E(t(c.cta)) + '<span class="om-pr-ar" aria-hidden="true">' + icon('chev', 14) + '</span></span></span>' +
          '<span class="om-pr-vis" aria-hidden="true">' + c.vis + '</span></button>').join('') + '</div>' +
      '<div class="om-pc" aria-hidden="true">' + l.map((c, i) => '<i' + (i ? '' : ' class="on"') + '></i>').join('') + '</div>';
  }
  /* bande compacte : le bandeau se replie en une barre fine (solde + cloche) quand le solde passe sous le haut de l'écran */
  function mini(hide, unread) {
    return '<div class="om-mini"><div class="om-mini-bar"><span class="om-mini-sym" aria-hidden="true">' + appSymbol(20) + '</span>' +
      '<span class="om-mini-v ltr" dir="ltr">' + (hide ? '<span class="rv-cur" data-cur="OMR">OMR</span><span class="om-dots">•••••</span>' : money(omrAvail())) + '</span>' +
      '<button type="button" class="om-bell om-mini-bell" data-action="notifications" tabindex="-1" aria-label="' + E(t('px.notifs')) + '">' + icon('bell', 22) + (unread ? '<i class="mq-bell-dot om-dot" aria-hidden="true"></i>' : '') + '</button></div></div>';
  }
  function renderHome() {
    const p = Runtime.profile || {}, hide = !!Runtime.hideBalance, admin = isAdmin();
    /* 20.1.1.41 : l'administrateur a son propre accueil, à l'identique de la maquette du 18/12/2026 (js/screens/admin-home.js) */
    if (admin && typeof AdminHome !== 'undefined') return AdminHome.render();
    const name = p.firstName || p.displayName || t('hm.dear');
    const unread = (Runtime.notifications || []).filter(n => !n.read).length;
    const usd = (() => { try { const tt = OMX.totals(); return hide ? '••••••' : (tt.missing && !OMXMarket.status().lastSync ? '—' : omxUsd(tt.usd, { dp: 2 })); } catch (e) { return '—'; } })();
    const act = (nav, ic, lbl) => '<button type="button" class="om-act" data-nav="' + nav + '"><span class="om-act-ic">' + icon(ic, 24) + '</span><span>' + E(lbl) + '</span></button>';
    const rc = admin ? recent() : [];
    /* l'œil vient d'être touché : le solde (ou ses points) apparaît en douceur, une seule fois */
    const rv = Date.now() - (window.__omRevealAt || 0) < 900 ? ' om-rv' : '';
    return '<div class="screen-body om-home">' + mini(hide, unread) +
      '<section class="om-hero">' + Ribbons.html('blue') +
        '<div class="om-top"><h1 class="om-hello">' + E(tf('om.hello', { n: name })) + '</h1>' +
          '<button type="button" class="om-bell" data-action="notifications" aria-label="' + E(t('px.notifs')) + '">' + icon('bell', 24) + (unread ? '<i class="mq-bell-dot om-dot" data-n="' + (Number(unread) || 1) + '" aria-hidden="true"></i>' : '') + '</button></div>' +
        '<div class="om-bal"><span class="om-bal-l">' + E(t('om.balance')) + '</span>' +
          '<div class="om-bal-r"><span class="om-bal-v ltr' + rv + '" dir="ltr" data-om-bal>' + (hide ? '<span class="rv-cur" data-cur="OMR">OMR</span><span class="om-dots">•••••</span>' : money(omrAvail())) + '</span>' +
            '<button type="button" class="om-eye" data-action="toggle-balance" aria-pressed="' + (hide ? 'true' : 'false') + '" aria-label="' + E(t(hide ? 'px.showBal' : 'px.hideBal')) + '">' + icon(hide ? 'eyeOff' : 'eye', 22) + '</button></div></div>' +
        '<div class="om-acts">' + act(admin ? 'topup' : 'svc', 'plus', t('om.topup')) + '<i class="om-sep" aria-hidden="true"></i>' +
          act(admin ? 'transfers' : 'send-internal', 'arrowUpRight', t('om.send')) + '<i class="om-sep" aria-hidden="true"></i>' + act('deposit', 'arrowDownRight', t('om.receive')) + '</div>' +
      '</section>' +
      '<button type="button" class="om-card" data-nav="crypto"><span class="om-card-ic">' + appSymbol(30) + '</span>' +
        '<span class="om-card-tx"><b>' + E(t('om.crypto')) + '</b><span class="om-card-v ltr" dir="ltr" data-omx-total>' + E(usd) + '</span></span>' +
        '<span class="om-card-go dir-flip" aria-hidden="true">' + icon('chev', 20) + '</span></button>' + Ads.line('home') +
      (rc.length ? '<section class="om-sec"><div class="om-sh"><h2>' + E(t('om.recent')) + '</h2></div>' + circles(rc) + '</section>' : '') +
      '<section class="om-sec">' + news() + '</section>' +
      /* 20.1.1.37 : les services (des actions) passent avant « À la une » (des promotions) */
      '<section class="om-sec om-feat">' + promos(admin) + '</section>' +
    '</div>';
  }

  /* ---------- Transferts (administrateur) ---------- */
  function benefRows() {
    const q = S.q.trim().toLowerCase(), qd = digitsOf(S.q);
    const all = benefs(), l = all.filter(b => (S.f === 'all' || (S.f === 'local' ? b.kind === 'local' : b.kind === 'intl')) &&
      (!q || b.name.toLowerCase().includes(q) || maskName(b.name).toLowerCase().includes(q) || (qd && b.d.includes(qd))));
    const show = b => b.kind === 'local' ? showOM(b.lc) : (b.kind === 'intl' ? '+' + b.d : String(b.c.number || ''));
    return { all, html: l.length ? l.slice(0, 60).map(b => '<button type="button" class="om-ben" data-om-ben="' + E(b.kind) + '" data-d="' + E(b.kind === 'local' ? b.lc : b.d) + '">' +
      '<span class="om-av">' + E(b.kind === 'acct' ? Recipient.initials(b.name) : (b.kind === 'local' ? b.lc : b.d).slice(0, 2)) + '</span>' +
      '<span class="om-ben-tx"><b dir="ltr">' + E(maskName(b.name)) + '</b><small class="ltr" dir="ltr">' + E(show(b)) + '</small></span>' +
      '<span class="om-ben-go dir-flip" aria-hidden="true">' + icon('chev', 18) + '</span></button>').join('')
      : (all.length ? '<p class="om-empty">' + E(t('om.noMatch')) + '</p>' : '') };
  }
  function chips(all) {
    const n = k => k === 'all' ? all.length : all.filter(b => b.kind === (k === 'local' ? 'local' : 'intl')).length;
    return [['all', 'om.all'], ['local', 'om.lc'], ['intl', 'om.it']].map(([k, lbl]) => '<button type="button" class="om-chip' + (S.f === k ? ' on' : '') + '" data-om-f="' + k + '" aria-pressed="' + (S.f === k) + '">' + E(t(lbl)) + ' · ' + n(k) + '</button>').join('');
  }
  function renderTransfers() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const rc = recent(), br = benefRows(), list = (Runtime.transactions || []).filter(x => !(typeof isCryptoTx === 'function' && isCryptoTx(x)));
    return '<div class="om-ttl"><h1>' + E(t('om.tTransfers')) + '</h1></div><div class="screen-body om-tf">' +
      '<label class="om-search"><span aria-hidden="true">' + icon('search', 20) + '</span><input id="om-q" type="search" autocomplete="off" placeholder="' + E(t('om.search')) + '" value="' + E(S.q) + '"></label>' +
      '<div class="om-sh"><h2>' + E(t('om.newT')) + '</h2></div>' +
      '<div class="om-tiles"><button type="button" class="om-tile om-tile-i" data-om-tile="intl"><span class="om-tile-ic">' + icon('globe', 24) + '</span><b>' + E(t('om.intl')) + '</b><small>' + E(t('om.intlD')) + '</small></button>' +
        '<button type="button" class="om-tile om-tile-l" data-om-tile="local"><span class="om-tile-ic">' + icon('arrowUpRight', 24) + '</span><b>' + E(t('om.local')) + '</b><small>' + E(t('om.localD')) + '</small></button></div>' +
      (rc.length ? '<div class="om-sh"><h2>' + E(t('om.recent')) + '</h2></div>' + circles(rc) : '') +
      '<div class="om-sh"><h2>' + E(t('om.benef')) + ' · ' + br.all.length + '</h2></div>' +
      '<div class="om-chips" role="group" aria-label="' + E(t('om.benef')) + '">' + chips(br.all) + '</div>' +
      '<div class="om-bens" id="om-bens">' + br.html + '</div>' +
      '<button type="button" class="om-add" data-om-add><span class="om-add-ic" aria-hidden="true">' + icon('plus', 22) + '</span><b>' + E(t('om.addBen')) + '</b></button>' +
      '<button type="button" class="om-row" data-nav="admin-bills"><span class="om-row-ic" aria-hidden="true">' + icon('doc', 20) + '</span><b>' + E(t('om.bills')) + '</b><span class="om-ben-go dir-flip" aria-hidden="true">' + icon('chev', 18) + '</span></button>' +
      '<div class="om-sh"><h2>' + E(t('om.history')) + '</h2></div>' +
      '<div class="lt-recent om-hist" id="tf-list">' + (list.length ? txGroupedHtml(list, !!Runtime.hideBalance) : '<div class="rv-list">' + emptyState('history', t('tf.empty'), t('tf.emptyD')) + '</div>') + '</div>' +
    '</div>';
  }
  function repaintBens() {
    const h = document.getElementById('om-bens'); if (!h) return; const br = benefRows(); h.innerHTML = br.html;
    const c = document.querySelector('#transfers .om-chips'); if (c) c.innerHTML = chips(br.all);
  }

  /* ---------- feuille « Nouveau transfert local » ---------- */
  const canPick = () => { try { return !!(navigator.contacts && typeof navigator.contacts.select === 'function'); } catch (e) { return false; } };
  function sheetHtml() {
    const banks = (typeof AdminTransfer !== 'undefined' ? AdminTransfer.servicesOf('OM') : []).filter(x => x.k === 'bank');
    const phone = S.tab === 'phone';
    return '<div class="om-sheet" data-om-sheet><h2 class="om-sheet-t">' + E(t('om.newLocal')) + '</h2>' +
      '<div class="om-tabs" role="tablist"><button type="button" role="tab" class="om-tab' + (phone ? ' on' : '') + '" data-om-tab="phone" aria-selected="' + phone + '">' + E(t('om.byPhone')) + '</button>' +
        '<button type="button" role="tab" class="om-tab' + (!phone ? ' on' : '') + '" data-om-tab="bank" aria-selected="' + !phone + '">' + E(t('om.byBank')) + '</button></div>' +
      (phone
        ? '<label class="om-fl" for="om-lt-phone">' + E(t('om.phone')) + '</label><div class="om-field ltr" dir="ltr"><b>+968</b><input id="om-lt-phone" type="tel" inputmode="tel" maxlength="12" autocomplete="off" placeholder="' + E(t('om.phoneH')) + '" value="' + E(S.phone) + '">' +
            (canPick() ? '<button type="button" class="om-ct" data-om-ct aria-label="' + E(t('om.contacts')) + '">' + contactsIc(24) + '</button>' : '') + '</div>' +
          '<div id="om-lt-who" class="tp-who om-who" aria-live="polite"></div>' +
          '<button type="button" class="om-next" id="om-lt-next" disabled aria-disabled="true">' + E(t('om.next')) + '</button>'
        : '<p class="om-fl">' + E(t('om.pickBank')) + '</p><div class="om-banks">' + banks.map(b => '<button type="button" class="om-bank" data-om-bank="' + E(b.id) + '">' + AdminTransfer.logoHtml(b) + '<b>' + E((b.n && (b.n[LANG] || b.n.en)) || '') + '</b></button>').join('') + '</div>') +
      '</div>';
  }
  function paintSheet() {
    const who = document.getElementById('om-lt-who'), nx = document.getElementById('om-lt-next'); if (!who || !nx) return;
    const lc = local8(S.phone), key = lc ? '968' + lc : '';
    const st = Recipient.paint(who, { key, show: lc ? '+968 ' + lc.slice(0, 4) + ' ' + lc.slice(4) : '', prefix: 'om', find: k => { try { return ContactsEngine.byExactNumber(k); } catch (e) { return null; } },
      add: name => ContactsEngine.add({ number: key, name, fullName: name, country: 'OM' }), onChange: () => paintSheet() });
    nx.disabled = st !== 'found'; nx.setAttribute('aria-disabled', String(st !== 'found'));
  }
  function openSheet() {
    if (S.close) { try { S.close(); } catch (e) {} }
    S.tab = 'phone'; S.phone = '';
    S.close = R.overlay.open(sheetHtml(), { onClose: () => { S.close = null; } });
    wireSheet();
  }
  function rerenderSheet() { const s = document.querySelector('[data-om-sheet]'); if (!s) return; s.outerHTML = sheetHtml(); wireSheet(); }
  function wireSheet() {
    const i = document.getElementById('om-lt-phone');
    if (i) { i.oninput = () => { Recipient.groupInput(i); S.phone = i.value; paintSheet(); }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); goNext(); } }; paintSheet(); setTimeout(() => { try { i.focus({ preventScroll: true }); } catch (e) {} }, 60); }
  }
  function goNext() { const lc = local8(S.phone); if (!lc || !savedName(lc)) return; const c = S.close; S.close = null; if (c) c(); startLocal(lc); }

  /* ---------- toucher ---------- */
  document.addEventListener('click', async e => {
    const q = sel => e.target.closest && e.target.closest(sel);
    const st = q('[data-om-start]'); if (st) { startLocal(st.getAttribute('data-om-start')); return; }
    const tl = q('#transfers [data-om-tile]');
    if (tl) { if (tl.getAttribute('data-om-tile') === 'local') openSheet(); else { if (typeof AdminTransfer !== 'undefined') { const S2 = AdminTransfer.state; if (S2.f.country === 'OM') S2.f = { country: 'OM', svc: '' }; S2.step = 'num'; } R.go('admin-transfer-pick'); } return; }
    const ch = q('#transfers [data-om-f]'); if (ch) { S.f = ch.getAttribute('data-om-f'); repaintBens(); try { UIKit.haptic('tap'); } catch (x) {} return; }
    const bn = q('#transfers [data-om-ben]');
    if (bn) { const k = bn.getAttribute('data-om-ben'), d = bn.getAttribute('data-d'); if (k === 'local') startLocal(d); else if (k === 'intl') startIntl(d); else R.go('admin-transfer-pick'); return; }
    if (q('#transfers [data-om-add]')) { if (typeof AdminTransfer !== 'undefined') { const S2 = AdminTransfer.state; S2.f = { country: 'OM', svc: '' }; S2.step = 'num'; S2.idem = ''; } R.go('admin-transfer', { force: true }); return; }
    const tb = q('[data-om-sheet] [data-om-tab]'); if (tb) { if (S.tab !== tb.getAttribute('data-om-tab')) { S.tab = tb.getAttribute('data-om-tab'); rerenderSheet(); } return; }
    const bk = q('[data-om-sheet] [data-om-bank]');
    if (bk) { const c = S.close; S.close = null; if (c) c(); const S2 = AdminTransfer.state; S2.f = { country: 'OM', svc: bk.getAttribute('data-om-bank'), account: '' }; S2.step = 'num'; S2.idem = ''; R.go('admin-transfer', { force: true }); return; }
    if (q('[data-om-sheet] #om-lt-next')) { goNext(); return; }
    if (q('[data-om-sheet] [data-om-ct]')) {
      try { const r = await navigator.contacts.select(['tel'], { multiple: false }); const tel = r && r[0] && r[0].tel && r[0].tel[0]; const lc = local8(tel);
        if (lc) { S.phone = lc; const i = document.getElementById('om-lt-phone'); if (i) { i.value = lc; Recipient.groupInput(i); S.phone = i.value; } paintSheet(); } } catch (x) {}
    }
  });
  R.on(info => {
    if (!info || info.id !== 'transfers') return;
    const i = document.getElementById('om-q'); if (i) i.oninput = () => { S.q = i.value; repaintBens(); };
  });

  /* ---------- « À la une » : indicateur de page, avance seule (écran visible, cartes à l'écran, aucun toucher depuis 8 s, pas en mouvement
     réduit), barre compacte. Aucun calcul pendant le défilement : des IntersectionObserver seulement. ---------- */
  const reduced = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const P = { ios: [], timer: 0, idx: 0, seen: false, touched: 0, stopped: false };
  /* WCAG 2.2.2 : rien ne bouge sous un doigt qui vise autre chose. Tout toucher, molette ou touche sur la page = pause de 8 s ;
     faire défiler soi-même les cartes = plus de défilement automatique pour cette session. */
  ['pointerdown', 'wheel', 'keydown'].forEach(ev => document.addEventListener(ev, () => { P.touched = Date.now(); }, { passive: true, capture: true }));
  function stopPromo() { P.ios.forEach(o => { try { o.disconnect(); } catch (e) {} }); P.ios = []; clearInterval(P.timer); P.timer = 0; }
  function stepTo(strip, i) {
    const cs = strip.querySelectorAll('.om-pr'); if (!cs.length) return;
    const c = cs[(i + cs.length) % cs.length], sr = strip.getBoundingClientRect(), cr = c.getBoundingClientRect();
    const rtl = getComputedStyle(strip).direction === 'rtl', pad = parseFloat(getComputedStyle(strip).scrollPaddingInlineStart) || 16;
    strip.scrollBy({ left: rtl ? cr.right - sr.right + pad : cr.left - sr.left - pad, behavior: reduced() ? 'auto' : 'smooth' });
  }
  function wirePromo(root) {
    stopPromo();
    const strip = root.querySelector('.om-prs'), pc = root.querySelector('.om-pc');
    if (strip && pc && 'IntersectionObserver' in window) {
      const cards = Array.from(strip.querySelectorAll('.om-pr')), dots = Array.from(pc.children);
      P.idx = 0; P.seen = false;
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= .6) { P.idx = cards.indexOf(e.target); dots.forEach((d, k) => d.classList.toggle('on', k === P.idx)); } }), { root: strip, threshold: [.6] });
      cards.forEach(c => io.observe(c));
      const io2 = new IntersectionObserver(es => { P.seen = es[0].isIntersecting; }, { threshold: [.75] });
      io2.observe(strip);
      P.ios.push(io, io2); const nr = Ribbons.near(strip); if (nr) P.ios.push(nr);
      const own = () => { P.stopped = true; P.touched = Date.now(); };
      ['pointerdown', 'wheel', 'keydown', 'focusin'].forEach(ev => strip.addEventListener(ev, own, { passive: true }));
      if (!reduced() && cards.length > 1 && !P.stopped) P.timer = setInterval(() => {
        if (P.stopped || !P.seen || document.visibilityState !== 'visible' || R.current() !== 'home' || Date.now() - P.touched < 8000 || reduced()) return;
        stepTo(strip, P.idx + 1);
      }, 5200);
    }
    /* barre compacte : visible quand la ligne du solde est passée sous elle (l'accueil est court : le bandeau entier ne sort jamais) */
    const mini = root.querySelector('.om-mini'), bal = root.querySelector('.om-bal-r');
    if (mini && bal && 'IntersectionObserver' in window) {
      const bar = mini.firstElementChild, h = Math.round(bar.getBoundingClientRect().height) || 60;
      const io3 = new IntersectionObserver(es => { const e = es[0]; const on = !e.isIntersecting && e.boundingClientRect.top < h; mini.classList.toggle('on', on); const b = bar.querySelector('button'); if (b) b.tabIndex = on ? 0 : -1; },
        { rootMargin: '-' + h + 'px 0px 0px 0px', threshold: [0] });
      io3.observe(bal); P.ios.push(io3);
    }
  }
  R.on(info => { if (info && info.id === 'home' && info.el) wirePromo(info.el); else if (P.timer || P.ios.length) stopPromo(); });
  document.addEventListener('click', e => {
    const g = e.target.closest && e.target.closest('#home [data-om-go]'); if (!g) return;
    const to = g.getAttribute('data-om-go');
    if (to === 'settings#sec') { P.anchor = 'set-a-sec'; R.go('settings'); return; }
    R.go(to);
  });
  R.on(info => {
    if (!info || info.id !== 'settings' || !P.anchor) return;
    const id = P.anchor; P.anchor = '';
    requestAnimationFrame(() => { const a = document.getElementById(id); if (a) try { a.scrollIntoView({ block: 'start' }); } catch (e) {} });
  });
  R.register({ home: renderHome, transfers: renderTransfers });
  return { renderHome, openSheet, startLocal, state: S };
})();
