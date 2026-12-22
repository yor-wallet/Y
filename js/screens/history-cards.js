'use strict';

/* ============================================================
   HISTORY (12.4.0) — transactions grouped by day, filtered by type or by REAL status.
   The card screens live in js/features/v12.js (the old card screens with a network name were removed: those cards are not issued).
   ============================================================ */
const isCryptoTx = x => !!(x.asset || String(x.type || '').startsWith('CRYPTO'));
/* 12.12.0 : with the crypto section hidden, crypto operations are not listed (home, history). Money transfers only. */
/* 14.0.0: the real crypto withdrawals (flow CRYPTO_WITHDRAWAL, paid by an administrator) are listed; the old simulated crypto operations stay hidden */
function visibleTransactions(txs){ return FEATURES.crypto ? txs : (txs || []).filter(x => !isCryptoTx(x) || x.flow === 'CRYPTO_WITHDRAWAL' || x.confirm === 'ADMIN' || x.confirm === 'AUTO'); }   /* internal crypto sends: confirmed by Amvora (ADMIN, 14.2) or at once by the server (AUTO, 20.1.1.68) */
/* 12.14.0 — search + period + direction, combined with the status chips. Memory only (reset when the app restarts). */
const HIST = { q:'', period:'all', dir:'all', st:'all' };   /* 17.4.0: st = status tab (all · pending · failed) */
function histPeriodStart(p){
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (p === 'today') return d.getTime();
  if (p === '7d') return d.getTime() - 6 * 864e5;
  if (p === '30d') return d.getTime() - 29 * 864e5;
  if (p === 'month'){ d.setDate(1); return d.getTime(); }
  return 0;
}
function historyFilter(txs, f){
  txs = visibleTransactions(txs);
  const from = histPeriodStart(HIST.period);
  if (from) txs = txs.filter(x => (x.createdAt || 0) >= from);
  if (HIST.dir === 'in') txs = txs.filter(x => x.direction === 'IN');
  if (HIST.dir === 'out') txs = txs.filter(x => x.direction !== 'IN');
  if (HIST.q && typeof txMatches === 'function') txs = txs.filter(x => txMatches(x, HIST.q));
  if ((!f || f === 'all') && HIST.st !== 'all') f = HIST.st;   /* 17.4.0: the one tab row sets direction or status; every redraw respects it */
  if (f === 'fiat') return txs.filter(x => !x.asset && !String(x.type || '').startsWith('CRYPTO'));
  if (f === 'crypto') return txs.filter(x => x.asset || String(x.type || '').startsWith('CRYPTO'));
  if (f === 'pending') return txs.filter(x => txState(x.status) === 'pending');
  if (f === 'failed') return txs.filter(x => txState(x.status) === 'failed');
  return txs;
}
function historyListHtml(f){
  const all = visibleTransactions(Runtime.transactions || []);
  if (!all.length && !Runtime.ctx) return skeletonRows(5);                 /* data not loaded yet */
  const txs = historyFilter(all, f || 'all');
  if (!txs.length) return all.length ? emptyState('search', t('ds.nohist_title'), t('ds.nofilter_body')) : emptyState('history', t('ds.nohist_title'), t('ds.nohist_body'));
  HX_LIST = txs; HX_N = hxCut(0);
  return txGroupedHtml(txs.slice(0, HX_N), false) + (HX_N < txs.length ? '<i class="hx-more" aria-hidden="true"></i>' : '');
}
/* 20.1.1.65 — vitesse : la liste s'affiche par morceaux d'environ 40 lignes, coupés entre deux jours (jamais au milieu d'un jour, sauf un jour de plus de
   60 opérations) ; la suite est ajoutée avant d'arriver en bas. Avec 600 opérations l'écran mettait 3 à 4 s à s'ouvrir sur un téléphone moyen. */
