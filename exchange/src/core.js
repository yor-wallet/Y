'use strict';
/* ============================================================
   Amvora, le site complet (demande du propriétaire, 29/12/2026 : « exactement comme Binance mais avec les couleurs et le logo de Amvora »).
   La mise en page suit celle d'une grande plateforme d'échange ; le nom, le logo, les textes, les icônes et les chiffres sont ceux d'Amvora.
   core.js : langues, icônes, nombres, cours en direct, fenêtres, en-tête, pied de page, navigation.
   Règles : aucune donnée inventée (pas de cours = « — »), aucun bouton sans fonction, trois langues partout.
   ============================================================ */
const BASE = '/exchange/', D = document, ROOT = D.documentElement;
let LANG = ROOT.lang;
/* chaque texte est écrit à l'endroit où il s'affiche, toujours dans les trois langues */
const L = (en, fr, ar) => LANG === 'fr' ? fr : LANG === 'ar' ? ar : en;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, e) => (e || D).querySelector(s), $$ = (s, e) => Array.from((e || D).querySelectorAll(s));
const put = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
const u = p => BASE + (p ? p.replace(/\/?(\?|$)/, '/$1') : '');
const pref = { get: k => { try { return localStorage.getItem('amvora-site-' + k); } catch(e){ return null; } }, set: (k, v) => { try { localStorage.setItem('amvora-site-' + k, v); } catch(e){} } };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } };

/* ---------- icônes : trait de 1,5 ; la partie « a » prend la couleur d'Amvora ---------- */
const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  download: '<path d="M5 8V4.5h14V8M5 16v3.5h14V16"/><path class="a" d="M12 7.5v8M8.8 12.4l3.2 3.2 3.2-3.2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5z"/>',
  moon: '<path d="M20 14.4A8.4 8.4 0 1 1 9.6 4 6.8 6.8 0 0 0 20 14.4z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>', chevr: '<path d="m9 6 6 6-6 6"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>', ext: '<path d="M10 5H5v14h14v-5"/><path class="a" d="M13 4.5h6.5V11M19 5l-8 8"/>',
  headset: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3.5" y="13" width="4" height="6" rx="1.6"/><rect x="16.5" y="13" width="4" height="6" rx="1.6"/><path d="M18.5 19c0 1.4-1.5 2-4 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.6-4 3.4-6 7.5-6s6.900 2 7.500 6"/>',
  wallet: '<path d="M18.500 8V5.500H5.500a2 2 0 0 0 0 4H20.500v10H5.500a2 2 0 0 1-2-2v-10"/><circle class="a" cx="16.500" cy="14.500" r="1.300"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>', bellp: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/><path class="a" d="M12 8.500v5M9.500 11h5"/>',
  eye: '<path d="M2.500 12C4.700 8 8 6 12 6s7.300 2 9.500 6c-2.200 4-5.500 6-9.500 6s-7.300-2-9.500-6z"/><circle cx="12" cy="12" r="2.800"/>', eyeoff: '<path d="M4 4l16 16M9.500 6.300C10.300 6.100 11.100 6 12 6c4 0 7.300 2 9.500 6a14 14 0 0 1-2.600 3.300M15.500 17.300A9.800 9.800 0 0 1 12 18c-4 0-7.300-2-9.500-6A13.600 13.600 0 0 1 6 8"/>',
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="1.500"/><path d="M15.500 5H5v10.500"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', warn: '<path d="M12 4 2.800 19.500h18.400z"/><path class="a" d="M12 10v4.500M12 17v.200"/>', info: '<circle cx="12" cy="12" r="8.500"/><path class="a" d="M12 11v5M12 8v.200"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path class="a" d="M12 7v5l3.500 2"/>', lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="1.800"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/><path class="a" d="M12 14v2.500"/>',
  shield: '<path d="M12 3.500 5 6v5.500c0 4.300 2.700 7.300 7 9 4.300-1.700 7-4.700 7-9V6z"/><path class="a" d="m8.800 12 2.300 2.300 4.200-4.300"/>', key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.500-8.500"/><path class="a" d="m16 7 2.500 2.500"/>',
  mail: '<rect x="3.500" y="5.500" width="17" height="13" rx="1.800"/><path class="a" d="m4.500 7.500 7.500 6 7.500-6"/>', phone: '<rect x="6.500" y="3" width="11" height="18" rx="2.200"/><path class="a" d="M10.500 17.800h3"/>', monitor: '<rect x="3" y="4.500" width="18" height="12" rx="1.800"/><path class="a" d="M8.500 20h7M12 16.500V20"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path class="a" d="M14 14h2.500v2.500H14zM18.500 14H20M14 19.500h2.500M18.500 17v3M20 20h-1.500"/>',
  spot: '<path d="M4 10.500V7a3 3 0 0 1 3-3h3.500M20 13.500V17a3 3 0 0 1-3 3h-3.500"/><circle class="a" cx="9" cy="14.500" r="3.500"/><circle cx="15.500" cy="8.500" r="3.500"/>',
  convert: '<path d="M4 9.500V6h11M20 14.500V18H9"/><path d="m12.500 3.500 2.500 2.500-2.500 2.500M11.500 15.500 9 18l2.500 2.500"/><path class="a" d="m12 9.300 2.700 2.700-2.700 2.700L9.300 12z"/>',
  coin: '<circle cx="12" cy="12" r="8.500"/><path class="a" d="M12 7.500v9M7.500 12h9"/>', chart: '<path d="M4 4v16h16"/><path class="a" d="m7.500 14.500 3.500-4 3 2.500 4.500-6"/>', candles: '<path d="M8 4v3M8 16v4M16 4v4M16 14v6"/><rect x="5.500" y="7" width="5" height="9" rx="1"/><rect class="a" x="13.500" y="8" width="5" height="6" rx="1"/>',
  list: '<path d="M9 6.500h11M9 12h11M9 17.500h11"/><path class="a" d="M4 6.500h1.500M4 12h1.500M4 17.500h1.500"/>', star: '<path d="m12 4 2.500 5.100 5.600.8-4 4 .9 5.600-5-2.600-5 2.600.9-5.600-4-4 5.600-.8z"/>',
  send: '<path d="M20.500 3.500 3.500 10l6.500 3.500z"/><path class="a" d="M20.500 3.500 14 20.500 10 13.500"/>', deposit: '<path d="M4 14.500V20h16v-5.500"/><path class="a" d="M12 4v11M7.800 11 12 15.200 16.200 11"/>', withdraw: '<path d="M4 14.500V20h16v-5.500"/><path class="a" d="M12 15.500V4.500M7.800 8.700 12 4.500l4.200 4.200"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500V4"/><path class="a" d="M12 8v4.300l3 1.700"/>', orders: '<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z"/><path class="a" d="M9 8.500h6M9 12.500h6"/>',
  settings: '<circle class="a" cx="12" cy="12" r="2.800"/><path d="M12 3.500l1.800 2.300 2.900-.4.400 2.900 2.300 1.800-1.400 1.900 1.400 1.900-2.300 1.800-.4 2.900-2.900-.4L12 20.500l-1.800-2.300-2.900.4-.4-2.900-2.300-1.800L6 12l-1.400-1.900 2.300-1.800.4-2.900 2.900.4z"/>',
  id: '<rect x="3.500" y="5" width="17" height="14" rx="1.800"/><circle class="a" cx="8.800" cy="11" r="2"/><path class="a" d="M5.800 15.800c.4-1.500 1.400-2.300 3-2.300s2.600.8 3 2.300"/><path d="M14.500 10h3.500M14.500 14h3.500"/>', logout: '<path d="M13 4.500H5v15h8"/><path class="a" d="M10 12h10M16.500 8.500 20 12l-3.500 3.500"/>',
  doc: '<path d="M6 3.500h8l4 4v13H6zM14 3.500v4h4"/><path class="a" d="M9 12h6M9 15.500h6"/>', news: '<path d="M4 9.500v5h3l7 4v-13l-7 4z"/><path class="a" d="M17.500 9a4.200 4.200 0 0 1 0 6"/>', fees: '<circle cx="12" cy="12" r="8.500"/><path class="a" d="m9 15 6-6M9.300 9.300h.1M14.700 14.700h.1"/>',
  dash: '<path d="M4 4h7v7H4zM13 13h7v7h-7z"/><path class="a" d="M13 4h7v7h-7zM4 13h7v7H4z"/>', pie: '<path d="M11 4a8.200 8.200 0 1 0 9 9h-9z"/><path class="a" d="M14.500 3.800a8 8 0 0 1 5.700 5.700h-5.700z"/>', book: '<path d="M5.500 3.500h13v17h-13zM3.500 7.500h4M3.500 12h4M3.500 16.500h4"/><circle class="a" cx="13" cy="10.300" r="2"/><path class="a" d="M9.800 15.800c.4-1.700 1.500-2.500 3.200-2.500s2.800.8 3.200 2.500"/>',
  bank: '<path d="M3.500 9.500 12 4.500l8.500 5zM5.500 12v5M10 12v5M14 12v5M18.500 12v5"/><path class="a" d="M3.500 20h17"/>', bars: '<path d="M5 20v-6M12 20V9"/><path class="a" d="M19 20V4"/>', up: '<path d="M4 17l5.500-6 4 3.500L20 7"/><path class="a" d="M15.500 7H20v4.500"/>', down: '<path d="M4 7l5.500 6 4-3.500L20 17"/><path class="a" d="M15.500 17H20v-4.500"/>',
  sheet: '<path d="M5 3.500h14v9M5 3.500v17h6M8.500 8h7M8.500 12h3"/><circle class="a" cx="16" cy="16.500" r="3"/><path class="a" d="m18.200 18.700 2.300 2.300"/>', filter: '<path d="M4 5h16l-6 7.500V19l-4-2v-4.500z"/>', refresh: '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L20 9.500V4.500"/>', camera: '<path d="M4 7.500h4l1.500-2.500h5L16 7.500h4v11H4z"/><circle class="a" cx="12" cy="13" r="3.200"/>',
  trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7"/><path class="a" d="M10.500 11v5M13.500 11v5"/>', share: '<path d="M7 11.500v8h10v-8"/><path class="a" d="M12 15V4M8.500 7.500 12 4l3.500 3.500"/>', layers: '<path d="m12 4 8.500 4.500L12 13 3.500 8.500z"/><path class="a" d="m4 12.500 8 4.300 8-4.300M4 16l8 4.300 8-4.300"/>', flip: '<path d="M8 4v15.5M8 19.5l-4-4M16 20V4.5M16 4.5l4 4"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', pause: '<path d="M9 6v12M15 6v12"/>', play: '<path d="M8.500 5.500v13l10-6.500z"/>'
};
const ic = (n, s, c) => '<svg class="i' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" width="' + (s || 24) + '" height="' + (s || 24) + '" aria-hidden="true" focusable="false">' + (ICONS[n] || '') + '</svg>';
const LOGO = (h, word) => '<span class="amv-sym" aria-hidden="true" style="width:' + Math.round(h * .766) + 'px;height:' + h + 'px"><i class="amv-sym-body"></i><i class="amv-sym-wl"></i><i class="amv-sym-wr"></i></span>' + (word === false ? '' : '<span class="wm">AMVORA</span>');

