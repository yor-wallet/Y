'use strict';
/* ============================================================
   20.1.1.41 — ACCUEIL DE L'ADMINISTRATEUR à l'identique de la maquette du propriétaire (zip « AMVORA — nouvelle interface »,
   18/12/2026 : fr-02-accueil.png, ar-02-accueil.png), « avec les vraies données ».
   - En-tête : pastille aux initiales du VRAI nom (ouvre le compte), « Bonjour, » + prénom, cloche des notifications (ajoutée : sans elle,
     l'administrateur perdrait l'accès aux demandes à traiter), globe = choix de la langue (fr / ar / en).
   - Carte du solde : « Solde du compte », solde OMR DISPONIBLE réel, œil (même réglage que partout : Runtime.hideBalance), filigrane du
     symbole Amvora. Demande du propriétaire (18/12/2026, capture annotée) : PAS de « · Administrateur », PAS de pastilles
     « Confirmation automatique » / « SMS automatiques », PAS de bandeau « Bientôt : Wave et Orange Money » : ne pas les remettre.
   - 20.1.1.73 : Factures (admin-bills) et Crédit (topup) derrière un petit bouton en coin d'en-tête (demande du 22/12/2026), plus de panneaux.
   - Activité récente : les 4 dernières opérations réelles (visibleTransactions), statut du serveur, reçu au toucher (data-action="view-tx").
   Rien d'inventé : aucun chiffre, aucun TID, aucun SMS d'exemple de la maquette. Style : css/amvora-admin-home.css.
   ============================================================ */
Object.assign(TR.en, {
  'ah.hello':'Hello,', 'ah.balance':'Account balance',
  'ah.bills':'Bills', 'ah.credit':'Credit', 'ah.transfers':'Transfers',
  'ah.recent':'Recent activity', 'ah.all':'View all', 'ah.billOf':'{op} bill', 'ah.creditOf':'{op} credit', 'ah.lang':'Language',
  'ah.st.success':'Confirmed', 'ah.st.pending':'In progress', 'ah.st.failed':'Declined', 'ah.empty':'No operation yet',
  'ah.op.OMANTEL':'Omantel', 'ah.op.OOREDOO':'Ooredoo', 'ah.op.VODAFONE':'Vodafone', 'ah.op.AWASR':'Awasr', 'ah.me':'My account', 'ah.more':'Bills, credit and transfers'
});
Object.assign(TR.fr, {
  'ah.hello':'Bonjour,', 'ah.balance':'Solde du compte',
  'ah.bills':'Factures', 'ah.credit':'Crédit', 'ah.transfers':'Transferts',
  'ah.recent':'Activité récente', 'ah.all':'Tout voir', 'ah.billOf':'Facture {op}', 'ah.creditOf':'Crédit {op}', 'ah.lang':'Langue',
  'ah.st.success':'Confirmé', 'ah.st.pending':'En cours', 'ah.st.failed':'Refusé', 'ah.empty':'Aucune opération pour l’instant',
  'ah.op.OMANTEL':'Omantel', 'ah.op.OOREDOO':'Ooredoo', 'ah.op.VODAFONE':'Vodafone', 'ah.op.AWASR':'Awasr', 'ah.me':'Mon compte', 'ah.more':'Factures, crédit et transferts'
});
Object.assign(TR.ar, {
  'ah.hello':'مرحبًا،', 'ah.balance':'رصيد الحساب',
  'ah.bills':'الفواتير', 'ah.credit':'الرصيد', 'ah.transfers':'التحويلات',
  'ah.recent':'آخر العمليات', 'ah.all':'عرض الكل', 'ah.billOf':'فاتورة {op}', 'ah.creditOf':'رصيد {op}', 'ah.lang':'اللغة',
  'ah.st.success':'تم التأكيد', 'ah.st.pending':'قيد التنفيذ', 'ah.st.failed':'مرفوضة', 'ah.empty':'لا توجد عمليات بعد',
  'ah.op.OMANTEL':'عمانتل', 'ah.op.OOREDOO':'أوريدو', 'ah.op.VODAFONE':'فودافون', 'ah.op.AWASR':'أواصر', 'ah.me':'حسابي', 'ah.more':'الفواتير والرصيد والتحويلات'
});