let HX_LIST = [], HX_N = 0, HX_IO = null;
function hxCut(from){
  const l = HX_LIST, day = x => new Date(x.createdAt).toDateString(); let i = Math.min(from + 40, l.length); const max = Math.min(from + 60, l.length);
  while (i < max && day(l[i]) === day(l[i - 1])) i++;
  return i;
}
function hxMore(){
  const box = document.getElementById('history-list'), m = box && box.querySelector('.hx-more'); if (!m) return;
  const from = HX_N; HX_N = hxCut(from);
  const tmp = document.createElement('div'); tmp.innerHTML = txGroupedHtml(HX_LIST.slice(from, HX_N), false);
  const days = box.querySelectorAll('.rv-day'), prev = days[days.length - 1], first = tmp.querySelector('.rv-day');
  if (prev && first && prev.textContent === first.textContent){ const to = prev.nextElementSibling, src = first.nextElementSibling; while (src.firstChild) to.appendChild(src.firstChild); src.remove(); first.remove(); }
  while (tmp.firstChild) box.insertBefore(tmp.firstChild, m);
  if (HX_N >= HX_LIST.length){ m.remove(); if (HX_IO) HX_IO.disconnect(); } else if (HX_IO){ HX_IO.unobserve(m); HX_IO.observe(m); }   /* observé à nouveau : si la fin est encore visible, la suite vient tout de suite */
}
function hxWatch(){
  if (HX_IO){ HX_IO.disconnect(); HX_IO = null; }
  const m = document.querySelector('#history-list .hx-more'); if (!m) return;
  if (typeof IntersectionObserver === 'undefined'){ while (document.querySelector('#history-list .hx-more')) hxMore(); return; }
  HX_IO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) hxMore(); }, { root: document.getElementById('history'), rootMargin: '0px 0px 900px 0px' });
  HX_IO.observe(m);
}
Object.assign(TR.en, { 'hist.q':'Name, number, reference or amount', 'hist.period':'Period', 'hist.dir':'Direction', 'hist.p.all':'All dates', 'hist.p.today':'Today', 'hist.p.7d':'7 days', 'hist.p.30d':'30 days', 'hist.p.month':'This month', 'hist.d.all':'In and out', 'hist.d.in':'Received', 'hist.d.out':'Sent' });
Object.assign(TR.fr, { 'hist.q':'Nom, numéro, référence ou montant', 'hist.period':'Période', 'hist.dir':'Sens', 'hist.p.all':'Toutes les dates', 'hist.p.today':'Aujourd’hui', 'hist.p.7d':'7 jours', 'hist.p.30d':'30 jours', 'hist.p.month':'Ce mois-ci', 'hist.d.all':'Entrées et sorties', 'hist.d.in':'Reçues', 'hist.d.out':'Envoyées' });
Object.assign(TR.ar, { 'hist.q':'الاسم أو الرقم أو المرجع أو المبلغ', 'hist.period':'الفترة', 'hist.dir':'الاتجاه', 'hist.p.all':'كل التواريخ', 'hist.p.today':'اليوم', 'hist.p.7d':'7 أيام', 'hist.p.30d':'30 يوماً', 'hist.p.month':'هذا الشهر', 'hist.d.all':'الوارد والصادر', 'hist.d.in':'المستلمة', 'hist.d.out':'المرسلة' });
Object.assign(TR.en, { 'hx.q':'Search', 'hx.all':'All', 'hx.in':'Received', 'hx.out':'Sent' });
Object.assign(TR.fr, { 'hx.q':'Rechercher', 'hx.all':'Tout', 'hx.in':'Reçues', 'hx.out':'Envoyées' });
Object.assign(TR.ar, { 'hx.q':'بحث', 'hx.all':'الكل', 'hx.in':'المستلمة', 'hx.out':'المرسلة' });
/* 17.4.0 (owner, 28/11: « refais l'historique, tout nouveau look, regarde comment font les autres »). What the leading apps do and what is applied:
   one search field with the period inside it (a sheet to choose), ONE row of tabs (All · Received · Sent · In progress · Failed) instead of three rows,
   chronological list grouped by day, received amounts in the green of gains with a « + », sent ones in the page ink with a « − », and a status shown
   only when it needs attention (in progress, failed). Same data, same receipt on tap. */
