'use strict';
/* ============================================================
   20.1.1.42 — ADMINISTRATEUR : « Transférer vers le compte OMR » (demande du propriétaire, 18/12/2026 : « ajoute un bouton transférer les
   crypto au compte omr »). Un bouton sur l'accueil crypto et sur l'écran Échanger convertit TOUS les USDT disponibles de l'administrateur en
   OMR, au taux officiel 1 OMR = 2,6008 USD (USDT compté 1 USD, sans frais), en une seule opération du serveur (RPC admin_crypto_to_omr,
   migration 20261218_admin_crypto_to_omr.sql) : une ligne CONFIRMED par réseau, soldes débités / crédité et journal dans la même transaction.
   - Le client ne décide de rien : il AFFICHE ce que le serveur fera (même arrondi vers le bas au baisa, même taux) pour que l'administrateur
     sache ce qu'il confirme ; le montant affiché après coup vient de la réponse du serveur.
   - Un toucher n'envoie rien : il ouvre un récapitulatif (une ligne par réseau, total, taux). « Convertir » envoie UNE demande, avec une clé
     d'idempotence (rejouer la même clé ne convertit jamais deux fois) ; le code PIN n'est demandé qu'au-dessus de 500 USD (PinEngine), et si le
     serveur le réclame malgré tout (pin_required) il est demandé puis la demande est refaite une fois.
   - Seuls les USDT sont convertis ici : les autres cryptos détenues sont nommées dans le récapitulatif (à passer d'abord en USDT par Échanger).
   - Réservé à l'administrateur (le serveur refuse tout autre compte) ; invisible sans USDT convertible (moins de 0,001 OMR).
   Pas de nouvel écran : le bouton est posé par js/screens/omx.js (accueil crypto) et js/screens/omx-trade.js (Échanger). Style :
   css/amvora-convert.css. Test : tests/ux/crypto-to-omr.test.mjs.
   ============================================================ */
Object.assign(TR.en, {
  'c2o.t': 'Transfer to OMR account', 'c2o.sub': 'Your available USDT is converted to OMR and added to your OMR account.',
  'c2o.you': 'You receive', 'c2o.rate': '1 OMR = 2.6008 USD · official peg (Central Bank of Oman) · USDT counted as 1 USD · no fees',
  'c2o.others': 'Other cryptos you hold ({a}) are not converted here. Swap them to USDT first, from Swap.',
  'c2o.go': 'Convert', 'c2o.cancel': 'Cancel', 'c2o.ok': '{o} OMR added to your account.',
  'c2o.ko': 'The conversion was not done. Nothing was debited.',
  'c2o.net': 'Connection lost. Check your balance before trying again: the same request is never applied twice.',
  'c2o.none': 'Nothing to convert right now.'
});
Object.assign(TR.fr, {
  'c2o.t': 'Transférer vers le compte OMR', 'c2o.sub': 'Vos USDT disponibles sont convertis en OMR et ajoutés à votre compte OMR.',
  'c2o.you': 'Vous recevez', 'c2o.rate': '1 OMR = 2.6008 USD · parité officielle (Banque centrale d’Oman) · USDT compté 1 USD · sans frais',
  'c2o.others': 'Les autres cryptos détenues ({a}) ne sont pas converties ici. Passez-les d’abord en USDT depuis Échanger.',
  'c2o.go': 'Convertir', 'c2o.cancel': 'Annuler', 'c2o.ok': '{o} OMR ajoutés à votre compte.',
  'c2o.ko': 'La conversion n’a pas été faite. Aucun montant n’a été débité.',
  'c2o.net': 'Connexion perdue. Vérifiez votre solde avant de réessayer : la même demande n’est jamais appliquée deux fois.',
  'c2o.none': 'Rien à convertir pour l’instant.'
});
Object.assign(TR.ar, {
  'c2o.t': 'تحويل إلى حساب الريال العماني', 'c2o.sub': 'يُحوَّل رصيد USDT المتاح لديك إلى الريال العماني ويُضاف إلى حسابك بالريال العماني.',
  'c2o.you': 'ستستلم', 'c2o.rate': '1 ريال عماني = 2.6008 دولار · السعر الرسمي المثبّت (البنك المركزي العماني) · USDT يُحتسب بدولار واحد · بلا رسوم',
  'c2o.others': 'العملات الرقمية الأخرى التي تملكها ({a}) لا تُحوَّل هنا. حوّلها إلى USDT أولًا من شاشة التبادل.',
  'c2o.go': 'تحويل', 'c2o.cancel': 'إلغاء', 'c2o.ok': 'أُضيف {o} OMR إلى حسابك.',
  'c2o.ko': 'لم يتم التحويل. لم يُخصم أي مبلغ.',
  'c2o.net': 'انقطع الاتصال. تحقّق من رصيدك قبل المحاولة مجددًا: لا يُنفَّذ الطلب نفسه مرتين أبدًا.',
  'c2o.none': 'لا يوجد ما يُحوَّل الآن.'
});