/* 20.1.1.77 — « ajoute les raccourcis de service sur l'écran » (propriétaire, 24/12/2026) : huit vrais écrans, puis le crédit par opérateur */
Object.assign(TR.en, { 'ah.s.t':'Services', 'ah.s.quick':'Quick credit', 'ah.s.transfer':'Transfer', 'ah.s.bills':'Bills', 'ah.s.credit':'Credit', 'ah.s.benef':'Contacts', 'ah.s.receive':'Receive', 'ah.s.bank':'Withdraw', 'ah.s.swap':'Convert', 'ah.s.control':'Control' });
Object.assign(TR.fr, { 'ah.s.t':'Services', 'ah.s.quick':'Crédit rapide', 'ah.s.transfer':'Transfert', 'ah.s.bills':'Factures', 'ah.s.credit':'Crédit', 'ah.s.benef':'Contacts', 'ah.s.receive':'Recevoir', 'ah.s.bank':'Retrait', 'ah.s.swap':'Convertir', 'ah.s.control':'Contrôle' });
Object.assign(TR.ar, { 'ah.s.t':'الخدمات', 'ah.s.quick':'رصيد سريع', 'ah.s.transfer':'تحويل', 'ah.s.bills':'الفواتير', 'ah.s.credit':'الرصيد', 'ah.s.benef':'المستفيدون', 'ah.s.receive':'استلام', 'ah.s.bank':'سحب', 'ah.s.swap':'تبديل', 'ah.s.control':'التحكم' });

