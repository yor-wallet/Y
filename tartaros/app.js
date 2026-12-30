/* Tartaros — l’explorateur du réseau Amvora (/tartaros). Ouvert en 20.1.1.84, nommé par le propriétaire en 20.1.1.85, refait en 20.1.1.87 dans la mise en page des
   grands explorateurs de blocs (demande du propriétaire) : barre fine, menu, recherche, carte de chiffres, deux listes, tableaux avec pages, fiches à onglets.
   Chaque empreinte, chaque bloc et chaque compte est un lien, et les montants sont en dollars (jamais une autre monnaie ici).
   Rien n'est inventé : tout vient des fonctions explorer_* du serveur (et amvora_verify pour le propriétaire). Lecture seule : aucune écriture d'argent.
   La connexion reste dans cet onglet (sessionStorage) : ouvrir ce site ne reprend pas la session de l'application, qui a son propre verrou.
   Textes : text.js. Dessins : draw.js. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, view = $('#view'), TEXT = window.TARTAROS_TEXT, D = window.TartarosDraw;
const LANGS = ['en', 'fr', 'ar'], PER = 25;                                                       /* lignes par page dans les tableaux */
let L = LANGS.includes(root.lang) ? root.lang : 'en';
/* en français, une espace insécable devant « : ; ! ? $ » : la ponctuation ne passe jamais seule à la ligne */
const t = (k, v) => { let s = (TEXT[k] || [k])[LANGS.indexOf(L)] || k; if (L === 'fr') s = s.replace(/ ([:;!?»$])/g, '\u00A0$1').replace(/« /g, '«\u00A0'); if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const P = { check: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12', clock: 'M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', dot: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', share: 'M12 3v12M8 7l4-4 4 4M5 13v7h14v-7', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 17v3h-3',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z',
  back: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6', to: 'M5 12h14M14 7l5 5-5 5', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4', menu: 'M4 7h16M4 12h16M4 17h16',
  table: 'M4 5h16v14H4zM4 10h16M10 10v9', chart: 'M5 20V11M12 20V4M19 20v-6', eye: 'M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  help: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18ZM9.6 9.6a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.1.9-1.1 1.7M12 16.6h.01', alert: 'M12 7.5V13M12 16.4h.01M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z', bulb: 'M9 18h6M10 21h4M8.5 14.6a6 6 0 1 1 7 0c-.7.5-1 1-1 1.9h-5c0-.9-.3-1.4-1-1.9Z',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', dollar: 'M12 3v18M16.4 7.6C15.8 6.1 14.2 5.3 12 5.3c-2.6 0-4.3 1.2-4.3 3.1 0 4.5 8.9 2.2 8.9 6.8 0 2-1.9 3.4-4.6 3.4-2.4 0-4.2-1-4.8-2.7', shield: 'M12 3l7 3v5c0 5-3 8.4-7 10-4-1.6-7-5-7-10V6zM9 11.8l2.2 2.2 4-4.2', print: 'M10 4 8 20M16 4l-2 16M5 9h15M4 15h15',
  network: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12 4 7.5', outside: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', key: 'M8 16a4 4 0 1 1 3.9-5H21v4h-3v3h-3v-3h-3.1A4 4 0 0 1 8 16Z',
  't-send': 'M21 3 10 14M21 3l-7 18-4-7-7-4z', 't-withdraw': 'M12 15V4M7 9l5-5 5 5M4 15v5h16v-5', 't-deposit': 'M12 4v11M7 10l5 5 5-5M4 15v5h16v-5', 't-swap': 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  't-buy': 'M6 7h15l-2 8H8L6 3H3M9 20h.01M17 20h.01', 't-sell': 'M20 13l-7 7-9-9V4h7zM8 8h.01', 't-bill': 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', 't-topup': 'M8 3h8v18H8zM11 18h2', 't-service': 'M4 7h16v12H4zM9 7V4h6v3M4 12h16',
  't-transfer': 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4', 't-vault': 'M8 16a4 4 0 1 1 3.9-5H21v4h-3v3h-3v-3h-3.1A4 4 0 0 1 8 16Z', 't-bonus': 'M5 11h14v9H5zM3 7h18v4H3zM12 7v13M12 7c-2-5-7-3-4 0M12 7c2-5 7-3 4 0', 't-other': 'M5 12h.01M12 12h.01M19 12h.01' };
const icon = n => `<svg class="x-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P['t-other']}"/></svg>`;

/* ---------- serveur ---------- */
let db = null, waiting = 0;
const client = () => db || (db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: window.sessionStorage, storageKey: 'amvora-explorer' }, global: { headers: AmvPhone.headers } }));
async function rpc(fn, args, quiet) {
  if (!quiet) { waiting++; root.classList.add('loading'); }
  try {
    const { data, error } = await client().rpc(fn, args || {});
    if (error) { const e = new Error(error.message || 'rpc'); e.code = error.code; throw e; }
    return data;
  } finally { if (!quiet && !--waiting) root.classList.remove('loading'); }
}
/* connexion refusée : le serveur la note (il lit lui-même l'adresse IP et l'appareil), jamais le mot de passe */
const refused = (mail, x) => {
  const m = String(x && x.message || '').toLowerCase(), why = /not confirmed/.test(m) ? 'unconfirmed' : /banned/.test(m) ? 'blocked' : /invalid login|invalid credentials/.test(m) ? 'password' : '';
  if (why) client().rpc('login_failed', { p_site: 'tartaros', p_email: mail.slice(0, 120), p_why: why }).then(() => {}, () => {});
};
const signInNeeded = e => /sign_in|permission denied|forbidden/.test(e && e.message || '');
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } })();

const S = { st: null, uid: null, seq: 0, items: [], next: null, total: null, page: 0, feed: {}, args: {}, pager: null, tab: '', timer: 0, seen: new Set(), blocks: [], blocksNext: null, counts: new Map(), keep: new Map(), memo: new Map(), restore: null, refocus: '', sort: 'usd' };
async function status(force) { if (!S.st || force) { S.st = await rpc('explorer_status', {}, !!S.st); navRole(); } return S.st; }
/* les chiffres des tuiles : relus au plus une fois par minute, oubliés dès que la personne ou un réglage change */
function recent(key, make) { const m = S.memo.get(key); if (m && Date.now() - m.at < 60000) return m.p; const p = make(); S.memo.set(key, { at: Date.now(), p }); p.catch(() => S.memo.delete(key)); return p; }
const forget = () => { S.st = null; S.memo.clear(); };
const gone = seq => seq !== S.seq;
const canList = st => st.role !== 'visitor' || st.public_feed;
const canPay = st => st.role !== 'visitor' || st.public_amounts;
const canOpen = code => S.st && (S.st.role === 'owner' || code === S.st.code);

