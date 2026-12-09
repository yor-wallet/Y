'use strict';

/* ============================================================
   Amvora 20.1.1.31 — COFFRE CRYPTO. Demande du propriétaire (09/12/2026) : « possibilité de cacher des crypto dans un coffre et les
   récupérer, comme Wave ». La personne met de côté une partie d'un solde crypto disponible, puis la reprend quand elle veut.
   Honnête : aucun rendement, aucun intérêt, aucune opération « transactions » ; seulement un déplacement entre le solde disponible
   (crypto_wallets) et une réserve à part (crypto_vault). Serveur : supabase/migrations/20261216_crypto_vault.sql —
   crypto_vault_move (idempotente) / crypto_vault_list. Les chiffres viennent du serveur ; l'écran ne dit « fait » que si le serveur l'a dit.
   ============================================================ */
Object.assign(TR.en, {
  'cv.title':'Crypto vault','cv.intro':'Set aside part of a crypto balance, out of everyday reach, and take it back whenever you want. The vault pays no interest.',
  'cv.in':'Put in vault','cv.out':'Take back','cv.inS':'Set aside','cv.outS':'Take back',
  'cv.asset':'Asset','cv.amount':'Amount','cv.max':'Max','cv.avail':'Available: {v}','cv.inVault':'In the vault: {v}',
  'cv.go.in':'Put in the vault','cv.go.out':'Take out of the vault','cv.mine':'In your vault','cv.log':'Latest moves',
  'cv.empty':'Your vault is empty','cv.emptyD':'Choose an asset and an amount, then put it in the vault.','cv.logEmpty':'No move yet.',
  'cv.noAvail':'No available balance to set aside.','cv.noVault':'Nothing in the vault to take back.',
  'cv.done.in':'{a} {s} put in the vault.','cv.done.out':'{a} {s} taken out of the vault.',
  'cv.e.invalid_amount':'Enter a valid amount.','cv.e.insufficient_balance':'This is more than your available balance.','cv.e.insufficient_vault':'This is more than what is in the vault.',
  'cv.e.vault_disabled':'The vault is not available right now.','cv.e.wallet_missing':'This wallet does not exist yet.','cv.e.unknown':'The move could not be made. Nothing changed.',
  'cv.e.uncertain':'No answer from the server. Check your balance before trying again.','cv.entry':'Crypto vault','cv.entryD':'Set crypto aside and take it back'
});
Object.assign(TR.fr, {
  'cv.title':'Coffre crypto','cv.intro':'Mettez de côté une partie d’un solde crypto, hors de portée au quotidien, et reprenez-la quand vous voulez. Le coffre ne verse aucun intérêt.',
  'cv.in':'Mettre au coffre','cv.out':'Reprendre','cv.inS':'Mettre de côté','cv.outS':'Reprendre',
  'cv.asset':'Actif','cv.amount':'Montant','cv.max':'Max','cv.avail':'Disponible : {v}','cv.inVault':'Dans le coffre : {v}',
  'cv.go.in':'Mettre au coffre','cv.go.out':'Reprendre du coffre','cv.mine':'Dans votre coffre','cv.log':'Derniers mouvements',
  'cv.empty':'Votre coffre est vide','cv.emptyD':'Choisissez un actif et un montant, puis mettez-le au coffre.','cv.logEmpty':'Aucun mouvement pour le moment.',
  'cv.noAvail':'Aucun solde disponible à mettre de côté.','cv.noVault':'Rien dans le coffre à reprendre.',
  'cv.done.in':'{a} {s} mis au coffre.','cv.done.out':'{a} {s} repris du coffre.',
  'cv.e.invalid_amount':'Saisissez un montant valide.','cv.e.insufficient_balance':'C’est plus que votre solde disponible.','cv.e.insufficient_vault':'C’est plus que ce qui est dans le coffre.',
  'cv.e.vault_disabled':'Le coffre n’est pas disponible pour le moment.','cv.e.wallet_missing':'Ce portefeuille n’existe pas encore.','cv.e.unknown':'Le mouvement n’a pas pu être fait. Rien n’a changé.',
  'cv.e.uncertain':'Pas de réponse du serveur. Vérifiez votre solde avant de recommencer.','cv.entry':'Coffre crypto','cv.entryD':'Mettre des cryptos de côté et les reprendre'
});
Object.assign(TR.ar, {
  'cv.title':'خزنة العملات الرقمية','cv.intro':'ضع جزءًا من رصيدك الرقمي جانبًا بعيدًا عن الاستخدام اليومي، واسترجعه متى شئت. الخزنة لا تمنح أي فائدة.',
  'cv.in':'إيداع في الخزنة','cv.out':'استرجاع','cv.inS':'وضع جانبًا','cv.outS':'استرجاع',
  'cv.asset':'الأصل','cv.amount':'المبلغ','cv.max':'الأقصى','cv.avail':'المتاح: {v}','cv.inVault':'في الخزنة: {v}',
  'cv.go.in':'إيداع في الخزنة','cv.go.out':'سحب من الخزنة','cv.mine':'في خزنتك','cv.log':'آخر الحركات',
  'cv.empty':'خزنتك فارغة','cv.emptyD':'اختر أصلًا ومبلغًا ثم ضعه في الخزنة.','cv.logEmpty':'لا توجد حركات بعد.',
  'cv.noAvail':'لا يوجد رصيد متاح لوضعه جانبًا.','cv.noVault':'لا يوجد شيء في الخزنة لاسترجاعه.',
  'cv.done.in':'تم إيداع {a} {s} في الخزنة.','cv.done.out':'تم سحب {a} {s} من الخزنة.',
  'cv.e.invalid_amount':'أدخل مبلغًا صحيحًا.','cv.e.insufficient_balance':'المبلغ أكبر من رصيدك المتاح.','cv.e.insufficient_vault':'المبلغ أكبر مما في الخزنة.',
  'cv.e.vault_disabled':'الخزنة غير متاحة حاليًا.','cv.e.wallet_missing':'هذه المحفظة غير موجودة بعد.','cv.e.unknown':'تعذّرت الحركة. لم يتغيّر شيء.',
  'cv.e.uncertain':'لا رد من الخادم. تحقق من رصيدك قبل المحاولة مجددًا.','cv.entry':'خزنة العملات الرقمية','cv.entryD':'ضع عملاتك جانبًا واسترجعها'
});

