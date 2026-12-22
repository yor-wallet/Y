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
  'ah.bills':'Bills', 'ah.credit':'Credit',
  'ah.recent':'Recent activity', 'ah.all':'View all', 'ah.billOf':'{op} bill', 'ah.creditOf':'{op} credit', 'ah.lang':'Language',
  'ah.st.success':'Confirmed', 'ah.st.pending':'In progress', 'ah.st.failed':'Declined', 'ah.empty':'No operation yet',
  'ah.op.OMANTEL':'Omantel', 'ah.op.OOREDOO':'Ooredoo', 'ah.op.VODAFONE':'Vodafone', 'ah.op.AWASR':'Awasr', 'ah.me':'My account', 'ah.more':'Bills and credit'
});
Object.assign(TR.fr, {
  'ah.hello':'Bonjour,', 'ah.balance':'Solde du compte',
  'ah.bills':'Factures', 'ah.credit':'Crédit',
  'ah.recent':'Activité récente', 'ah.all':'Tout voir', 'ah.billOf':'Facture {op}', 'ah.creditOf':'Crédit {op}', 'ah.lang':'Langue',
  'ah.st.success':'Confirmé', 'ah.st.pending':'En cours', 'ah.st.failed':'Refusé', 'ah.empty':'Aucune opération pour l’instant',
  'ah.op.OMANTEL':'Omantel', 'ah.op.OOREDOO':'Ooredoo', 'ah.op.VODAFONE':'Vodafone', 'ah.op.AWASR':'Awasr', 'ah.me':'Mon compte', 'ah.more':'Factures et crédit'
});
Object.assign(TR.ar, {
  'ah.hello':'مرحبًا،', 'ah.balance':'رصيد الحساب',
  'ah.bills':'الفواتير', 'ah.credit':'الرصيد',
  'ah.recent':'آخر العمليات', 'ah.all':'عرض الكل', 'ah.billOf':'فاتورة {op}', 'ah.creditOf':'رصيد {op}', 'ah.lang':'اللغة',
  'ah.st.success':'تم التأكيد', 'ah.st.pending':'قيد التنفيذ', 'ah.st.failed':'مرفوضة', 'ah.empty':'لا توجد عمليات بعد',
  'ah.op.OMANTEL':'عمانتل', 'ah.op.OOREDOO':'أوريدو', 'ah.op.VODAFONE':'فودافون', 'ah.op.AWASR':'أواصر', 'ah.me':'حسابي', 'ah.more':'الفواتير والرصيد'
});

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
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>',
    out: '<path d="M7 17 17 7M9 7h8v8"/>', in: '<path d="M17 7 7 17M15 17H7V9"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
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
      '<div class="ah-amb" aria-hidden="true"></div>' +
      '<header class="ah-hello">' +
        '<button type="button" class="ah-av" data-nav="account" aria-label="' + E(t('ah.me')) + '">' + E(initials(p)) + '</button>' +
        '<div class="ah-hello-t"><small>' + E(t('ah.hello')) + '</small><b>' + E(name) + '</b></div>' +
        '<button type="button" class="ah-ib" data-ah-more aria-haspopup="dialog" aria-label="' + E(t('ah.more')) + '">' + ic('grid', 20) + '</button>' +
        '<button type="button" class="ah-ib" data-action="notifications" aria-label="' + E(t('px.notifs')) + '">' + ic('bell', 20) + (unread ? '<i class="ah-dot" aria-hidden="true"></i>' : '') + '</button>' +
        '<button type="button" class="ah-ib" data-ah-lang aria-haspopup="dialog" aria-label="' + E(t('ah.lang')) + '">' + ic('globe', 20) + '</button>' +
      '</header>' +
      '<section class="ah-bal" aria-label="' + E(t('ah.balance')) + '"><span class="ah-wm" aria-hidden="true"></span>' +
        '<div class="ah-bal-h"><span>' + E(t('ah.balance')) + '</span>' +
          '<button type="button" class="ah-eye" data-action="toggle-balance" aria-pressed="' + (hide ? 'true' : 'false') + '" aria-label="' + E(t(hide ? 'px.showBal' : 'px.hideBal')) + '">' + ic(hide ? 'eyeoff' : 'eye', 18) + '</button></div>' +
        '<div class="ah-bal-v' + rv + '" data-om-bal>' + (hide ? '<span class="ah-amt ah-dots">••••••</span>' : '<span class="ah-amt">' + E(num3(omrAvail())) + '</span>') +
          '<span class="ah-omr" role="img" aria-label="' + E(LANG === 'ar' ? 'ريال عماني' : 'OMR') + '"></span></div>' +
      '</section>' +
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
    const item = (nav, k, ops) => '<button type="button" class="ah-lang ah-go" data-ah-go="' + nav + '"><b>' + E(t('ah.' + k)) + '</b><span class="ah-logos" aria-hidden="true">' + ops.map(o => BrandMarks.plate(o, 'ah-lg')).join('') + '</span></button>';
    const html = '<div class="ah-langs" data-ah-langs role="dialog" aria-label="' + E(t('ah.more')) + '"><h2>' + E(t('ah.more')) + '</h2>' +
      item('admin-bills', 'bills', ['OMANTEL', 'OOREDOO', 'VODAFONE', 'AWASR']) + item('topup', 'credit', ['OMANTEL', 'OOREDOO', 'VODAFONE']) + '</div>';
    closeSheet = R.overlay.open(html, { onClose: () => { closeSheet = null; } });
  }
  document.addEventListener('click', e => {
    const m = e.target.closest && e.target.closest('#home [data-ah-more]');
    if (m) { e.preventDefault(); openMore(); return; }
    const go = e.target.closest && e.target.closest('[data-ah-go]');
    if (go) { e.preventDefault(); const c = closeSheet; closeSheet = null; if (c) { try { c(); } catch (err) {} } const id = go.getAttribute('data-ah-go'); setTimeout(() => R.go(id), 60); return; }
    const g = e.target.closest && e.target.closest('#home [data-ah-lang]');
    if (g) { e.preventDefault(); openLang(); return; }
    /* la langue choisie : la feuille se ferme d'abord, V12 (écouteur du document) change la langue et redessine */
    const l = e.target.closest && e.target.closest('[data-ah-langs] [data-v12-lang]');
    if (l && closeSheet) { const c = closeSheet; closeSheet = null; try { c(); } catch (err) {} }
  }, true);

  return { render, describe };
})();