/* ---------- les 13 cryptos suivies ; ex = échangeables dans Amvora (les 8 du serveur) ; d = décimales du marché ---------- */
const COINS = [
  { s: 'BTC', n: 'Bitcoin', slug: 'bitcoin', d: 2, q: 5, ex: 1, tag: ['l1', 'pay'], net: 'bitcoin' }, { s: 'ETH', n: 'Ethereum', slug: 'ethereum', d: 2, q: 4, ex: 1, tag: ['l1'], net: 'ethereum' },
  { s: 'USDT', n: 'Tether', slug: 'tether', d: 4, q: 2, ex: 1, tag: ['usd'], net: 'tron' }, { s: 'BNB', n: 'BNB', slug: 'bnb', d: 2, q: 3, ex: 1, tag: ['l1'], net: 'bsc' },
  { s: 'USDC', n: 'USD Coin', slug: 'usd-coin', d: 5, q: 0, ex: 1, tag: ['usd'], net: 'ethereum' }, { s: 'XRP', n: 'XRP', slug: 'xrp', d: 4, q: 1, ex: 1, tag: ['l1', 'pay'], net: 'xrp' },
  { s: 'SOL', n: 'Solana', slug: 'solana', d: 2, q: 3, ex: 1, tag: ['l1'], net: 'solana' }, { s: 'TRX', n: 'TRON', slug: 'tron', d: 4, q: 1, tag: ['l1'] },
  { s: 'DOGE', n: 'Dogecoin', slug: 'dogecoin', d: 5, q: 0, tag: ['l1', 'pay', 'meme'] }, { s: 'ADA', n: 'Cardano', slug: 'cardano', d: 4, q: 1, tag: ['l1'] },
  { s: 'AVAX', n: 'Avalanche', slug: 'avalanche', d: 3, q: 2, tag: ['l1'] }, { s: 'LTC', n: 'Litecoin', slug: 'litecoin', d: 2, q: 3, ex: 1, tag: ['l1', 'pay'], net: 'litecoin' },
  { s: 'POL', n: 'Polygon', slug: 'polygon', d: 5, q: 1, tag: ['l2'] }
];
const coin = s => COINS.find(c => c.s === s), EX = COINS.filter(c => c.ex), SPOT = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDC'];
const NETS = { bitcoin: ['Bitcoin', 'BTC'], ethereum: ['Ethereum', 'ERC20'], bsc: ['BNB Smart Chain', 'BEP20'], tron: ['TRON', 'TRC20'], solana: ['Solana', 'SPL'], polygon: ['Polygon PoS', 'Polygon'], xrp: ['XRP Ledger', 'XRPL'], litecoin: ['Litecoin', 'LTC'], Amvora: ['Amvora', ''] };
const NETS_OF = { BTC: ['bitcoin'], ETH: ['ethereum'], BNB: ['bsc'], SOL: ['solana'], XRP: ['xrp'], LTC: ['litecoin'], USDT: ['tron', 'ethereum', 'bsc', 'polygon'], USDC: ['ethereum', 'bsc', 'polygon', 'solana'] };
const logo = (s, z) => s === 'OMR' ? '<span class="cl omr" style="width:' + (z || 24) + 'px;height:' + (z || 24) + 'px" aria-hidden="true">OMR</span>' : '<img class="cl" src="/assets/crypto/kit/dark/' + esc(s) + '.svg" width="' + (z || 24) + '" height="' + (z || 24) + '" alt="" decoding="async">';
const netLogo = (n, z) => n === 'Amvora' ? LOGO(z || 20, false) : '<img class="cl" src="/assets/crypto/networks/' + esc(n) + '.svg" width="' + (z || 20) + '" height="' + (z || 20) + '" alt="" decoding="async">';

/* ---------- nombres : mêmes règles que l'application (point décimal, virgule des milliers) ---------- */
const OMR_USD = 2.6008;                                       /* parité officielle : 1 OMR = 2,6008 USD */
let CUR = pref.get('cur') === 'OMR' ? 'OMR' : 'USD';
const nf = (v, a, b) => Number(v).toLocaleString('en-US', { minimumFractionDigits: a || 0, maximumFractionDigits: b == null ? a || 0 : b });
const dec = v => { v = Math.abs(v); return !v || v >= 1 ? 2 : v >= .01 ? 4 : 6; };
const money = (v, d, c) => { v = Number(v); if (!isFinite(v)) return '—'; if ((c || CUR) === 'OMR'){ v /= OMR_USD; return (v < 0 ? '-' : '') + nf(Math.abs(v), Math.abs(v) >= 1 || !v ? 3 : 5) + ' OMR'; } return (v < 0 ? '-' : '') + '$' + nf(Math.abs(v), d == null ? dec(v) : d); };
const compact = v => { v = Number(v); if (!isFinite(v)) return '—'; const k = CUR === 'OMR' ? v / OMR_USD : v, f = k >= 1e9 ? nf(k / 1e9, 2) + 'B' : k >= 1e6 ? nf(k / 1e6, 2) + 'M' : k >= 1e3 ? nf(k / 1e3, 2) + 'K' : nf(k, 2); return CUR === 'OMR' ? f + ' OMR' : '$' + f; };
const short = v => v >= 1e9 ? nf(v / 1e9, 2) + 'B' : v >= 1e6 ? nf(v / 1e6, 2) + 'M' : v >= 1e4 ? nf(v / 1e3, 2) + 'K' : nf(v, 2);
const pct = p => p == null || !isFinite(p) ? '—' : (p >= 0 ? '+' : '-') + nf(Math.abs(p), 2) + '%';
const qty = (v, s) => { v = Number(v); if (!isFinite(v)) return '—'; if (s === 'OMR') return nf(v, 3); return nf(v, 0, v >= 1000 ? 2 : v >= 1 ? 4 : 8); };
const num = s => { s = String(s || '').replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d*)?$|^\.\d+$/.test(s) ? Number(s) : NaN; };
const cut = (v, d) => { const k = Math.pow(10, d), x = Math.floor(v * k + 1e-6) / k; return x; };
const plain = (v, d) => { const s = Number(v).toFixed(d == null ? 8 : d); return s.indexOf('.') < 0 ? s : s.replace(/0+$/, '').replace(/\.$/, ''); };
const two = n => String(n).padStart(2, '0');
const stamp = (v, sec) => { const d = new Date(v); return isNaN(d) ? '—' : d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + (sec === false ? '' : ':' + two(d.getSeconds())); };
/* un nombre suivi de lettres latines ou de % dans une phrase arabe : isolé, sinon il se lit à l'envers */
const iso = v => LANG === 'ar' ? '\u2066' + v + '\u2069' : String(v), FAQT = () => L('FAQ', 'FAQ', 'الأسئلة الشائعة'), MAXT = () => L('Max', 'Max', 'الكل'), SPT = () => L('Spot', 'Spot', 'فوري');
const day = v => new Date(v).toLocaleDateString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const clock = v => { const d = new Date(v); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); };
const ltr = s => '<bdi dir="ltr">' + s + '</bdi>';