const CryptoVault = (() => {
  const S = { data: null, loadErr: false, dir: 'in', key: '', amount: '', busy: false, idem: '' };
  const E = s => escapeHtml(String(s == null ? '' : s));
  const CODES = ['invalid_amount', 'insufficient_balance', 'insufficient_vault', 'vault_disabled', 'wallet_missing'];
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  const codeOf = e => { const m = String(e && (e.message || e.code) || e || ''); return CODES.find(c => m.indexOf(c) !== -1) || 'unknown'; };
  const num = v => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const fmt = v => { const n = Number(v) || 0; return n.toLocaleString('en-US', { maximumFractionDigits: 8 }); };
  const kOf = (a, n) => a + '|' + n;
  const when = ms => { try { return new Date(ms).toLocaleString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  /* options of the current direction : « in » = wallets with an available balance, « out » = what is in the vault */
  function options() {
    if (S.dir === 'in') return (Runtime.wallets || []).filter(w => Number(w.availableBalance) > 0).map(w => ({ asset: w.asset, network: w.network, max: Number(w.availableBalance) }));
    return ((S.data && S.data.items) || []).map(i => ({ asset: i.asset, network: i.network, max: Number(i.amount) }));
  }
  const current = () => { const o = options(); return o.find(x => kOf(x.asset, x.network) === S.key) || o[0] || null; };
  const netName = id => (typeof OMX_NETWORKS !== 'undefined' && OMX_NETWORKS[id] && OMX_NETWORKS[id].name) || String(id || '').toUpperCase();

  function itemsHtml() {
    const items = (S.data && S.data.items) || [];
    if (!items.length) return '<div class="cv-empty">' + icon('lock', 26) + '<b>' + E(t('cv.empty')) + '</b><p>' + E(t('cv.emptyD')) + '</p></div>';
    return '<ul class="cv-items">' + items.map(i => '<li class="cv-item">' + omxLogo(i.asset, 36) + '<span class="cv-n"><b>' + E(i.asset) + '</b><small>' + E(netName(i.network)) + '</small></span>' +
      '<span class="cv-a ltr" dir="ltr">' + E(fmt(i.amount)) + '</span>' +
      '<button type="button" class="cv-take" data-cv-take="' + E(kOf(i.asset, i.network)) + '">' + E(t('cv.outS')) + '</button></li>').join('') + '</ul>';
  }
  function logHtml() {
    const log = (S.data && S.data.log) || [];
    if (!log.length) return '<p class="cv-none">' + E(t('cv.logEmpty')) + '</p>';
    return '<ul class="cv-log">' + log.map(l => '<li><span class="cv-dir ' + l.direction + '" aria-hidden="true">' + icon(l.direction === 'in' ? 'lock' : 'receive', 14) + '</span>' +
      '<span class="cv-n"><b>' + E(t(l.direction === 'in' ? 'cv.inS' : 'cv.outS')) + ' · ' + E(l.asset) + '</b><small>' + E(when(Date.parse(l.created_at))) + '</small></span>' +
      '<span class="cv-a ltr" dir="ltr">' + (l.direction === 'in' ? '−' : '+') + E(fmt(l.amount)) + '</span></li>').join('') + '</ul>';
  }
  function formHtml() {
    const o = options(), c = current();
    const seg = '<div class="cv-seg" role="tablist">' + ['in', 'out'].map(d => '<button type="button" role="tab" aria-selected="' + (S.dir === d) + '" class="' + (S.dir === d ? 'on' : '') + '" data-cv-dir="' + d + '">' + E(t('cv.' + d)) + '</button>').join('') + '</div>';
    if (!c) return seg + '<p class="cv-none">' + E(t(S.dir === 'in' ? 'cv.noAvail' : 'cv.noVault')) + '</p>';
    return seg + '<label class="cv-l" for="cv-asset">' + E(t('cv.asset')) + '</label>' +
      '<select id="cv-asset" class="input" data-cv-asset>' + o.map(x => '<option value="' + E(kOf(x.asset, x.network)) + '"' + (kOf(x.asset, x.network) === kOf(c.asset, c.network) ? ' selected' : '') + '>' + E(x.asset + ' · ' + netName(x.network)) + '</option>').join('') + '</select>' +
      '<div class="cv-hint ltr" dir="ltr" id="cv-hint">' + E(tf(S.dir === 'in' ? 'cv.avail' : 'cv.inVault', { v: fmt(c.max) + ' ' + c.asset })) + '</div>' +
      '<label class="cv-l" for="cv-amount">' + E(t('cv.amount')) + '</label>' +
      '<div class="cv-amt"><input id="cv-amount" class="input ltr" dir="ltr" type="text" inputmode="decimal" autocomplete="off" value="' + E(S.amount) + '" data-cv-amount><button type="button" class="cv-max" data-cv-max>' + E(t('cv.max')) + '</button></div>' +
      '<button type="button" class="btn btn-primary btn-block" id="cv-go">' + E(t('cv.go.' + S.dir)) + '</button>';
  }
  function paint() {
    const el = document.getElementById('cv-body'); if (!el) return;
    el.innerHTML = '<section class="omx-card cv-card">' + formHtml() + '</section>' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('cv.mine')) + '</h2></div>' + itemsHtml() + '</section>' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('cv.log')) + '</h2></div>' + logHtml() + '</section>';
  }
  function renderVault() {
    return refTop(t('cv.title')) + '<div class="screen-body omx-page cv-page"><p class="cv-intro">' + E(t('cv.intro')) + '</p><div id="cv-body"></div></div>';
  }
  async function load() {
    try {
      const { data, error } = await sb.rpc('crypto_vault_list'); if (error) throw error;
      S.data = data && typeof data === 'object' ? data : { items: [], log: [] }; S.loadErr = false;
    } catch (e) { S.loadErr = true; if (!S.data) S.data = { items: [], log: [] }; }
    if (R.current() === 'vault') paint();
  }
  async function go(btn) {
    if (S.busy) return;
    const c = current(), a = num(S.amount);
    if (!c || !(a > 0)) { toast(t('cv.e.invalid_amount'), 'error'); return; }
    if (a > c.max + 1e-12) { toast(t(S.dir === 'in' ? 'cv.e.insufficient_balance' : 'cv.e.insufficient_vault'), 'error'); return; }
    S.busy = true; btn.disabled = true; if (!S.idem) S.idem = uuid();
    let res; try { res = await sb.rpc('crypto_vault_move', { p_asset: c.asset, p_network: c.network, p_amount: a, p_direction: S.dir, p_idempotency_key: S.idem }); } catch (e) { res = { error: e }; }
    S.busy = false;
    if (res.error) {
      if (isNetErr(res.error)) toast(t('cv.e.uncertain'), 'error');          /* same key kept : a retry cannot move twice */
      else { S.idem = ''; const k = codeOf(res.error); toast(t(TR.en['cv.e.' + k] ? 'cv.e.' + k : 'cv.e.unknown'), 'error'); }
      btn.disabled = false; return;
    }
    S.idem = ''; S.amount = '';
    toast(tf('cv.done.' + S.dir, { a: fmt(a), s: c.asset }), 'success');
    try { await AuthEngine.hydrateRuntime(); } catch (e) {}
    await load();
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
  }

  document.addEventListener('click', e => {
    const q = sel => e.target.closest && e.target.closest(sel);
    if (R.current() !== 'vault') return;
    const d = q('[data-cv-dir]'); if (d) { S.dir = d.getAttribute('data-cv-dir'); S.key = ''; S.amount = ''; S.idem = ''; paint(); return; }
    const tk = q('[data-cv-take]'); if (tk) { S.dir = 'out'; S.key = tk.getAttribute('data-cv-take'); S.amount = ''; S.idem = ''; paint(); const i = document.getElementById('cv-amount'); if (i) i.focus(); return; }
    const mx = q('[data-cv-max]'); if (mx) { const c = current(); if (c) { S.amount = String(c.max); S.idem = ''; const i = document.getElementById('cv-amount'); if (i) i.value = S.amount; } return; }
    const g = q('#cv-go'); if (g) go(g);
  });
  document.addEventListener('input', e => {
    if (R.current() !== 'vault' || !e.target.matches) return;
    if (e.target.matches('[data-cv-amount]')) { S.amount = e.target.value; S.idem = ''; }
  });
  document.addEventListener('change', e => {
    if (R.current() !== 'vault' || !e.target.matches || !e.target.matches('[data-cv-asset]')) return;
    S.key = e.target.value; S.amount = ''; S.idem = ''; paint();
  });

  /* entry card of the wallet screen */
  const entry = () => '<button type="button" class="omx-card cv-entry" data-nav="vault">' + icon('lock', 22) + '<span class="cv-n"><b>' + E(t('cv.entry')) + '</b><small>' + E(t('cv.entryD')) + '</small></span>' + icon('chev', 16) + '</button>';

  R.register({ vault: renderVault });
  R.on(info => { if (info && info.id === 'vault') { paint(); load(); } });
  return { entry, state: S };
})();
