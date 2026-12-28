/* Tartaros — l’explorateur du réseau Amvora (/tartaros). Ouvert en 20.1.1.84, nommé par le propriétaire en 20.1.1.85, refait en 20.1.1.86 sur le modèle des
   grands explorateurs : chaque empreinte, chaque bloc et chaque compte est un lien, et les montants sont en dollars (jamais une autre monnaie ici).
   Rien n'est inventé : tout vient des fonctions explorer_* du serveur (et amvora_verify pour le propriétaire). Lecture seule : aucune écriture d'argent.
   La connexion reste dans cet onglet (sessionStorage) : ouvrir ce site ne reprend pas la session de l'application, qui a son propre verrou.
   Textes : text.js. Dessins : draw.js. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, view = $('#view'), TEXT = window.TARTAROS_TEXT, D = window.TartarosDraw;
const LANGS = ['en', 'fr', 'ar'];
let L = LANGS.includes(root.lang) ? root.lang : 'en';
/* en français, une espace insécable devant « : ; ! ? $ » : la ponctuation ne passe jamais seule à la ligne */
const t = (k, v) => { let s = (TEXT[k] || [k])[LANGS.indexOf(L)] || k; if (L === 'fr') s = s.replace(/ ([:;!?»$])/g, '\u00A0$1').replace(/« /g, '«\u00A0'); if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const P = { check: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12', clock: 'M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', dot: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', share: 'M12 3v12M8 7l4-4 4 4M5 13v7h14v-7', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 17v3h-3',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z',
  back: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6', to: 'M5 12h14M14 7l5 5-5 5', up: 'M12 19V5M7 10l5-5 5 5', down: 'M12 5v14M7 14l5 5 5-5', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4', menu: 'M4 7h16M4 12h16M4 17h16',
  table: 'M4 5h16v14H4zM4 10h16M10 10v9', chart: 'M5 20V11M12 20V4M19 20v-6', eye: 'M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', undo: 'M4 5v6h6M5 11a8 8 0 1 1-1 6',
  network: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12 4 7.5', outside: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', key: 'M8 16a4 4 0 1 1 3.9-5H21v4h-3v3h-3v-3h-3.1A4 4 0 0 1 8 16Z',
  't-send': 'M21 3 10 14M21 3l-7 18-4-7-7-4z', 't-withdraw': 'M12 15V4M7 9l5-5 5 5M4 15v5h16v-5', 't-deposit': 'M12 4v11M7 10l5 5 5-5M4 15v5h16v-5', 't-swap': 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  't-buy': 'M6 7h15l-2 8H8L6 3H3M9 20h.01M17 20h.01', 't-sell': 'M20 13l-7 7-9-9V4h7zM8 8h.01', 't-bill': 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', 't-topup': 'M8 3h8v18H8zM11 18h2', 't-service': 'M4 7h16v12H4zM9 7V4h6v3M4 12h16',
  't-transfer': 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4', 't-vault': 'M8 16a4 4 0 1 1 3.9-5H21v4h-3v3h-3v-3h-3.1A4 4 0 0 1 8 16Z', 't-bonus': 'M5 11h14v9H5zM3 7h18v4H3zM12 7v13M12 7c-2-5-7-3-4 0M12 7c2-5 7-3 4 0', 't-other': 'M5 12h.01M12 12h.01M19 12h.01' };
const icon = n => `<svg class="x-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P['t-other']}"/></svg>`;

/* ---------- serveur ---------- */
let db = null, waiting = 0;
const client = () => db || (db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: window.sessionStorage, storageKey: 'amvora-explorer' } }));
async function rpc(fn, args, quiet) {
  if (!quiet) { waiting++; root.classList.add('loading'); }
  try {
    const { data, error } = await client().rpc(fn, args || {});
    if (error) { const e = new Error(error.message || 'rpc'); e.code = error.code; throw e; }
    return data;
  } finally { if (!quiet && !--waiting) root.classList.remove('loading'); }
}
const signInNeeded = e => /sign_in|permission denied|forbidden/.test(e && e.message || '');
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } })();

const S = { st: null, uid: null, seq: 0, items: [], next: null, total: null, args: {}, timer: 0, seen: new Set(), blocks: [], blocksNext: null, chain: null, counts: new Map(), keep: new Map(), restore: null, refocus: '', sort: 'usd' };
async function status(force) { if (!S.st || force) { S.st = await rpc('explorer_status', {}, !!S.st); navRole(); } return S.st; }
const gone = seq => seq !== S.seq;
const canList = st => st.role !== 'visitor' || st.public_feed;
const canPay = st => st.role !== 'visitor' || st.public_amounts;
const canOpen = code => S.st && (S.st.role === 'owner' || code === S.st.code);