/* ---------- formats ---------- */
const locale = () => L === 'ar' ? 'ar-u-nu-latn' : L === 'fr' ? 'fr-FR' : 'en-GB';
const made = new Map();
const fmt = (kind, o) => { const k = L + kind + JSON.stringify(o); if (!made.has(k)) made.set(k, new Intl[kind](locale(), o)); return made.get(k); };
const int = n => fmt('NumberFormat', {}).format(Math.round(Number(n) || 0));
const pct = (v, signed) => fmt('NumberFormat', { style: 'percent', signDisplay: signed ? 'exceptZero' : 'auto', maximumFractionDigits: Math.abs(v) < .1 ? 1 : 0 }).format(v);
const many = (k, n) => t(Number(n) === 1 || (L === 'fr' && !Number(n)) ? k + '.1' : k, { n: int(n) }), count = n => many('count', n);
function usd(n, big) {                                                                           /* toujours des dollars ; « big » : sans les centimes au-delà de 1 000, en millions au-delà du million */
  n = Number(n) || 0; const a = Math.abs(n), o = { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' };
  if (a > 0 && a < .01) return '< ' + usd(.01);
  Object.assign(o, big && a >= 1e6 ? { notation: 'compact', maximumFractionDigits: 2 } : big && a >= 1000 ? { maximumFractionDigits: 0 } : {});
  return fmt('NumberFormat', o).format(n).replace(/[\u200E\u200F\u061C]|US(?=\$)/g, '');
}
const tick = n => fmt('NumberFormat', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1 }).format(n).replace(/[\u200E\u200F\u061C]|US(?=\$)/g, '');
const small = n => fmt('NumberFormat', { notation: 'compact' }).format(n);
const when = ms => fmt('DateTimeFormat', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(ms));
const dateOf = ms => fmt('DateTimeFormat', { dateStyle: 'medium' }).format(new Date(ms));
function ago(ms) {
  const s = Math.round((ms - Date.now()) / 1000), a = Math.abs(s), f = fmt('RelativeTimeFormat', { numeric: 'auto', style: 'short' });
  return a < 60 ? f.format(Math.min(0, s), 'second') : a < 3600 ? f.format(Math.round(s / 60), 'minute') : a < 86400 ? f.format(Math.round(s / 3600), 'hour') : a < 2592000 ? f.format(Math.round(s / 86400), 'day') : dateOf(ms);
}
const timeTag = ms => ms ? `<time datetime="${new Date(Number(ms)).toISOString()}" data-at="${Number(ms)}" title="${esc(when(ms))}">${esc(ago(ms))}</time>` : '';
const fullTime = ms => `<span class="x-when">${icon('clock')}${timeTag(ms)}</span><span class="x-soft">(${esc(when(ms))})</span>`;
const noon = s => new Date(s + 'T12:00:00'), plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayShort = d => fmt('DateTimeFormat', { day: 'numeric', month: 'short' }).format(d), dayLong = d => fmt('DateTimeFormat', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
const short = (h, n = 8) => esc(String(h || '').slice(0, n));
const ltr = s => `<bdi dir="ltr">${s}</bdi>`;
const cutHash = (h, n = 12) => ltr(short(h, n) + '…');
const SIGN = { CONFIRMED: 'check', PENDING: 'clock', REJECTED: 'x', REFUNDED: 't-swap' };
const badge = s => `<span class="x-st ${esc(s)}">${icon(SIGN[s])}${t('st.' + s)}</span>`;
const sealBadge = ok => `<span class="x-st ${ok ? 'CONFIRMED' : 'REJECTED'}">${icon(ok ? 'check' : 'x')}${t(ok ? 'ok' : 'bad')}</span>`;
const typeName = k => t(TEXT['ty.' + k] ? 'ty.' + k : 'ty.other');
const typeTag = k => `<span class="x-ty">${icon('t-' + k)}${typeName(k)}</span>`;
const href = (page, q) => { const s = new URLSearchParams(Object.entries(q || {}).filter(([, v]) => v)).toString(); return '#/' + page + (s ? '?' + s : ''); };
const txHref = key => '#/tx/' + encodeURIComponent(key), accHref = code => '#/address/' + encodeURIComponent(code), blockHref = (h, tab) => '#/block/' + Number(h) + (tab ? '?tab=' + tab : '');
const proofUrl = digest => location.origin + '/tartaros/#/tx/' + digest;
const host = () => esc(location.host);
const sound = b => b.block_ok && b.prev_ok && b.next_ok !== false;

/* ---------- dollars ----------
   Le serveur envoie des dollars. Seule une crypto dont la contre-valeur n'a pas été enregistrée arrive avec sa quantité : on la chiffre au cours public
   de sa minute (données publiques de Binance ; rien d'autre que le nom de la crypto et l'heure ne sort d'ici), avec le signe ≈. */
const quotes = new Map();
function quote(asset, at) {
  const m = at ? Math.floor(at / 60000) * 60000 : 0, k = asset + m;
  if (!quotes.has(k)) quotes.set(k, (async () => {
    const r = await fetch('https://data-api.binance.vision/api/v3/' + (m ? `klines?symbol=${asset}USDT&interval=1m&startTime=${m}&limit=1` : `ticker/price?symbol=${asset}USDT`), { referrerPolicy: 'no-referrer' });
    const d = r.ok ? await r.json() : null, v = d ? Number(m ? d[0] && d[0][4] : d.price) : 0;
    if (!(v > 0)) throw new Error('price'); return v;
  })().catch(e => { quotes.delete(k); throw e; }));
  return quotes.get(k);
}
const est = (asset, amount, at) => `<bdi dir="ltr" class="x-usd est" data-px="${esc(asset)}|${Number(amount)}|${Number(at) || 0}">…</bdi>`;
const priced = x => x.usd != null || !!(x.asset && x.amount != null);
const value = x => x.usd != null ? `<bdi dir="ltr" class="x-usd">${esc(usd(x.usd))}</bdi>` : priced(x) ? est(x.asset, x.amount, x.at) : `<span class="x-soft">${t('val.none')}</span>`;
const fee = x => x.fee != null ? ltr(esc(usd(x.fee))) : x.fee_asset ? est(x.fee_asset, x.fee_amount, x.at) : '';
function fillPrices(box = view) {
  $$('[data-px]', box).forEach(async el => {
    const [asset, amount, at] = el.dataset.px.split('|'); el.removeAttribute('data-px');
    try { const p = await quote(asset, Number(at)); el.textContent = '≈ ' + usd(Number(amount) * p); el.title = t(Number(at) ? 'val.est' : 'val.now'); }
    catch (e) { el.removeAttribute('dir'); el.className = 'x-soft'; el.textContent = t('val.none'); }
  });
}

/* ---------- compteurs qui montent jusqu'à la vraie valeur, et repartent de l'ancienne quand elle change ---------- */
const about = est => est ? '<span class="x-soft">≈</span> ' : '';     /* un total qui contient une valeur estimée le dit */
const counter = (id, n, money) => `<b class="x-count" data-to="${Number(n) || 0}" data-id="${id}"${money ? ' data-usd' : ''}>${ltr(esc(money ? usd(n, true) : int(n)))}</b>`;
function runCounters(box = view) {
  $$('[data-to]', box).forEach(el => {
    const to = Number(el.dataset.to), money = 'usd' in el.dataset, id = S.uid + route().page + el.dataset.id, from = S.counts.get(id) ?? 0, out = el.firstElementChild, put = v => { out.textContent = money ? usd(v, true) : int(v); };
    S.counts.set(id, to); el.removeAttribute('data-to');
    if (from === to || D.still() || document.hidden) return put(to);
    const t0 = performance.now(), step = now => { if (!el.isConnected) return; const u = Math.min(1, (now - t0) / 700); put(u < 1 ? from + (to - from) * (1 - (1 - u) ** 4) : to); if (u < 1) requestAnimationFrame(step); };
    put(from); requestAnimationFrame(step);
  });
}

/* ---------- morceaux ---------- */
/* ce qu'on peut chercher ; sur un petit écran la dernière possibilité est tue, sinon la phrase serait coupée */
const hint = () => { const guest = !S.st || S.st.role === 'visitor', s = t(guest ? 'q.phv' : 'q.ph'); return !guest && innerWidth < 480 ? s.split(' / ').slice(0, -1).join(' / ') : s; };
/* la grande recherche a un filtre (tout, transactions, blocs, comptes) ; la petite vit dans la barre fine et dans le menu du téléphone */
function findForm(mini) {
  const guest = !S.st || S.st.role === 'visitor', opt = (v, k) => `<option value="${v}">${t(k)}</option>`;
  return `<form class="x-find${mini ? ' mini' : ''}" autocomplete="off" role="search">` + (mini ? `<button type="submit" class="x-find-i" aria-label="${esc(t('q.go'))}">${icon('search')}</button>` :
    `<select name="what" aria-label="${esc(t('q.what'))}">${opt('', 'q.all')}${opt('tx', 'nav.tx')}${opt('block', 'nav.blocks')}${guest ? '' : opt('account', 'nav.accounts')}</select>`) +
    `<input name="q" aria-label="${esc(t('q.label'))}" placeholder="${esc(hint())}" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="search"><span class="x-kind" aria-hidden="true"></span>` +
    (mini ? '<kbd aria-hidden="true">/</kbd></form>' : `<button type="submit" class="x-go" aria-label="${esc(t('q.go'))}">${icon('search')}</button></form><p class="x-note" role="alert"></p>`);
}
const copyBtn = v => `<button type="button" class="x-copy" data-act="copy" data-v="${esc(v)}" aria-label="${esc(t('copy'))}" title="${esc(t('copy'))}">${icon('copy')}</button>`;
const empty = msg => `<p class="x-empty">${msg}</p>`;
const page = html => `<div class="x-wrap x-page">${html}</div>`;
const hero = (h, p) => `<section class="x-hero"><div class="x-wrap"><h1>${h}</h1>${findForm()}${p ? `<p class="x-hero-n">${p}</p>` : ''}</div></section>`;
const heading = (h, side = '') => `<div class="x-h"><h1>${h}</h1>${side}</div>`;
const card = (h, body, o = {}) => `<section class="x-card ${o.cls || ''}"${o.id ? ` id="${o.id}"` : ''}><header><h2${o.hid ? ` id="${o.hid}"` : ''}>${h}</h2>${o.side || ''}</header>${o.flush ? body : `<div class="x-body">${body}</div>`}${o.foot || ''}</section>`;
const hintBtn = (q, k) => `<button type="button" class="x-q" data-q="${q}" aria-label="${esc(t('help', { k }))}">${icon('help')}</button>`;
const rows = list => `<dl class="x-dl">${list.filter(Boolean).map(([q, k, v]) => `<div><dt>${hintBtn(q, k)}<span>${t('colon', { k })}</span></dt><dd>${v}</dd></div>`).join('')}</dl>`;
const notice = (kind, h, p) => `<div class="x-alert ${kind}">${icon(kind === 'ok' ? 'shield' : kind === 'wait' ? 'clock' : 'alert')}<p><b>${h}</b>${p ? ` <span>${p}</span>` : ''}</p></div>`;
const tipLine = (i, html) => `<p class="x-tip-line">${icon(i)}<span>${html}</span></p>`;
const trend = (now, was) => Number(was) > 0 ? ` <small class="${Number(now) >= Number(was) ? 'x-up' : 'x-down'}" title="${esc(t('s.prev'))}">(${ltr(esc(pct((now - was) / was, true)))})</small>` : '';
const tile = (k, v, p = '') => `<div class="x-card x-tile"><dt>${k}</dt><dd><span class="x-v">${v}</span>${p}</dd></div>`;
const tiles = list => { const a = list.filter(Boolean); return a.length > 1 ? `<dl class="x-tiles">${a.join('')}</dl>` : ''; };
const fact = (i, k, v) => `<div class="x-fact"><dt>${icon(i)}${k}</dt><dd>${v}</dd></div>`;
const info = (k, v) => `<div><dt class="x-lab">${k}</dt><dd>${v}</dd></div>`;
const plot = (id, title, o = {}) => card(title, `<div class="x-plot ${o.size || ''}" id="${id}"></div>${o.after || ''}<div class="x-twin" id="${id}-t" hidden></div>`, { hid: id + '-h', cls: o.cls,
  side: `<button type="button" class="x-mini" data-act="twin" data-v="${id}" aria-pressed="false" aria-label="${esc(t('as.table'))}" title="${esc(t('as.table'))}">${icon('table')}</button>` });
const grid = list => { const a = list.filter(Boolean); return a.length ? `<div class="x-cols2">${a.join('')}</div>` : ''; };
const seg = (act, now, list, label) => `<div class="x-tabs" role="group" aria-label="${esc(label)}">${list.map(([v, name]) => `<button type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${String(v) === String(now)}">${name}</button>`).join('')}</div>`;
const miss = (h, p, more = '') => page(`<div class="x-miss">${icon('search')}<h1>${h}</h1><p>${p}</p>${more}${findForm()}</div>`);
const errorHtml = () => page(`<div class="x-miss">${icon('alert')}<h1>${t('err.h')}</h1><p>${t('err.net')}</p><div class="x-actions"><button type="button" class="x-btn" data-act="retry">${t('retry')}</button></div></div>`);
const steps = () => `<ol class="x-card x-sum how">${[['print', 1], ['network', 2], ['link', 3]].map(([i, n]) => `<li>${icon(i)}<h2>${t(`how.${n}.h`)}</h2><p>${t(`how.${n}.p`)}</p></li>`).join('')}</ol>`;
const table = (cls, head, body) => `<table class="x-table ${cls}" role="table"><thead role="rowgroup"><tr role="row">${head.map(h => { const [c, x] = Array.isArray(h) ? h : ['', h]; return `<th role="columnheader" scope="col"${c ? ` class="${c}"` : ''}>${x}</th>`; }).join('')}</tr></thead><tbody role="rowgroup">${body.join('')}</tbody></table>`;
const td = (cls, html, h) => `<td role="cell" class="${cls}"${h ? ` data-h="${esc(h)}"` : ''}>${html}</td>`;
const twin = (head, body) => table('plain', head.map(esc), body.map(r => `<tr role="row">${r.map((c, i) => td(i ? 'n' : '', ltr(esc(c)))).join('')}</tr>`));

/* onglets d'une fiche : tout est déjà dans la page, on montre l'un ou l'autre */
const tabs = (list, label) => `<div class="x-tabs" role="tablist" aria-label="${esc(label)}">${list.map(([id, name], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="pane-${id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-act="tab" data-v="${id}">${name}</button>`).join('')}</div>`;
const pane = (id, html, on) => `<div class="x-pane" role="tabpanel" id="pane-${id}" aria-labelledby="tab-${id}"${on ? '' : ' hidden'}>${html}</div>`;
function openTab(id) {
  const b = $('#tab-' + CSS.escape(id || '')); if (!b) return;
  S.tab = id; $$('[role=tab]', b.parentNode).forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $('#pane-' + x.dataset.v).hidden = !on; });
}

function party(p, self) {
  if (!p) return '';
  if (!p.code) return `<span class="x-who ext">${icon(p.who === 'key' ? 'key' : p.who === 'outside' ? 'outside' : 'network')}<span>${t('who.' + (p.who || 'network'))}</span></span>`;
  const inner = D.mark(p.code) + ltr(esc(p.code));
  return p.code !== self && canOpen(p.code) ? `<a class="x-who" data-who="${esc(p.code)}" href="${accHref(p.code)}">${inner}</a>` : `<span class="x-who${p.code === self ? ' own' : ''}" data-who="${esc(p.code)}">${inner}</span>`;
}

/* ---------- transactions : chaque empreinte, chaque bloc et chaque compte est un lien ---------- */
const idOf = x => x.reference || x.digest || x.key;
const txLink = (x, n) => `<a class="x-open" href="${txHref(x.key || x.digest)}">${x.digest ? cutHash(x.digest, n) : ltr(esc(x.reference || x.key))}</a>`;
const late = x => x.state === 'CONFIRMED' ? '' : badge(x.state);
const isNew = (x, fresh) => fresh && fresh.has(idOf(x)) ? ' class="x-new"' : '';
function opsTable(items, o = {}) {
  const pay = canPay(S.st), who = items.some(x => x.from), way = !!o.self, fees = pay && items.some(x => x.fee != null || x.fee_asset);
  return table('ops', [['c-id', t('th.hash')], ['c-ty', t('th.type')], ...(o.inBlock ? [] : [['c-bl', t('th.block')]]), ['c-ag', t('th.age')], ...(who ? [['c-fr', t('th.from')], [way ? 'c-wy' : 'c-ar', `<span class="x-vh">${t('th.way')}</span>`], ['c-to', t('th.to')]] : []), ...(pay ? [['c-va', t('th.value')]] : []), ...(fees ? [['c-fe', t('th.fee')]] : [])],
    items.map(x => `<tr role="row"${isNew(x, o.fresh)}>` + td('c-id', `<span class="x-id">${txLink(x)}${late(x)}</span>`) + td('c-ty', typeTag(x.type)) + (o.inBlock ? '' : td('c-bl', x.block != null ? `<a class="x-bl" href="${blockHref(x.block)}">${Number(x.block)}</a>` : '')) + td('c-ag', timeTag(x.at)) +
      (who ? td('c-fr', party(x.from, o.self), t('th.from')) + (way ? td('c-wy', x.dir ? `<span class="x-way${x.dir === 'out' ? ' out' : ''}">${t(x.dir)}</span>` : '') : td('c-ar', `<span class="x-arrow">${icon('to')}</span>`)) + td('c-to', party(x.to, o.self), t('th.to')) : '') +
      (pay ? td('c-va', value(x)) : '') + (fees ? td('c-fe', fee(x)) : '') + '</tr>'));
}
/* les deux listes de l'accueil */
const opsList = (items, fresh) => `<ul class="x-list">${items.map(x => `<li${isNew(x, fresh)}><span class="x-box" title="${esc(typeName(x.type))}">${icon('t-' + x.type)}</span><div class="x-la">${txLink(x, 14)}${timeTag(x.at)}</div>` +
  `<div class="x-lb${x.from ? ' ft' : ''}">${x.from ? `<span><i>${t('th.from')}</i>${party(x.from)}</span><span><i>${t('th.to')}</i>${party(x.to)}</span>` : `<span>${typeName(x.type)}</span>${x.block != null ? `<span>${t('th.block')} <a class="x-bl" href="${blockHref(x.block)}">${Number(x.block)}</a></span>` : ''}`}</div>` +
  `<div class="x-end">${canPay(S.st) && priced(x) ? `<span class="x-amt" title="${esc(t('th.value'))}">${value(x)}</span>` : ''}${late(x)}</div></li>`).join('')}</ul>`;
const blocksList = list => `<ul class="x-list">${list.map(b => { const h = Number(b.height), n = !h ? t('genesis') : b.n != null ? `<a href="${blockHref(h, 't')}">${count(b.n)}</a>` : b.mine != null ? t('mine.n', { n: int(b.mine) }) : '';
  return `<li><span class="x-box">${icon('network')}</span><div class="x-la"><a class="x-open" href="${blockHref(h)}" aria-label="${esc(t('blockN', { n: h }))}">${h}</a>${timeTag(b.at)}</div><div class="x-lb"><span>${t('th.hash')} <a href="${blockHref(h)}">${cutHash(b.hash)}</a></span><small>${n}</small></div>` +
    `<div class="x-end">${b.usd != null && h ? `<span class="x-amt" title="${esc(t('bl.sum'))}">${ltr(esc(usd(b.usd)))}</span>` : ''}</div></li>`; }).join('')}</ul>`;

function liveState(on) { const el = $('#live'); if (!el) return; el.hidden = !!S.page && on; el.classList.toggle('off', !on); el.innerHTML = '<i></i>' + t(on ? 'live' : 'off'); }
const liveTag = () => `<span class="x-live" id="live"><i></i>${t('live')}</span>`;
const refreshTimes = box => $$('time[data-at]', box).forEach(el => { el.textContent = ago(Number(el.dataset.at)); });

/* ---------- pages d'une liste : « Première ‹ Page 1 sur 12 › », en tête et au pied du tableau ---------- */
function paintPager() {
  const n = S.pager ? S.pager.pages() : 0, b = (to, body, label, off) => `<button type="button" data-act="page" data-v="${to}"${off ? ' disabled' : ''}${label ? ` aria-label="${esc(label)}"` : ''}>${body}</button>`;
  const html = n < 2 ? '' : `<div class="x-pager" role="group" aria-label="${esc(t('pg'))}">${b(0, t('pg.first'), '', !S.page)}${b(S.page - 1, icon('back'), t('pg.prev'), !S.page)}<span>${t('pg.n', { i: int(S.page + 1), n: int(n) })}</span>${b(S.page + 1, icon('next'), t('pg.next'), S.page + 1 >= n)}</div>`;
  ['#pg1', '#pg2'].forEach(s => { const el = $(s); if (el && el.innerHTML !== html) el.innerHTML = html; });
}
const listCard = side => `<section class="x-card" id="list"><header><h2 id="total"></h2><div class="x-side">${side || ''}<span id="pg1"></span></div></header><div id="feed"></div><footer id="pg2"></footer></section>`;

/* la liste des transactions : S.items garde les pages déjà lues, le curseur du serveur donne la suite ; la première page seule se met à jour toute seule */
const feedPager = { pages: () => S.total != null ? Math.max(1, Math.ceil(S.total / PER)) : Math.ceil(S.items.length / PER), short: to => S.items.length < (to + 1) * PER && !!S.next, more: seq => loadFeed(seq, { more: true }), paint: () => paintFeed() };
const feedSize = () => S.feed.compact ? 6 : S.st.role === 'visitor' ? 50 : PER;                   /* un visiteur reçoit au plus les 50 dernières, sans suite */
async function loadFeed(seq, o = {}) {
  if (!$('#feed')) return false;
  const limit = feedSize(), args = Object.assign({ p_limit: limit }, S.args, o.more && S.next ? { p_before: S.next.at, p_before_id: S.next.id } : {});
  let r;
  try { r = o.first || await rpc('explorer_feed', args, o.poll); }
  catch (e) { if (gone(seq)) return false; if (!o.poll && !o.more) throw e; if (o.more) say(t('err.net')); liveState(false); return false; }
  if (gone(seq)) return false;
  liveState(true);
  const before = S.seen, got = r.items || [], ids = new Set(got.map(idOf));
  if (o.more) { const have = new Set(S.items.map(idOf)); S.items = S.items.concat(got.filter(x => !have.has(idOf(x)))); S.next = r.next || null; }
  else if (o.poll && S.items.length > limit && got.length === limit && S.items.some(x => ids.has(idOf(x)))) S.items = got.concat(S.items.filter(x => !ids.has(idOf(x)) && x.at <= got[limit - 1].at));
  else { S.items = got; S.next = r.next || null; }
  if (r.total != null) S.total = Number(r.total);
  const fresh = new Set(o.poll && before.size ? S.items.map(idOf).filter(i => !before.has(i)) : []);
  S.seen = new Set(S.items.map(idOf));
  if (!o.more) paintFeed(fresh);
  return true;
}
function paintFeed(fresh) {
  const box = $('#feed'), f = S.feed, list = f.compact ? S.items : S.items.slice(S.page * PER, (S.page + 1) * PER);
  const n = $('#total'); if (n) n.textContent = S.total != null ? many('found', S.total) : S.items.length ? t('found.last', { n: int(S.items.length) }) : t('nav.tx');
  if (!f.compact) paintPager();
  const sig = JSON.stringify([L, S.page, list.map(x => [idOf(x), x.state, x.block, x.usd])]);
  if (box.dataset.sig === sig) return refreshTimes(box);
  box.dataset.sig = sig;
  box.innerHTML = list.length ? f.compact ? opsList(list, fresh) : opsTable(list, { self: f.self, fresh }) : empty(t(Object.keys(S.args).some(k => k !== 'p_code') ? 'empty.f' : 'empty'));
  fillPrices(box);
}
async function startFeed(seq, first, self) {
  S.feed = { self }; S.pager = feedPager; S.page = S.restore && S.restore.items.length ? S.restore.page : 0;
  await loadFeed(seq, { first });
  const beat = () => S.page ? refreshTimes($('#feed') || view) : loadFeed(seq, { poll: true });
  poll(seq, beat); if (S.restore) beat();
}
const kept = () => S.restore && S.restore.items.length ? S.restore : null;

/* ---------- séries pour les graphiques ---------- */
const canDrill = () => S.st.role !== 'visitor';
function series(st, k, w, account) {                                                              /* par jour, ou par semaine (lundi) quand un jour ferait moins de 2,6 points de large */
  const n = st.days.length, d0 = noon(st.from), week = n * 2.6 > w - 50, out = [];
  st.days.forEach((v, i) => {
    const d = plus(d0, i), key = week ? iso(plus(d, -((d.getDay() + 6) % 7))) : iso(d), val = Number(v[k]) || 0;
    if (out.length && out[out.length - 1].key === key) { out[out.length - 1].v += val; return; }
    out.push({ key, v: val, short: dayShort(noon(key)), name: week ? t('f.week', { d: dayShort(noon(key)) }) : dayLong(d), href: canDrill() ? href('transactions', { day: key, span: week ? 7 : '', account }) : '' });
  });
  out.week = week; return out;
}
const twins = new Map();                                                                         /* le tableau jumeau de chaque graphique, écrit à la demande */
function setPlot(id, kind, o, make) { const el = $('#' + id); if (!el) return; twins.set(id, make); const b = $('#' + id + '-t'); if (b && !b.hidden) b.innerHTML = make(); D[kind](el, o); }
function daily(id, st, k, o = {}) {
  const money = k === 1, f = money ? v => usd(v, v >= 1000) : int, head = $('#' + id + '-h');
  setPlot(id, 'area', { fmt: f, axis: money ? tick : int, whole: !money, few: o.few, gap: o.gap, label: o.label, data: w => { const s = series(st, k, w, o.account); if (head && o.titles) head.textContent = t(o.titles[s.week ? 1 : 0]); return s; } },
    () => twin([t('th.day'), o.label], series(st, k, 1e6, o.account).filter(d => d.v).reverse().map(d => [d.name, f(d.v)])));
}
const weekdays = () => [...Array(7)].map((_, i) => plus(noon('2024-01-01'), i));
function hours(id, st) {
  const cells = [...Array(7)].map(() => Array(24).fill(0)), f = kind => weekdays().map(d => fmt('DateTimeFormat', { weekday: kind }).format(d)), long = f('long');
  for (const [d, h, n] of st.hours) cells[d - 1][h] = Number(n);
  const name = (r, c) => t('hour', { d: long[r], a: c, b: c + 1 });
  setPlot(id, 'heat', { rows: f('short'), cells, name, fmt: int, label: t('s.c.hours') }, () => twin([t('th.weekday'), t('th.n')], cells.flatMap((row, r) => row.map((v, c) => [name(r, c), v])).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => [x[0], int(x[1])])));
}
const heatKey = () => `<p class="x-key">${t('s.less')}<i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i>${t('s.moreh')}</p>`;
const pairOf = (n, money) => `${Number(money) ? `<small>${ltr(esc(usd(money, true)))}</small>` : ''}<b>${int(n)}</b>`;
const COIN_TYPES = ['send', 'withdraw', 'deposit', 'swap', 'buy', 'sell', 'vault', 'other'];   /* la crypto seulement */
const typesHtml = st => st.types.length ? D.rank(st.types.map(x => ({ name: typeName(x.type), icon: icon('t-' + x.type), v: Number(x.n), usd: x.usd, href: canDrill() ? href('transactions', { type: x.type }) : '' })), x => pairOf(x.v, x.usd)) : empty(t('s.none'));
const who = id => /^(network|outside|key)$/.test(id) ? t('who.' + id) : id;
function graph(st) {
  const m = new Map(), add = (id, l) => { const x = m.get(id) || { id, n: 0, usd: 0 }; x.n += Number(l.n); x.usd += Number(l.usd); m.set(id, x); };
  for (const l of st.flows || []) { add(l.from, l); if (l.to !== l.from) add(l.to, l); }
  return [...m.values()].map(x => Object.assign(x, { name: who(x.id), kind: x.id === who(x.id) ? (x.id === S.st.code ? 'me' : 'acc') : x.id, sub: usd(x.usd, true), href: x.id === who(x.id) && canOpen(x.id) ? accHref(x.id) : '' })).sort((a, b) => b.n - a.n);
}
const mean = x => { const n = x.money ? x.sizes.reduce((a, b) => a + Number(b), 0) : 0; return n ? Number(x.total.usd) / n : 0; };   /* montant moyen des transactions qui ont une valeur */

/* ---------- accès : le même formulaire partout où une page demande de se connecter ---------- */
const loginForm = () => `<form class="x-form" id="login"><label>${t('acc.email')}<input type="email" name="email" autocomplete="username" required></label><label>${t('acc.pw')}<input type="password" name="password" autocomplete="current-password" required></label>` +
  `<p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('signin')}</button><p class="x-links"><a href="/#/signup">${t('acc.new')}</a><a href="/#/reset">${t('acc.forgot')}</a></p></form>`;
const codeForm = () => `<form class="x-form" id="code"><label>${t('acc.code')}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('acc.code.go')}</button>` +
  `<p class="x-links"><button type="button" class="x-plain" data-act="signout">${t('acc.out')}</button></p></form>`;
/* 20.1.1.101 — un compte s'ouvre sur un smartphone seulement : sur une autre machine, le code qui ouvre cette même page sur le téléphone, à la place du formulaire */
const phoneGate = () => page(`<div class="x-solo x-pho"><h1>${t('pho.h')}</h1><div class="x-card"><div class="x-qr" id="pho"></div><p>${t('pho.scan')}</p><p class="x-soft">${t('pho.only')}</p></div></div>`);
const phoneCode = () => { const box = $('#pho'); if (box) qrSvg(location.origin + location.pathname + location.hash).then(s => { box.innerHTML = s; }, () => box.remove()); };
const gate = h => { if (!AmvPhone.ok) return phoneGate(); const code = S.st && S.st.needs_code; return page(`<div class="x-solo"><h1>${code ? t('acc.code.h') : h || t('lock.h')}</h1><p>${code ? t('acc.code.p') : h ? t('acc.lead') : t('lock.p')}</p><div class="x-card">${code ? codeForm() : loginForm()}</div></div>`); };

const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
function poll(seq, fn, ms = 10000) { clearInterval(S.timer); S.timer = setInterval(() => { if (gone(seq)) return clearInterval(S.timer); if (!document.hidden) fn(); }, ms); }

/* ---------- l'accueil ---------- */
function facts(st, x) {                                                                           /* un chiffre que le serveur n'a pas donné n'a pas de case */
  const v = st.role === 'visitor', now = Number(x.total.usd), avg = mean(x), pend = href('transactions', { state: 'PENDING' });
  return [x.money ? [fact('dollar', t('n.vol'), `<a href="#/stats">${counter('v', now, true)}</a>${trend(now, x.prev && x.prev.usd)}`), avg ? fact('chart', t('s.avg'), counter('g', avg, true)) : ''].filter(Boolean) : [],
    [fact('t-swap', t(v ? 'n.ops14' : st.role === 'member' ? 'n.mine' : 'n.ops'), `<a href="#/transactions">${counter('o', v ? x.total.n : st.operations ?? S.total ?? x.total.n)}</a>`), st.pending != null ? fact('clock', t('n.pending'), `<a href="${pend}">${counter('p', st.pending)}</a>`) : '',
      st.last ? fact('network', t('n.block'), `<a href="${blockHref(st.last.height)}">${Number(st.last.height)}</a> <small>(${timeTag(st.last.at)})</small>`) : '', st.entries != null ? fact('shield', t('n.sealed'), counter('s', st.entries)) : ''].filter(Boolean)];
}
/* sans connexion et liste fermée : la même page, avec des lignes vides à la place des vraies (jamais de faux chiffres) */
function closedHome(st) {
  const bones = (k, i) => card(t('home.' + k), `<div class="x-lock"><ul class="x-list" aria-hidden="true">${`<li><span class="x-box">${icon(i)}</span><div class="x-la"><i></i><i></i></div><div class="x-lb"><i></i><i></i></div><i></i></li>`.repeat(6)}</ul><div>${icon('lock')}<p>${st.needs_code ? t('acc.code.p') : t('lock.' + k)}</p><a class="x-btn" href="#/account">${t(st.needs_code ? 'acc.code.h' : 'signin')}</a></div></div>`, { flush: true });
  return hero(t('home.h')) + `<div class="x-wrap x-page over">${steps()}<div class="x-cols2">${bones('blocks', 'network')}${bones('tx', 't-swap')}</div></div>`;
}

/* ---------- écrans ---------- */
const VIEWS = {
  /* tableau de bord des visites : le propriétaire seul (le serveur refuse tout autre compte) ; relu toutes les 30 s */
  async visits(seq) {
    const st = await status(); if (gone(seq)) return;
    if (st.role !== 'owner') { view.innerHTML = gate(); return; }
    const draw = async quiet => {
      const list = (await rpc('visit_list', { p_limit: 500 }, quiet)) || []; if (gone(seq)) return;
      const now = Date.now(), day = list.filter(x => now - Date.parse(x.last_at) < 864e5), live = list.filter(x => now - Date.parse(x.last_at) < 3e5);
      const people = l => new Set(l.map(x => x.ip)).size;
      const top = key => { const m = new Map(); list.forEach(x => { const k = key(x); m.set(k, (m.get(k) || 0) + 1); }); return [...m].map(([name, v]) => ({ name: esc(name), v, icon: '' })).sort((a, b) => b.v - a.v).slice(0, 8); };
      const bars = key => list.length ? D.rank(top(key), x => int(x.v)) : empty(t('vis.none'));
      const days = [...Array(14)].map((_, i) => { const d = new Date(now - (13 - i) * 864e5), k = d.toDateString(), v = people(list.filter(x => new Date(x.last_at).toDateString() === k)); return { v, short: String(d.getDate()), name: dayLong(d) }; });
      view.innerHTML = page(heading(t('vis.h')) + tiles([tile(t('vis.now'), int(people(live))), tile(t('vis.today'), int(people(day))), tile(t('vis.all'), int(people(list))), tile(t('vis.hits'), int(list.reduce((n, x) => n + x.hits, 0)))])
        + plot('visdays', t('vis.byday'))
        + grid([card(t('vis.dev'), bars(x => device(x.ua || ''))), card(t('vis.site'), bars(x => x.site + ' ' + x.path))])
        + card(t('vis.last'), list.length ? table('plain', ['d.date', 'vis.site', 'vis.dev', 'vis.ip', 'vis.who'].map(k => esc(t(k))), list.slice(0, 200).map(x => '<tr role="row">' + td('', timeTag(Date.parse(x.last_at)), t('d.date')) + td('', ltr(esc(x.site + ' ' + x.path)), t('vis.site')) + td('', ltr(esc(device(x.ua || ''))), t('vis.dev')) + td('', ltr(esc(x.ip)), t('vis.ip')) + td('', ltr(esc(x.email || '—')), t('vis.who')) + '</tr>')) : empty(t('vis.none')), { flush: list.length > 0 }));
      setPlot('visdays', 'cols', { whole: true, fmt: int, axis: int, gap: 30, label: t('vis.byday'), data: days }, () => twin([t('d.date'), t('vis.today')], days.map(d => [d.name, int(d.v)])));
    };
    await draw(false);
    if (!gone(seq)) S.timer = setInterval(() => draw(true).catch(() => {}), 30000);
  },
  async home(seq) {
    /* au premier affichage, le titre et la recherche paraissent sans attendre le serveur ; si la liste était ouverte à la dernière visite, tout est demandé en même temps (les chiffres restent ceux du serveur, à l'instant) */
    if ($('.x-hero > .x-wait', view)) view.innerHTML = hero(t('home.h')) + '<div class="x-wrap x-wait"></div>';
    const ask = () => Promise.all([rpc('explorer_blocks', { p_limit: 6 }), rpc('explorer_feed', { p_limit: 6 }), rpc('explorer_stats', { p_days: 14, p_tz: TZ })]);
    let early = null; try { if (localStorage.getItem('amvora-explorer-list') === '1') { early = ask(); early.catch(() => {}); } } catch (e) {}
    const st = await status(true); if (gone(seq)) return;
    try { localStorage.setItem('amvora-explorer-list', canList(st) ? '1' : '0'); } catch (e) {}
    if (!canList(st)) { view.innerHTML = closedHome(st); return; }
    const [bl, feed, stats] = await (early ? early.catch(ask) : ask()); if (gone(seq)) return;
    let blocks = bl.blocks || [], sums = stats; S.args = {}; S.feed = { compact: true }; S.total = feed.total ?? null;
    const [a, b] = facts(st, sums), all = (to, k) => `<a class="x-all" href="${to}">${t(k)}${icon('to')}</a>`;
    view.innerHTML = hero(t('home.h')) + `<div class="x-wrap x-page over"><div class="x-card x-sum${a.length ? '' : ' two'}">${a.length ? `<dl class="x-fg" id="numA">${a.join('')}</dl>` : ''}<dl class="x-fg${b.length > 2 ? ' pair' : ''}" id="numB">${b.join('')}</dl>` +
      `<div class="x-sum-c"><h2 class="x-lab">${t('home.days')}</h2><div class="x-plot" id="days"></div></div></div>` +
      `<div class="x-cols2">${card(t('home.blocks'), '<div class="x-grow" id="last"></div>', { flush: true, foot: all('#/blocks', 'all.blocks') })}${card(t(st.role === 'member' ? 'home.mytx' : 'home.tx'), '<div class="x-grow" id="feed"></div>', { flush: true, side: liveTag(), foot: all('#/transactions', 'all.tx') })}</div></div>`;
    const paint = () => { const box = $('#last'), sig = JSON.stringify(blocks.map(x => [x.height, x.n, x.mine, x.usd])); if (box.dataset.sig === sig) return refreshTimes(box); box.dataset.sig = sig; box.innerHTML = blocksList(blocks); };
    const days = () => daily('days', sums, 0, { label: t('home.days'), few: true, gap: 90 });
    paint(); days(); await loadFeed(seq, { first: feed });
    let mark = JSON.stringify([st.operations, st.entries, st.pending, S.total]);
    poll(seq, async () => {
      loadFeed(seq, { poll: true });
      try {
        const [s, n] = await Promise.all([rpc('explorer_status', {}, true), rpc('explorer_blocks', { p_limit: 6 }, true)]); if (gone(seq)) return;
        S.st = s; blocks = n.blocks || []; paint(); topFacts();
        const now = JSON.stringify([s.operations, s.entries, s.pending, S.total]);
        if (now !== mark) { mark = now; sums = await rpc('explorer_stats', { p_days: 14, p_tz: TZ }, true); if (gone(seq)) return; const f = facts(s, sums); [$('#numA'), $('#numB')].forEach((el, i) => { if (el) el.innerHTML = f[i].join(''); }); runCounters(view); days(); }
        refreshTimes(view);
      } catch (e) { /* le fil dit déjà que la connexion est perdue */ }
    });
  },

  async transactions(seq, r) {
    const st = await status(true); if (gone(seq)) return;
    if (!canList(st)) { view.innerHTML = gate(); return; }
    const visitor = st.role === 'visitor', q = visitor ? {} : { state: r.q.get('state') || '', type: r.q.get('type') || '', day: /^\d{4}-\d\d-\d\d$/.test(r.q.get('day') || '') ? r.q.get('day') : '', span: r.q.get('span') === '7' ? '7' : '', account: r.q.get('account') || '' };
    if (!TEXT['f.' + q.state]) q.state = ''; if (!TEXT['ty.' + q.type]) q.type = '';
    S.args = {}; if (q.state) S.args.p_state = q.state; if (q.type) S.args.p_type = q.type; if (q.account) S.args.p_code = q.account;
    if (q.day) { const d = new Date(q.day + 'T00:00:00'); S.args.p_from = d.toISOString(); S.args.p_to = plus(d, q.span ? 7 : 1).toISOString(); }
    const [feed, week] = await Promise.all([kept() || rpc('explorer_feed', Object.assign({ p_limit: visitor ? 50 : PER }, S.args)), q.day || q.account ? null : recent('week', () => rpc('explorer_stats', { p_days: 7, p_tz: TZ })).catch(() => null)]); if (gone(seq)) return;
    const without = k => href('transactions', Object.assign({}, q, k === 'day' ? { day: '', span: '' } : { [k]: '' })), pill = (k, name) => `<a class="x-pill" data-f="${k}" href="${without(k)}" aria-label="${esc(t('f.remove', { f: name }))}">${esc(name)}${icon('x')}</a>`;
    const pills = [q.day && pill('day', q.span ? t('f.week', { d: dayShort(noon(q.day)) }) : dayLong(noon(q.day))), q.account && pill('account', q.account)].filter(Boolean), in7 = k => `${t(k)} (${t('s.7')})`;
    view.innerHTML = page(heading(t(q.state === 'PENDING' ? 'nav.pending' : 'nav.tx')) +
      (week ? tiles([tile(in7('s.ops'), counter('w1', week.total.n) + trend(week.total.n, week.prev && week.prev.n)), st.pending != null ? tile(t('n.pending'), counter('w2', st.pending)) : '', week.money ? tile(in7('s.vol'), counter('w3', week.total.usd, true) + trend(week.total.usd, week.prev && week.prev.usd)) : '', mean(week) ? tile(in7('s.avg'), counter('w4', mean(week), true)) : '']) : '') +
      (visitor ? '' : `<div class="x-bar2"><div class="x-tabs" role="group" aria-label="${esc(t('th.state'))}">${['', 'PENDING', 'CONFIRMED', 'REJECTED', 'REFUNDED'].map(s => `<a data-f="state${s}" href="${href('transactions', Object.assign({}, q, { state: s }))}"${q.state === s ? ' aria-current="true"' : ''}>${t(s ? 'f.' + s : 'f.all')}</a>`).join('')}</div>` +
        `<div class="x-tools">${pills.join('')}${pills.length || q.state || q.type ? `<a class="x-clear" href="#/transactions">${t('f.clear')}</a>` : ''}<select data-act="type" data-f="type" aria-label="${esc(t('f.type'))}"><option value="">${t('f.types')}</option>${COIN_TYPES.map(k => 'ty.' + k).map(k => `<option value="${k.slice(3)}"${q.type === k.slice(3) ? ' selected' : ''}>${t(k)}</option>`).join('')}</select></div></div>`) + listCard(liveTag()));
    S.q = q; S.total = null;
    await startFeed(seq, feed, st.role === 'member' ? st.code : (q.account || '').toUpperCase());
  },

  async tx(seq, r) {
    const key = r.arg, [x, st] = await Promise.all([rpc('explorer_tx', { p_key: key }), status()]); if (gone(seq)) return;
    if (!x.found) {
      const ref = st.role === 'visitor' && !/^[0-9a-f]{64}$/i.test(key);
      view.innerHTML = miss(t('v.none.h'), t('v.none.p'), `<p>${ref ? t('q.noneRef') : t('addr', { host: ltr(host()) })}</p>`); return;
    }
    const hist = x.history || [], last = hist[hist.length - 1], n = last ? Number(last.height) : 0, open = canList(st), local = x.check ? await recompute(x.check) : null; if (gone(seq)) return;
    const broken = hist.some(e => !e.intact || !sound(e)) || !!(local && !(local.tx && local.block)), pv = x.private || {}, val = x.value ? Object.assign({ at: x.at }, x.value) : null;
    const url = last && x.sealed ? proofUrl(last.digest) : '', tool = (act, i, k, more = '') => `<button type="button" class="x-btn2 sm" data-act="${act}" data-v="${esc(url)}"${more}>${icon(i)}${t(k)}</button>`, at = e => open ? blockHref(e.height) : '#/hash/' + esc(e.hash);
    const fees = val && (Number(val.fee) > 0 || val.fee_asset), deep = x.depth == null ? '' : `<span class="x-tag">${t('depth.n', { n: Number(x.depth) + 1 })}</span>`;
    const over = `<section class="x-card">${rows([last ? ['i.hash', t('d.hash'), `<span class="x-hash">${esc(last.digest)}</span>${copyBtn(last.digest)}`] : null, ['i.state', t('d.state'), badge(x.state)],
      ['i.block', t('d.block'), last ? `<a href="${at(last)}" aria-label="${esc(t('blockN', { n }))}">${n}</a>${deep}` : `<span class="x-soft">${t('unsealed')}</span>`], ['i.date', t('d.date'), fullTime(x.at)], ['i.type', t('d.type'), typeTag(x.type)]])}` +
      (pv.from || pv.to ? rows([pv.from ? ['i.from', t('d.from'), party(pv.from)] : null, pv.to ? ['i.to', t('d.to'), party(pv.to)] : null]) : '') + (val ? rows([['i.value', t('d.value'), value(val)], fees ? ['i.fee', t('d.fee'), fee(val)] : null]) : '') +
      (pv.reference || x.check ? rows([pv.reference ? ['i.ref', t('d.ref'), ltr(esc(pv.reference)) + copyBtn(pv.reference)] : null, x.check ? ['i.pos', t('d.pos'), t('d.posn', { i: int(x.check.idx), n: int(x.check.n) })] : null]) : '') + '</section>' +
      (x.private ? (st.role === 'owner' && x.sealed ? tipLine('eye', `${t(st.public_amounts ? 'tx.vis1' : 'tx.vis0')} <a href="#/account">${t('tx.vis')}</a>`) : '') : '');
    const proof = last ? card(t('proof.h'), proofHtml(last, local, open), { flush: true }) + (hist.length > 1 ? card(t('history.h'), `<ul class="x-hist">${hist.map(e => `<li>${badge(e.state)}<a href="${at(e)}">${t('blockN', { n: Number(e.height) })}</a>${timeTag(e.at)}</li>`).join('')}</ul>`, { flush: true }) : '') : '';
    view.innerHTML = page(heading(t('d.title')) + (last ? `<div class="x-bar2">${tabs([['o', t('tab.over')], ['p', t('tab.proof')]], t('d.title'))}${url ? `<div class="x-tools">${tool('copy', 'link', 'copylink')}${navigator.share ? tool('share', 'share', 'share') : ''}${tool('qr', 'qr', 'qr', ' aria-expanded="false"')}</div>` : ''}<div id="qr"></div></div>` : '') +
      (broken ? notice('bad', t('v.bad.h'), t('v.bad.p')) : '') + (last ? pane('o', over, true) + pane('p', proof) : over));
    if (!x.sealed && x.state !== 'REJECTED') poll(seq, async () => { const y = await rpc('explorer_tx', { p_key: key }, true).catch(() => null); if (!gone(seq) && y && (y.sealed || y.state !== x.state)) render(); });
  },

  async blocks(seq) {
    const st = await status(true); if (gone(seq)) return;
    if (!canList(st)) { view.innerHTML = gate(); return; }
    const k = S.restore && S.restore.blocks.length ? S.restore : null, r = k || await rpc('explorer_blocks', { p_limit: PER }); if (gone(seq)) return;
    S.blocks = r.blocks || []; S.blocksNext = r.next; S.page = k ? k.page : 0;
    const top = S.blocks.length ? Number(S.blocks[0].height) : 0, own = S.blocks.some(b => b.n != null), chart = own && S.blocks.length > 2;
    S.pager = { pages: () => Math.ceil((top + 1) / PER), short: to => S.blocks.length < (to + 1) * PER && S.blocksNext != null && S.blocksNext > 0, paint: paintBlocks,
      more: async seq2 => { try { const m = await rpc('explorer_blocks', { p_before: S.blocksNext, p_limit: PER }); if (gone(seq2)) return false; S.blocks = S.blocks.concat(m.blocks || []); S.blocksNext = m.next; return true; } catch (e) { say(t('err.net')); return false; } } };
    view.innerHTML = page(heading(t('nav.blocks')) + (st.entries != null && st.last ? tiles([tile(t('n.block'), `<a href="${blockHref(st.last.height)}">${Number(st.last.height)}</a> <small>(${timeTag(st.last.at)})</small>`), tile(t('n.blocks'), counter('b', st.blocks)), tile(t('n.sealed'), counter('s', st.entries)), Number(st.blocks) > 1 ? tile(t('n.fill'), `${counter('f', st.entries / (st.blocks - 1))} <small>(${ltr(esc(pct(st.entries / (st.blocks - 1) / 50)))})</small>`) : '']) : '') +
      listCard() + (chart ? plot('perblock', t('n.fill'), { size: 'low' }) : ''));
    $('#total').textContent = t('found.blocks', { n: int(top + 1) }); paintBlocks();
    if (chart) { const list = S.blocks.slice(0, PER).reverse(); setPlot('perblock', 'cols', { whole: true, fmt: int, axis: int, gap: 34, label: t('n.fill'), data: list.map(b => ({ v: Number(b.n), short: String(Number(b.height)), name: t('blockN', { n: Number(b.height) }), sub: b.usd != null ? usd(b.usd, true) : '', href: blockHref(b.height) })) },
      () => twin([t('th.block'), t('th.n')], S.blocks.map(b => [t('blockN', { n: Number(b.height) }), int(b.n)]))); }
  },
  block(seq, r) { return blockView(seq, { p_height: Number(r.arg) }, /^\d{1,9}$/.test(r.arg), r.q.get('tab')); },
  hash(seq, r) { return blockView(seq, { p_hash: r.arg }, /^[0-9a-f]{64}$/i.test(r.arg)); },

  async accounts(seq) {
    const st = await status(true); if (gone(seq)) return;
    if (st.role === 'member') { location.replace(accHref(st.code)); return; }
    if (st.role !== 'owner') { view.innerHTML = gate(); return; }
    const r = await rpc('explorer_accounts'), list = await Promise.all((r.accounts || []).map(async a => Object.assign(a, await held(a.holdings)))); if (gone(seq)) return;
    S.accounts = list; S.page = S.restore ? S.restore.page : 0; S.pager = { pages: () => Math.ceil(list.length / PER), short: () => false, paint: paintAccounts };
    view.innerHTML = page(heading(t('nav.accounts')) + tiles([tile(t('nav.accounts'), counter('n', list.length)), tile(t('ac.active'), counter('a', list.filter(a => Number(a.n)).length)), tile(t('ac.total'), about(list.some(x => x.est)) + counter('t', list.reduce((a, x) => a + x.total, 0), true))]) +
      `<div class="x-bar2">${seg('sort', S.sort, [['usd', t('ac.sort.usd')], ['n', t('ac.sort.n')], ['last', t('ac.sort.last')]], t('ac.sort'))}</div>` + listCard());
    $('#total').textContent = t('found.acc', { n: int(list.length) }); paintAccounts();
  },

  async address(seq, r) {
    const st = await status(); if (gone(seq)) return;
    if (st.role === 'visitor') { view.innerHTML = gate(); return; }
    const a = await rpc('explorer_account', { p_code: r.arg.toUpperCase() }); if (gone(seq)) return;
    if (!a.found) { view.innerHTML = miss(t('ac.none.h'), t('ac.none.p')); return; }
    S.args = { p_code: a.code };
    const [h, stats, feed] = await Promise.all([held(a.holdings), rpc('explorer_stats', { p_days: 90, p_tz: TZ, p_code: a.code }), kept() || rpc('explorer_feed', { p_limit: PER, p_code: a.code })]); if (gone(seq)) return;
    const mates = graph(stats).filter(x => x.id !== a.code).slice(0, 10), coins = h.list.filter(x => x.coin), sum = (k, n, v) => info(k, `${counter(k, v, true)} <small>(${count(n)})</small>`);
    view.innerHTML = page(`<div class="x-h x-id-h"><h1>${D.mark(a.code)}${t('th.account')} <span class="x-soft">${ltr(esc(a.code))}</span>${copyBtn(a.code)}${a.mine ? ` <span class="x-tag">${t('you')}</span>` : ''}</h1></div>` +
      `<div class="x-cols3">${card(t('tab.over'), `<dl class="x-info">${info(t('th.hold'), about(h.est) + counter('h', h.total, true))}${info(t('ac.what'), h.list.length ? `<span class="x-coins">${coins.map(x => `<span>${x.logo}${esc(x.name)}</span>`).join('')}${h.list.length > coins.length ? `<span>${icon('dollar')}${t('ac.cash')}</span>` : ''}</span>` : `<span class="x-soft">${t('ac.empty')}</span>`)}</dl>`)}` +
        card(t('ac.info'), `<dl class="x-info">${info(t('ac.since'), esc(dateOf(a.since)))}${a.last ? info(t('ac.last'), timeTag(a.last)) : ''}${a.first ? info(t('ac.first'), timeTag(a.first)) : ''}</dl>`) + card(t('ac.moves'), `<dl class="x-info">${sum(t('in'), a.in_n, a.in_usd)}${sum(t('out'), a.out_n, a.out_usd)}</dl>`) + '</div>' +
      `<div class="x-bar2">${tabs([['t', t('nav.tx')], ['h', t('tab.hold')], ['n', t('tab.an')]], t('th.account'))}</div>` + pane('t', listCard(liveTag()), true) +
      pane('h', card(t('tab.hold'), (h.list.length ? D.rank(h.list.map(x => ({ name: x.name, icon: x.logo, v: x.usd, est: x.est })), x => `<small>${ltr(esc(pct(h.total ? x.v / h.total : 0)))}</small><b>${ltr((x.est ? '≈ ' : '') + esc(usd(x.v)))}</b>`, h.total) : empty(t('ac.empty'))) + (h.archived ? `<p class="x-cap">${t('ac.arch')}</p>` : ''))) +
      pane('n', plot('acts', t('ac.act')) + card(t('ac.with'), mates.length ? D.rank(mates.map(x => ({ name: x.name, icon: x.kind === 'acc' || x.kind === 'me' ? D.mark(x.id) : icon(x.id), v: x.n, usd: x.usd, href: x.href })), x => pairOf(x.v, x.usd)) : empty(t('s.none')))));
    daily('acts', stats, 0, { label: t('n.ops'), titles: ['ac.act', 's.c.opsw'], account: a.code });
    await startFeed(seq, feed, a.code);
  },

  async stats(seq, r) {
    const st = await status(true); if (gone(seq)) return;
    if (!canList(st)) { view.innerHTML = gate(); return; }
    const days = ['7', '30', '90', '0'].includes(r.q.get('days')) ? Number(r.q.get('days')) : 30, x = await rpc('explorer_stats', { p_days: days || null, p_tz: TZ }); if (gone(seq)) return;
    const pay = x.money, was = k => x.prev && x.prev[k], ops = x.days.map(d => Number(d[0])), vol = x.days.map(d => Number(d[1]) || 0), nodes = graph(x), people = nodes.filter(n => n.kind === 'acc' || n.kind === 'me').slice(0, 8);
    const size = i => { const e = [10, 50, 100, 500, 1000, 10000], m = v => usd(v, true).replace(/[.,]00(?=\D*$)/, ''); return i === 0 ? t('size.0', { a: m(10) }) : i === 6 ? t('size.6', { a: m(10000) }) : t('size.n', { a: m(e[i - 1]), b: m(e[i]) }); };
    const order = ['CONFIRMED', 'PENDING', 'REFUNDED', 'REJECTED'].filter(s => x.states[s]), total = Number(x.total.n), wrap = s => canDrill() ? [`<a href="${href('transactions', { state: s })}">`, '</a>'] : ['<span>', '</span>'];
    const ends = card(t('s.c.states'), `<div class="x-split" aria-hidden="true">${order.map(s => `<i class="${s}" style="flex-grow:${Number(x.states[s])}"></i>`).join('')}</div><ul class="x-legend">${order.map(s => `<li>${wrap(s)[0]}${badge(s)}<b>${int(x.states[s])}</b><small>${esc(pct(Number(x.states[s]) / total))}</small>${wrap(s)[1]}</li>`).join('')}</ul>`);
    const stack = (...c) => `<div class="x-stack">${c.join('')}</div>`, columns = (types, ends, hours, top) => `<div class="x-cols2">${top ? stack(types, ends) + stack(hours, top) : types + stack(hours, ends)}</div>`;   /* deux colonnes de même hauteur */
    view.innerHTML = page(heading(t(st.role === 'member' ? 's.h.member' : 's.h.owner')) + `<div class="x-bar2">${seg('range', days, [[7, t('s.7')], [30, t('s.30')], [90, t('s.90')], [0, t('s.0')]], t('s.range'))}</div>` + (!total ? `<div class="x-card">${empty(t('s.none'))}</div>` :
      tiles([tile(t('s.ops'), counter('ops', total) + trend(total, was('n')), D.spark(ops)), pay ? tile(t('s.vol'), counter('vol', x.total.usd, true) + trend(x.total.usd, was('usd')), D.spark(vol)) : '', mean(x) ? tile(t('s.avg'), counter('avg', mean(x), true)) : '',
        x.max && x.max.key ? tile(t('s.max'), counter('max', x.max.usd, true), `<a href="${txHref(x.max.key)}">${typeName(x.max.type)}, ${esc(dayShort(noon(x.max.at)))}</a>`) : '']) +
      grid([plot('ops', t('s.c.ops')), pay ? plot('vol', t('s.c.vol')) : '', pay ? plot('cum', t('s.c.cum')) : '', pay ? plot('sizes', t('s.c.sizes')) : '']) +
      (nodes.length > 1 ? plot('net', t('s.c.net'), { size: 'tall', after: `<p class="x-key dots"><span><i class="acc"></i>${t('nav.accounts')}</span>${nodes.some(n => n.kind === 'me') ? `<span><i class="me"></i>${t('you')}</span>` : ''}<span><i class="sys"></i>${t('s.sys')}</span></p>` }) : '') +
      columns(card(t('s.c.types'), typesHtml(x)), ends, plot('hours', t('s.c.hours'), { after: heatKey() }), people.length > 1 ? card(t('s.c.top'), D.rank(people.map(n => ({ name: n.name, icon: D.mark(n.id), v: n.n, usd: n.usd, href: n.href })), n => pairOf(n.v, n.usd))) : '') +
      (pay ? tipLine('bulb', t('s.p') + (Number(x.unpriced) ? ' ' + t('s.unpriced', { n: int(x.unpriced) }) : '')) : '')));
    if (!total) return;
    if (pay) {
      daily('vol', x, 1, { label: t('s.vol'), titles: ['s.c.vol', 's.c.volw'] });
      const cum = () => { let a = 0; return series(x, 1, 1e6).map(d => Object.assign({}, d, { v: a += d.v })); }, money = v => usd(v, v >= 1000);
      setPlot('cum', 'area', { data: cum(), fmt: money, axis: tick, label: t('s.c.cum') }, () => twin([t('th.day'), t('s.c.cum')], cum().reverse().map(d => [d.name, money(d.v)])));
      const e = [10, 50, 100, 500, 1000, 10000], lab = L === 'ar' ? int : small, brief = i => '\u2066' + (i === 0 ? '<' + lab(10) : i === 6 ? '≥' + lab(10000) : lab(e[i - 1]) + '–' + lab(e[i])) + '\u2069';
      setPlot('sizes', 'cols', { whole: true, fmt: int, axis: int, gap: 40, label: t('s.c.sizes'), data: x.sizes.map((v, i) => ({ v: Number(v), short: brief(i), name: size(i) })) }, () => twin([t('th.size'), t('th.n')], x.sizes.map((v, i) => [size(i), int(v)])));
    }
    daily('ops', x, 0, { label: t('s.ops'), titles: ['s.c.ops', 's.c.opsw'] }); hours('hours', x);
    if (nodes.length > 1) setPlot('net', 'net', { nodes, links: x.flows, fmt: n => count(n.n), label: t('s.c.net'), open: t('openacc') }, () => twin([t('th.from'), t('th.to'), t('th.n'), t('th.value')], x.flows.map(f => [who(f.from), who(f.to), int(f.n), usd(f.usd)])));
  },

  async verify(seq) {
    await status(); if (gone(seq)) return;
    view.innerHTML = hero(t('hv.h'), t('addr', { host: `<b dir="ltr">${host()}</b>` })) + `<div class="x-wrap x-page over">${steps()}</div>`;
    if (matchMedia('(pointer:fine)').matches) $('.x-hero input').focus();
  },

  async about(seq) {
    const st = await status().catch(() => ({})); if (gone(seq)) return;
    const see = [['v', st.public_amounts ? 'about.v1' : 'about.v0'], ['m', 'about.m'], ['o', 'about.o']];
    view.innerHTML = page(heading(t('about.h')) + steps() + card(t('about.who.h'), `<dl class="x-dl">${see.map(([k, p]) => `<div><dt>${t(`about.${k}.h`)}</dt><dd>${t(p)}</dd></div>`).join('')}</dl>`, { flush: true }) +
      card(t('about.usd.h'), `<p class="x-text">${t('about.usd.p')}</p>`));
  },

  async w(seq, r) {
    const show = async () => {
      const w = await rpc('wallet_link_view', { p_code: r.arg.toLowerCase() }, !!$('#wallet')); if (gone(seq)) return;
      if (!w.found) { view.innerHTML = miss(t('wl.gone.h'), t('wl.gone.p')); return; }
      const bal = w.holdings ? await held(w.holdings) : null; if (gone(seq)) return;
      view.innerHTML = page(`<div id="wallet">${heading(t('wl.title') + ` <span class="x-tag">${ltr(esc(w.code))}</span>`, liveTag())}<p class="x-text">${t('wl.read', { d: when(w.now), e: dateOf(w.expires) })}</p>` +
        (bal ? tiles([tile(t('wl.balance'), about(bal.est) + counter('wl', bal.total, true)), tile(t('wl.assets'), counter('wa', w.holdings.length))]) : '') +
        (w.ops ? card(t('wl.ops'), walletRows(w.ops)) : '') + (w.withdrawals ? card(t('wl.withdrawals'), walletRows(w.withdrawals)) : '') + `</div>`);
      runCounters(); fillPrices();
    };
    await show(); if (!gone(seq) && $('#wallet')) poll(seq, () => show().catch(() => liveState(false)), 30000);
  },

  async account(seq) {
    const [{ data }, st] = await Promise.all([client().auth.getSession(), status(true)]); if (gone(seq)) return;
    if (!data || !data.session || st.needs_code) { view.innerHTML = gate(t('signin')); return; }
    const owner = st.role === 'owner', sw = (id, on) => `<div class="x-switch"><div><h3 id="${id}h">${t(id + '.h')}</h3><p>${t(id + '.p')}</p></div><button type="button" role="switch" aria-checked="${!!on}" aria-labelledby="${id}h" data-act="switch" data-v="${id}"></button></div><div id="${id}sure"></div>`;
    view.innerHTML = page(heading(t('mine')) + grid([card(t(owner ? 'acc.owner' : 'acc.member'), `<div class="x-me">${D.mark(st.code)}<div><a href="${accHref(st.code)}">${ltr(esc(st.code))}</a><span class="x-soft">${ltr(esc(data.session.user && data.session.user.email || ''))}</span></div></div><div class="x-actions"><a class="x-btn2" href="${accHref(st.code)}">${t('nav.myaccount')}</a><button type="button" class="x-btn2" data-act="signout">${t('acc.out')}</button></div>`),
      owner ? card(t('check.h'), `<p class="x-text">${t('check.p')}</p><div class="x-actions"><button type="button" class="x-btn" data-act="check">${t('check.go')}</button></div><p id="checked" class="x-result" role="status"></p>`) : '']) + (owner ? card(t('acc.see'), `<p class="x-text">${t('acc.see.p')}</p>` + sw('pub', st.public_feed) + sw('amt', st.public_amounts)) : '') + '<div id="wallet-links"></div>' + (owner ? card(t('vis.h'), `<div class="x-actions"><a class="x-btn" href="#/visits">${t('vis.open')}</a></div>`) : ''));
    const mine = await walletManage(); if (gone(seq)) return; $('#wallet-links').innerHTML = mine; fillPrices();
  }
};

/* journal des visites : le propriétaire seul (le serveur refuse tout autre compte) */
/* les robots d'abord : beaucoup se présentent comme un téléphone ou un ordinateur (même ordre que _ua_device sur le serveur) */
const device = ua => (/bot|crawl|spider|preview|curl|python|headless/i.test(ua) ? 'Robot' : /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /okhttp/.test(ua) ? 'Android (app)' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '?')
  + (/SamsungBrowser/.test(ua) ? ' · Samsung' : /Edg/.test(ua) ? ' · Edge' : /Firefox|FxiOS/.test(ua) ? ' · Firefox' : /CriOS|Chrome/.test(ua) ? ' · Chrome' : /Ddg/.test(ua) ? ' · DuckDuckGo' : /Safari/.test(ua) ? ' · Safari' : '');
/* ---------- lien vérifiable d'un portefeuille : ce que la personne a ouvert, rien d'autre (ni nom, ni adresse, ni référence) ---------- */
const walletUrl = code => location.origin + '/w/' + code;
function walletRows(list, mine) {
  if (!list.length) return empty(t('wl.none'));
  const last = mine ? 'wl.shown' : 'wl.proof', end = x => mine ? `<button type="button" class="x-btn2 sm" data-act="wlhide" data-v="${esc(x.id)}" aria-pressed="${!!x.hidden}">${t(x.hidden ? 'wl.hidden' : 'wl.visible')}</button>`
    : x.digest ? `<a href="${txHref(x.digest)}">${cutHash(x.digest, 8)}</a>` : `<span class="x-soft">${t('unsealed')}</span>`;
  return table('wal', [esc(t('d.date')), esc(t('d.type')), ['n', esc(t('d.value'))], esc(t('d.state')), ['n', esc(t(last))]], list.map(x => '<tr role="row">' + td('c-d', timeTag(x.at)) + td('c-t', typeTag(x.type)) +
    td('n c-v', ltr(x.dir === 'out' ? '−' : '+') + ' ' + value(Object.assign({ at: x.at }, x.value))) + td('c-s', badge(x.state)) + td('n c-p', end(x)) + '</tr>'));
}
async function walletManage() {
  const w = await rpc('wallet_link_mine'), links = w.links || [];
  return card(t('wl.h'), `<p class="x-text">${t('wl.p')}</p><form class="x-form x-wl" id="wl">` +
      `<label>${t('wl.days')}<select name="days">${[[1, 'wl.d1'], [7, 'wl.d7'], [30, 'wl.d30'], [365, 'wl.d365']].map(([n, k]) => `<option value="${n}"${n === 30 ? ' selected' : ''}>${t(k)}</option>`).join('')}</select></label><p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('wl.create')}</button></form>` +
      links.map(l => { const u = walletUrl(l.code); return `<div class="x-wlink"><a href="#/w/${esc(l.code)}" dir="ltr">${esc(u)}</a><p class="x-soft">${t('wl.until', { d: dateOf(l.expires) })}</p><div class="x-actions">` +
        `<button type="button" class="x-btn sm" data-act="share" data-k="wl.title" data-v="${esc(u)}">${icon('share')}${t('share')}</button><button type="button" class="x-btn2 sm" data-act="copy" data-v="${esc(u)}">${icon('copy')}${t('copy')}</button><button type="button" class="x-btn2 sm" data-act="wlrevoke" data-v="${esc(l.id)}">${icon('x')}${t('wl.revoke')}</button></div></div>`; }).join(''), { id: 'wlc' }) +
    card(t('wl.mine'), `<p class="x-text">${t('wl.mine.p')}</p>` + walletRows(w.ops || [], true), { id: 'wlo' });
}

/* ---------- preuve ----------
   Le propriétaire reçoit de quoi tout recalculer : la ligne de l'opération, les empreintes voisines et l'en-tête du bloc. Le navigateur refait les trois
   calculs sans croire le serveur ; une différence rend la transaction « Anomalie », même si le serveur dit le contraire. */
async function recompute(c) {
  if (!window.crypto || !crypto.subtle) return null;
  const digest = await sha(c.line), top = await sha(c.digests.join('')), hash = await sha(['AMVORA', c.height, c.prev, top, c.n, c.epoch].join('|'));
  return { tx: digest === c.digest && c.digests[c.idx - 1] === digest, block: top === c.root && hash === c.hash && c.digests.length === Number(c.n) };
}
function proofHtml(e, local, open) {
  const n = Number(e.height), line = (ok, h, body) => `<li class="${ok === false ? 'no' : ok === null ? 'idle' : 'yes'}"><span class="x-dot">${icon(ok === false ? 'x' : ok === null ? 'dot' : 'check')}</span><div><h3>${h}</h3>${body}</div></li>`;
  const judge = (here, there) => local && !here ? [false, 'here.bad'] : !there ? [false, 'there.bad'] : [true, local ? 'here' : 'there'], to = (h, x) => open ? blockHref(h) : x ? '#/hash/' + esc(x) : '', hash = h => `<span class="x-hash">${esc(h)}</span>`;
  const [tx, txt] = judge(local && local.tx, e.intact), [bl, blt] = judge(local && local.block, e.block_ok), a = (u, s) => u ? `<a href="${u}">${s}</a>` : s;
  return `<ol class="x-proof">` + line(tx, t('p.fp'), `${hash(e.digest)}<p>${t(txt)}</p>`) + line(bl, a(to(n, e.hash), t('p.block', { n })), `${hash(e.hash)}<p>${t(blt)}</p>`) +
    line(!!e.prev_ok, n ? a(to(n - 1, e.prev), t('p.prev', { n: n - 1 })) : t('p.genesis'), n ? `${hash(e.prev)}<p>${e.prev_ok ? t('p.prev.ok', { n }) : t('p.prev.bad')}</p>` : '') +
    line(e.next_ok == null ? null : !!e.next_ok, e.next_ok == null ? t('p.last') : a(open ? blockHref(n + 1) : '', t('p.next', { n: n + 1 })), e.next_ok == null ? '' : `<p>${t(e.next_ok ? 'p.next.ok' : 'p.next.bad')}</p>`) + '</ol>';
}

/* ---------- blocs ---------- */
const meter = n => `<span class="x-meter" aria-hidden="true"><i style="width:${Math.min(100, Number(n) * 2)}%"></i></span>`;
const share = n => `${t('fill', { n: int(n) })} <span class="x-soft">(${ltr(esc(pct(n / 50)))})</span>`;
function paintBlocks() {
  const own = S.blocks.some(b => b.n != null), mine = S.blocks.some(b => b.mine != null), pay = S.blocks.some(b => b.usd != null);
  $('#feed').innerHTML = table('blk', [['c-id', t('th.block')], ['c-ag', t('th.age')], ...(own || mine ? [['c-n', t(own ? 'th.n' : 'th.mine')]] : []), ...(own ? [['c-fi', t('th.fill')]] : []), ...(pay ? [['c-va', t('th.value')]] : []), ['c-h', t('th.hash')], ['c-p', t('th.prev')], ['c-st', t('th.state')]], S.blocks.slice(S.page * PER, (S.page + 1) * PER).map(b => { const h = Number(b.height); return '<tr role="row">' +
    td('c-id', `<a class="x-open" href="${blockHref(h)}" aria-label="${esc(t('blockN', { n: h }))}">${h}</a>`) + td('c-ag', timeTag(b.at)) + (own || mine ? td('c-n', !h ? `<span class="x-soft">${t('genesis')}</span>` : own ? `<a href="${blockHref(h, 't')}" aria-label="${esc(count(b.n))}"><span class="wide">${int(b.n)}</span><span class="narrow">${count(b.n)}</span></a>` : `<span class="wide">${int(b.mine)}</span><span class="narrow">${t('mine.n', { n: int(b.mine) })}</span>`) : '') +
    (own ? td('c-fi', h ? share(b.size ?? b.n) + meter(b.size ?? b.n) : '') : '') + (pay ? td('c-va', b.usd != null && h ? ltr(esc(usd(b.usd))) : '') : '') + td('c-h', `<a href="${blockHref(h)}">${cutHash(b.hash)}</a>`) + td('c-p', h ? `<a href="${blockHref(h - 1)}">${cutHash(b.prev)}</a>` : '') + td('c-st', sealBadge(sound(b))) + '</tr>'; }));
  paintPager();
}

async function blockView(seq, args, valid, tab) {
  const [r, st] = await Promise.all([valid ? rpc('explorer_block', args) : { found: false }, status()]); if (gone(seq)) return;
  if (!r.found) { view.innerHTML = miss(t('v.none.h'), t('bl.none')); return; }
  const n = Number(r.height), items = r.items || [], full = r.n != null && r.items !== null, open = canList(st), size = Number(r.size ?? r.n), all = r.digests || items.map(x => x.digest);
  /* le propriétaire a toutes les empreintes du bloc : le navigateur refait aussi le calcul */
  let local = null; if (r.epoch && r.root && full && window.crypto && crypto.subtle) { const top = await sha(all.join('')), h = await sha(['AMVORA', n, r.prev, top, size, r.epoch].join('|')); if (gone(seq)) return; local = top === r.root && h === r.hash && all.length === size && items.every(x => all.includes(x.digest)); }
  const ok = sound(r) && local !== false && items.every(x => x.intact !== false), sum = items.reduce((a, x) => a + (Number(x.usd) || 0), 0), step = (h, k, i) => `<a class="x-mini x-flip" href="${blockHref(h)}" aria-label="${esc(t(k))}" title="${esc(t(k))}">${icon(i)}</a>`;
  const over = `<section class="x-card">${rows([['i.height', t('bl.height'), `<span>${n}</span>${open ? `<span class="x-steps">${n > 0 ? step(n - 1, 'bl.before', 'back') : ''}${r.next_ok != null ? step(n + 1, 'bl.after', 'next') : ''}</span>` : ''}`], ['i.check', t('d.state'), sealBadge(ok) + (ok ? `<span class="x-soft">${t(local ? 'here' : 'there')}</span>` : '')], ['i.sealed', t('bl.at'), fullTime(r.at)],
      r.n != null ? ['i.n', t('th.n'), n ? `${full ? `<button type="button" class="x-plain" data-act="tab" data-v="t">${count(r.n)}</button>` : count(r.n)} <span class="x-tag">${t('fill', { n: int(size) })}</span>${meter(size)}` : t('genesis')] : null, st.role === 'owner' && items.some(x => x.usd != null) ? ['i.sum', t('bl.sum'), ltr(esc(usd(sum)))] : null, r.depth != null ? ['i.depth', t('bl.depth'), int(Number(r.depth) + 1)] : null])}` +
    rows([['i.bhash', t('bl.hash'), `<span class="x-hash">${esc(r.hash)}</span>${copyBtn(r.hash)}`], n > 0 ? ['i.prev', t('bl.prev'), `<a class="x-hash" href="${open ? blockHref(n - 1) : '#/hash/' + esc(r.prev)}">${esc(r.prev)}</a>`] : null, r.root ? ['i.root', t('bl.root'), `<span class="x-hash">${esc(r.root)}</span>`] : null]) + '</section>';
  view.innerHTML = page(heading(`${t('th.block')} <span class="x-soft">${ltr('#' + n)}</span>`) + (r.items === null ? '' : `<div class="x-bar2">${tabs([['o', t('tab.over')], ['t', `${t(st.role === 'member' ? 'n.mine' : 'nav.tx')} <small>(${int(items.length)})</small>`]], t('blockN', { n }))}</div>`) + (ok ? '' : notice('bad', t('bl.bad.h', { n }), t('v.bad.p'))) +
    (r.items === null ? over + (st.role === 'visitor' ? tipLine('eye', `${t('bl.signin')} <a href="#/account">${t('signin')}</a>`) : '') : pane('o', over, true) + pane('t', `<section class="x-card">${items.length ? opsTable(items, { inBlock: true, self: st.role === 'member' ? st.code : '' }) : empty(t(st.role === 'member' ? 'bl.nomine' : 'empty'))}</section>`)));
  if (tab === 't') openTab('t');
}

/* ce qu'un compte détient : les soldes en monnaie courante réunis en une ligne, chaque crypto avec son logo officiel ; les cryptos sans cours fixe au cours public du moment */
async function held(list) {
  const out = []; let cash = 0, any = false, archived = false;
  await Promise.all((list || []).map(async x => {
    const a = String(x.asset), coin = /^(USDT|USDC|BTC|ETH|BNB|SOL|XRP|LTC)$/.test(a);
    if (x.usd == null && x.amount == null) { archived = true; return; }
    if (!coin) { cash += Number(x.usd); any = true; return; }
    let v = Number(x.usd), e = false; if (x.usd == null) { try { v = Number(x.amount) * await quote(a, 0); e = true; } catch (z) { v = NaN; } }
    if (Number.isFinite(v)) out.push({ name: a, coin: true, logo: `<img class="x-coin" src="/assets/crypto/tokens/${a}.svg" alt="" width="22" height="22">`, usd: v, est: e });
  }));
  if (any) out.push({ name: t('ac.cash'), logo: icon('dollar'), usd: cash });
  out.sort((a, b) => b.usd - a.usd); return { list: out, total: out.reduce((s, x) => s + x.usd, 0), est: out.some(x => x.est), archived };
}
function paintAccounts() {
  const by = { usd: a => a.total, n: a => Number(a.n), last: a => Number(a.last) || 0 }[S.sort], list = [...S.accounts].sort((a, b) => by(b) - by(a) || Number(b.n) - Number(a.n) || (a.code < b.code ? -1 : 1)), all = Math.max(1e-9, list.reduce((n, a) => n + a.total, 0)), from = S.page * PER;
  $('#feed').innerHTML = table('acc', [['c-rk', t('th.rank')], ['c-id', t('th.account')], ['c-va', t('th.hold')], ['c-sh', t('th.share')], ['c-n', t('th.n')], ['c-ag', t('th.last')]], list.slice(from, from + PER).map((a, i) => `<tr role="row">${td('c-rk', int(from + i + 1))}${td('c-id', `<span class="x-id">${party({ code: a.code })}${a.code === S.st.code ? `<span class="x-tag">${t('you')}</span>` : ''}</span>`)}` +
    td('c-va', ltr((a.est ? '≈ ' : '') + esc(usd(a.total)))) + td('c-sh', ltr(esc(pct(a.total / all)))) + td('c-n', `<span class="wide">${int(a.n)}</span><span class="narrow">${count(a.n)}</span>`) + td('c-ag', timeTag(a.last)) + '</tr>'));
  paintPager();
}

/* ---------- navigation ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, ''), q = h.indexOf('?'), path = q < 0 ? h : h.slice(0, q), i = path.indexOf('/');
  let arg = i < 0 ? '' : path.slice(i + 1);
  try { arg = decodeURIComponent(arg); } catch (e) { /* lien abîmé : « introuvable » */ }
  return { page: (i < 0 ? path : path.slice(0, i)) || 'home', arg, q: new URLSearchParams(q < 0 ? '' : h.slice(q + 1)) };
}
let first = true, byLink = false;
async function render(old) {
  const seq = ++S.seq, r = route(), key = Object.hasOwn(VIEWS, r.page) ? r.page : 'home';
  clearInterval(S.timer); D.hide(); menu(false); drops();
  S.restore = old === 'back' ? S.keep.get(location.hash) || null : null;
  S.items = []; S.next = null; S.total = null; S.page = 0; S.feed = {}; S.pager = null; S.tab = ''; S.blocks = []; S.blocksNext = null; S.seen = new Set(); S.args = {};
  document.body.dataset.page = key;
  const tab = { tx: 'transactions', block: 'blocks', hash: 'blocks', address: 'accounts' }[key] || key;
  $$('.x-head [data-page], .x-foot [data-page]').forEach(a => a.dataset.page === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $$('[data-tabs]').forEach(b => b.classList.toggle('on', b.dataset.tabs.split(' ').includes(tab)));
  view.classList.add('busy');
  try { await VIEWS[key](seq, r); }
  catch (e) {
    if (/TypeError|ReferenceError/.test(e && e.name) && !/fetch|network|load failed/i.test(e.message)) console.error(e);   /* une faute du code ne se cache pas derrière « le serveur ne répond pas » */
    if (!gone(seq)) view.innerHTML = signInNeeded(e) ? gate() : errorHtml();
  }
  if (gone(seq)) return;
  if (S.restore && S.restore.tab) openTab(S.restore.tab);
  view.classList.remove('busy'); phoneCode();
  const h = $('#view h1'), name = h ? [...h.childNodes].filter(n => !(n.matches && n.matches('.x-tag'))).map(n => n.textContent).join('').trim() : '';
  document.title = key === 'home' || !name ? t('title') : name + ' | Tartaros';
  topFacts(); runCounters(); fillPrices();
  if (!first) {
    window.scrollTo(0, S.restore ? S.restore.y : 0);
    const f = S.refocus && $(`[data-f="${S.refocus}"]`); if (f) f.focus({ preventScroll: true }); else if (!view.contains(document.activeElement) || document.activeElement === document.body) view.focus({ preventScroll: true });
  }
  S.refocus = ''; first = false;
}
/* une connexion est annoncée deux fois (par le formulaire et par la bibliothèque) : un seul affichage, sinon une saisie en cours serait effacée */
let renderTimer = 0;
function schedule() { clearTimeout(renderTimer); renderTimer = setTimeout(render, 0); }
function go(to) { byLink = true; location.hash = to; }
try { history.scrollRestoration = 'manual'; } catch (e) { /* rien */ }
window.addEventListener('hashchange', e => {
  const was = (e.oldURL.match(/#.*$/) || [''])[0]; S.keep.set(was, { y: window.scrollY, items: S.items, next: S.next, total: S.total, page: S.page, tab: S.tab, blocks: S.blocks }); if (S.blocks.length) S.keep.get(was).next = S.blocksNext;
  if (S.keep.size > 40) S.keep.delete(S.keep.keys().next().value);
  const b = !byLink; byLink = false; render(b ? 'back' : '');
});

/* ---------- recherche ---------- */
function parseQuery(s) {
  s = String(s || '').trim();
  const m = s.match(/#\/(?:tx|receipt|hash|block|address)\/([^?#\s]+)/i);
  if (m) { try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; } }
  s = s.replace(/[\s\u200B\u200E\u200F]+/g, '');
  return /^[0-9a-f]{64}$/i.test(s) ? s.toLowerCase() : s;
}
const kindOf = raw => { const s = parseQuery(raw); return !s ? '' : /#\//.test(raw) ? 'k.link' : /^[0-9a-f]{64}$/.test(s) ? 'k.hash' : /^\d{1,9}$/.test(s) ? 'k.block' : /^[a-z]{3}-[a-z0-9]{4,8}$/i.test(s) ? 'k.account' : /^[a-z]{3,4}\d{8,12}$/i.test(s) ? 'k.ref' : ''; };
async function find(form) {
  const q = parseQuery(form.q.value), want = form.what ? form.what.value : '', note = form.nextElementSibling && form.nextElementSibling.matches('.x-note') ? form.nextElementSibling : null, btn = form.querySelector('button'), tell = m => { if (note) note.textContent = m; else if (m) say(m); };
  if (!q) { form.q.focus(); return; }
  btn.disabled = true; tell('');
  try {
    const r = await rpc('explorer_find', { p_q: q }), kind = r.type === 'block_hash' ? 'block' : r.type;
    const to = want && want !== kind ? '' : r.type === 'tx' ? txHref(r.key) : r.type === 'block' ? blockHref(r.key) : r.type === 'block_hash' ? '#/hash/' + encodeURIComponent(r.key) : r.type === 'account' ? accHref(r.key) : '';
    if (to) { form.q.value = ''; form.q.blur(); $('.x-kind', form).textContent = ''; if (to === location.hash) render(); else go(to); }
    else { const st = await status().catch(() => null); tell(t(!want && st && st.role === 'visitor' && !/^[0-9a-f]{64}$|^\d+$/.test(q) ? 'q.noneRef' : 'q.none')); }
  } catch (e) { tell(t('err.net')); }
  btn.disabled = false;
}

/* ---------- gestes ---------- */
let sayTimer = 0;
function say(m) { const el = $('#say'); el.textContent = m; clearTimeout(sayTimer); sayTimer = setTimeout(() => { el.textContent = ''; }, 2600); }
async function copy(v) { try { await navigator.clipboard.writeText(v); say(t('copied')); return true; } catch (e) { say(t('copyfail')); return false; } }
function loadQr() {
  if (typeof window.qrcode === 'function') return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/js/vendor/qrcode.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
async function qrSvg(v) { await loadQr(); const q = window.qrcode(0, 'M'); q.addData(v); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
function menu(open) { const m = $('#menu'), b = $('#burger'); m.classList.toggle('open', open); b.setAttribute('aria-expanded', String(!!open)); b.innerHTML = icon(open ? 'x' : 'menu'); }
/* menus déroulants de l'ordinateur : la souris les ouvre par le style, le clic et le clavier par ici */
function drops(keep) { $$('.x-drop').forEach(d => { const on = d === keep; d.classList.toggle('open', on); d.firstElementChild.setAttribute('aria-expanded', String(on)); }); }
async function setPublic(id, on) { try { await rpc('explorer_public_set', id === 'pub' ? { p_on: on } : { p_amounts: on }); forget(); render(); } catch (e) { say(t('err.generic')); } }
const press = b => $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
const ACT = {
  skip(b, e) { e.preventDefault(); view.focus(); },
  menu() { menu(!$('#menu').classList.contains('open')); },
  drop(b) { const d = b.parentNode; drops(d.classList.contains('open') ? null : d); },
  top() { window.scrollTo({ top: 0, behavior: D.still() ? 'auto' : 'smooth' }); },
  theme() { const next = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = next; try { localStorage.setItem('amvora-explorer-theme', next); } catch (e) { /* rien */ } chrome(); },
  tab(b) { openTab(b.dataset.v); },
  async copy(b) { if (await copy(b.dataset.v) && b.matches('.x-copy')) { b.innerHTML = icon('check'); setTimeout(() => { b.innerHTML = icon('copy'); }, 1400); } },
  async share(b) { try { await navigator.share({ title: b.dataset.k ? t(b.dataset.k) + ' · Amvora' : t('share.title'), url: b.dataset.v }); } catch (e) { if (e && e.name !== 'AbortError') copy(b.dataset.v); } },
  async qr(b) {
    const box = $('#qr'); if (!box) return;
    if (box.firstChild) { box.innerHTML = ''; b.setAttribute('aria-expanded', 'false'); return; }
    try { box.innerHTML = `<div class="x-qr">${await qrSvg(b.dataset.v)}</div>`; b.setAttribute('aria-expanded', 'true'); }
    catch (e) { say(t('err.generic')); }
  },
  retry() { forget(); render(); },
  async wlrevoke(b) { b.disabled = true; try { await rpc('wallet_link_revoke', { p_id: b.dataset.v }); render(); } catch (e) { b.disabled = false; say(t('err.generic')); } },
  async wlhide(b) {
    b.disabled = true;
    try { await rpc('wallet_hide', { p_tx: b.dataset.v, p_hidden: b.getAttribute('aria-pressed') !== 'true' }); const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.textContent = t(on ? 'wl.hidden' : 'wl.visible'); }
    catch (e) { say(t('err.generic')); }
    b.disabled = false;
  },
  async page(b) {
    const seq = S.seq, to = Number(b.dataset.v), at = [...b.parentNode.children].indexOf(b), foot = !!b.closest('footer'); b.disabled = true;
    for (let i = 0; i < 4 && S.pager.short(to); i++) if (!await S.pager.more(seq)) { if (!gone(seq)) paintPager(), b.disabled = false; return; }
    if (gone(seq)) return;
    S.page = to; S.pager.paint(); liveState(true);
    const next = $(foot ? '#pg2 .x-pager' : '#pg1 .x-pager'), same = next && next.children[at], el = same && !same.disabled ? same : next && $('button:not(:disabled)', next); if (el) el.focus({ preventScroll: true });
    if (foot || $('#list').getBoundingClientRect().top < 0) $('#list').scrollIntoView({ block: 'start' });
  },
  range(b) { S.refocus = ''; go(href('stats', { days: b.dataset.v === '30' ? '' : b.dataset.v })); },
  sort(b) { S.sort = b.dataset.v; S.page = 0; press(b); paintAccounts(); },
  twin(b) {
    const id = b.dataset.v, box = $('#' + id + '-t'), chart = $('#' + id), on = box.hidden, key = chart.nextElementSibling; D.hide();
    if (on) box.innerHTML = twins.get(id)(); box.hidden = !on; chart.hidden = on; if (key && key.matches('.x-key')) key.hidden = on;
    b.setAttribute('aria-pressed', String(on)); b.innerHTML = icon(on ? 'chart' : 'table'); const s = t(on ? 'as.chart' : 'as.table'); b.setAttribute('aria-label', s); b.title = s;
  },
  async signout() { try { await client().auth.signOut({ scope: 'local' }); } catch (e) { /* la session locale est retirée de toute façon */ } forget(); S.keep.clear(); S.accounts = null; schedule(); },
  switch(b) {
    const id = b.dataset.v; if (b.getAttribute('aria-checked') === 'true') return setPublic(id, false);
    $(`#${id}sure`).innerHTML = `<div class="x-sure"><p>${t(id + '.sure')}</p><div class="x-actions"><button type="button" class="x-btn" data-act="yes" data-v="${id}">${t(id + '.yes')}</button><button type="button" class="x-btn2" data-act="no" data-v="${id}">${t('no')}</button></div></div>`;
  },
  yes(b) { setPublic(b.dataset.v, true); },
  no(b) { $(`#${b.dataset.v}sure`).innerHTML = ''; },
  async check(b) {
    const out = $('#checked'); b.disabled = true; out.className = 'x-result'; out.textContent = t('loading');
    try {
      const r = await rpc('amvora_verify'); out.className = 'x-result ' + (r.ok ? 'ok' : 'bad');
      out.innerHTML = icon(r.ok ? 'check' : 'x') + `<span>${r.ok ? t('check.ok', { blocks: int(r.blocks), entries: int(r.entries) }) : t('check.bad', { b: esc(r.bad_block ?? '-'), a: esc((r.altered || []).join(', ') || '-') })}</span>`;
    } catch (e) { out.className = 'x-result bad'; out.textContent = t('err.generic'); }
    b.disabled = false;
  }
};
const near = (e, s) => e.target.closest ? e.target.closest(s) : null;
document.addEventListener('click', e => {
  const head = near(e, '.x-head'), drop = near(e, '.x-drop');                                          /* lu avant l'action : elle peut redessiner l'icône touchée */
  const a = near(e, 'a[href^="#/"]'); if (a) { byLink = a.getAttribute('href') !== (location.hash || '#/'); if (a.dataset.f) S.refocus = a.dataset.f; if (!byLink) menu(false); if (drop) drop.classList.add('shut'); }
  const b = near(e, '[data-act]'); if (b && b.tagName !== 'SELECT' && ACT[b.dataset.act]) ACT[b.dataset.act](b, e);
  const q = near(e, '[data-q]'); if (q) D.note(q, t(q.dataset.q));
  if (!drop || a) drops();
  if (!head && $('#menu').classList.contains('open')) menu(false);
});
document.addEventListener('change', e => {
  if (e.target.dataset.act === 'type') { S.refocus = 'type'; go(href('transactions', Object.assign({}, S.q, { type: e.target.value }))); }
  else if (e.target.matches('.x-lang')) { L = LANGS.includes(e.target.value) ? e.target.value : 'en'; try { localStorage.setItem('amvora-explorer-lang', L); } catch (x) { /* rien */ } chrome(); render(); }
});
document.addEventListener('input', e => { if (e.target.name === 'q') { const k = kindOf(e.target.value), out = $('.x-kind', e.target.form); if (out) out.textContent = k ? t(k) : ''; } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const d = $('.x-drop.open'); if (d) { drops(); d.firstElementChild.focus(); } else if ($('#menu').classList.contains('open')) { menu(false); $('#burger').focus(); } }
  const tab = near(e, '[role=tab]');
  if (tab && /^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) {
    const all = $$('[role=tab]', tab.parentNode), i = all.indexOf(tab), step = (e.key === 'ArrowRight' ? 1 : -1) * (root.dir === 'rtl' ? -1 : 1), to = all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + step + all.length) % all.length];
    e.preventDefault(); openTab(to.dataset.v); to.focus(); return;
  }
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const i = $$('input[name=q]').find(x => x.offsetParent && getComputedStyle(x).visibility !== 'hidden'); if (i) { e.preventDefault(); i.focus(); }
});
/* souris : un « ? » s'explique au survol, et le même compte s'éclaire partout dans la page */
const glow = code => $$('.x-who.hl').concat(code ? $$(`[data-who="${CSS.escape(code)}"]`) : []).forEach(x => x.classList.toggle('hl', x.dataset.who === code));
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const q = near(e, '[data-q]'), w = near(e, '[data-who]'); if (q) D.note(q, t(q.dataset.q)); glow(w ? w.dataset.who : ''); });
document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && near(e, '[data-q]')) D.hide(); });
document.addEventListener('focusin', e => { const q = near(e, '[data-q]'); if (q && q.matches(':focus-visible')) D.note(q, t(q.dataset.q)); });
document.addEventListener('focusout', e => { if (near(e, '[data-q]')) D.hide(); });
$$('.x-drop').forEach(d => d.addEventListener('pointerleave', e => { d.classList.remove('shut'); if (e.pointerType === 'mouse' && d.classList.contains('open')) drops(); }));
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.matches('.x-find')) return find(f);
  if (f.id === 'wl') {
    const err = $('#err'), btn = f.querySelector('button[type=submit]'), on = n => f.elements[n].checked; err.textContent = '';
    btn.disabled = true;
    try { await rpc('wallet_link_create', { p_balance: true, p_ops: true, p_withdrawals: true, p_days: Number(f.elements.days.value) }); render(); }
    catch (e) { err.textContent = t(/too_many/.test(e.message) ? 'wl.many' : 'err.generic'); btn.disabled = false; }
    return;
  }
  const err = $('#err'), btn = f.querySelector('button[type=submit]');
  btn.disabled = true; if (err) err.textContent = '';
  try {
    if (f.id === 'login') {
      const { error } = await client().auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) { refused(f.email.value.trim(), error); if (err) err.textContent = t(/fetch|network/i.test(error.message) ? 'err.net' : 'err.login'); btn.disabled = false; return; }
    } else if (f.id === 'code') {
      const list = await client().auth.mfa.listFactors(), factor = ((list.data && list.data.totp) || []).find(x => x.status === 'verified');
      const res = factor ? await client().auth.mfa.challengeAndVerify({ factorId: factor.id, code: f.code.value.trim() }) : { error: true };
      if (res.error) { if (err) err.textContent = t('err.code'); btn.disabled = false; return; }
    }
    forget(); schedule();
  } catch (x) { if (err) err.textContent = t('err.net'); btn.disabled = false; }
});