const HX_TABS = [['all', 'hx.all'], ['in', 'hx.in'], ['out', 'hx.out'], ['pending', 'filter.pending'], ['failed', 'filter.failed']];
/* 20.1.1.37 (phase 2) — « Bilan du mois » en tête d'Activité : ce qui est sorti (Envoyé) et entré (Reçu) en OMR, opérations CONFIRMÉES seulement
   (une opération en cours ou refusée ne compte pas), réparti par catégorie ; trois derniers mois. Tout vient de la liste affichée dessous :
   rien d'estimé, rien d'inventé. Les opérations crypto ont leur zone à part et ne comptent pas ici. */
Object.assign(TR.en, { 'hx.sum':'Monthly summary', 'hx.sent':'Sent', 'hx.recv':'Received', 'hx.ops':'{n} operations', 'hx.op1':'1 operation', 'hx.none':'No confirmed operation this month',
  'hx.thisM':'This month', 'hx.c.tr':'Transfers', 'hx.c.bill':'Bills', 'hx.c.top':'Credit', 'hx.c.svc':'Services', 'hx.c.wd':'Withdrawals', 'hx.c.oth':'Other', 'hx.outBy':'Sent, by category' });
Object.assign(TR.fr, { 'hx.sum':'Bilan du mois', 'hx.sent':'Envoyé', 'hx.recv':'Reçu', 'hx.ops':'{n} opérations', 'hx.op1':'1 opération', 'hx.none':'Aucune opération confirmée ce mois-ci',
  'hx.thisM':'Ce mois-ci', 'hx.c.tr':'Transferts', 'hx.c.bill':'Factures', 'hx.c.top':'Crédit', 'hx.c.svc':'Services', 'hx.c.wd':'Retraits', 'hx.c.oth':'Autres', 'hx.outBy':'Envoyé, par catégorie' });
Object.assign(TR.ar, { 'hx.sum':'ملخص الشهر', 'hx.sent':'المُرسَل', 'hx.recv':'المُستلَم', 'hx.ops':'{n} عمليات', 'hx.op1':'عملية واحدة', 'hx.none':'لا توجد عمليات هذا الشهر',
  'hx.thisM':'هذا الشهر', 'hx.c.tr':'التحويلات', 'hx.c.bill':'الفواتير', 'hx.c.top':'الرصيد', 'hx.c.svc':'الخدمات', 'hx.c.wd':'السحوبات', 'hx.c.oth':'أخرى', 'hx.outBy':'المُرسَل حسب الفئة' });