/* ---------- formats ---------- */
const locale = () => L === 'ar' ? 'ar-u-nu-latn' : L === 'fr' ? 'fr-FR' : 'en-GB';
const made = new Map();
const fmt = (kind, o) => { const k = L + kind + JSON.stringify(o); if (!made.has(k)) made.set(k, new Intl[kind](locale(), o)); return made.get(k); };
const int = n => fmt('NumberFormat', {}).format(Math.round(Number(n) || 0));
const pct = v => fmt('NumberFormat', { style: 'percent', maximumFractionDigits: Math.abs(v) < .1 ? 1 : 0 }).format(v);
function usd(n, big) {                                                                           /* toujours des dollars ; « big » : sans les centimes au-delà de 1 000, en millions au-delà du million */
  n = Number(n) || 0; const a = Math.abs(n), o = { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' };
  if (a > 0 && a < .01) return '< ' + usd(.01);
  Object.assign(o, big && a >= 1e6 ? { notation: 'compact', maximumFractionDigits: 2 } : big && a >= 1000 ? { maximumFractionDigits: 0 } : {});
  return fmt('NumberFormat', o).format(n).replace(/[\u200E\u200F\u061C]|US(?=\$)/g, '');
}
const tick = n => fmt('NumberFormat', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1 }).format(n).replace(/[\u200E\u200F\u061C]|US(?=\$)/g, '');
const small = n => fmt('NumberFormat', { notation: 'compact' }).format(n);
const when = ms => fmt('DateTimeFormat', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
const dateOf = ms => fmt('DateTimeFormat', { dateStyle: 'medium' }).format(new Date(ms));
function ago(ms) {
  const s = Math.round((ms - Date.now()) / 1000), a = Math.abs(s), f = fmt('RelativeTimeFormat', { numeric: 'auto', style: 'short' });
  return a < 60 ? f.format(Math.min(0, s), 'second') : a < 3600 ? f.format(Math.round(s / 60), 'minute') : a < 86400 ? f.format(Math.round(s / 3600), 'hour') : a < 2592000 ? f.format(Math.round(s / 86400), 'day') : dateOf(ms);
}
const timeTag = ms => ms ? `<time datetime="${new Date(Number(ms)).toISOString()}" data-at="${Number(ms)}" title="${esc(when(ms))}">${esc(ago(ms))}</time>` : '';
const noon = s => new Date(s + 'T12:00:00'), plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayShort = d => fmt('DateTimeFormat', { day: 'numeric', month: 'short' }).format(d), dayLong = d => fmt('DateTimeFormat', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
const group = h => (String(h).match(/.{1,8}/g) || []).join(' ');
const short = (h, n = 8) => esc(String(h || '').slice(0, n));
const ltr = s => `<bdi dir="ltr">${s}</bdi>`;
const badge = s => `<span class="x-st ${esc(s)}">${t('st.' + s)}</span>`;
const typeName = k => t(TEXT['ty.' + k] ? 'ty.' + k : 'ty.other');
const href = (page, q) => { const s = new URLSearchParams(Object.entries(q || {}).filter(([, v]) => v)).toString(); return '#/' + page + (s ? '?' + s : ''); };
const txHref = key => '#/tx/' + encodeURIComponent(key), accHref = code => '#/address/' + encodeURIComponent(code);
const proofUrl = digest => location.origin + '/tartaros/#/tx/' + digest;
const host = () => esc(location.host);
const tone = h => Number(h) % 2 ? 'b' : 'a', sound = b => b.block_ok && b.prev_ok && b.next_ok !== false;
const pair = (hash, h) => `<code class="x-pair ${tone(h)}">${short(hash)}</code>`;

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
const est = (asset, amount, at, sign) => `<bdi dir="ltr" class="x-usd est" data-px="${esc(asset)}|${Number(amount)}|${Number(at) || 0}|${sign || ''}">…</bdi>`;
function value(x, visible, signed) {
  const s = signed && x.dir ? (x.dir === 'in' ? '+' : '−') : '';
  if (x.usd != null) return `<bdi dir="ltr" class="x-usd${s === '+' ? ' in' : ''}">${s}${esc(usd(x.usd))}</bdi>`;
  if (x.asset && x.amount != null) return est(x.asset, x.amount, x.at, s);
  return visible ? `<span class="x-soft">${t('val.none')}</span>` : '';
}
const fee = x => x.fee != null ? ltr(esc(usd(x.fee))) : x.fee_asset ? est(x.fee_asset, x.fee_amount, x.at) : '';
function fillPrices(box = view) {
  $$('[data-px]', box).forEach(async el => {
    const [asset, amount, at, sign] = el.dataset.px.split('|'); el.removeAttribute('data-px');
    try { const p = await quote(asset, Number(at)); el.textContent = '≈ ' + sign + usd(Number(amount) * p); el.title = t(Number(at) ? 'val.est' : 'val.now'); }
    catch (e) { el.removeAttribute('dir'); el.className = 'x-soft'; el.textContent = t('val.none'); }
  });
}

/* ---------- compteurs qui montent jusqu'à la vraie valeur, et repartent de l'ancienne quand elle change ---------- */
const counter = (id, n, money) => `<b class="x-count" data-to="${Number(n) || 0}" data-id="${id}"${money ? ' data-usd' : ''}>${ltr(esc(money ? usd(n, true) : int(n)))}</b>`;
function runCounters(box = view) {
  $$('[data-to]', box).forEach(el => {
    const to = Number(el.dataset.to), money = 'usd' in el.dataset, id = S.uid + route().page + el.dataset.id, from = S.counts.get(id) ?? 0, out = el.firstElementChild, put = v => { out.textContent = money ? usd(v, true) : int(v); };
    S.counts.set(id, to); el.removeAttribute('data-to');
    if (from === to || D.still() || document.hidden) return put(to);
    const t0 = performance.now(), step = now => { if (!el.isConnected) return; const u = Math.min(1, (now - t0) / 950); put(u < 1 ? from + (to - from) * (1 - (1 - u) ** 4) : to); if (u < 1) requestAnimationFrame(step); };
    put(from); requestAnimationFrame(step);
  });
}

/* ---------- morceaux ---------- */
const findForm = (check, cls = '') => `<form class="x-find ${cls}" autocomplete="off" role="search"><span class="x-find-i">${icon('search')}</span><input name="q" aria-label="${esc(t('q.label'))}" placeholder="${esc(t('q.ph'))}" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="search"><span class="x-kind" aria-hidden="true"></span><button type="submit" class="x-btn">${t(check ? 'q.check' : 'q.go')}</button></form><p class="x-note" role="alert"></p>`;
const copyBtn = v => `<button type="button" class="x-copy" data-act="copy" data-v="${esc(v)}" aria-label="${esc(t('copy'))}" title="${esc(t('copy'))}">${icon('copy')}</button>`;
const empty = msg => `<p class="x-empty">${msg}</p>`;
const page = html => `<div class="x-wrap x-page">${html}</div>`;
const heading = (h, p, side) => `<div class="x-head"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${side || ''}</div>`;
const rows = list => `<dl class="x-dl">${list.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const seg = (act, now, list, label) => `<div class="x-seg" role="group" aria-label="${esc(label)}">${list.map(([v, name]) => `<button type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${String(v) === String(now)}">${name}</button>`).join('')}</div>`;
const panel = (title, body, o = {}) => `<section class="x-panel ${o.cls || ''}"><header><h2${o.id ? ` id="${o.id}-h"` : ''}>${title}</h2>${o.side || ''}</header>${o.note ? `<p class="x-cap">${o.note}</p>` : ''}${body}</section>`;
const plot = (id, title, o = {}) => panel(title, `<div class="x-plot ${o.size || ''}" id="${id}"></div>${o.after || ''}<div class="x-twin" id="${id}-t" hidden></div>`, { id, cls: o.cls, note: o.note,
  side: `<span class="x-side">${o.side || ''}<button type="button" class="x-mini" data-act="twin" data-v="${id}" aria-pressed="false" aria-label="${esc(t('as.table'))}" title="${esc(t('as.table'))}">${icon('table')}</button></span>` });
const verdict = (kind, h, p, more, digest) => `<section class="x-verdict ${kind}"><div class="x-stamp">${D.seal(digest, kind)}</div><div class="x-said"><h1>${h}</h1><p>${p}</p>${more || ''}</div></section>`;
const errorHtml = () => page(verdict('wait', t('err.h'), t('err.net'), `<div class="x-actions"><button type="button" class="x-btn2" data-act="retry">${t('retry')}</button></div>`));
const howList = () => `<ol class="x-how">${[1, 2, 3].map(i => `<li><h3>${t('how.' + i + '.h')}</h3><p>${t('how.' + i + '.p')}</p></li>`).join('')}</ol>`;
const table = (cls, head, body) => `<table class="x-table ${cls}" role="table"><thead role="rowgroup"><tr role="row">${head.map(h => { const [c, x] = Array.isArray(h) ? h : ['', h]; return `<th role="columnheader" scope="col"${c ? ` class="${c}"` : ''}>${x}</th>`; }).join('')}</tr></thead><tbody role="rowgroup">${body.join('')}</tbody></table>`;
const td = (cls, html) => `<td role="cell" class="${cls}">${html}</td>`;
const twin = (head, body) => table('plain', head.map(esc), body.map(r => `<tr role="row">${r.map((c, i) => td(i ? 'n' : '', ltr(esc(c)))).join('')}</tr>`));

function party(p, self) {
  if (!p) return '';
  if (!p.code) return `<span class="x-who ext">${icon(p.who === 'key' ? 'key' : p.who === 'outside' ? 'outside' : 'network')}<span>${t('who.' + (p.who || 'network'))}</span></span>`;
  const inner = D.mark(p.code) + ltr(esc(p.code));
  return p.code !== self && canOpen(p.code) ? `<a class="x-who" href="${accHref(p.code)}">${inner}</a>` : `<span class="x-who${p.code === self ? ' own' : ''}">${inner}</span>`;
}

/* ---------- opérations : chaque empreinte, chaque bloc et chaque compte est un lien ---------- */
const idOf = x => x.reference || x.digest || x.key;
const inBlock = x => x.block != null ? `<a class="x-bl" href="#/block/${Number(x.block)}">${t('blockN', { n: Number(x.block) })}</a>` : '';
function opsTable(items, o = {}) {
  const pay = canPay(S.st), who = items.some(x => x.from), fresh = o.fresh || new Set();
  if (o.compact) return table('ops compact', [['c-op', t('th.op')], ['c-ft', who ? `${t('th.from')}, ${t('th.to')}` : pay ? t('th.block') : ''], ['c-va', pay ? t('th.value') : t('th.block')]], items.map(x => `<tr role="row"${fresh.has(idOf(x)) ? ' class="x-new"' : ''}>` +
    td('c-op', `<a class="x-open" href="${txHref(x.key || x.digest)}"><span class="x-ty">${icon('t-' + x.type)}</span><span class="x-two"><b>${typeName(x.type)}</b>${timeTag(x.at)}</span></a>`) +
    td('c-ft', x.from ? `<span class="x-ft"><small>${t('th.from')}</small>${party(x.from, o.self)}</span><span class="x-ft"><small>${t('th.to')}</small>${party(x.to, o.self)}</span>` : pay ? inBlock(x) : '') +
    td('c-va', (pay ? value(x, true, S.st.role === 'member') : inBlock(x)) + (x.state === 'CONFIRMED' ? '' : badge(x.state))) + '</tr>'));
  return table('ops', [['c-op', t('th.op')], ['c-st', t('th.state')], ...(o.inBlock ? [] : [['c-bl', t('th.block')]]), ['c-ag', t('th.age')], ['c-ft', who ? `${t('th.from')} <span class="x-soft">/</span> ${t('th.to')}` : ''], ['c-va', pay ? t('th.value') : '']],
    items.map(x => `<tr role="row"${fresh.has(idOf(x)) ? ' class="x-new"' : ''}>` +
      td('c-op', `<a class="x-open" href="${txHref(x.key || x.digest)}"><span class="x-ty">${icon('t-' + x.type)}</span><span class="x-two"><span class="x-nm"><b>${typeName(x.type)}</b>${x.state === 'CONFIRMED' ? '' : badge(x.state)}</span>${x.digest ? `<code>${short(x.digest, 12)}…</code>` : `<span class="x-soft">${t('unsealed')}</span>`}</span></a>`) +
      td('c-st', badge(x.state)) + (o.inBlock ? '' : td('c-bl', inBlock(x))) + td('c-ag', timeTag(x.at)) +
      td('c-ft', x.from ? `${party(x.from, o.self)}<span class="x-arrow ${x.dir || ''}" title="${x.dir ? esc(t(x.dir)) : ''}">${o.self && x.dir ? t(x.dir) : icon('to')}</span>${party(x.to, o.self)}` : '') +
      td('c-va', pay ? value(x, true, !!o.self || S.st.role === 'member') + (x.fee == null && !x.fee_asset ? '' : `<small>${t('fee', { v: fee(x) })}</small>`) : '') + '</tr>'));
}
function liveState(on) { const el = $('#live'); if (!el) return; el.classList.toggle('off', !on); el.innerHTML = '<i></i>' + t(on ? 'live' : 'off'); }
const liveTag = () => `<span class="x-live" id="live"><i></i>${t('live')}</span>`;
const refreshTimes = box => $$('time[data-at]', box).forEach(el => { el.textContent = ago(Number(el.dataset.at)); });

async function loadFeed(seq, o = {}) {
  const box = $('#feed'); if (!box) return;
  const limit = o.limit || 20, args = Object.assign({ p_limit: limit }, S.args);
  if (o.more && S.next) Object.assign(args, { p_before: S.next.at, p_before_id: S.next.id });
  let r;
  try { r = o.first || await rpc('explorer_feed', args, o.poll); }
  catch (e) { if (gone(seq)) return; if (!o.poll && !o.more) throw e; if (o.more) say(t('err.net')); liveState(false); return; }
  if (gone(seq)) return;
  liveState(true);
  const before = S.seen, got = r.items || [];
  if (o.more) { S.items = S.items.concat(got.filter(x => !S.items.some(y => idOf(y) === idOf(x)))); S.next = r.next || null; }
  else if (o.poll && S.items.length > limit) { const ids = new Set(got.map(idOf)); S.items = got.concat(S.items.filter(x => !ids.has(idOf(x)))); }
  else { S.items = got; S.next = r.next || null; }
  if (r.total != null) S.total = Number(r.total);
  const fresh = new Set(o.poll && before.size ? S.items.map(idOf).filter(i => !before.has(i)) : []);
  S.seen = new Set(S.items.map(idOf));
  const n = $('#total'); if (n && S.total != null) n.textContent = t('count', { n: int(S.total) });
  const sig = JSON.stringify([L, !!S.next, S.items.map(x => [idOf(x), x.state, x.block, x.usd])]);
  if (box.dataset.sig === sig) return refreshTimes(box);
  box.dataset.sig = sig;
  box.innerHTML = (S.items.length ? opsTable(S.items, { compact: o.compact, self: o.self, fresh }) : empty(t(Object.keys(S.args).some(k => k !== 'p_code') ? 'empty.f' : 'empty'))) +
    (S.next && !o.compact ? `<div class="x-more"><button type="button" class="x-btn2" data-act="more">${t('more')}</button></div>` : '');
  S.feed = o; fillPrices(box);
}

/* ---------- la chaîne en relief : le dessin est décoratif, les liens et les textes sont de vrais éléments ---------- */
const toBlock = b => ({ height: Number(b.height), n: b.n ?? null, ok: !!b.block_ok, linked: !!b.prev_ok, tone: tone(b.height) });
function chainHtml(blocks, next, o = {}) {
  const cell = (b, i) => {
    const h = Number(b.height), to = o.href ? o.href(b) : '#/block/' + h, tag = to ? 'a' : 'div';
    return `<li${o.now === h ? ' class="now"' : ''}>${i ? `<span class="x-lk ${tone(h - 1)}${b.prev_ok === false ? ' cut' : ''}" title="${esc(t('th.hash'))}">${short(b.prev || blocks[i - 1].hash)}</span>` : ''}<${tag}${to ? ` href="${to}"` : ''}><b>${t('blockN', { n: h })}</b><span>${!h ? t('genesis') : b.n != null ? t('fill', { n: Number(b.n) }) : b.mine != null ? `${t('th.mine')} : ${Number(b.mine)}` : `<code>${short(b.hash)}</code>`}</span>${b.at ? timeTag(b.at) : '<span aria-hidden="true">&nbsp;</span>'}</${tag}></li>`;
  };
  const last = blocks[blocks.length - 1];
  return `<ol style="--k:${blocks.length + (next ? 1 : 0)}">${blocks.map(cell).join('')}${next ? `<li class="next"><span class="x-lk ${tone(last.height)}">${short(last.hash)}</span><a href="${href('transactions', { state: 'PENDING' })}"><b>${t('next.h')}</b><span>${next.n ? t('next.n', { n: int(next.n) }) : t('next.0')}</span><span aria-hidden="true">&nbsp;</span></a></li>` : ''}</ol>`;
}
const slots = () => innerWidth < 620 ? 2 : innerWidth < 860 ? 3 : innerWidth < 1100 ? 4 : 5;
function drawChain(blocks, next, o) {
  const box = $('#chain'); if (!box || !blocks.length) return;
  const sig = JSON.stringify([L, blocks.map(b => [b.height, b.n, b.mine, sound(b)]), next]), spec = Object.assign({ blocks: blocks.map(toBlock), next, rtl: L === 'ar' }, o && o.spec);
  if (box.dataset.sig === sig) return refreshTimes(box);
  box.dataset.sig = sig; const ol = $('ol', box); if (ol) ol.remove(); box.insertAdjacentHTML('beforeend', chainHtml(blocks, next, o));
  if (S.chain && box.contains($('canvas', box))) S.chain.update(spec); else S.chain = D.chain(box, spec);
}

/* ---------- blocs ---------- */
const meter = n => `<span class="x-meter" aria-hidden="true"><i style="width:${Math.min(100, Number(n) * 2)}%"></i></span>`;
const blocksShort = list => `<ul class="x-blist">${list.map(b => `<li><a class="x-open" href="#/block/${Number(b.height)}"><span class="x-ty">${icon('network')}</span><span class="x-two"><b>${t('blockN', { n: Number(b.height) })}</b>${timeTag(b.at)}</span></a>${pair(b.hash, b.height)}<span class="x-two end">${!Number(b.height) ? `<span>${t('genesis')}</span>` : b.n != null ? `<span>${t('fill', { n: Number(b.n) })}</span>${b.usd != null ? `<b>${ltr(esc(usd(b.usd, true)))}</b>` : ''}` : b.mine != null ? `<span>${t('th.mine')}</span><b>${int(b.mine)}</b>` : ''}</span></li>`).join('')}</ul>`;

/* ---------- séries pour les graphiques ---------- */
const canDrill = () => S.st.role !== 'visitor';
function series(st, k, w, account) {                                                              /* par jour, ou par semaine (lundi) quand un jour ferait moins de 6 points de large */
  const n = st.days.length, d0 = noon(st.from), week = n * 6.4 > w - 50 || n > 130, out = [];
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
  setPlot(id, 'cols', { fmt: f, axis: money ? tick : int, whole: !money, label: o.label, data: w => { const s = series(st, k, w, o.account); if (head && o.titles) head.textContent = t(o.titles[s.week ? 1 : 0]); return s; } },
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
const typesHtml = (st, account, top = 99) => st.types.length ? D.rank(st.types.slice(0, top).map(x => ({ name: typeName(x.type), icon: `<span class="x-ty">${icon('t-' + x.type)}</span>`, v: Number(x.n), usd: x.usd, href: canDrill() ? href('transactions', { type: x.type, account }) : '' })), x => `${Number(x.usd) ? `<small>${ltr(esc(usd(x.usd, true)))}</small>` : ''}<b>${int(x.v)}</b>`) : empty(t('s.none'));
const who = id => /^(network|outside|key)$/.test(id) ? t('who.' + id) : id;
function graph(st) {
  const m = new Map(), add = (id, l) => { const x = m.get(id) || { id, n: 0, usd: 0 }; x.n += Number(l.n); x.usd += Number(l.usd); m.set(id, x); };
  for (const l of st.flows || []) { add(l.from, l); if (l.to !== l.from) add(l.to, l); }
  return [...m.values()].map(x => Object.assign(x, { name: who(x.id), kind: x.id === who(x.id) ? (x.id === S.st.code ? 'me' : 'acc') : x.id, sub: usd(x.usd, true), href: x.id === who(x.id) && canOpen(x.id) ? accHref(x.id) : '' })).sort((a, b) => b.n - a.n);
}

/* ---------- accès : le même formulaire partout où une page demande de se connecter ---------- */
const loginForm = () => `<form class="x-form" id="login"><label>${t('acc.email')}<input type="email" name="email" autocomplete="username" required></label><label>${t('acc.pw')}<input type="password" name="password" autocomplete="current-password" required></label>` +
  `<p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('signin')}</button><p class="x-links"><a href="/#/signup">${t('acc.new')}</a><a href="/#/reset">${t('acc.forgot')}</a></p></form>`;
const codeForm = () => `<form class="x-form" id="code"><label>${t('acc.code')}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><p class="x-err" id="err" role="alert"></p><button type="submit" class="x-btn">${t('acc.code.go')}</button>` +
  `<p class="x-links"><button type="button" class="x-plain" data-act="signout">${t('acc.out')}</button></p></form>`;
const gate = h => { const code = S.st && S.st.needs_code; return page(`<div class="x-gate"><div><h1>${code ? t('acc.code.h') : h || t('lock.h')}</h1><p>${code ? t('acc.code.p') : t('lock.p')}</p>${code ? '' : `<p>${t('acc.lead')}</p>`}</div><div class="x-card">${code ? codeForm() : loginForm()}</div></div>`); };

/* ---------- démonstration : trois blocs, de vraies empreintes SHA-256 calculées ici ---------- */
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const demoHtml = () => `<section class="x-demo"><header><h2>${t('demo.h')}</h2><span class="x-tag">${t('demo.tag')}</span></header><p class="x-cap">${t('demo.p')}</p><ol id="demo">${[1, 2, 3].map(i => `<li><h3>${t('blockN', { n: i })}</h3><label>${t('demo.content')}<input value="${esc(t('demo.' + i))}" spellcheck="false"></label>` +
  `<dl><div><dt>${t('th.prev')}</dt><dd><code class="x-pair ${tone(i - 1)}" data-k="prev"></code></dd></div><div><dt>${t('demo.sealed')}</dt><dd><code class="x-pair ${tone(i)}" data-k="seal"></code></dd></div><div><dt>${t('demo.now')}</dt><dd><code class="x-pair" data-k="now"></code></dd></div></dl></li>`).join('')}</ol>` +
  `<div class="x-demo-foot"><p id="demoSay" role="status"></p><button type="button" class="x-btn2" data-act="demo" hidden>${icon('undo')}${t('demo.reset')}</button></div></section>`;
let sealed = [];
async function demoStart() { const li = $$('#demo li'); if (!li.length || !crypto.subtle) return; sealed = ['0'.repeat(64)]; for (let i = 1; i <= 3; i++) sealed.push(await sha(sealed[i - 1] + '|' + t('demo.' + i))); demoCheck(); }
async function demoCheck() {
  const li = $$('#demo li'), now = await Promise.all(li.map((e, i) => sha(sealed[i] + '|' + $('input', e).value))); let bad = 0;
  if (!li[0] || !li[0].isConnected) return;
  li.forEach((e, i) => {
    const ok = now[i] === sealed[i + 1]; if (!ok && !bad) bad = i + 1;
    e.classList.toggle('bad', !ok); $('[data-k=prev]', e).textContent = sealed[i].slice(0, 8); $('[data-k=seal]', e).textContent = sealed[i + 1].slice(0, 8);
    const c = $('[data-k=now]', e); c.textContent = now[i].slice(0, 8); c.className = 'x-pair ' + (ok ? tone(i + 1) : 'no');
  });
  const s = $('#demoSay'); s.className = bad ? 'bad' : 'ok'; s.innerHTML = icon(bad ? 'x' : 'check') + `<span>${t(bad ? 'demo.bad' : 'demo.ok', { n: bad })}</span>`; $('[data-act=demo]').hidden = !bad;
}

function poll(seq, fn, ms = 10000) { clearInterval(S.timer); S.timer = setInterval(() => { if (gone(seq)) return clearInterval(S.timer); if (!document.hidden) fn(); }, ms); }

/* ---------- écrans ---------- */
const VIEWS = {
  async home(seq) {
    const st = await status(true); if (gone(seq)) return;
    if (!canList(st)) return visitorHome(st);
    const [bl, feed, stats] = await Promise.all([rpc('explorer_blocks', { p_limit: 6 }), rpc('explorer_feed', { p_limit: 6 }), rpc('explorer_stats', { p_days: 14, p_tz: TZ })]); if (gone(seq)) return;
    S.args = {}; let blocks = bl.blocks || [], sums = stats;
    const member = st.role === 'member', next = st.pending != null ? { n: Number(st.pending) } : null, board = () => boardHtml(S.st, sums, S.total);
    S.total = feed.total ?? null;
    view.innerHTML = `<section class="x-hero"><div class="x-wrap"><h1>${t('home.h')}</h1><p>${t('home.p')}</p>${findForm(false)}<div class="x-chain" id="chain"></div></div></section>` +
      `<div class="x-wrap x-page over"><div class="x-board"><div id="nums">${board()}</div><div class="x-board-c"><header><h2 id="days-h">${t('home.days')}</h2>${stats.money ? seg('measure', S.measure ? 1 : 0, [[0, t('seg.ops')], [1, t('seg.vol')]], t('home.days')) : ''}</header><div class="x-plot low" id="days"></div></div></div>` +
      `<div class="x-cols2">${panel(t('home.blocks'), '<div id="last"></div>', { side: `<a href="#/blocks" aria-label="${esc(t('all.blocks'))}">${t('all')}</a>` })}${panel(t(member ? 'home.mytx' : 'home.tx'), '<div id="feed"></div>', { side: `<span class="x-side">${liveTag()}<a href="#/transactions" aria-label="${esc(t('all.tx'))}">${t('all')}</a></span>` })}</div>` +
      `<div class="x-cols2">${panel(t('s.c.types'), `<div id="types">${typesHtml(stats, '', 6)}</div>`)}${plot('hours', t('s.c.hours'), { after: heatKey() })}</div><div class="x-actions mid"><a class="x-btn2" href="#/stats">${icon('chart')}${t('all.stats')}</a></div></div>`;
    const paint = () => { drawChain(blocks.slice(0, slots()).reverse(), next); const box = $('#last'), sig = JSON.stringify(blocks.map(b => [b.height, b.n, b.mine])); if (box.dataset.sig === sig) refreshTimes(box); else { box.dataset.sig = sig; box.innerHTML = blocksShort(blocks); } };
    const days = () => daily('days', sums, S.measure && sums.money ? 1 : 0, { label: t(S.measure ? 'seg.vol' : 'seg.ops') });
    S.days = days; paint(); days(); hours('hours', stats);
    await loadFeed(seq, { first: feed, limit: 6, compact: true });
    let mark = JSON.stringify([st.operations, st.entries, st.pending, S.total]);
    poll(seq, async () => {
      loadFeed(seq, { limit: 6, compact: true, poll: true });
      try {
        const [s, b] = await Promise.all([rpc('explorer_status', {}, true), rpc('explorer_blocks', { p_limit: 6 }, true)]); if (gone(seq)) return;
        S.st = s; blocks = b.blocks || []; if (next) next.n = Number(s.pending); paint();
        const now = JSON.stringify([s.operations, s.entries, s.pending, S.total]);
        if (now !== mark) { mark = now; sums = await rpc('explorer_stats', { p_days: 14, p_tz: TZ }, true); if (gone(seq)) return; $('#nums').innerHTML = board(); runCounters($('#nums')); refreshTimes(view); $('#types').innerHTML = typesHtml(sums, '', 6); days(); hours('hours', sums); }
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
    const feed = S.restore && S.restore.items.length ? S.restore : await rpc('explorer_feed', Object.assign({ p_limit: 20 }, S.args)); if (gone(seq)) return;
    const without = k => href('transactions', Object.assign({}, q, k === 'day' ? { day: '', span: '' } : { [k]: '' })), pill = (k, name) => `<a class="x-pill" data-f="${k}" href="${without(k)}" aria-label="${esc(t('f.remove', { f: name }))}">${esc(name)}${icon('x')}</a>`;
    const pills = [q.day && pill('day', q.span ? t('f.week', { d: dayShort(noon(q.day)) }) : dayLong(noon(q.day))), q.account && pill('account', q.account)].filter(Boolean);
    view.innerHTML = page(heading(t('nav.tx'), t('tx.lead.' + st.role), `<div class="x-head-s">${liveTag()}<span id="total" class="x-soft"></span></div>`) +
      (visitor ? '' : `<div class="x-filters"><div class="x-chips" role="group" aria-label="${esc(t('th.state'))}">${['', 'PENDING', 'CONFIRMED', 'REJECTED', 'REFUNDED'].map(s => `<a data-f="state${s}" href="${href('transactions', Object.assign({}, q, { state: s }))}"${q.state === s ? ' aria-current="true"' : ''}>${t(s ? 'f.' + s : 'f.all')}</a>`).join('')}</div>` +
        `<select data-act="type" data-f="type" aria-label="${esc(t('f.type'))}"><option value="">${t('f.types')}</option>${Object.keys(TEXT).filter(k => k.startsWith('ty.')).map(k => `<option value="${k.slice(3)}"${q.type === k.slice(3) ? ' selected' : ''}>${t(k)}</option>`).join('')}</select>` +
        `${pills.join('')}${pills.length || q.state || q.type ? `<a class="x-clear" href="#/transactions">${t('f.clear')}</a>` : ''}</div>`) + `<div class="x-panel flush" id="feed"></div>`);
    S.q = q; S.total = null;
    await loadFeed(seq, { first: feed, self: q.account.toUpperCase() });
    poll(seq, () => loadFeed(seq, { poll: true, self: q.account.toUpperCase() }));
    if (S.restore) loadFeed(seq, { poll: true, self: q.account.toUpperCase() });
  },

  async tx(seq, r) {
    const key = r.arg, [x, st] = await Promise.all([rpc('explorer_tx', { p_key: key }), status()]); if (gone(seq)) return;
    if (!x.found) {
      const ref = st.role === 'visitor' && !/^[0-9a-f]{64}$/i.test(key);
      view.innerHTML = page(verdict('bad', t('v.none.h'), t('v.none.p')) + `<p class="x-cap">${ref ? t('q.noneRef') : t('addr', { host: host() })}</p>` + findForm(true)); return;
    }
    const hist = x.history || [], last = hist[hist.length - 1], n = last ? Number(last.height) : 0, open = canList(st);
    const [local, near] = await Promise.all([x.check ? recompute(x.check) : null, last && open ? rpc('explorer_blocks', { p_before: n + 2, p_limit: 3 }).then(b => b.blocks.reverse()).catch(() => null) : null]); if (gone(seq)) return;
    const broken = hist.some(e => !e.intact || !sound(e)) || !!(local && !(local.tx && local.block)), pv = x.private, val = x.value ? Object.assign({ at: x.at }, x.value) : null;
    const say = broken ? ['bad', 'v.bad.h', 'v.bad.p'] : x.sealed ? ['ok', 'v.ok.h', x.state === 'REFUNDED' ? 'v.refunded.p' : 'v.ok.p'] : x.state === 'REJECTED' ? ['bad', 'v.refused.h', 'v.refused.p'] : x.state === 'PENDING' ? ['wait', 'v.wait.h', 'v.wait.p'] : ['wait', 'v.sealing.h', 'v.sealing.p'];
    const url = last && x.sealed ? proofUrl(last.digest) : '';
    let html = verdict(say[0], t(say[1]), t(say[2]), (val ? `<p class="x-big">${value(val, true)}</p>` : '') + (pv && pv.from ? `<p class="x-path">${party(pv.from)}${icon('to')}${party(pv.to)}</p>` : '') + (url ? `<div class="x-actions"><button type="button" class="x-btn on" data-act="copy" data-v="${esc(url)}">${icon('link')}${t('copylink')}</button>` +
      (navigator.share ? `<button type="button" class="x-btn2 on" data-act="share" data-v="${esc(url)}">${icon('share')}${t('share')}</button>` : '') + `<button type="button" class="x-btn2 on" data-act="qr" data-v="${esc(url)}" aria-expanded="false">${icon('qr')}${t('qr')}</button></div><div id="qr"></div>` : ''), last ? last.digest : '');
    if (last && x.sealed && !broken) html += `<p class="x-cap">${t('seal.p')}</p>`;
    const fees = val && (Number(val.fee) > 0 || val.fee_asset);
    html += panel(t('d.h'), rows([[t('d.type'), `<span class="x-who">${icon('t-' + x.type)}<span>${typeName(x.type)}</span></span>`], last ? [t('d.hash'), `<code class="x-hash">${group(esc(last.digest))}</code>${copyBtn(last.digest)}`] : null, [t('d.state'), badge(x.state)],
      last ? [t('d.block'), `<a href="${open ? '#/block/' + n : '#/hash/' + esc(last.hash)}">${t('blockN', { n })}</a>${x.depth != null ? ` <span class="x-tag">${Number(x.depth) ? t('depth.n', { n: Number(x.depth) }) : t('depth.0')}</span>` : ''}`] : [t('d.block'), `<span class="x-soft">${t('unsealed')}</span>`],
      x.check ? [t('d.pos'), t('d.posn', { i: int(x.check.idx), n: int(x.check.n) })] : null, [t('d.date'), `${timeTag(x.at)} <span class="x-soft">(${esc(when(x.at))})</span>`],
      pv && pv.from ? [t('d.from'), party(pv.from)] : null, pv && pv.to ? [t('d.to'), party(pv.to)] : null, val ? [t('d.value'), value(val, true)] : null, fees ? [t('d.fee'), fee(val)] : null,
      pv && pv.reference ? [t('d.ref'), ltr(esc(pv.reference)) + copyBtn(pv.reference)] : null]) +
      (pv ? (st.role === 'owner' && x.sealed ? `<p class="x-hint">${icon('eye')}<span>${t(st.public_amounts ? 'tx.vis1' : 'tx.vis0')} <a href="#/account">${t('tx.vis')}</a></span></p>` : '') : `<p class="x-hint">${icon('eye')}<span>${t(val ? 'tx.privacc' : 'tx.private')}</span></p>`));
    if (last) {
      html += panel(t('around.h'), '<div class="x-chain in" id="chain"></div>', { note: t('around.p') }) + panel(t('proof.h'), proofHtml(last, local, open));
      if (hist.length > 1) html += panel(t('history.h'), `<ul class="x-hist">${hist.map(e => `<li>${badge(e.state)}<a href="${open ? '#/block/' + Number(e.height) : '#/hash/' + esc(e.hash)}">${t('blockN', { n: Number(e.height) })}</a>${timeTag(e.at)}</li>`).join('')}</ul>`);
      if (!broken) html += panel(t('means.h'), `<p class="x-text">${t('means.p')}</p>`);
    }
    view.innerHTML = page(html);
    if (last) {
      const stub = near || [n > 0 ? { height: n - 1, hash: last.prev, block_ok: true, prev_ok: true } : null, last, last.next_ok != null ? { height: n + 1, prev: last.hash, hash: '', block_ok: true, prev_ok: last.next_ok } : null].filter(Boolean);
      drawChain(stub, null, { now: n, href: near ? null : b => b.hash ? '#/hash/' + esc(b.hash) : '', spec: { flat: true } });
      if (x.check && S.chain) { const b = stub.map(toBlock), m = b.find(y => y.height === n); if (m) m.spot = Number(x.check.idx); S.chain.update({ blocks: b, next: null, rtl: L === 'ar', flat: true }); }
    }
    if (!x.sealed && x.state !== 'REJECTED') poll(seq, async () => { const y = await rpc('explorer_tx', { p_key: key }, true).catch(() => null); if (!gone(seq) && y && (y.sealed || y.state !== x.state)) render(); });
  },

  async blocks(seq) {
    const st = await status(true); if (gone(seq)) return;
    if (!canList(st)) { view.innerHTML = gate(); return; }
    const r = await rpc('explorer_blocks', { p_limit: 25 }); if (gone(seq)) return;
    S.blocks = r.blocks || []; S.blocksNext = r.next;
    const num = S.blocks.some(b => b.n != null);
    view.innerHTML = page(heading(t('nav.blocks'), t('blocks.p')) + (num && S.blocks.length > 2 ? plot('perblock', t('blocks.c'), { size: 'low' }) : '') + '<div class="x-panel flush" id="blocks"></div>');
    paintBlocks();
    if (num && S.blocks.length > 2) { const list = [...S.blocks].reverse(); setPlot('perblock', 'cols', { whole: true, fmt: int, axis: int, gap: 34, label: t('blocks.c'), data: list.map(b => ({ v: Number(b.n), short: String(Number(b.height)), name: t('blockN', { n: Number(b.height) }), sub: b.usd != null ? usd(b.usd, true) : '', href: '#/block/' + Number(b.height) })) },
      () => twin([t('th.block'), t('th.n')], S.blocks.map(b => [t('blockN', { n: Number(b.height) }), int(b.n)]))); }
  },
  block(seq, r) { return blockView(seq, { p_height: Number(r.arg) }, /^\d{1,9}$/.test(r.arg)); },
  hash(seq, r) { return blockView(seq, { p_hash: r.arg }, /^[0-9a-f]{64}$/i.test(r.arg)); },

  async accounts(seq) {
    const st = await status(true); if (gone(seq)) return;
    if (st.role === 'member') { location.replace(accHref(st.code)); return; }
    if (st.role !== 'owner') { view.innerHTML = gate(); return; }
    const r = await rpc('explorer_accounts'), list = await Promise.all((r.accounts || []).map(async a => Object.assign(a, await held(a.holdings)))); if (gone(seq)) return;
    S.accounts = list; const sum = list.reduce((a, x) => a + x.total, 0);
    view.innerHTML = page(heading(t('nav.accounts'), t('ac.p')) + `<dl class="x-tiles"><div><dt>${t('nav.accounts')}</dt><dd>${counter('n', list.length)}</dd></div><div><dt>${t('ac.active')}</dt><dd>${counter('a', list.filter(a => Number(a.n)).length)}</dd></div><div><dt>${t('ac.total')}</dt><dd>${counter('t', sum, true)}</dd></div></dl>` +
      `<div class="x-filters">${seg('sort', S.sort, [['usd', t('ac.sort.usd')], ['n', t('ac.sort.n')], ['last', t('ac.sort.last')]], t('nav.accounts'))}</div><div class="x-panel flush" id="accounts"></div>`);
    paintAccounts();
  },

  async address(seq, r) {
    const st = await status(); if (gone(seq)) return;
    if (st.role === 'visitor') { view.innerHTML = gate(); return; }
    const code = r.arg.toUpperCase(), a = await rpc('explorer_account', { p_code: code }); if (gone(seq)) return;
    if (!a.found) { view.innerHTML = page(verdict('bad', t('ac.none.h'), t('ac.none.p')) + findForm(true)); return; }
    S.args = { p_code: a.code };
    const [h, stats, feed] = await Promise.all([held(a.holdings), rpc('explorer_stats', { p_days: 90, p_tz: TZ, p_code: a.code }), rpc('explorer_feed', { p_limit: 20, p_code: a.code })]); if (gone(seq)) return;
    const mates = graph(stats).filter(x => x.id !== a.code).slice(0, 8);
    view.innerHTML = page(`<div class="x-id-head">${D.mark(a.code)}<div><h1>${ltr(esc(a.code))}${copyBtn(a.code)}</h1><p>${a.mine ? `<span class="x-tag">${t('you')}</span> ` : ''}${t('ac.since', { d: esc(dateOf(a.since)) })}</p></div></div>` +
      `<dl class="x-tiles"><div><dt>${t('ac.hold')}</dt><dd>${counter('h' + a.code, h.total, true)}</dd></div><div><dt>${t('n.ops')}</dt><dd>${counter('o' + a.code, a.n)}</dd>${a.first ? `<p>${t('ac.first', { d: esc(dateOf(a.first)) })}</p>` : ''}</div><div><dt>${t('ac.in')}</dt><dd>${counter('i' + a.code, a.in_usd, true)}</dd><p>${t('count', { n: int(a.in_n) })}</p></div><div><dt>${t('ac.out')}</dt><dd>${counter('u' + a.code, a.out_usd, true)}</dd><p>${t('count', { n: int(a.out_n) })}</p></div></dl>` +
      `<div class="x-cols2"><div class="x-stack">${panel(t('ac.hold'), h.list.length ? D.rank(h.list.map(x => ({ name: x.name, icon: x.logo, v: x.usd, est: x.est })), x => `<b>${ltr((x.est ? '≈ ' : '') + esc(usd(x.v)))}</b>`) + (h.archived ? `<p class="x-cap">${t('ac.arch')}</p>` : '') : empty(t('ac.empty')) + (h.archived ? `<p class="x-cap">${t('ac.arch')}</p>` : ''))}${plot('acts', t('ac.act'), { size: 'low' })}</div>${panel(t('ac.with'), mates.length ? D.rank(mates.map(x => ({ name: x.name, icon: x.kind === 'acc' || x.kind === 'me' ? D.mark(x.id) : `<span class="x-ty">${icon(x.id)}</span>`, v: x.n, usd: x.usd, href: x.href })), x => `<small>${ltr(esc(usd(x.usd, true)))}</small><b>${int(x.v)}</b>`) : empty(t('s.none')))}</div>` +
      panel(t('ac.ops'), '<div id="feed"></div>', { cls: 'flush', side: `<span class="x-side">${liveTag()}</span>` }));
    daily('acts', stats, 0, { label: t('n.ops'), titles: ['ac.act', 's.c.opsw'], account: a.code });
    await loadFeed(seq, { first: feed, self: a.code });
    poll(seq, () => loadFeed(seq, { poll: true, self: a.code }));
  },

  async stats(seq, r) {
    const st = await status(true); if (gone(seq)) return;
    if (!canList(st)) { view.innerHTML = gate(); return; }
    const days = ['7', '30', '90', '0'].includes(r.q.get('days')) ? Number(r.q.get('days')) : 30, x = await rpc('explorer_stats', { p_days: days || null, p_tz: TZ }); if (gone(seq)) return;
    const pay = x.money, counted = pay ? x.sizes.reduce((a, b) => a + Number(b), 0) : 0, avg = counted ? Number(x.total.usd) / counted : 0, trend = (now, was) => !x.prev ? '' : Number(was) ? `<p class="x-trend">${icon(now >= was ? 'up' : 'down')}<b>${esc(pct((now - was) / was))}</b> ${t('s.prev')}</p>` : `<p class="x-trend">${t('s.new')}</p>`;
    const ops = x.days.map(d => Number(d[0])), vol = x.days.map(d => Number(d[1]) || 0), nodes = graph(x), people = nodes.filter(n => n.kind === 'acc' || n.kind === 'me').slice(0, 8);
    const size = i => { const e = [10, 50, 100, 500, 1000, 10000], m = v => usd(v, true).replace(/[.,]00(?=\D*$)/, ''); return i === 0 ? t('size.0', { a: m(10) }) : i === 6 ? t('size.6', { a: m(10000) }) : t('size.n', { a: m(e[i - 1]), b: m(e[i]) }); };
    const order = ['CONFIRMED', 'PENDING', 'REFUNDED', 'REJECTED'].filter(s => x.states[s]), total = Number(x.total.n);
    view.innerHTML = page(heading(t(st.role === 'member' ? 's.h.member' : 's.h.owner'), pay ? t('s.p') + (Number(x.unpriced) ? ' ' + t('s.unpriced', { n: int(x.unpriced) }) : '') : '') +
      `<div class="x-filters">${seg('range', days, [[7, t('s.7')], [30, t('s.30')], [90, t('s.90')], [0, t('s.0')]], t('s.range'))}</div>` + (!total ? `<div class="x-panel">${empty(t('s.none'))}</div>` :
      `<dl class="x-tiles"><div><dt>${t('s.ops')}</dt><dd>${counter('ops', total)}</dd>${trend(total, x.prev && x.prev.n)}${D.spark(ops)}</div>${pay ? `<div><dt>${t('s.vol')}</dt><dd>${counter('vol', x.total.usd, true)}</dd>${trend(Number(x.total.usd), x.prev && Number(x.prev.usd))}${D.spark(vol)}</div><div><dt>${t('s.avg')}</dt><dd>${counter('avg', avg, true)}</dd></div>` +
        (x.max && x.max.key ? `<div><dt>${t('s.max')}</dt><dd>${counter('max', x.max.usd, true)}</dd><p><a href="${txHref(x.max.key)}">${typeName(x.max.type)}, ${esc(dayShort(noon(x.max.at)))}</a></p></div>` : '') : ''}</dl>` +
      (pay ? plot('vol', t('s.c.vol')) : '') + `<div class="x-cols2">${plot('ops', t('s.c.ops'))}${pay ? plot('cum', t('s.c.cum')) : plot('hours', t('s.c.hours'), { after: heatKey() })}</div>` +
      (nodes.length > 1 ? plot('net', t('s.c.net'), { size: 'tall', note: t('s.c.net.p'), after: `<p class="x-key dots"><span><i class="acc"></i>${t('nav.accounts')}</span>${nodes.some(n => n.kind === 'me') ? `<span><i class="me"></i>${t('you')}</span>` : ''}<span><i class="sys"></i>${t('s.sys')}</span></p>` }) : '') +
      `<div class="x-cols2">${panel(t('s.c.types'), typesHtml(x))}${pay ? plot('hours', t('s.c.hours'), { after: heatKey() }) : ''}</div>` +
      `<div class="x-cols2">${pay ? plot('sizes', t('s.c.sizes')) : ''}${panel(t('s.c.states'), `<div class="x-split" aria-hidden="true">${order.map(s => `<i class="${s}" style="flex-grow:${Number(x.states[s])}"></i>`).join('')}</div><ul class="x-legend">${order.map(s => `<li>${canDrill() ? `<a href="${href('transactions', { state: s })}">` : '<span>'}${badge(s)}<b>${int(x.states[s])}</b><small>${esc(pct(Number(x.states[s]) / total))}</small>${canDrill() ? '</a>' : '</span>'}</li>`).join('')}</ul>`)}</div>` +
      (people.length > 1 ? panel(t('s.c.top'), D.rank(people.map(n => ({ name: n.name, icon: D.mark(n.id), v: n.n, usd: n.usd, href: n.href })), n => `<small>${ltr(esc(usd(n.usd, true)))}</small><b>${int(n.v)}</b>`)) : '')));
    if (!total) return;
    if (pay) {
      daily('vol', x, 1, { label: t('s.vol'), titles: ['s.c.vol', 's.c.volw'] });
      const cum = () => { let a = 0; return series(x, 1, 1e6).map(d => Object.assign({}, d, { v: a += d.v })); }, money = v => usd(v, v >= 1000);
      setPlot('cum', 'area', { data: cum(), fmt: money, axis: tick, label: t('s.c.cum') }, () => twin([t('th.day'), t('s.c.cum')], cum().reverse().map(d => [d.name, money(d.v)])));
      const e = [10, 50, 100, 500, 1000, 10000], lab = L === 'ar' ? int : small, brief = i => '\u2066' + (i === 0 ? '<' + lab(10) : i === 6 ? '≥' + lab(10000) : lab(e[i - 1]) + '–' + lab(e[i])) + '\u2069';
      setPlot('sizes', 'cols', { whole: true, fmt: int, axis: int, gap: 40, label: t('s.c.sizes'), data: x.sizes.map((v, i) => ({ v: Number(v), short: brief(i), name: size(i) })) }, () => twin([t('th.size'), t('th.n')], x.sizes.map((v, i) => [size(i), int(v)])));
    }
    daily('ops', x, 0, { label: t('s.ops'), titles: ['s.c.ops', 's.c.opsw'] }); hours('hours', x);
    if (nodes.length > 1) setPlot('net', 'net', { nodes, links: x.flows, fmt: n => t('count', { n: int(n.n) }), label: t('s.c.net'), open: t('openacc') }, () => twin([t('th.from'), t('th.to'), t('th.n'), t('th.value')], x.flows.map(f => [who(f.from), who(f.to), int(f.n), usd(f.usd)])));
  },

  async verify(seq) {
    await status(); if (gone(seq)) return;
    view.innerHTML = `<section class="x-hero low"><div class="x-wrap"><h1>${t('hv.h')}</h1><p>${t('hv.p')}</p>${findForm(true)}<p class="x-addr">${t('addr', { host: `<b dir="ltr">${host()}</b>` })}</p></div></section>` + page(demoHtml() + howList());
    demoStart(); if (matchMedia('(pointer:fine)').matches) $('.x-hero input').focus();
  },

  async about(seq) {
    const st = await status().catch(() => ({})); if (gone(seq)) return;
    const see = [['v', st.public_amounts ? 'about.v1' : 'about.v0'], ['m', 'about.m'], ['o', 'about.o']];
    view.innerHTML = page(heading(t('about.h')) + howList() + demoHtml() + panel(t('about.who.h'), rows(see.map(([k, p]) => [t(`about.${k}.h`), t(p)]))) + `<div class="x-cols2">${panel(t('about.usd.h'), `<p class="x-text">${t('about.usd.p')}</p>`)}${panel(t('about.not.h'), `<p class="x-text">${t('about.not.p')}</p>`)}</div>`);
    demoStart();
  },

  async account(seq) {
    const [{ data }, st] = await Promise.all([client().auth.getSession(), status(true)]); if (gone(seq)) return;
    if (!data || !data.session || st.needs_code) { view.innerHTML = gate(t('signin')); return; }
    const owner = st.role === 'owner', sw = (id, on) => `<div class="x-switch"><div><h3 id="${id}h">${t(id + '.h')}</h3><p>${t(id + '.p')}</p></div><button type="button" role="switch" aria-checked="${!!on}" aria-labelledby="${id}h" data-act="switch" data-v="${id}"></button></div><div id="${id}sure"></div>`;
    view.innerHTML = page(heading(t('mine')) + `<div class="x-cols2">${panel(t(owner ? 'acc.owner' : 'acc.member'), `<div class="x-me">${D.mark(st.code)}<div><a href="${accHref(st.code)}">${ltr(esc(st.code))}</a><span class="x-soft">${ltr(esc(data.session.user && data.session.user.email || ''))}</span></div></div><div class="x-actions"><a class="x-btn2" href="${accHref(st.code)}">${t('nav.myaccount')}</a><button type="button" class="x-btn2" data-act="signout">${t('acc.out')}</button></div>`)}` +
      (owner ? panel(t('check.h'), `<p class="x-text">${t('check.p')}</p><div class="x-actions"><button type="button" class="x-btn" data-act="check">${t('check.go')}</button></div><p id="checked" class="x-result" role="status"></p>`) : '') + '</div>' + (owner ? panel(t('acc.see'), `<p class="x-text">${t('acc.see.p')}</p>` + sw('pub', st.public_feed) + sw('amt', st.public_amounts), { cls: 'see' }) : ''));
  }
};

function visitorHome(st) {
  view.innerHTML = `<section class="x-hero"><div class="x-wrap"><h1>${t('hv.h')}</h1><p>${t('hv.p')}</p>${findForm(true)}<div class="x-chain bare" id="chain" aria-hidden="true"></div></div></section>` +
    page(demoHtml() + `<div class="x-gate"><div><h2>${st.needs_code ? t('acc.code.h') : t('signin')}</h2><p>${t('lock.p')}</p><p>${st.needs_code ? t('acc.code.p') : t('acc.lead')}</p></div><div class="x-card">${st.needs_code ? codeForm() : loginForm()}</div></div>` + howList());
  /* décor : des blocs sans numéro ni compte, parce qu'un visiteur n'a pas à connaître l'activité */
  D.chain($('#chain'), { blocks: [...Array(slots() + 1)].map((_, i) => ({ height: i, wave: true, ok: true, linked: true, tone: tone(i) })), next: null, rtl: L === 'ar', bare: true });
  demoStart();
}
function boardHtml(st, x, total) {
  const v = st.role === 'visitor', cell = (k, body, p) => `<div><dt>${k}</dt><dd>${body}</dd>${p ? `<p>${p}</p>` : ''}</div>`, was = x.prev && Number(x.prev.usd), now = Number(x.total.usd);
  return `<dl class="x-nums">${st.last ? cell(t('n.block'), `<a href="#/block/${Number(st.last.height)}">${counter('b', st.last.height)}</a>`, timeTag(st.last.at)) : ''}${cell(t(v ? 'n.ops14' : st.role === 'member' ? 'n.mine' : 'n.ops'), `<a href="#/transactions">${counter('o', v ? x.total.n : st.operations ?? total ?? x.total.n)}</a>`, st.entries != null ? t('n.sealed', { n: int(st.entries) }) : '')}` +
    (v ? '' : cell(t('n.pending'), `<a href="${href('transactions', { state: 'PENDING' })}">${counter('p', st.pending)}</a>`)) + (x.money ? cell(t('n.vol'), `<a href="${href('stats')}">${counter('v', now, true)}</a>`, was ? `<span class="x-trend">${icon(now >= was ? 'up' : 'down')}<b>${esc(pct((now - was) / was))}</b> ${t('n.before')}</span>` : '') : '') + '</dl>';
}

/* ---------- preuve ----------
   Le propriétaire reçoit de quoi tout recalculer : la ligne de l'opération, les empreintes voisines et l'en-tête du bloc. Le navigateur refait les trois
   calculs sans croire le serveur ; une différence rend l'opération « Anomalie », même si le serveur dit le contraire. */
async function recompute(c) {
  if (!window.crypto || !crypto.subtle) return null;
  const digest = await sha(c.line), top = await sha(c.digests.join('')), hash = await sha(['AMVORA', c.height, c.prev, top, c.n, c.epoch].join('|'));
  return { tx: digest === c.digest && c.digests[c.idx - 1] === digest, block: top === c.root && hash === c.hash && c.digests.length === Number(c.n) };
}
function proofHtml(e, local, open) {
  const n = Number(e.height), line = (ok, h, body) => `<li class="${ok === false ? 'no' : ok === null ? 'idle' : 'yes'}"><span class="x-dot">${icon(ok === false ? 'x' : ok === null ? 'dot' : 'check')}</span><div><h3>${h}</h3>${body}</div></li>`;
  const judge = (here, there) => local && !here ? [false, 'here.bad'] : !there ? [false, 'there.bad'] : [true, local ? 'here' : 'there'], to = (h, x) => open ? '#/block/' + h : x ? '#/hash/' + esc(x) : '';
  const [tx, txt] = judge(local && local.tx, e.intact), [bl, blt] = judge(local && local.block, e.block_ok), a = (u, s) => u ? `<a href="${u}">${s}</a>` : s;
  return `<ol class="x-proof">` + line(tx, t('p.fp'), `<code class="x-hash">${group(esc(e.digest))}</code><p>${t(txt)}</p>`) +
    line(bl, a(to(n, e.hash), t('p.block', { n })), `<code class="x-hash"><span class="x-pair ${tone(n)}">${short(e.hash)}</span> ${group(esc(String(e.hash).slice(8)))}</code><p>${t(blt)}</p>`) +
    line(!!e.prev_ok, n ? a(to(n - 1, e.prev), t('p.prev', { n: n - 1 })) : t('p.genesis'), n ? `<code class="x-hash"><span class="x-pair ${tone(n - 1)}">${short(e.prev)}</span> ${group(esc(String(e.prev).slice(8)))}</code><p>${e.prev_ok ? t('p.prev.ok', { n }) : t('p.prev.bad')}</p>` : '') +
    line(e.next_ok == null ? null : !!e.next_ok, e.next_ok == null ? t('p.last') : a(open ? '#/block/' + (n + 1) : '', t('p.next', { n: n + 1 })), e.next_ok == null ? '' : `<p>${t(e.next_ok ? 'p.next.ok' : 'p.next.bad')}</p>`) + '</ol>';
}

function paintBlocks() {
  const own = S.blocks.some(b => b.n != null), mine = S.blocks.some(b => b.mine != null), pay = S.blocks.some(b => b.usd != null);
  $('#blocks').innerHTML = table('blk', [['c-op', t('th.block')], ['c-ag', t('th.age')], ['c-n', own ? t('th.n') : mine ? t('th.mine') : ''], ['c-va', pay ? t('th.value') : ''], ['c-h', t('th.hash')], ['c-p', t('th.prev')], ['c-st', t('th.state')]], S.blocks.map(b => `<tr role="row">` +
    td('c-op', `<a class="x-open" href="#/block/${Number(b.height)}"><span class="x-ty">${icon('network')}</span><b>${t('blockN', { n: Number(b.height) })}</b></a>`) + td('c-ag', timeTag(b.at)) + td('c-n', !Number(b.height) ? '' : b.n != null ? `<span>${t('fill', { n: Number(b.n) })}</span>${meter(b.n)}` : b.mine != null ? int(b.mine) : '') + td('c-va', b.usd != null && Number(b.height) ? ltr(esc(usd(b.usd, true))) : '') +
    td('c-h', pair(b.hash, b.height)) + td('c-p', Number(b.height) ? pair(b.prev, b.height - 1) : `<span class="x-soft">${t('genesis')}</span>`) + td('c-st', `<span class="x-st ${sound(b) ? 'CONFIRMED' : 'REJECTED'}">${t(sound(b) ? 'ok' : 'bad')}</span>`) + '</tr>')) +
    (S.blocksNext != null && S.blocksNext > 0 ? `<div class="x-more"><button type="button" class="x-btn2" data-act="moreblocks">${t('more')}</button></div>` : '');
}

async function blockView(seq, args, valid) {
  const [r, st] = await Promise.all([valid ? rpc('explorer_block', args) : { found: false }, status()]); if (gone(seq)) return;
  if (!r.found) { view.innerHTML = page(verdict('bad', t('v.none.h'), t('bl.none')) + findForm(true)); return; }
  const n = Number(r.height), items = r.items || [], full = r.n != null && r.items !== null;
  /* le propriétaire a toutes les empreintes du bloc : le navigateur refait aussi le calcul */
  let local = null; if (r.epoch && r.root && full && window.crypto && crypto.subtle) { const top = await sha(items.map(x => x.digest).join('')), h = await sha(['AMVORA', n, r.prev, top, r.n, r.epoch].join('|')); if (gone(seq)) return; local = top === r.root && h === r.hash && items.length === Number(r.n); }
  const ok = sound(r) && local !== false && items.every(x => x.intact !== false), sum = items.reduce((a, x) => a + (Number(x.usd) || 0), 0), paid = items.some(x => x.usd != null);
  let html = `<section class="x-verdict ${ok ? 'deep' : 'bad'}"><div class="x-stamp"><div class="x-chain one" id="cube"></div></div><div class="x-said"><h1>${t(ok ? 'bl.ok.h' : 'bl.bad.h', { n })}</h1><p>${t(ok ? 'bl.ok.p' : 'v.bad.p')}</p>${local && ok ? `<p class="x-here">${icon('check')}${t('here')}</p>` : ''}` +
    (r.items === null ? '' : `<div class="x-actions">${n > 0 ? `<a class="x-btn2 on" href="#/block/${n - 1}">${t('bl.before')}</a>` : ''}${r.next_ok != null ? `<a class="x-btn2 on" href="#/block/${n + 1}">${t('bl.after')}</a>` : ''}</div>`) + '</div></section>' +
    panel(t('d.h'), rows([[t('bl.at'), `${timeTag(r.at)} <span class="x-soft">(${esc(when(r.at))})</span>`], r.n != null ? [t('th.n'), `${t('fill', { n: Number(r.n) })} ${meter(r.n)}`] : null, paid && st.role === 'owner' ? [t('d.value'), ltr(esc(usd(sum)))] : null, r.depth != null ? [t('bl.depth'), Number(r.depth) ? t('depth.n', { n: Number(r.depth) }) : t('depth.0')] : null,
      [t('d.hash'), `<code class="x-hash"><span class="x-pair ${tone(n)}">${short(r.hash)}</span> ${group(esc(String(r.hash).slice(8)))}</code>${copyBtn(r.hash)}`], n > 0 ? [t('bl.prev'), `<code class="x-hash"><span class="x-pair ${tone(n - 1)}">${short(r.prev)}</span> ${group(esc(String(r.prev).slice(8)))}</code>`] : null, r.root ? [t('bl.root'), `<code class="x-hash">${group(esc(r.root))}</code>`] : null]));
  if (r.items === null) html += `<p class="x-hint">${icon('eye')}<span>${t('bl.signin')} <a href="#/account">${t('signin')}</a></span></p>`;
  else {
    if (full && items.length) html += panel(t('bl.map'), `<div class="x-map">${[...Array(50)].map((_, i) => { const x = items.find(y => Number(y.idx) === i + 1); return x ? `<a class="${esc(x.state)}" href="${txHref(x.digest)}" data-row="${i}" aria-label="${esc(`${i + 1}. ${typeName(x.type)}${x.usd != null ? ', ' + usd(x.usd) : ''}`)}" title="${esc(`${typeName(x.type)}${x.usd != null ? ', ' + usd(x.usd) : ''}`)}">${icon('t-' + x.type)}</a>` : '<i></i>'; }).join('')}</div>`, { note: t('bl.map.p') });
    html += panel(t(st.role === 'member' ? 'bl.mine' : 'bl.items'), items.length ? opsTable(items, { inBlock: true }) : empty(t(st.role === 'member' ? 'bl.nomine' : 'empty')), { cls: 'flush' });
  }
  view.innerHTML = page(html);
  S.chain = D.chain($('#cube'), { blocks: [Object.assign(toBlock(r), { ok })], next: null, rtl: L === 'ar', flat: true, one: true });
}

/* ce qu'un compte détient : les soldes en monnaie courante réunis en une ligne, chaque crypto avec son logo officiel ; les cryptos sans cours fixe au cours public du moment */
async function held(list) {
  const out = []; let cash = 0, any = false, archived = false;
  await Promise.all((list || []).map(async x => {
    const a = String(x.asset), coin = /^(USDT|USDC|BTC|ETH|BNB|SOL|XRP|LTC)$/.test(a);
    if (x.usd == null && x.amount == null) { archived = true; return; }
    if (!coin) { cash += Number(x.usd); any = true; return; }
    let v = Number(x.usd), e = false; if (x.usd == null) { try { v = Number(x.amount) * await quote(a, 0); e = true; } catch (z) { v = NaN; } }
    if (Number.isFinite(v)) out.push({ name: a, logo: `<img class="x-coin" src="/assets/crypto/tokens/${a}.svg" alt="" width="22" height="22">`, usd: v, est: e });
  }));
  if (any) out.push({ name: t('ac.cash'), logo: `<span class="x-ty">${icon('network')}</span>`, usd: cash });
  out.sort((a, b) => b.usd - a.usd); return { list: out, total: out.reduce((s, x) => s + x.usd, 0), archived };
}
function paintAccounts() {
  const by = { usd: a => a.total, n: a => Number(a.n), last: a => Number(a.last) || 0 }[S.sort], list = [...S.accounts].sort((a, b) => by(b) - by(a) || Number(b.n) - Number(a.n) || (a.code < b.code ? -1 : 1)), top = Math.max(1e-9, ...list.map(a => a.total)), all = Math.max(1e-9, list.reduce((n, a) => n + a.total, 0));
  $('#accounts').innerHTML = table('acc', [['c-rk', t('th.rank')], ['c-op', t('th.account')], ['c-va', t('th.hold')], ['c-sh', t('th.share')], ['c-n', t('th.n')], ['c-ag', t('th.last')]], list.map((a, i) => `<tr role="row">${td('c-rk', int(i + 1))}${td('c-op', `<a class="x-open" href="${accHref(a.code)}">${D.mark(a.code)}<b>${ltr(esc(a.code))}</b>${a.code === S.st.code ? `<span class="x-tag">${t('you')}</span>` : ''}</a>`)}` +
    td('c-va', `<span>${ltr(esc(usd(a.total)))}</span><span class="x-meter" aria-hidden="true"><i style="width:${(a.total / top * 100).toFixed(1)}%"></i></span>`) + td('c-sh', ltr(esc(pct(a.total / all)))) + td('c-n', `<span class="wide">${int(a.n)}</span><span class="narrow">${t('count', { n: int(a.n) })}</span>`) + td('c-ag', timeTag(a.last)) + '</tr>'));
}

/* ---------- navigation ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, ''), q = h.indexOf('?'), path = q < 0 ? h : h.slice(0, q), i = path.indexOf('/');
  let arg = i < 0 ? '' : path.slice(i + 1);
  try { arg = decodeURIComponent(arg); } catch (e) { /* lien abîmé : « introuvable » */ }
  return { page: (i < 0 ? path : path.slice(0, i)) || 'home', arg, q: new URLSearchParams(q < 0 ? '' : h.slice(q + 1)) };
}
const NAME = { transactions: 'nav.tx', blocks: 'nav.blocks', accounts: 'nav.accounts', stats: 'nav.stats', verify: 'nav.verify', about: 'nav.about', account: 'mine' };
let first = true, byLink = false;
async function render(old) {
  const seq = ++S.seq, r = route(), key = Object.hasOwn(VIEWS, r.page) ? r.page : 'home';
  clearInterval(S.timer); D.hide(); menu(false);
  S.restore = old === 'back' ? S.keep.get(location.hash) || null : null;
  S.items = []; S.next = null; S.total = null; S.seen = new Set(); S.args = {}; S.chain = null; S.days = null;
  document.body.dataset.page = key;
  const tab = { tx: 'transactions', block: 'blocks', hash: 'blocks', address: 'accounts' }[key] || key;
  $$('[data-page]', $('.x-top')).concat($$('.x-foot [data-page]')).forEach(a => a.dataset.page === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  view.classList.add('busy');
  try { await VIEWS[key](seq, r); }
  catch (e) { if (!gone(seq)) view.innerHTML = signInNeeded(e) ? gate() : errorHtml(); }
  if (gone(seq)) return;
  view.classList.remove('busy');
  document.title = key === 'home' ? t('title') : `${NAME[key] ? t(NAME[key]) : key === 'block' || key === 'hash' ? (($('#view h1') || {}).textContent || t('nav.blocks')) : key === 'address' ? r.arg.toUpperCase() : ($('#view h1') || {}).textContent || t('nav.tx')} | Tartaros`;
  runCounters(); fillPrices();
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
  const was = (e.oldURL.match(/#.*$/) || [''])[0]; S.keep.set(was, { y: window.scrollY, items: S.items, next: S.next, total: S.total }); if (S.keep.size > 40) S.keep.delete(S.keep.keys().next().value);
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
  const q = parseQuery(form.q.value), msg = form.nextElementSibling && form.nextElementSibling.matches('.x-note') ? form.nextElementSibling : null, btn = form.querySelector('button'), tell = m => { if (msg) msg.textContent = m; else if (m) say(m); };
  if (!q) { form.q.focus(); return; }
  btn.disabled = true; tell('');
  try {
    const r = await rpc('explorer_find', { p_q: q });
    const to = r.type === 'tx' ? txHref(r.key) : r.type === 'block' ? '#/block/' + Number(r.key) : r.type === 'block_hash' ? '#/hash/' + encodeURIComponent(r.key) : r.type === 'account' ? accHref(r.key) : '';
    if (to) { form.q.value = ''; form.q.blur(); $('.x-kind', form).textContent = ''; if (to === location.hash) render(); else go(to); }
    else { const st = await status().catch(() => null); tell(t(st && st.role === 'visitor' && !/^[0-9a-f]{64}$|^\d+$/.test(q) ? 'q.noneRef' : 'q.none')); }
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
function menu(open) { const m = $('#menu'), b = $('#burger'); m.classList.toggle('open', open); b.setAttribute('aria-expanded', String(!!open)); b.innerHTML = icon(open ? 'x' : 'menu'); }
async function setPublic(id, on) { try { await rpc('explorer_public_set', id === 'pub' ? { p_on: on } : { p_amounts: on }); S.st = null; render(); } catch (e) { say(t('err.generic')); } }
const ACT = {
  skip(b, e) { e.preventDefault(); view.focus(); },
  menu() { menu(!$('#menu').classList.contains('open')); },
  theme() { const next = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = next; try { localStorage.setItem('amvora-explorer-theme', next); } catch (e) { /* rien */ } chrome(); },
  async copy(b) { if (await copy(b.dataset.v) && b.matches('.x-copy')) { b.innerHTML = icon('check'); setTimeout(() => { b.innerHTML = icon('copy'); }, 1400); } },
  async share(b) { try { await navigator.share({ title: t('share.title'), url: b.dataset.v }); } catch (e) { if (e && e.name !== 'AbortError') copy(b.dataset.v); } },
  async qr(b) {
    const box = $('#qr'); if (!box) return;
    if (box.firstChild) { box.innerHTML = ''; b.setAttribute('aria-expanded', 'false'); return; }
    try { await loadQr(); const q = window.qrcode(0, 'M'); q.addData(b.dataset.v); q.make(); box.innerHTML = `<div class="x-qr">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>`; b.setAttribute('aria-expanded', 'true'); }
    catch (e) { say(t('err.generic')); }
  },
  retry() { S.st = null; render(); },
  more(b) { b.disabled = true; loadFeed(S.seq, Object.assign({}, S.feed, { first: null, poll: false, more: true })); },
  async moreblocks(b) { const seq = S.seq; b.disabled = true; try { const r = await rpc('explorer_blocks', { p_before: S.blocksNext, p_limit: 25 }); if (gone(seq)) return; S.blocks = S.blocks.concat(r.blocks || []); S.blocksNext = r.next; paintBlocks(); } catch (e) { b.disabled = false; say(t('err.net')); } },
  measure(b) { S.measure = Number(b.dataset.v); press(b); if (S.days) S.days(); },
  range(b) { S.refocus = ''; go(href('stats', { days: b.dataset.v === '30' ? '' : b.dataset.v })); },
  sort(b) { S.sort = b.dataset.v; press(b); paintAccounts(); },
  twin(b) {
    const id = b.dataset.v, box = $('#' + id + '-t'), chart = $('#' + id), on = box.hidden, key = chart.nextElementSibling; D.hide();
    if (on) box.innerHTML = twins.get(id)(); box.hidden = !on; chart.hidden = on; if (key && key.matches('.x-key')) key.hidden = on;
    b.setAttribute('aria-pressed', String(on)); b.innerHTML = icon(on ? 'chart' : 'table'); const s = t(on ? 'as.chart' : 'as.table'); b.setAttribute('aria-label', s); b.title = s;
  },
  demo() { $$('#demo li').forEach((e, i) => { $('input', e).value = t('demo.' + (i + 1)); }); demoCheck(); },
  async signout() { try { await client().auth.signOut({ scope: 'local' }); } catch (e) { /* la session locale est retirée de toute façon */ } S.st = null; S.keep.clear(); S.accounts = null; schedule(); },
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
const press = b => $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
document.addEventListener('click', e => {
  const top = e.target.closest('.x-top');                                                             /* lu avant l'action : elle peut redessiner l'icône touchée */
  const a = e.target.closest('a[href^="#/"]'); if (a) { byLink = a.getAttribute('href') !== (location.hash || '#/'); if (a.dataset.f) S.refocus = a.dataset.f; if (!byLink) menu(false); }
  const b = e.target.closest('[data-act]'); if (b && b.tagName !== 'SELECT' && ACT[b.dataset.act]) ACT[b.dataset.act](b, e);
  if (!top && $('#menu').classList.contains('open')) menu(false);
});
document.addEventListener('change', e => { if (e.target.dataset.act === 'type') { S.refocus = 'type'; go(href('transactions', Object.assign({}, S.q, { type: e.target.value }))); } });
document.addEventListener('input', e => {
  if (e.target.name === 'q') { const k = kindOf(e.target.value), out = $('.x-kind', e.target.form); if (out) out.textContent = k ? t(k) : ''; }
  else if (e.target.closest('#demo')) demoCheck();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#menu').classList.contains('open')) { menu(false); $('#burger').focus(); }
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const i = $$('input[name=q]').find(x => x.offsetParent); if (i) { e.preventDefault(); i.focus(); }
});
/* survoler une case du bloc montre sa ligne, et l'inverse */
document.addEventListener('pointerover', e => { const c = e.target.closest('.x-map a'), row = c && $$('.x-table.ops tbody tr')[[...c.parentNode.querySelectorAll('a')].indexOf(c)]; $$('.x-table .hot').forEach(x => x.classList.remove('hot')); if (row) row.classList.add('hot'); });
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.matches('.x-find')) return find(f);
  const err = $('#err'), btn = f.querySelector('button[type=submit]');
  btn.disabled = true; if (err) err.textContent = '';
  try {
    if (f.id === 'login') {
      const { error } = await client().auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) { if (err) err.textContent = t(/fetch|network/i.test(error.message) ? 'err.net' : 'err.login'); btn.disabled = false; return; }
    } else if (f.id === 'code') {
      const list = await client().auth.mfa.listFactors(), factor = ((list.data && list.data.totp) || []).find(x => x.status === 'verified');
      const res = factor ? await client().auth.mfa.challengeAndVerify({ factorId: factor.id, code: f.code.value.trim() }) : { error: true };
      if (res.error) { if (err) err.textContent = t('err.code'); btn.disabled = false; return; }
    }
    S.st = null; schedule();
  } catch (x) { if (err) err.textContent = t('err.net'); btn.disabled = false; }
});

/* ---------- habillage ---------- */
function navRole() { const a = $('#nav [data-page=accounts]'), m = S.st && S.st.role === 'member'; a.textContent = t(m ? 'nav.myaccount' : 'nav.accounts'); a.href = m ? accHref(S.st.code) : '#/accounts'; $('#accountText').textContent = t(S.uid ? 'mine' : 'signin'); }
function chrome() {
  root.lang = L; root.dir = L === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  $('#nav').setAttribute('aria-label', t('sections')); $('#lang').setAttribute('aria-label', t('lang')); $('#lang').value = L; $('#burger').setAttribute('aria-label', t('menu'));
  $('#topfind').innerHTML = findForm(false, 'mini').replace(/<p class="x-note".*$/, ''); navRole(); menu(false); D.setup(go, t('open'));
  const dark = root.dataset.theme === 'dark';
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon'); $('#theme').setAttribute('aria-label', t('theme'));
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = dark ? '#070A13' : '#F2F5FB';
}
$('#lang').addEventListener('change', e => { L = LANGS.includes(e.target.value) ? e.target.value : 'en'; try { localStorage.setItem('amvora-explorer-lang', L); } catch (x) { /* rien */ } chrome(); render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshTimes(document); });

function start() {
  chrome();
  if (!window.supabase || !window.supabase.createClient || typeof SUPABASE_URL === 'undefined') { view.innerHTML = errorHtml(); return; }
  client().auth.onAuthStateChange((event, session) => {
    const uid = session && session.user ? session.user.id : null;
    if (event === 'INITIAL_SESSION') { S.uid = uid; navRole(); return; }
    if (uid !== S.uid) { S.uid = uid; S.st = null; S.keep.clear(); navRole(); schedule(); }
  });
  render();
}
start();
})();