/* ---------- cours en direct (service public de données de marché) ---------- */
const REST = 'https://data-api.binance.vision/api/v3/', STREAM = 'wss://data-stream.binance.vision/stream?streams=';
const pairOf = s => s + 'USDT', PAIRS = COINS.filter(c => c.s !== 'USDT').map(c => pairOf(c.s));
const api = async (p, ms) => { const a = new AbortController(), k = setTimeout(() => a.abort(), ms || 12000); try { const r = await fetch(REST + p, { signal: a.signal, cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(k); } };
const M = (() => {
  const T = {}, subs = new Set(); let ws = null, poll = 0, retry = 0, back = 0, on = false, state = 'idle', at = 0, dirty = 0;
  const set = (s, x) => { if (!(x.p > 0)) return; const o = T[s]; T[s] = Object.assign({}, o, x, { dir: o ? x.p > o.p ? 1 : x.p < o.p ? -1 : o.dir || 0 : 0 }); T[s].pct = T[s].o > 0 ? (T[s].p / T[s].o - 1) * 100 : null; };
  const usdt = () => { const c = T.USDC; if (c) set('USDT', { p: 1 / c.p, o: c.o > 0 ? 1 / c.o : 0, h: c.l > 0 ? 1 / c.l : 0, l: c.h > 0 ? 1 / c.h : 0, qv: null }); };   /* USDT : l'inverse du marché USDC / USDT */
  const tell = () => { if (dirty) return; dirty = setTimeout(() => { dirty = 0; paint(); subs.forEach(f => { try { f(); } catch(e){ console.error(e); } }); }, 220); };
  async function snap(){
    const r = await api('ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(PAIRS)));
    r.forEach(x => set(x.symbol.slice(0, -4), { p: +x.lastPrice, o: +x.openPrice, h: +x.highPrice, l: +x.lowPrice, v: +x.volume, qv: +x.quoteVolume })); usdt(); at = Date.now(); if (state !== 'live') state = 'poll'; tell();
  }
  const load = () => snap().catch(() => { if (!at) state = 'error'; else if (state !== 'live') state = 'stale'; tell(); });
  function slow(){ if (!poll) poll = setInterval(() => { if (!D.hidden) load(); }, 6000); }
  function open(){
    if (ws || !on) return; let ok = false, s;
    try { s = ws = new WebSocket(STREAM + PAIRS.map(p => p.toLowerCase() + '@miniTicker').join('/')); } catch(e){ slow(); return; }
    const wait = setTimeout(() => { if (!ok) s.close(); }, 8000);
    s.onopen = () => { ok = true; clearTimeout(wait); retry = 0; state = 'live'; clearInterval(poll); poll = 0; };
    s.onmessage = e => { try { const d = JSON.parse(e.data).data; if (!d || !d.s) return; set(d.s.slice(0, -4), { p: +d.c, o: +d.o, h: +d.h, l: +d.l, v: +d.v, qv: +d.q }); if (d.s === 'USDCUSDT') usdt(); at = Date.now(); tell(); } catch(x){} };
    s.onclose = () => { clearTimeout(wait); if (ws === s) ws = null; if (!on) return; if (state === 'live') state = 'poll'; slow(); clearTimeout(back); back = setTimeout(open, Math.min(60000, 2000 * Math.pow(2, retry++))); };
  }
  function start(){ if (on) return; on = true; load(); open(); }
  function stop(){ on = false; clearInterval(poll); poll = 0; clearTimeout(back); if (ws){ const s = ws; ws = null; s.onclose = null; s.close(); } if (state === 'live') state = 'poll'; }
  D.addEventListener('visibilitychange', () => D.hidden ? stop() : start());
  /* q : la valeur en USDT, celle que le serveur utilise pour échanger une crypto contre une autre ; usd : la valeur affichée en dollars */
  return { T, get: s => T[s], q: s => s === 'USDT' ? 1 : T[s] ? T[s].p : null, usd: s => s === 'OMR' ? OMR_USD : T[s] ? T[s].p : null, start, load, sub: f => { subs.add(f); return () => subs.delete(f); }, get state(){ return state; }, get at(){ return at; } };
})();
/* chaque cours affiché porte data-px (prix), data-ch (variation), data-vol, data-hi, data-lo : une seule fonction les met à jour */
const FMT = { px: (m, e) => e.dataset.f === 'n' ? nf(m.p, coin(e.dataset.px).d) : e.dataset.f === 't' ? nf(m.p, dec(m.p)) : money(m.p), ch: m => pct(m.pct), vol: m => m.qv == null ? '—' : compact(m.qv), hi: m => m.h ? money(m.h) : '—', lo: m => m.l ? money(m.l) : '—' };
function paint(root){
  for (const k in FMT) $$('[data-' + k + ']', root).forEach(e => { const m = M.T[e.dataset[k]], v = m ? FMT[k](m, e) : '—'; if (e.textContent === v) return; if ('roll' in e.dataset && m) roll(e, v, m.dir > 0); else e.textContent = v;
    if (k === 'ch') { e.classList.toggle('up', !!m && m.pct >= 0); e.classList.toggle('dn', !!m && m.pct < 0); } else if (k === 'px' && 'tick' in e.dataset && m) { e.classList.toggle('up', m.dir > 0); e.classList.toggle('dn', m.dir < 0); } });
}
const px = (s, f, tick) => '<bdi dir="ltr" data-px="' + s + '"' + (f ? ' data-f="' + f + '"' : '') + (tick && tick !== 'r' ? ' data-tick' : '') + (tick === 'r' || tick === 2 ? ' data-roll' : '') + '>' + (M.T[s] ? FMT.px(M.T[s], { dataset: { px: s, f } }) : '—') + '</bdi>';
const ch = s => { const m = M.T[s]; return '<bdi dir="ltr" class="ch' + (m ? m.pct >= 0 ? ' up' : ' dn' : '') + '" data-ch="' + s + '">' + (m ? pct(m.pct) : '—') + '</bdi>'; };
const cell = (k, s) => '<bdi dir="ltr" data-' + k + '="' + s + '">' + (M.T[s] ? FMT[k](M.T[s], { dataset: {} }) : '—') + '</bdi>';
/* bougies : gardées 30 s ; USDT = l'inverse de USDC / USDT */
const KC = {};
async function klines(s, iv, n){
  const key = s + iv + n, c = KC[key]; if (c && Date.now() - c.at < 30000) return c.r;
  const r = (await api('klines?symbol=' + pairOf(s === 'USDT' ? 'USDC' : s) + '&interval=' + iv + '&limit=' + n)).map(k => s === 'USDT' ? { t: k[0], o: 1 / k[1], h: 1 / k[3], l: 1 / k[2], c: 1 / k[4], v: +k[7] } : { t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] });
  KC[key] = { at: Date.now(), r }; return r;
}
const STEP = { '1s': 1e3, '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': 864e5, '1w': 6048e5 };
function spark(r, w, h, fill, dot){
  if (!r || r.length < 2) return ''; const v = r.map(x => x.c), [a, b] = range(v), k = b - a, up = v[v.length - 1] >= v[0], P = v.map((y, i) => (i / (v.length - 1) * w).toFixed(1) + ' ' + (h - 2 - (y - a) / k * (h - 4)).toFixed(1));
  return '<svg class="spark ' + (up ? 'up' : 'dn') + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' + (fill ? '<path class="sf" d="M0 ' + h + 'L' + P.join('L') + 'L' + w + ' ' + h + 'z"/>' : '') + '<path class="sl" d="M' + P.join('L') + '"/>' + (dot ? '<path class="sd" d="M' + P[P.length - 1] + 'h.01"/>' : '') + '</svg>';
}

/* ---------- graphiques : le moteur ProChart de l'application, aux couleurs du site ---------- */
function chartColors(){ const s = getComputedStyle(ROOT), v = n => s.getPropertyValue(n).trim(); return { pos: v('--up'), neg: v('--dn'), ink: v('--t3'), grid: v('--grid'), hair: v('--hair'), tag: v('--tag'), cross: v('--t1'), crossInk: v('--bg'), surface: v('--bg'), ma: [v('--ma1'), v('--ma2'), v('--ma3')] }; }
const CH = new Set();
function chart(cv, o){
  const c = ProChart.create(cv, Object.assign({ locale: LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', font: '500 11px Manrope, "Amvora Arabic", sans-serif', colors: chartColors, fmt: (v, d) => nf(v, d == null ? dec(v) : d) }, o)), end = c.destroy;
  CH.add(c); c.destroy = () => { CH.delete(c); end(); }; if (D.fonts && D.fonts.load) D.fonts.load('500 11px Manrope').then(() => { if (CH.has(c)) c.redraw(); }).catch(() => {}); return c;
}

/* courbe pleine des pages de cours et de conversion : axe à gauche, ouverture en pointillés, heures dessous, lecture au doigt, à la souris et au clavier.
   le dernier point suit le cours en direct : il glisse vers sa nouvelle valeur et l'anneau marque l'instant où le prix a changé.
   o : { step, axis (graduations à gauche), marks (plus haut et plus bas), live (dernier point vivant), fmt, tick, unit, onHover(point | null) } */
function area(cv, o){
  const g = cv.getContext('2d'), off = new AbortController(), sg = { signal: off.signal }; let d = [], W = 0, H = 0, k = 1, aim = -1, raf = 0, geo = null, dead = false, an = null, ring = 0, intro = 0;
  const loc = LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', hm = new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), dm = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }), my = new Intl.DateTimeFormat(loc, { month: 'short', year: 'numeric' });
  const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }, need = () => { if (!raf && !dead) raf = requestAnimationFrame(draw); };
  const rgba = (h, a) => { const m = /^#([0-9a-f]{6})$/i.exec(h); if (!m) return h; const v = parseInt(m[1], 16); return 'rgba(' + (v >> 16) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')'; };
  function draw(){
    raf = 0; const r = cv.getBoundingClientRect(); if (!r.width || !d.length) return; const now = performance.now(); let more = false; if (an){ const e = Math.min(1, (now - an.t) / 420); d[d.length - 1].c = an.from + (an.to - an.from) * (1 - Math.pow(1 - e, 3)); if (e < 1) more = true; else an = null; } const rv = intro ? Math.min(1, (now - intro) / 700) : 1; if (rv < 1) more = true; else intro = 0; k = Math.min(3, devicePixelRatio || 1); W = r.width; H = r.height; if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)){ cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    const C = chartColors(), line = getComputedStyle(ROOT).getPropertyValue('--line').trim(), bd = getComputedStyle(ROOT).getPropertyValue('--bd2').trim(); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.font = '500 12px Manrope, "Amvora Arabic", sans-serif'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.lineJoin = g.lineCap = 'round';
    let lo = Infinity, hi = -Infinity, il = 0, ih = 0; d.forEach((x, i) => { if (x.c < lo){ lo = x.c; il = i; } if (x.c > hi){ hi = x.c; ih = i; } }); const sp = hi - lo || hi * .01 || 1; let a = lo - sp * (o.marks ? .02 : .06), b = hi + sp * (o.marks ? .02 : .06), st = 0, L0 = 0; const top = o.marks ? 34 : 10, bot = H - 30 - (o.marks ? 26 : 0);
    if (o.axis){ st = nice((b - a) / Math.max(3, Math.floor((bot - top) / 46))); a = Math.min(a, Math.floor(lo / st) * st); const lab = v => o.tick(v, st); for (let v = Math.ceil(a / st) * st; v <= b; v += st) L0 = Math.max(L0, g.measureText(lab(v)).width); L0 = Math.ceil(L0) + 9; }
    const R = o.marks ? 34 : o.live ? 10 : 1, pl = o.marks ? 34 : L0, X = i => pl + (W - pl - R) * i / Math.max(1, d.length - 1), Y = v => top + (b - v) / (b - a) * (bot - top); geo = { pl, w: W - pl - R };
    if (o.axis){ g.textAlign = 'right'; g.fillStyle = C.ink; for (let v = Math.ceil(a / st) * st; v <= b; v += st){ const y = Y(v); if (y > top - 4 && y < bot + 1) g.fillText(o.tick(v, st), pl - 8, y); } g.strokeStyle = bd; g.lineWidth = 1; g.beginPath(); g.moveTo(pl + .5, top - 10); g.lineTo(pl + .5, Math.round(bot) + .5); g.lineTo(W, Math.round(bot) + .5); g.stroke(); }
    if (rv < 1){ g.save(); g.beginPath(); g.rect(0, 0, pl + (W - pl) * (1 - Math.pow(1 - rv, 3)), H); g.clip(); }
    const path = () => { g.beginPath(); d.forEach((x, i) => i ? g.lineTo(X(i), Y(x.c)) : g.moveTo(X(0), Y(x.c))); };
    if (o.axis){ path(); g.lineTo(X(d.length - 1), bot); g.lineTo(X(0), bot); g.closePath(); const f = g.createLinearGradient(0, Y(hi), 0, bot); f.addColorStop(0, rgba(line, .5)); f.addColorStop(1, rgba(line, 0)); g.fillStyle = f; g.fill(); const y0 = Y(d[0].c); g.strokeStyle = C.hair; g.setLineDash([2, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(pl, y0); g.lineTo(W, y0); g.stroke(); g.setLineDash([]); }
    path(); g.strokeStyle = line; g.lineWidth = o.axis ? 2 : 1.75; g.stroke(); if (rv < 1) g.restore();
    if (o.live && rv === 1){ const x = X(d.length - 1), y = Y(d[d.length - 1].c), a = (now - ring) / 800; if (ring && a < 1 && !calm()){ g.beginPath(); g.arc(x, y, 4 + 11 * a, 0, 7); g.strokeStyle = rgba(line, .75 * (1 - a)); g.lineWidth = 2; g.stroke(); more = true; } g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fillStyle = C.surface; g.fill(); g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fillStyle = line; g.fill(); }
    /* heures : quatre repères ronds au plus */
    const T0 = d[0].t, T1 = d[d.length - 1].t, days = (T1 - T0) / 864e5, n = W < 420 ? 3 : 4, fm = days <= 1.6 ? hm : days < 300 ? dm : my; g.fillStyle = C.ink; g.textAlign = 'center'; for (let q = 0; q < n; q++){ const i = Math.round((q + .5) / n * (d.length - 1)); g.fillText(fm.format(d[i].t), X(i), H - 12); }
    if (o.marks){ [[ih, hi, -1, C.pos], [il, lo, 1, C.neg]].forEach(m => { const x = X(m[0]), y = Y(m[1]), t = o.fmt(m[1]), w = g.measureText(t).width / 2; g.fillStyle = m[3]; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = C.ink; g.fillText(t, Math.max(w + 2, Math.min(W - w - 2, x)), y + m[2] * 18); }); }
    if (aim >= 0 && d[aim]){ const x = X(aim), y = Y(d[aim].c), t = o.fmt(d[aim].c), u = stamp(d[aim].t, false), w = Math.max(g.measureText(t).width, g.measureText(u).width) + 24, bx = Math.max(pl + 4, Math.min(W - w - 2, x + (x > W - w - 24 ? -w - 12 : 12))), by = Math.max(2, Math.min(bot - 54, y - 60)); g.strokeStyle = C.hair; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(x, top - 8); g.lineTo(x, bot); g.stroke(); g.setLineDash([]); g.fillStyle = C.surface; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = line; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = C.tag; g.beginPath(); g.roundRect ? g.roundRect(bx, by, w, 48, 8) : g.rect(bx, by, w, 48); g.fill(); g.textAlign = 'left'; g.fillStyle = C.cross; g.fillText(t, bx + 12, by + 16); g.fillStyle = C.ink; g.fillText(u, bx + 12, by + 34); }
    if (more) need();
  }
  const see = i => { i = i == null ? -1 : Math.max(0, Math.min(d.length - 1, i)); if (i === aim) return; aim = i; if (o.onHover) o.onHover(i < 0 ? null : d[i]); need(); }, at = e => { const r = cv.getBoundingClientRect(); see(geo ? Math.round((e.clientX - r.left - geo.pl) / geo.w * (d.length - 1)) : null); };
  cv.tabIndex = 0; cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) at(e); }, sg); cv.addEventListener('pointerdown', at, sg); ['pointerleave', 'pointercancel', 'blur'].forEach(x => cv.addEventListener(x, () => see(null), sg)); cv.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') see(null); }, sg);
  cv.addEventListener('keydown', e => { const z = { ArrowLeft: -1, ArrowRight: 1, PageUp: -12, PageDown: 12 }[e.key]; if (z){ e.preventDefault(); see((aim < 0 ? d.length - 1 : aim) + z); } else if (e.key === 'Escape') see(null); }, sg);
  const ro = new ResizeObserver(need); ro.observe(cv); const api_ = { set: r => { d = r; aim = -1; an = null; intro = calm() || D.hidden ? 0 : performance.now(); need(); }, tick: x => { if (!d.length) return; const z = d[d.length - 1], to = an ? an.to : z.c; if (o.live && !calm() && !D.hidden){ if (x.c !== to){ an = { from: z.c, to: x.c, t: performance.now() }; ring = an.t; } d[d.length - 1] = Object.assign({}, x, { c: z.c }); } else d[d.length - 1] = x; need(); }, data: () => d, redraw: need, destroy: () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); off.abort(); CH.delete(api_); } };
  CH.add(api_); if (D.fonts && D.fonts.load) D.fonts.load('500 12px Manrope').then(need).catch(() => {}); return api_;
}

/* ---------- fenêtres, messages ---------- */
const OV = [];
function modal(o){
  const w = D.createElement('div'), last = D.activeElement, id = 'm' + Date.now(); let off = false;
  w.className = 'ov' + (o.cls ? ' ' + o.cls : ''); w.innerHTML = '<div class="ov-b" data-x></div><div class="ov-p" role="dialog" aria-modal="true" aria-labelledby="' + id + '"><div class="ov-h"><h2 id="' + id + '">' + esc(o.t || '') + '</h2>' + (o.lock ? '' : '<button type="button" class="ib" data-x aria-label="' + esc(L('Close', 'Fermer', 'إغلاق')) + '">' + ic('close', 20) + '</button>') + '</div><div class="ov-c">' + (o.b || '') + '</div></div>';
  const close = v => { if (off) return; off = true; OV.splice(OV.indexOf(api_), 1); w.classList.add('out'); setTimeout(() => w.remove(), calm() ? 0 : 160); ROOT.classList.toggle('locked', OV.length > 0); try { last && last.focus && last.focus({ preventScroll: true }); } catch(e){} if (o.end) o.end(v); };
  const api_ = { el: w, close, set lock(v){ o.lock = v; }, get lock(){ return o.lock; }, body: $('.ov-c', w), title: t => put($('h2', w), t) };
  w.addEventListener('click', e => { if (e.target.closest('[data-x]') && !o.lock) close(); });
  D.body.appendChild(w); OV.push(api_); ROOT.classList.add('locked');
  requestAnimationFrame(() => { w.classList.add('in'); const f = $('[autofocus]', api_.body) || $('input:not([type=hidden]):not([tabindex="-1"]),button:not([data-x])', api_.body) || $('.ov-p button', w); if (f && !o.quiet && !api_.body.contains(D.activeElement)) f.focus({ preventScroll: true }); });
  if (o.on) o.on(api_.body, close, api_); return api_;
}
D.addEventListener('keydown', e => {
  const m = OV[OV.length - 1]; if (!m) return;
  if (e.key === 'Escape'){ if (!m.lock) m.close(); e.stopPropagation(); return; }
  if (e.key !== 'Tab') return; const f = $$('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex="0"]', $('.ov-p', m.el)).filter(x => x.offsetParent !== null); if (!f.length) return;
  const a = f[0], b = f[f.length - 1]; if (!m.el.contains(D.activeElement)){ a.focus(); e.preventDefault(); } else if (e.shiftKey && D.activeElement === a){ b.focus(); e.preventDefault(); } else if (!e.shiftKey && D.activeElement === b){ a.focus(); e.preventDefault(); }
}, true);
function toast(msg, kind){ let b = $('#toasts'); if (!b){ b = D.createElement('div'); b.id = 'toasts'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); D.body.appendChild(b); } const t = D.createElement('div'); t.className = 'toast ' + (kind || ''); t.innerHTML = ic(kind === 'err' ? 'warn' : kind === 'ok' ? 'check' : 'info', 20) + '<span>' + esc(msg) + '</span>'; b.appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, 3800); }
async function copy(v){ try { await navigator.clipboard.writeText(v); } catch(e){ const a = D.createElement('textarea'); a.value = v; a.style.cssText = 'position:fixed;opacity:0'; D.body.appendChild(a); a.select(); try { D.execCommand('copy'); } catch(x){} a.remove(); } toast(L('Copied', 'Copié', 'تم النسخ'), 'ok'); }