HIST.sumM = 0;                     /* 0 = ce mois-ci, 1 = le mois d'avant, 2 = deux mois avant */
function hxMonth(off){ const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() - off); const e = new Date(d); e.setMonth(e.getMonth() + 1); return { from: d.getTime(), to: e.getTime(), d }; }
function hxCat(x){
  if (x.kind === 'CREDIT_TOPUP') return 'top';
  if (x.flow === 'ADMIN_BILL' || x.billReference || (x.flow === 'SERVICE' && x.serviceKind === 'BILL')) return 'bill';
  if (x.flow === 'SERVICE') return 'svc';
  if (x.kind === 'BANK_WITHDRAWAL') return 'wd';
  if (x.kind === 'FIAT_TRANSFER' || x.kind === 'FIAT_EXTERNAL') return 'tr';
  return 'oth';
}
const HX_CATS = ['tr', 'bill', 'top', 'svc', 'wd', 'oth'];
function hxSummary(off){
  const m = hxMonth(off);
  const l = visibleTransactions(Runtime.transactions || []).filter(x => !isCryptoTx(x) && String(x.currency || '').toUpperCase() === 'OMR' && x.status === 'SUCCESS' && (x.createdAt || 0) >= m.from && (x.createdAt || 0) < m.to);
  const r = { sent: 0, recv: 0, nOut: 0, nIn: 0, cats: {} };
  l.forEach(x => {
    if (x.direction === 'IN'){ r.recv += Number(x.amount) || 0; r.nIn++; return; }
    const v = Number(x.total) || Number(x.amount) || 0; r.sent += v; r.nOut++; const c = hxCat(x); r.cats[c] = (r.cats[c] || 0) + v;
  });
  r.sent = Math.round(r.sent * 1000) / 1000; r.recv = Math.round(r.recv * 1000) / 1000;
  return r;
}
function hxSummaryHtml(){
  if (!Runtime.ctx) return '';
  const E = escapeHtml, off = HIST.sumM, r = hxSummary(off), money = v => moneyHtml(CurrencyEngine.format(v, 'OMR'));
  const lbl = o => { if (!o) return t('hx.thisM'); try { return new Intl.DateTimeFormat(LANG === 'ar' ? 'ar' : LANG, { month: 'long' }).format(hxMonth(o).d); } catch (e) { return String(hxMonth(o).d.getMonth() + 1); } };
  /* arabe : 1 = عملية واحدة, 2 = عمليتان, 3 à 10 = عمليات, 11 et plus = عملية */
  const n = k => k === 1 ? t('hx.op1') : (LANG === 'ar' && k === 2) ? 'عمليتان' : (LANG === 'ar' && k > 10) ? k + ' عملية' : tf('hx.ops', { n: k });
  const cats = HX_CATS.filter(c => r.cats[c] > 0).map(c => ({ c, v: r.cats[c], p: r.sent ? r.cats[c] / r.sent : 0 }));
  const pct = p => (p >= .995 ? 100 : p < .01 ? '<1' : Math.round(p * 100)) + ' %';
  return '<section class="hx-sum" id="hx-sum" aria-label="' + E(t('hx.sum')) + '">' +
    '<div class="hx-sum-top"><h2>' + E(t('hx.sum')) + '</h2></div>' +
    '<div class="hx-mc" role="group" aria-label="' + E(t('hist.period')) + '">' + [0, 1, 2].map(o => '<button type="button" class="hx-m' + (o === off ? ' on' : '') + '" data-hx-m="' + o + '" aria-pressed="' + (o === off) + '">' + E(lbl(o)) + '</button>').join('') + '</div>' +
    '<div class="hx-io">' +
      '<div class="hx-io-c out"><span class="hx-io-ic" aria-hidden="true">' + icon('arrowUpRight', 18) + '</span><small>' + E(t('hx.sent')) + '</small><b class="ltr" dir="ltr">' + money(r.sent) + '</b><em>' + E(n(r.nOut)) + '</em></div>' +
      '<div class="hx-io-c in"><span class="hx-io-ic" aria-hidden="true">' + icon('arrowDownRight', 18) + '</span><small>' + E(t('hx.recv')) + '</small><b class="ltr" dir="ltr">' + money(r.recv) + '</b><em>' + E(n(r.nIn)) + '</em></div>' +
    '</div>' +
    (cats.length
      ? '<div class="hx-bar" role="img" aria-label="' + E(t('hx.outBy') + ' : ' + cats.map(c => t('hx.c.' + c.c) + ' ' + pct(c.p).replace(' ', ' ')).join(', ')) + '">' +
          cats.map((c, i) => '<i class="hx-seg s-' + c.c + '" style="flex-grow:' + Math.max(c.p, .02).toFixed(4) + ';--i:' + i + '"></i>').join('') + '</div>' +
        '<ul class="hx-leg">' + cats.map(c => '<li><i class="hx-dot s-' + c.c + '" aria-hidden="true"></i><span>' + E(t('hx.c.' + c.c)) + '</span><b class="ltr" dir="ltr">' + money(c.v) + '</b><small class="ltr" dir="ltr">' + pct(c.p) + '</small></li>').join('') + '</ul>'
      : (r.nIn ? '' : '<p class="hx-none">' + E(t('hx.none')) + '</p>')) +
  '</section>';
}
function hxTabOn(k){ return k === 'in' || k === 'out' ? HIST.dir === k && HIST.st === 'all' : k === 'all' ? HIST.dir === 'all' && HIST.st === 'all' : HIST.st === k; }
function renderHistory(){
  return refTop(t('om.tActivity'), false) +       /* 20.1.1.37 : le titre suit l'onglet (« Activité ») */
    '<div class="screen-body ds-hist hx" style="padding-top:0">' + hxSummaryHtml() +
      '<div class="field-box hist-search hx-search"><span class="hist-s-ic" aria-hidden="true">' + icon('search', 18) + '</span>' +
        '<input id="hist-q" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="' + escapeHtml(t('hx.q')) + '" aria-label="' + escapeHtml(t('hist.q')) + '">' +
        '<button type="button" class="hx-period" data-hx-period aria-haspopup="dialog" aria-label="' + escapeHtml(t('hist.period')) + '"><span>' + escapeHtml(t('hist.p.' + HIST.period)) + '</span>' + '<i class="hx-caret" aria-hidden="true"></i></button></div>' +
      '<div class="chips hx-tabs" role="group" aria-label="' + escapeHtml(t('nav.history')) + '">' +
        HX_TABS.map(([k, key]) => '<button class="chip" data-hf="' + k + '" aria-pressed="' + (hxTabOn(k) ? 'true' : 'false') + '">' + escapeHtml(t(key)) + '</button>').join('') + '</div>' +
      '<div id="history-list" aria-live="polite">' + historyListHtml('all') + '</div>' +
    '</div>';
}
function hxRedraw(){ const l = document.getElementById('history-list'); if (l) l.innerHTML = historyListHtml('all'); hxWatch(); }
function hxWire(root){
  root.querySelectorAll('[data-hf]').forEach(b => { b.onclick = () => {
    const k = b.getAttribute('data-hf');
    if (k === 'in' || k === 'out'){ HIST.dir = k; HIST.st = 'all'; } else if (k === 'all'){ HIST.dir = 'all'; HIST.st = 'all'; } else { HIST.dir = 'all'; HIST.st = k; }
    root.querySelectorAll('[data-hf]').forEach(c => c.setAttribute('aria-pressed', c === b ? 'true' : 'false'));
    hxRedraw();
  }; });
  const pb = root.querySelector('[data-hx-period]');
  if (pb) pb.onclick = () => {
    const rows = ['all', 'today', '7d', '30d', 'month'].map(p => '<button type="button" class="settings-row hx-prow" data-hx-p="' + p + '" aria-pressed="' + (HIST.period === p) + '"><div class="settings-row-body"><div class="settings-row-title">' + escapeHtml(t('hist.p.' + p)) + '</div></div>' + (HIST.period === p ? '<span class="hx-tick">' + icon('check', 18) + '</span>' : '') + '</button>').join('');
    const close = R.overlay.open('<div class="omx-sheet hx-sheet"><h2>' + escapeHtml(t('hist.period')) + '</h2><div class="settings-group">' + rows + '</div></div>', { kind: 'sheet' });
    document.querySelectorAll('#ov-root [data-hx-p]').forEach(r => { r.onclick = () => {
      HIST.period = r.getAttribute('data-hx-p'); const lb = pb.querySelector('span'); if (lb) lb.textContent = t('hist.p.' + HIST.period);
      pb.classList.toggle('on', HIST.period !== 'all'); try { close(); } catch(e){ /* rien */ } hxRedraw(); }; });
  };
  if (pb) pb.classList.toggle('on', HIST.period !== 'all');
  hxWireSum(root); hxWatch();
}
function hxWireSum(root){
  root.querySelectorAll('[data-hx-m]').forEach(b => { b.onclick = () => {
    const o = Number(b.getAttribute('data-hx-m')) || 0; if (o === HIST.sumM) return; HIST.sumM = o;
    const s = root.querySelector('#hx-sum'); if (!s) return; s.outerHTML = hxSummaryHtml(); hxWireSum(root);
    try { UIKit.haptic('tap'); } catch (e) { /* rien */ }
  }; });
}
if (typeof R !== 'undefined' && R.on) R.on(info => { if (info && info.id === 'history' && info.el) try { hxWire(info.el); } catch(e){ console.error('[history]', e); } });