/* ---------- habillage ---------- */
function navRole() { const a = $('#nav [data-page=accounts]'), m = S.st && S.st.role === 'member'; a.textContent = t(m ? 'nav.myaccount' : 'nav.accounts'); a.href = m ? accHref(S.st.code) : '#/accounts'; $('#accountText').textContent = t(S.uid ? 'mine' : 'signin'); $('#navVis').style.display = S.st && S.st.role === 'owner' ? '' : 'none'; }
function topFacts() {                                                                             /* la barre fine dit ce que le registre a de plus récent, seulement si le serveur l'a donné */
  $$('.x-topfind input').forEach(i => { i.placeholder = hint(); });
  const st = S.st || {}, a = (to, n) => `<a href="${to}">${int(n)}</a>`;
  $('#facts').innerHTML = (st.last ? `<span>${t('top.block', { n: a(blockHref(st.last.height), st.last.height) })}</span>` : '') + (st.pending != null ? `<span>${t('top.wait', { n: a(href('transactions', { state: 'PENDING' }), st.pending) })}</span>` : '');
}
function chrome() {
  root.lang = L; root.dir = L === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  $('#nav').setAttribute('aria-label', t('sections')); $('#burger').setAttribute('aria-label', t('menu'));
  $$('.x-lang').forEach(s => { s.setAttribute('aria-label', t('lang')); s.value = L; });
  $$('.x-topfind').forEach(b => { b.innerHTML = findForm(true); });
  const dark = root.dataset.theme === 'dark';
  $$('[data-act=theme]').forEach(b => { b.innerHTML = icon(dark ? 'sun' : 'moon'); b.setAttribute('aria-label', t('theme')); });
  topFacts(); navRole(); menu(false); D.setup(go, t('open'));
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = dark ? '#121B2B' : '#FFFFFF';
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshTimes(document); });

function start() {
  chrome();
  if (!window.supabase || !window.supabase.createClient || typeof SUPABASE_URL === 'undefined') { view.innerHTML = errorHtml(); return; }
  const open = () => {
    client().auth.onAuthStateChange((event, session) => {
      const uid = session && session.user ? session.user.id : null;
      if (event === 'INITIAL_SESSION') { S.uid = uid; navRole(); return; }
      if (uid !== S.uid) { S.uid = uid; forget(); S.keep.clear(); navRole(); schedule(); }
    });
    render();
  };
  if (AmvPhone.ok) open(); else client().auth.signOut({ scope: 'local' }).then(open, open);      /* une session restée ouverte sur une autre machine est fermée avant la première lecture */
}
start();
})();