const AdminHome = (() => {
  const E = s => escapeHtml(s);
  /* pictogrammes de la maquette (trait 2, bouts ronds) */
  const I = {
    bill: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4"/>',
    signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>',
    msg: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
    scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>',
    out: '<path d="M7 17 17 7M9 7h8v8"/>', in: '<path d="M17 7 7 17M15 17H7V9"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  /* raccourcis : [clé, écran, forme pleine (teinte), trait] — dessinés pour Amvora, grille de 24 */
  const SV = [
    ['transfer', 'admin-transfer', 'M21 3 14 21l-4-7-7-4z', 'M21 3 14 21l-4-7-7-4zM21 3 10 14'],
    ['bills', 'admin-bills', 'M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5'],
    ['credit', 'topup', 'M9 2.5h6A2.5 2.5 0 0 1 17.5 5v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 19V5A2.5 2.5 0 0 1 9 2.5z', 'M9 2.5h6A2.5 2.5 0 0 1 17.5 5v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 19V5A2.5 2.5 0 0 1 9 2.5zM12 8v6M9 11h6M11 18.5h2'],
    ['benef', 'beneficiaries', 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.6-3.6 3-5.5 6.5-5.5s5.9 1.9 6.5 5.5z', 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.6-3.6 3-5.5 6.5-5.5s5.9 1.9 6.5 5.5zM16 4.8a3.5 3.5 0 0 1 0 6.4M18.3 15c1.8.9 2.9 2.6 3.200 5'],
    ['receive', 'deposit', 'M3.5 14.5h17V18a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3z', 'M12 3v10.5M7.5 9.3 12 13.8l4.5-4.5M3.5 14.5V18a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-3.5'],
    ['bank', 'withdraw-bank', 'M3 9.5 12 4l9 5.5z', 'M3 9.5 12 4l9 5.5zM5.5 12.5V17M10 12.5V17M14 12.5V17M18.5 12.5V17M3.5 20.5h17'],
    ['swap', 'exchange', 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', 'M4 8.5h13.5L14 5M20 15.5H6.5L10 19'],
    ['control', 'dy-control', 'M15 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', 'M3.5 7.5h9M17.5 7.5h3M3.5 16.5h3M11.5 16.5h9M15 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z']
  ];
  const services = () => '<div class="ah-sh"><h2>' + E(t('ah.s.t')) + '</h2></div><div class="ah-svs">' + SV.map(([k, nav, f, d]) =>
      '<button type="button" class="ah-sv k-' + k + '" data-ah-sv="' + k + '" data-nav="' + nav + '"><span class="ah-sv-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="f" d="' + f + '"/><path class="s" d="' + d + '"/></svg></span><b>' + E(t('ah.s.' + k)) + '</b></button>').join('') + '</div>' +
    '<div class="ah-qk"><b>' + E(t('ah.s.quick')) + '</b><span>' + ['OOREDOO', 'OMANTEL', 'VODAFONE'].map(o =>
      '<button type="button" data-ah-op="' + o + '" aria-label="' + E(tf('ah.creditOf', { op: opName(o) })) + '">' + BrandMarks.plate(o, 'ah-qo') + '</button>').join('') + '</span></div>';
  const ic = (n, s, w) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + '</svg>';
  /* logos : js/data/brand-marks.js (les mêmes que l'écran Factures) */
  const opName = o => t('ah.op.' + o);

  /* ---------- données réelles ---------- */
  function omrAvail() {
    const a = (Runtime.accounts || []).find(x => String(x.currency || '').toUpperCase() === 'OMR');
    return a ? (Number(a.availableBalance != null ? a.availableBalance : a.balance) || 0) : 0;
  }
  function initials(p) {
    const f = String(p.firstName || '').trim(), l = String(p.lastName || '').trim();
    if (f || l) return ((f[0] || '') + (l[0] || f[1] || '')).toUpperCase();
    const d = String(p.displayName || p.email || 'A').trim().split(/\s+/);
    return ((d[0] || 'A')[0] + ((d[1] || '')[0] || '')).toUpperCase();
  }
  const numLoc = () => LANG === 'en' ? 'en-US' : LANG === 'ar' ? 'ar-OM-u-nu-latn' : 'fr-FR';
  /* montant à 3 décimales, comme la maquette : fr « 125 480,750 » (espace ordinaire : l'espace fine de fr-FR disparaît presque dans la police
     d'affichage), ar « ١٢٥٬٤٨٠٫٧٥٠ » (séparateurs arabes ; les chiffres 0-9 sont dessinés en arabes-indiens par « Amvora AR Digits ») */
  const num3 = v => {
    let s; try { s = Math.abs(Number(v) || 0).toLocaleString(numLoc(), { minimumFractionDigits: 3, maximumFractionDigits: 3 }); } catch (e) { s = Math.abs(Number(v) || 0).toFixed(3); }
    if (LANG === 'ar') return s.replace(/,/g, '\u066C').replace(/\./g, '\u066B');
    return LANG === 'fr' ? s.replace(/[\u202f\u00a0]/g, ' ') : s;
  };
  /* « +968 9123 4567 » ; un numéro étranger ou une référence de compte reste tel quel */
  function phoneOf(raw) {
    const d = String(raw || '').replace(/\D/g, '');
    if (/^968[0-9]{8}$/.test(d)) return '+968 ' + d.slice(3, 7) + ' ' + d.slice(7);
    if (/^[79][0-9]{7}$/.test(d)) return '+968 ' + d.slice(0, 4) + ' ' + d.slice(4);
    return d ? '+' + d : '';
  }
  function when(ms) {
    const d = new Date(ms); if (isNaN(d.getTime())) return '';
    const loc = numLoc(), now = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
    const same = (a, b) => a.toDateString() === b.toDateString();
    let time = ''; try { time = new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit' }).format(d); } catch (e) {}
    let day = same(d, now) ? t('ds.today') : same(d, y) ? t('ds.yesterday') : '';
    if (!day) { try { day = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(d); } catch (e) { day = d.toDateString(); } }
    return day + (time ? ' · ' + time : '');
  }
  /* facture (payée par l'administrateur), crédit (transfert de crédit) ou autre opération */
  function describe(x) {
    const isBill = x.flow === 'ADMIN_BILL' || !!x.billReference;
    const top = x.kind === 'CREDIT_TOPUP' || x.type === 'CREDIT_TOPUP';
    const op = String(isBill ? (x.operator || (x.beneficiary && x.beneficiary.networkName) || '') : top ? ((x.topup && x.topup.operator) || '') : '').toUpperCase();
    if ((isBill || top) && BrandMarks.has(op)) {
      const ph = isBill ? (x.phone || (x.beneficiary && x.beneficiary.phone)) : ((x.topup && x.topup.phone) || x.topupPhone);
      return { logo: op, title: tf(isBill ? 'ah.billOf' : 'ah.creditOf', { op: opName(op) }), sub: phoneOf(ph) || (isBill ? (x.accountRef || '') : '') };
    }
    const b = x.beneficiary || null, lbl = opLabel(x);
    const party = b && b.name ? b.name : '';
    const ph = b && b.phone ? phoneOf(b.phone) : '';
    return { logo: '', title: party || lbl || String(x.asset || x.type || ''), sub: ph || (party && lbl ? lbl : '') };
  }
  function row(x) {
    const st = txState(x.status), d = describe(x), credit = x.direction === 'IN';
    const amt = x.asset ? CurrencyEngine.formatCrypto(x.amount, x.asset) : num3(x.amount);
    const vis = d.logo ? BrandMarks.plate(d.logo, 'ah-op')
      : '<span class="ah-op ah-op-ic st-' + st + '">' + ic(st === 'failed' ? 'x' : credit ? 'in' : 'out', 20, 2.2) + '</span>';
    return '<button type="button" class="ah-row" data-action="view-tx" data-tx="' + E(x.id) + '">' + vis +
      '<span class="ah-row-t"><b>' + E(d.title) + '</b><small>' + (d.sub ? '<span class="ltr" dir="ltr">' + E(d.sub) + '</span> · ' : '') + E(when(x.createdAt)) + '</small></span>' +
      '<span class="ah-row-a"><b>' + (credit ? '+' : '−') + E(amt) + '</b><small class="st-' + st + '">' + E(t('ah.st.' + st)) + '</small></span></button>';
  }

  /* ---------- rendu ---------- */
  function render() {
    const p = Runtime.profile || {}, hide = !!Runtime.hideBalance;
    const name = p.firstName || p.displayName || t('hm.dear');
    const unread = (Runtime.notifications || []).filter(n => !n.read).length;
    const txs = (typeof visibleTransactions === 'function' ? visibleTransactions(Runtime.transactions || []) : (Runtime.transactions || [])).slice(0, 4);
    const rv = Date.now() - (window.__omRevealAt || 0) < 900 ? ' om-rv' : '';
    return '<div class="screen-body om-home ah-home">' +
      '<header class="ah-hello">' +
        '<button type="button" class="ah-av" data-nav="account" aria-label="' + E(t('ah.me')) + '">' + E(initials(p)) + '</button>' +
        '<div class="ah-hello-t"><small>' + E(t('ah.hello')) + '</small><b>' + E(name) + '</b></div>' +
        '<button type="button" class="ah-ib" data-scan="" aria-label="' + E(QrScan.label()) + '">' + ic('scan', 20) + '</button>' +
        '<button type="button" class="ah-ib" data-ah-more aria-haspopup="dialog" aria-label="' + E(t('ah.more')) + '">' + ic('grid', 20) + '</button>' +
        '<button type="button" class="ah-ib" data-action="notifications" aria-label="' + E(t('px.notifs')) + '">' + ic('bell', 20) + (unread ? '<i class="ah-dot" aria-hidden="true"></i>' : '') + '</button>' +
        '<button type="button" class="ah-ib" data-ah-lang aria-haspopup="dialog" aria-label="' + E(t('ah.lang')) + '">' + ic('globe', 20) + '</button>' +
      '</header>' +
      '<section class="ah-bal" aria-label="' + E(t('ah.balance')) + '">' + Ribbons.html('blue') + '<span class="ah-wm" aria-hidden="true"></span>' +
        '<div class="ah-bal-h"><span>' + E(t('ah.balance')) + '</span>' +
          '<button type="button" class="ah-eye" data-action="toggle-balance" aria-pressed="' + (hide ? 'true' : 'false') + '" aria-label="' + E(t(hide ? 'px.showBal' : 'px.hideBal')) + '">' + ic(hide ? 'eyeoff' : 'eye', 18) + '</button></div>' +
        '<div class="ah-bal-v' + rv + '" data-om-bal>' + (hide ? '<span class="ah-amt ah-dots">••••••</span>' : '<span class="ah-amt">' + E(num3(omrAvail())) + '</span>') +
          '<span class="ah-omr" role="img" aria-label="' + E(LANG === 'ar' ? 'ريال عماني' : 'OMR') + '"></span></div>' +
      '</section>' + Ads.line('admin') + services() +
      Ads.banner('admin') +
      '<div class="ah-sh"><h2>' + E(t('ah.recent')) + '</h2><button type="button" data-nav="history">' + E(t('ah.all')) + '</button></div>' +
      '<div class="ah-list">' + (txs.length ? txs.map(row).join('') : '<p class="ah-empty">' + E(t('ah.empty')) + '</p>') + '</div>' +
    '</div>';
  }

  /* ---------- globe : choix de la langue (le changement lui-même : V12, data-v12-lang) ---------- */
  let closeSheet = null;
  function openLang() {
    if (closeSheet) { try { closeSheet(); } catch (e) {} }
    const names = { fr: 'Français', ar: 'العربية', en: 'English' };
    const html = '<div class="ah-langs" data-ah-langs role="dialog" aria-label="' + E(t('ah.lang')) + '"><h2>' + E(t('ah.lang')) + '</h2>' +
      ['fr', 'ar', 'en'].map(l => '<button type="button" class="ah-lang' + (LANG === l ? ' on' : '') + '" data-v12-lang="' + l + '" aria-pressed="' + (LANG === l) + '"' + (l === 'ar' ? ' dir="rtl" lang="ar"' : '') + '>' + names[l] + '</button>').join('') + '</div>';
    closeSheet = R.overlay.open(html, { onClose: () => { closeSheet = null; } });
  }
  /* 20.1.1.73 — « enlève ça de la page principale, mets ça dans un coin » (propriétaire, 22/12/2026) : Factures et Crédit
     ne sont plus des panneaux ; un petit bouton dans le coin de l'en-tête les ouvre. */
  function openMore() {
    if (closeSheet) { try { closeSheet(); } catch (e) {} }
    const item = (nav, k, ops) => '<button type="button" class="ah-lang ah-go" data-ah-go="' + nav + '"><b>' + E(t('ah.' + k)) + '</b><span class="ah-logos" aria-hidden="true">' + (ops.length ? ops.map(o => BrandMarks.plate(o, 'ah-lg')).join('') : '<span class="ah-lg ah-ic">' + icon('send', 15) + '</span>') + '</span></button>';
    const html = '<div class="ah-langs" data-ah-langs role="dialog" aria-label="' + E(t('ah.more')) + '"><h2>' + E(t('ah.more')) + '</h2>' +
      item('admin-bills', 'bills', ['OMANTEL', 'OOREDOO', 'VODAFONE', 'AWASR']) + item('topup', 'credit', ['OMANTEL', 'OOREDOO', 'VODAFONE']) +
      item('transfers', 'transfers', []) + '</div>';   /* 20.1.1.83 : l'onglet « Transferts » a cédé sa place à « Télécom » */
    closeSheet = R.overlay.open(html, { onClose: () => { closeSheet = null; } });
  }
  document.addEventListener('click', e => {
    const m = e.target.closest && e.target.closest('#home [data-ah-more]');
    if (m) { e.preventDefault(); openMore(); return; }
    const go = e.target.closest && e.target.closest('[data-ah-go]');
    if (go) { e.preventDefault(); const c = closeSheet; closeSheet = null; if (c) { try { c(); } catch (err) {} } const id = go.getAttribute('data-ah-go'); setTimeout(() => R.go(id), 60); return; }
    const op = e.target.closest && e.target.closest('#home [data-ah-op]');
    if (op) { e.preventDefault(); if (typeof OMXTopup !== 'undefined') OMXTopup.state.f.op = op.getAttribute('data-ah-op'); R.go('topup'); return; }
    const g = e.target.closest && e.target.closest('#home [data-ah-lang]');
    if (g) { e.preventDefault(); openLang(); return; }
    /* la langue choisie : la feuille se ferme d'abord, V12 (écouteur du document) change la langue et redessine */
    const l = e.target.closest && e.target.closest('[data-ah-langs] [data-v12-lang]');
    if (l && closeSheet) { const c = closeSheet; closeSheet = null; try { c(); } catch (err) {} }
  }, true);

  return { render, describe };
})();