/* ---------- petites pièces communes ---------- */
const btn = (t, h, c, x) => h ? '<a class="b ' + (c || '') + '" href="' + esc(h) + '"' + (x || '') + '>' + t + '</a>' : '<button type="button" class="b ' + (c || '') + '"' + (x || '') + '>' + t + '</button>';
const tabs = (list, on, act, c) => '<div class="tabs ' + (c || '') + '" role="tablist">' + list.map(x => '<button type="button" role="tab" aria-selected="' + (x[0] === on) + '" class="' + (x[0] === on ? 'on' : '') + '" data-' + act + '="' + esc(x[0]) + '">' + esc(x[1]) + '</button>').join('') + '</div>';
/* sur téléphone, la navigation d'une page se replie sous son nom, comme le modèle */
const pageMenu = (i, t) => '<button type="button" class="pgm" data-act="pgm" aria-expanded="false">' + ic(i, 20) + '<b>' + esc(t) + '</b>' + ic('chev', 18) + '</button>';
const pickTab = (el, act, v) => $$('[data-' + act + ']', el).forEach(b => { const on = b.getAttribute('data-' + act) === v; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
const faq = (list, numbered) => '<div class="faq' + (numbered ? ' num' : '') + '">' + list.map((x, i) => '<details><summary>' + (numbered ? '<i>' + (i + 1) + '</i>' : '') + '<span>' + esc(x[0]) + '</span>' + ic('plus', 20) + '</summary><div>' + x[1] + '</div></details>').join('') + '</div>';
const crumbs = l => '<nav class="crumbs" aria-label="' + esc(L('Breadcrumb', 'Fil d’Ariane', 'مسار التنقل')) + '">' + l.map((x, i) => x[1] ? '<a href="' + x[1] + '">' + esc(x[0]) + '</a>' + ic('chevr', 14, 'fl') : '<span aria-current="page">' + esc(x[0]) + '</span>').join('') + '</nav>';
const empty = (t, x) => '<div class="none">' + ic('sheet', 48) + '<p>' + esc(t) + '</p>' + (x || '') + '</div>';
const skel = n => '<div class="skel" aria-hidden="true">' + '<i></i>'.repeat(n || 4) + '</div>';
const fav = { list: () => (pref.get('fav') || '').split(',').filter(coin), has: s => fav.list().indexOf(s) >= 0, flip: s => { const l = fav.list(), i = l.indexOf(s); if (i < 0) l.push(s); else l.splice(i, 1); pref.set('fav', l.join(',')); return i < 0; } };
const starBtn = s => '<button type="button" class="star' + (fav.has(s) ? ' on' : '') + '" data-fav="' + s + '" aria-pressed="' + fav.has(s) + '" aria-label="' + esc(L('Favourite', 'Favori', 'المفضلة') + ' ' + s) + '">' + ic('star', 18) + '</button>';

/* ---------- navigation : les menus de la plateforme, avec les seules fonctions qui existent chez Amvora ---------- */
const NAV = () => [
  { k: 'buy', t: L('Buy Crypto', 'Acheter', 'شراء العملات'), i: 'coin', h: 'buy' },
  { k: 'markets', t: L('Markets', 'Marchés', 'الأسواق'), i: 'bars', h: 'markets' },
  { k: 'trade', t: L('Trade', 'Trader', 'التداول'), i: 'spot', cols: [
    [L('Basic', 'Essentiel', 'أساسي'), [['spot', SPT(), L('Trade with the chart and the live order book', 'Tradez avec le graphique et le carnet d’ordres en direct', 'تداول مع الرسم البياني ودفتر الأوامر المباشر'), 'trade/BTC_USDT'],
      ['convert', L('Convert', 'Convertir', 'تحويل'), L('The simplest way to exchange', 'La façon la plus simple d’échanger', 'أسهل طريقة للتبديل'), 'convert'], ['coin', L('Buy Crypto', 'Acheter une crypto', 'شراء عملة رقمية'), L('Pay with a crypto you already hold', 'Payez avec une crypto que vous avez déjà', 'ادفع بعملة رقمية تملكها'), 'buy']]],
    [L('Follow', 'Suivre', 'المتابعة'), [['chart', L('Crypto Prices', 'Cours des cryptos', 'أسعار العملات'), L('Live price, chart and history of each coin', 'Cours, graphique et historique de chaque crypto', 'السعر والرسم البياني وسجل كل عملة'), 'price'],
      ['up', L('Rankings', 'Classements', 'التصنيفات'), L('Top gainers, losers and volumes', 'Plus fortes hausses, baisses et volumes', 'الأكثر ارتفاعاً وانخفاضاً وتداولاً'), 'markets/rankings'], ['orders', L('My Orders', 'Mes ordres', 'أوامري'), L('Your conversions and Spot orders', 'Vos conversions et vos ordres Spot', 'تحويلاتك وأوامر السوق الفورية'), 'my/orders']]]] },
  { k: 'wallet', t: L('Wallet', 'Portefeuille', 'المحفظة'), i: 'wallet', grid: [['pie', L('Assets', 'Actifs', 'الأصول'), 'my/assets'], ['deposit', L('Deposit', 'Déposer', 'إيداع'), 'my/deposit'], ['withdraw', L('Withdraw', 'Retirer', 'سحب'), 'my/withdraw'], ['send', L('Send to a member', 'Envoyer à un membre', 'إرسال إلى عضو'), 'my/withdraw?to=member'], ['bank', L('Withdraw to a bank', 'Retirer vers une banque', 'سحب إلى بنك'), 'my/withdraw?to=bank'], ['history', L('Transaction History', 'Historique', 'سجل المعاملات'), 'my/history']] },
  { k: 'security', t: L('Security', 'Sécurité', 'الأمان'), i: 'shield', grid: [['shield', L('Two-step verification', 'Double vérification', 'التحقق بخطوتين'), 'my/security'], ['key', L('Personal code', 'Code personnel', 'الرمز الشخصي'), 'my/security#pin'], ['id', L('Identity', 'Identité', 'الهوية'), 'my/identification'], ['book', L('Withdrawal addresses', 'Adresses de retrait', 'عناوين السحب'), 'my/addresses']] },
  { k: 'more', t: L('More', 'Plus', 'المزيد'), i: 'dash', grid: [['fees', L('Fees', 'Frais', 'الرسوم'), 'fees'], ['headset', L('Support Center', 'Centre d’aide', 'مركز المساعدة'), 'support'], ['news', L('News', 'Actualités', 'الأخبار'), 'news'], ['download', L('Download', 'Télécharger', 'تنزيل التطبيق'), 'download'], ['globe', L('About', 'À propos', 'من نحن'), 'about'], ['layers', 'Tartaros', '/tartaros/']] }
];
const href = p => p[0] === '/' ? p : /[?#]/.test(p) ? BASE + p.replace(/([^/?#]+)([?#])/, '$1/$2') : u(p);
const LANGS = [['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']];

function header(){
  const me = S.user, drop = n => n.cols ? '<div class="dd two">' + n.cols.map(c => '<div><h3>' + esc(c[0]) + '</h3>' + c[1].map(i => '<a href="' + href(i[3]) + '">' + ic(i[0]) + '<span><b>' + esc(i[1]) + '</b><small>' + esc(i[2]) + '</small></span></a>').join('') + '</div>').join('') + '</div>'
    : '<div class="dd grid">' + n.grid.map(i => '<a href="' + href(i[2]) + '">' + ic(i[0]) + '<b>' + esc(i[1]) + '</b></a>').join('') + '</div>';
  return '<a class="brand" href="' + BASE + '" aria-label="Amvora">' + LOGO(30) + '</a><nav class="nav" aria-label="' + esc(L('Main menu', 'Menu principal', 'القائمة الرئيسية')) + '">' +
    NAV().map(n => n.h ? '<a class="nl" data-k="' + n.k + '" href="' + href(n.h) + '">' + esc(n.t) + '</a>' : '<div class="nd" data-k="' + n.k + '"><button type="button" class="nl" aria-expanded="false" data-act="drop">' + esc(n.t) + ic('chev', 14) + '</button>' + drop(n) + '</div>').join('') + '</nav><div class="he">' +
    '<button type="button" class="ib hs" data-act="search" aria-label="' + esc(L('Search', 'Rechercher', 'بحث')) + '">' + ic('search') + '</button>' +
    (me ? '<a class="b sm pri hdep" href="' + u('my/deposit') + '">' + ic('deposit', 16) + esc(L('Deposit', 'Déposer', 'إيداع')) + '</a>' + userMenu() + walletMenu() + '<div class="nd end hbell"><a class="ib" href="' + u('my/notifications') + '" aria-label="' + esc(L('Notifications', 'Notifications', 'الإشعارات')) + '">' + ic('bell') + '<i class="dot" id="bell"' + (A.unread ? '' : ' hidden') + '></i></a></div>'
      : '<a class="b sm gry hlog" href="' + u('login') + '">' + esc(L('Log In', 'Connexion', 'دخول')) + '</a><a class="b sm pri" href="' + u('register') + '">' + esc(L('Sign Up', 'S’inscrire', 'إنشاء حساب')) + '</a>') +
    '<div class="nd end hd-dl"><a class="ib" href="' + u('download') + '" aria-label="' + esc(L('Download', 'Télécharger', 'تنزيل')) + '">' + ic('download') + '</a><div class="dd qrd"><div class="qr" data-qr></div><p>' + esc(L('Scan to open Amvora on your phone', 'Scannez pour ouvrir Amvora sur votre téléphone', 'امسح الرمز لفتح Amvora على هاتفك')) + '</p><a class="b sm pri full" href="' + u('download') + '">' + esc(L('More download options', 'Toutes les options', 'خيارات التنزيل')) + '</a></div></div>' +
    '<button type="button" class="ib hg" data-act="region" aria-label="' + esc(L('Language and currency', 'Langue et devise', 'اللغة والعملة')) + '">' + ic('globe') + '</button><button type="button" class="ib ht" data-act="theme" aria-label="' + esc(L('Change theme', 'Changer de thème', 'تغيير المظهر')) + '">' + ic(ROOT.dataset.theme === 'dark' ? 'moon' : 'sun') + '</button>' +
    '<button type="button" class="ib hb" data-act="menu" aria-label="Menu" aria-expanded="false">' + ic('menu') + '</button></div>';
}
const userMenu = () => '<div class="nd end hu"><button type="button" class="ib" data-act="drop" aria-expanded="false" aria-label="' + esc(L('My account', 'Mon compte', 'حسابي')) + '">' + ic('user') + '</button><div class="dd list"><div class="who"><b>' + esc(A.name()) + '</b><small dir="ltr">' + esc(A.id()) + '</small></div>' +
  [['dash', L('Dashboard', 'Tableau de bord', 'لوحة التحكم'), 'my/dashboard'], ['pie', L('Assets', 'Actifs', 'الأصول'), 'my/assets'], ['orders', L('Orders', 'Ordres', 'الأوامر'), 'my/orders'], ['id', L('Identity', 'Identité', 'الهوية'), 'my/identification'], ['shield', L('Security', 'Sécurité', 'الأمان'), 'my/security'], ['settings', L('Settings', 'Réglages', 'الإعدادات'), 'my/settings']].map(i => '<a href="' + href(i[2]) + '">' + ic(i[0], 20) + '<b>' + esc(i[1]) + '</b></a>').join('') + '<button type="button" data-act="logout">' + ic('logout', 20) + '<b>' + esc(L('Log Out', 'Se déconnecter', 'تسجيل الخروج')) + '</b></button></div></div>';
const walletMenu = () => '<div class="nd end hw"><button type="button" class="ib" data-act="drop" aria-expanded="false" aria-label="' + esc(L('Wallet', 'Portefeuille', 'المحفظة')) + '">' + ic('wallet') + '</button><div class="dd list">' +
  [['pie', L('Overview', 'Vue d’ensemble', 'نظرة عامة'), 'my/assets'], ['deposit', L('Deposit', 'Déposer', 'إيداع'), 'my/deposit'], ['withdraw', L('Withdraw', 'Retirer', 'سحب'), 'my/withdraw'], ['send', L('Send', 'Envoyer', 'إرسال'), 'my/withdraw?to=member'], ['convert', L('Convert', 'Convertir', 'تحويل'), 'convert'], ['history', L('Transaction History', 'Historique', 'سجل المعاملات'), 'my/history']].map(i => '<a href="' + href(i[2]) + '">' + ic(i[0], 20) + '<b>' + esc(i[1]) + '</b></a>').join('') + '</div></div>';

/* le menu du téléphone : un panneau plein écran, comme le modèle */
function phoneMenu(){
  const me = S.user, it = n => n.h ? '<a class="pm" href="' + href(n.h) + '">' + ic(n.i, 20) + '<b>' + esc(n.t) + '</b></a>' : '<details><summary class="pm">' + ic(n.i, 20) + '<b>' + esc(n.t) + '</b>' + ic('chev', 18) + '</summary>' + (n.cols ? n.cols.flatMap(c => c[1]).map(i => '<a href="' + href(i[3]) + '">' + esc(i[1]) + '</a>') : n.grid.map(i => '<a href="' + href(i[2]) + '">' + esc(i[1]) + '</a>')).join('') + '</details>';
  modal({ t: 'Menu', cls: 'side', quiet: true, b: (me ? '<a class="pwho" href="' + u('my/dashboard') + '">' + ic('user', 28) + '<span><b>' + esc(A.name()) + '</b><small dir="ltr">' + esc(A.id()) + '</small></span>' + ic('chevr', 18, 'fl') + '</a>' : '<div class="pbt">' + btn(esc(L('Log In', 'Connexion', 'دخول')), u('login'), 'gry') + btn(esc(L('Sign Up', 'S’inscrire', 'إنشاء حساب')), u('register'), 'pri') + '</div>') +
    '<button type="button" class="psearch" data-act="search">' + ic('search', 20) + '<span>' + esc(L('Coin, function, help', 'Crypto, fonction, aide', 'عملة، خدمة، مساعدة')) + '</span></button>' + NAV().map(it).join('') +
    '<div class="pm">' + ic(ROOT.dataset.theme === 'dark' ? 'moon' : 'sun', 20) + '<b>' + esc(L('Theme', 'Thème', 'المظهر')) + '</b><span class="sw"><button type="button" data-act="light" aria-pressed="' + (ROOT.dataset.theme === 'light') + '" aria-label="' + esc(L('Light', 'Clair', 'فاتح')) + '">' + ic('sun', 18) + '</button><button type="button" data-act="dark" aria-pressed="' + (ROOT.dataset.theme === 'dark') + '" aria-label="' + esc(L('Dark', 'Sombre', 'داكن')) + '">' + ic('moon', 18) + '</button></span></div>' +
    '<button type="button" class="pm" data-act="region">' + ic('globe', 20) + '<b>' + esc(LANGS.find(x => x[0] === LANG)[1]) + ' · ' + CUR + '</b>' + ic('chevr', 18, 'fl') + '</button><a class="pm" href="' + u('support') + '">' + ic('headset', 20) + '<b>' + esc(L('Support', 'Aide', 'الدعم')) + '</b></a><a class="pm" href="' + u('download') + '">' + ic('download', 20) + '<b>' + esc(L('Download', 'Télécharger', 'تنزيل')) + '</b></a>' +
    (me ? '<button type="button" class="pm" data-act="logout">' + ic('logout', 20) + '<b>' + esc(L('Log Out', 'Se déconnecter', 'تسجيل الخروج')) + '</b></button>' : '') });
}

const RISK = () => L('Risk warning: the price of cryptocurrencies can change a lot, up or down. The value of what you hold may fall and you may not get back what you put in. You alone decide on your operations.', 'Avertissement : le cours des cryptomonnaies peut beaucoup varier, à la hausse comme à la baisse. La valeur de ce que vous détenez peut baisser et vous pouvez ne pas récupérer votre mise. Vous seul décidez de vos opérations.', 'تنبيه المخاطر: قد تتغير أسعار العملات الرقمية كثيراً صعوداً أو هبوطاً. قد تنخفض قيمة ما تملكه وقد لا تسترد ما دفعته. أنت وحدك من يقرر عملياتك.');
const MAIL = 'yordigitalefinance@gmail.com';
function footer(){
  const b = s => [L('Buy ', 'Acheter ', 'شراء ') + coin(s).n, 'buy?coin=' + s], p = s => [L(coin(s).n + ' price', 'Cours ' + coin(s).n, 'سعر ' + coin(s).n), 'price/' + coin(s).slug];
  const col = (t, l) => '<div class="fg"><h3><button type="button" data-act="fold" aria-expanded="false">' + esc(t) + ic('plus', 18) + '</button></h3><ul>' + l.map(x => '<li><a href="' + (x[2] ? x[1] : href(x[1])) + '">' + esc(x[0]) + '</a></li>').join('') + '</ul></div>';
  return '<div class="fcols"><div><div class="fg open"><h3>' + esc(L('Contact', 'Contact', 'تواصل معنا')) + '</h3><ul class="fico"><li><a href="mailto:' + MAIL + '">' + ic('mail', 20) + '<span>' + esc(L('Write to us', 'Nous écrire', 'راسلنا')) + '</span></a></li><li><a href="' + u('support') + '">' + ic('headset', 20) + '<span>' + esc(L('Support Center', 'Centre d’aide', 'مركز المساعدة')) + '</span></a></li></ul></div>' +
    '<div class="fg open"><h3>' + esc(L('Preference', 'Préférences', 'التفضيلات')) + '</h3><ul class="fico"><li><button type="button" data-act="region">' + ic('globe', 20) + '<span>' + esc(LANGS.find(x => x[0] === LANG)[1]) + '</span></button></li><li><button type="button" data-act="region">' + ic('coin', 20) + '<span dir="ltr">' + (CUR === 'OMR' ? 'OMR' : 'USD-$') + '</span></button></li><li><button type="button" data-act="theme">' + ic(ROOT.dataset.theme === 'dark' ? 'moon' : 'sun', 20) + '<span>' + esc(L('Theme', 'Thème', 'المظهر')) + '</span></button></li></ul></div></div>' +
    '<div>' + col(L('About Amvora', 'À propos d’Amvora', 'عن Amvora'), [[L('About', 'À propos', 'من نحن'), 'about'], [L('News', 'Actualités', 'الأخبار'), 'news'], [L('Download', 'Télécharger', 'تنزيل التطبيق'), 'download'], ['Tartaros', '/tartaros/']]) + col(L('Legal and Trust', 'Mentions légales', 'الشروط والثقة'), [[L('Terms', 'Conditions', 'الشروط'), 'terms'], [L('Privacy', 'Confidentialité', 'الخصوصية'), 'privacy'], [L('Risk Warning', 'Avertissement', 'تنبيه المخاطر'), 'terms#risk']]) + '</div>' +
    '<div>' + col(L('Trade', 'Trader', 'التداول'), [[SPT(), 'trade/BTC_USDT'], [L('Convert', 'Convertir', 'تحويل'), 'convert'], [L('Buy Crypto', 'Acheter une crypto', 'شراء عملة رقمية'), 'buy'], [L('Markets', 'Marchés', 'الأسواق'), 'markets'], [L('Rankings', 'Classements', 'التصنيفات'), 'markets/rankings'], [L('Fees', 'Frais', 'الرسوم'), 'fees']]) + col(L('Wallet', 'Portefeuille', 'المحفظة'), [[L('Deposit', 'Déposer', 'إيداع'), 'my/deposit'], [L('Withdraw', 'Retirer', 'سحب'), 'my/withdraw'], [L('Transaction History', 'Historique', 'سجل المعاملات'), 'my/history']]) + '</div>' +
    '<div>' + col(L('Prices and Market Data', 'Cours et marchés', 'الأسعار وبيانات السوق'), [[L('Browse crypto prices', 'Tous les cours', 'كل الأسعار'), 'price']].concat(['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'TRX'].map(p))) + '</div>' +
    '<div>' + col(L('Buy', 'Acheter', 'شراء'), ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC'].map(b)) + col(L('Support', 'Aide', 'الدعم'), [[L('Support Center', 'Centre d’aide', 'مركز المساعدة'), 'support'], [L('Verify my identity', 'Vérifier mon identité', 'توثيق هويتي'), 'my/identification'], [L('Reset my password', 'Mot de passe oublié', 'إعادة تعيين كلمة المرور'), 'reset']]) + '</div></div>' +
    '<div class="flegal"><p><b>' + esc(RISK()) + '</b></p><p class="fc"><span dir="ltr">Amvora © 2026</span></p></div>';
}

/* ---------- langue, devise, thème, recherche ---------- */
function setTheme(t){ ROOT.dataset.theme = t; pref.set('theme', t); const m = $('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#06102B' : '#FFFFFF'; shell(); CH.forEach(c => c.redraw()); D.dispatchEvent(new Event('theme')); }
function setLang(l){ LANG = l; ROOT.lang = l; ROOT.dir = l === 'ar' ? 'rtl' : 'ltr'; pref.set('lang', l); shell(); go(location.pathname + location.search + location.hash, { stay: true }); }
function setCur(c){ CUR = c; pref.set('cur', c); shell(); go(location.pathname + location.search + location.hash, { stay: true }); }
function region(tab){
  const m = modal({ t: L('Language and currency', 'Langue et devise', 'اللغة والعملة'), cls: 'wide', b: tabs([['l', L('Language', 'Langue', 'اللغة')], ['c', L('Currency', 'Devise', 'العملة')]], tab || 'l', 'rt', 'ul') + '<div class="opts"></div>' });
  const show = k => { pickTab(m.el, 'rt', k); $('.opts', m.el).innerHTML = (k === 'l' ? LANGS : [['USD', L('US dollar', 'Dollar américain', 'الدولار الأمريكي')], ['OMR', L('Omani rial', 'Rial omanais', 'الريال العماني')]]).map(x => '<button type="button" class="opt' + (x[0] === (k === 'l' ? LANG : CUR) ? ' on' : '') + '" data-' + (k === 'l' ? 'lang' : 'cur') + '="' + x[0] + '"' + (k === 'l' ? ' lang="' + x[0] + '"' : '') + '>' + (k === 'l' ? '' : '<b dir="ltr">' + (x[0] === 'USD' ? 'USD-$' : 'OMR') + '</b>') + '<span>' + esc(x[1]) + '</span>' + (x[0] === (k === 'l' ? LANG : CUR) ? ic('check', 18) : '') + '</button>').join('') + (k === 'c' ? '<p class="hint">' + esc(L('Amounts in OMR use the official rate: 1 OMR = 2.6008 USD.', 'Les montants en OMR suivent la parité officielle : 1 OMR = 2.6008 USD.', 'تُحسب المبالغ بالريال العماني وفق السعر الرسمي: 1 ريال = 2.6008 دولار.')) + '</p>' : ''); };
  show(tab || 'l'); m.el.addEventListener('click', e => { const t = e.target.closest('[data-rt]'), l = e.target.closest('[data-lang]'), c = e.target.closest('[data-cur]'); if (t) show(t.dataset.rt); else if (l){ m.close(); setLang(l.dataset.lang); } else if (c){ m.close(); setCur(c.dataset.cur); } });
}
const INDEX = () => NAV().flatMap(n => n.h ? [[n.t, n.h, n.i]] : n.cols ? n.cols.flatMap(c => c[1].map(i => [i[1], i[3], i[0]])) : n.grid.map(i => [i[1], i[2], i[0]])).concat([[L('Log In', 'Connexion', 'تسجيل الدخول'), 'login', 'user'], [L('Sign Up', 'S’inscrire', 'إنشاء حساب'), 'register', 'user'], [L('Terms', 'Conditions', 'الشروط'), 'terms', 'doc'], [L('Privacy', 'Confidentialité', 'الخصوصية'), 'privacy', 'lock']]);
const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function search(){
  if ($('.ov.find')) return;
  const m = modal({ t: L('Search', 'Rechercher', 'بحث'), cls: 'find', b: '<label class="inp">' + ic('search', 20) + '<input id="q" type="search" autocomplete="off" spellcheck="false" autofocus placeholder="' + esc(L('Coin, function, help', 'Crypto, fonction, aide', 'عملة، خدمة، مساعدة')) + '" aria-label="' + esc(L('Search', 'Rechercher', 'بحث')) + '"></label><div class="res" aria-live="polite"></div>' });
  const show = v => {
    const q = fold(v.trim()), c = COINS.filter(x => !q || fold(x.s + ' ' + x.n).indexOf(q) >= 0).slice(0, q ? 8 : 5), p = q ? INDEX().filter(x => fold(x[0]).indexOf(q) >= 0).slice(0, 6) : [], h = q ? HELP().flatMap(g => g[3].map(a => [a[0], 'support?q=' + encodeURIComponent(a[0]), 'headset'])).filter(x => fold(x[0]).indexOf(q) >= 0).slice(0, 4) : [];
    $('.res', m.el).innerHTML = (c.length ? '<h3>' + esc(q ? L('Coins', 'Cryptos', 'العملات') : L('Popular', 'Populaires', 'الأكثر رواجاً')) + '</h3>' + c.map(x => '<a class="rc" href="' + u('price/' + x.slug) + '">' + logo(x.s, 28) + '<b>' + x.s + '</b><small>' + esc(x.n) + '</small>' + px(x.s) + ch(x.s) + '</a>').join('') : '') + (p.length ? '<h3>' + esc(L('Functions', 'Fonctions', 'الخدمات')) + '</h3>' + p.map(x => '<a class="rc" href="' + href(x[1]) + '">' + ic(x[2], 24) + '<b>' + esc(x[0]) + '</b></a>').join('') : '') + (h.length ? '<h3>' + esc(L('Help', 'Aide', 'المساعدة')) + '</h3>' + h.map(x => '<a class="rc" href="' + BASE + x[1].replace('?', '/?') + '">' + ic(x[2], 24) + '<b>' + esc(x[0]) + '</b></a>').join('') : '') || empty(L('No result', 'Aucun résultat', 'لا توجد نتائج'));
  };
  show(''); const i = $('#q', m.el); i.addEventListener('input', () => show(i.value)); i.addEventListener('keydown', e => { if (e.key === 'Enter'){ const a = $('.res a', m.el); if (a) a.click(); } });
}
/* un code à scanner : la page de téléchargement, ou l'adresse écrite dans data-qr */
const siteQR = el => { if (el && !el.firstChild && typeof OMXQR !== 'undefined') el.innerHTML = OMXQR.svg(location.origin + (el.dataset.qr || u('download'))); };

/* ---------- l'habillage et les gestes communs ---------- */
function shell(){
  const h = $('#hd'), f = $('#ft'); h.innerHTML = header(); f.innerHTML = footer(); $$('[data-qr]').forEach(siteQR); mark();
  const s = $('.skip'); if (s) s.textContent = L('Skip to content', 'Aller au contenu', 'انتقل إلى المحتوى'); const c = $('#chat'); if (c) c.setAttribute('aria-label', L('Support', 'Aide', 'الدعم'));
}
const mark = () => { const k = NOW.k; $$('#hd [data-k]').forEach(e => e.classList.toggle('cur', e.dataset.k === k)); };
const drops = keep => $$('#hd .nd.on').forEach(n => { if (n === keep) return; n.classList.remove('on'); const b = $('[data-act=drop]', n); if (b) b.setAttribute('aria-expanded', 'false'); });
D.addEventListener('click', e => {
  const t = e.target, b = t.closest('[data-act]'), f = t.closest('[data-fav]'), c = t.closest('[data-copy]');
  if (f){ e.preventDefault(); const on = fav.flip(f.dataset.fav); $$('[data-fav="' + f.dataset.fav + '"]').forEach(x => { x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); D.dispatchEvent(new Event('fav')); return; }
  if (c){ e.preventDefault(); copy(c.dataset.copy); return; }
  if (!t.closest('.nd')) drops();
  if (b){ const a = b.dataset.act;
    if (a === 'drop'){ const n = b.closest('.nd'), on = !n.classList.contains('on'); drops(n); n.classList.toggle('on', on); b.setAttribute('aria-expanded', String(on)); }
    else if (a === 'theme') setTheme(ROOT.dataset.theme === 'dark' ? 'light' : 'dark');
    else if (a === 'light' || a === 'dark'){ setTheme(a); $$('.sw [data-act]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.act === a))); }
    else if (a === 'region') region(); else if (a === 'search'){ OV.slice().forEach(m => m.close()); search(); } else if (a === 'menu') phoneMenu();
    else if (a === 'fold'){ const g = b.closest('.fg'), on = g.classList.toggle('on'); b.setAttribute('aria-expanded', String(on)); }
    else if (a === 'pgm'){ const on = b.parentNode.classList.toggle('open'); b.setAttribute('aria-expanded', String(on)); }
    else if (a === 'logout'){ OV.slice().forEach(m => m.close()); logout(); } else if (a === 'skip'){ e.preventDefault(); $('#view').focus(); }
  }
  const l = t.closest('a[href]');
  if (l && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0 && !l.target && !l.hasAttribute('download')){
    const h = new URL(l.href, location.href); if (h.origin === location.origin && h.pathname.indexOf(BASE) === 0){ e.preventDefault(); OV.slice().forEach(m => m.close()); drops(); go(h.pathname + h.search + h.hash); }
  }
});
D.addEventListener('keydown', e => { if (e.key === 'Escape') drops(); if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((D.activeElement || {}).tagName) && !OV.length){ e.preventDefault(); search(); } });

/* ---------- pages : une adresse = un écran ; { k: menu actif, t: titre, auth, html(p), on(el, p) → nettoyage } ---------- */
const PAGES = {}, NOW = { k: '', name: '', end: null, seq: 0 };
function route(path){
  const p = decodeURIComponent(path.slice(BASE.length)).replace(/\/+$/, '').replace(/\/?index\.html$/, ''), s = p.split('/');
  if (!p) return ['home', {}];
  if (s[0] === 'price' && s[1]){ const c = COINS.find(x => x.slug === s[1].toLowerCase() || x.s === s[1].toUpperCase()); return c && s.length === 2 ? ['coin', { c }] : ['lost', {}]; }
  if (s[0] === 'trade'){ const a = (s[1] || 'BTC_USDT').toUpperCase().split('_')[0]; return SPOT.indexOf(a) >= 0 ? ['trade', { s: a }] : ['lost', {}]; }
  return PAGES[p] ? [p, {}] : ['lost', {}];
}
async function go(to, o){
  if (window.event && window.event.type !== 'popstate') window.event.stopPropagation();   /* le geste appartient à la page qu'on quitte : il ne doit pas atteindre la nouvelle */
  o = o || {}; const x = new URL(to, location.href), seq = ++NOW.seq;
  if (!o.back && !o.stay){ history.replaceState({ y: scrollY }, ''); if (x.href !== location.href) history[o.swap ? 'replaceState' : 'pushState']({ y: 0 }, '', x.pathname + x.search + x.hash); }
  const [name, p] = route(x.pathname), g = PAGES[name];
  if (S.user && A.need && name !== 'my/identification') return go(u('my/identification'), { swap: true });   /* 20.1.1.98 — compte neuf : l'identité d'abord, aucune autre page */
  p.q = x.searchParams; p.hash = x.hash.slice(1);
  if (g.auth){ await S.wait; if (seq !== NOW.seq) return; if (!S.user) return go(u('login') + '?next=' + encodeURIComponent(x.pathname + x.search + x.hash), { swap: true }); if (A.need && name !== 'my/identification') return go(u('my/identification'), { swap: true }); }
  if (NOW.end){ try { NOW.end(); } catch(e){ console.error(e); } NOW.end = null; }
  const v = $('#view'), title = typeof g.t === 'function' ? g.t(p) : g.t; NOW.k = g.k || ''; NOW.name = name; D.body.dataset.page = name; D.title = title ? title + ' | Amvora' : 'Amvora';
  try { v.innerHTML = g.html(p); NOW.end = (g.on && g.on(v, p)) || null; } catch(e){ console.error('[page ' + name + ']', e); v.innerHTML = '<div class="wrap">' + empty(L('This page could not be displayed. Reload it.', 'Cette page n’a pas pu s’afficher. Rechargez-la.', 'تعذّر عرض هذه الصفحة. أعد تحميلها.')) + '</div>'; }
  paint(v); mark(); $$('[data-qr]', v).forEach(siteQR);
  if (o.stay) return; const a = p.hash && D.getElementById(p.hash);
  if (o.back) scrollTo(0, o.y || 0); else if (a) a.scrollIntoView(); else scrollTo(0, 0);
  if (!o.first) v.focus({ preventScroll: true });
}
addEventListener('popstate', e => { OV.slice().forEach(m => m.close()); go(location.href, { back: true, y: (e.state && e.state.y) || 0 }); });
PAGES.lost = { t: () => L('Page not found', 'Page introuvable', 'الصفحة غير موجودة'), html: () => '<div class="wrap lost"><p class="big">404</p><h1>' + esc(L('This page does not exist', 'Cette page n’existe pas', 'هذه الصفحة غير موجودة')) + '</h1>' + btn(esc(L('Back to home', 'Retour à l’accueil', 'العودة إلى الرئيسية')), BASE, 'pri') + '</div>' };
function start(){ try { history.scrollRestoration = 'manual'; } catch(e){} shell(); M.start(); session(); go(location.href, { stay: false, back: true, first: true }); }