const AdminConvert = (() => {
  const E = s => escapeHtml(s);
  const RATE = 2.6008;                                            /* 1 OMR = 2,6008 USD : la même constante que le serveur */
  const NF = {}, nf = (mn, mx) => NF[mn + ':' + mx] || (NF[mn + ':' + mx] = new Intl.NumberFormat('en-US', { minimumFractionDigits: mn, maximumFractionDigits: mx }));
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  const svg = (d, s) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = { swap: '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', chev: '<path d="m9 6 6 6-6 6"/>' };
  const isAdmin = () => !!(Runtime.ctx && Runtime.ctx.role === 'admin');
  const avail = w => Number(w.availableBalance != null ? w.availableBalance : w.available_balance) || 0;
  const netName = n => (typeof OMX_NETWORKS !== 'undefined' && OMX_NETWORKS[n] ? OMX_NETWORKS[n].name : String(n || '').toUpperCase());

  /* ce que le serveur convertira : par réseau, OMR = arrondi vers le bas au baisa (0,001) de l'USDT disponible / 2,6008 ; USDT pris = OMR × 2,6008 */
  function lines() {
    return (Runtime.wallets || []).filter(w => String(w.asset || '').toUpperCase() === 'USDT')
      .map(w => { const av = avail(w), omr = Math.floor(av / RATE * 1000) / 1000; return { network: String(w.network || '').toLowerCase(), av, omr, usdt: Math.round(omr * RATE * 1e8) / 1e8 }; })
      .filter(l => l.omr >= 0.001).sort((a, b) => b.av - a.av);
  }
  const others = () => { const seen = []; (Runtime.wallets || []).forEach(w => { const a = String(w.asset || '').toUpperCase(); if (a !== 'USDT' && avail(w) > 0 && seen.indexOf(a) === -1) seen.push(a); }); return seen; };
  const sum = (ls, k) => ls.reduce((n, l) => n + l[k], 0);

  /* ---------- le bouton (accueil crypto, Échanger) : vide sans USDT convertible ou hors administrateur ---------- */
  function html() {
    if (!isAdmin()) return '';
    const ls = lines(); if (!ls.length) return '';
    return '<button type="button" class="ac-btn" data-to-omr><span class="ac-ic">' + svg(ICON.swap, 22) + '</span>' +
      '<span class="ac-t"><b>' + E(t('c2o.t')) + '</b><small><span class="ltr">' + E(nf(3, 3).format(sum(ls, 'omr'))) + ' OMR</span> · <span class="ltr">' + E(nf(2, 2).format(sum(ls, 'usdt'))) + ' USDT</span></small></span>' +
      '<span class="ac-chev">' + svg(ICON.chev, 18) + '</span></button>';
  }

  /* ---------- le récapitulatif ---------- */
  let closeSheet = null, busy = false, idem = '';
  function sheetHtml(ls) {
    const o = others();
    return '<div class="ac-sheet" data-c2o-sheet><h2>' + E(t('c2o.t')) + '</h2><p class="ac-sub">' + E(t('c2o.sub')) + '</p>' +
      '<div class="ac-lines">' + ls.map(l => '<div class="ac-line"><span class="ac-net">' + E(netName(l.network)) + '</span>' +
        '<span class="ac-amt"><span class="ltr">' + E(nf(2, 2).format(l.usdt)) + ' USDT</span><span class="ac-arrow">' + svg(ICON.arrow, 16) + '</span><b class="ltr">' + E(nf(3, 3).format(l.omr)) + ' OMR</b></span></div>').join('') + '</div>' +
      '<div class="ac-total"><span>' + E(t('c2o.you')) + '</span><b class="ltr">' + E(nf(3, 3).format(sum(ls, 'omr'))) + ' OMR</b></div>' +
      '<p class="ac-rate">' + E(t('c2o.rate')) + '</p>' +
      (o.length ? '<p class="ac-note">' + E(tf('c2o.others', { a: o.join(', ') })) + '</p>' : '') +
      '<div class="ac-btns"><button type="button" class="ac-cancel" data-c2o-cancel>' + E(t('c2o.cancel')) + '</button><button type="button" class="ac-go" data-c2o-go>' + E(t('c2o.go')) + '</button></div></div>';
  }
  function open() {
    if (!isAdmin() || busy) return;
    const ls = lines(); if (!ls.length) return;
    if (closeSheet) { try { closeSheet(); } catch (e) {} }
    closeSheet = R.overlay.open(sheetHtml(ls), { onClose: () => { closeSheet = null; } });
  }

  /* ---------- la demande : une seule, avec la clé d'idempotence ; PIN seulement si besoin ---------- */
  const errText = e => String(e && e.message || e || '');
  const call = async grant => { try { return await sb.rpc('admin_crypto_to_omr', { p_idempotency_key: idem || (idem = uuid()), p_pin_grant: grant || null }); } catch (x) { return { error: x }; } };
  async function run(go) {
    if (busy) return;
    const ls = lines(); if (!ls.length) return;
    busy = true;
    try {
      let a = await PinEngine.authorize({ usd: sum(ls, 'usdt') });                    /* USDT compté 1 USD : le code n'est demandé qu'au-dessus de 500 USD */
      if (!a.ok) { if (!a.cancelled) toast(t(a.error || 'errors.UNKNOWN_ERROR'), 'error'); return; }
      if (go) UIKit.loading(go, true);
      let res = await call(a.grant);
      if (res.error && /pin_required/.test(errText(res.error))) {                       /* le serveur réclame le code malgré l'estimation : demandé, puis une seule reprise */
        if (go) UIKit.loading(go, false);
        a = await PinEngine.authorize({ usd: null });
        if (!a.ok) { if (!a.cancelled) toast(t(a.error || 'errors.UNKNOWN_ERROR'), 'error'); return; }
        if (go) UIKit.loading(go, true);
        res = await call(a.grant);
      }
      if (go) UIKit.loading(go, false);
      if (res.error || !res.data || res.data.ok === false) {
        const m = errText(res.error);
        if (isNetErr(res.error)) { toast(t('c2o.net'), 'error'); return; }              /* issue inconnue : la même clé sera rejouée, jamais de doublon */
        idem = '';
        if (/nothing_to_convert/.test(m)) { try { await AuthEngine.hydrateRuntime(); } catch (x) {} if (closeSheet) closeSheet(); toast(t('c2o.none'), 'error'); R.go(R.current(), { force: true }); return; }
        toast(t('c2o.ko'), 'error'); return;
      }
      idem = '';
      if (closeSheet) closeSheet();
      try { await AuthEngine.hydrateRuntime(); } catch (x) {}
      toast(tf('c2o.ok', { o: nf(3, 3).format(Number(res.data.omr) || 0) }), 'success');
      R.go(R.current(), { force: true });
    } finally { busy = false; if (go && go.isConnected) UIKit.loading(go, false); }
  }

  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('[data-c2o-cancel]');
    if (c) { e.preventDefault(); if (closeSheet) closeSheet(); return; }
    const g = e.target.closest && e.target.closest('[data-c2o-go]');
    if (g) { e.preventDefault(); run(g); return; }
    const b = e.target.closest && e.target.closest('[data-to-omr]');
    if (b) { e.preventDefault(); open(); }
  }, true);

  return { html, lines };
})();
