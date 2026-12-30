/* Outil Windows d'Amvora : ouvre, contrôle et montre les exports chiffrés de retraits. Tout se passe sur cet ordinateur ; la page n'a pas le droit d'ouvrir une connexion
   (politique « default-src 'none' »). Rien n'est inventé : chaque chiffre et chaque graphique vient du fichier ouvert. */
const D = window.TartarosDraw, C = crypto.subtle, enc = new TextEncoder(), $ = id => document.getElementById(id);
const IDLE = 10 * 60e3, DAY = 864e5, NET = { bitcoin: 'Bitcoin', ethereum: 'Ethereum (ERC20)', bsc: 'BNB Smart Chain (BEP20)', tron: 'TRON (TRC20)', solana: 'Solana', polygon: 'Polygon', arbitrum: 'Arbitrum One', base: 'Base', avalanche: 'Avalanche C-Chain', xrp: 'XRP Ledger', litecoin: 'Litecoin' };
const TODO = ['PENDING', 'PROCESSING', 'APPROVED'], DONE = ['COMPLETED', 'PAID'];
const keep = { get: k => { try { return localStorage.getItem('amvora-outil-' + k); } catch(e){ return null; } }, set: (k, v) => { try { localStorage.setItem('amvora-outil-' + k, v); } catch(e){ /* navigation privée : le choix n'est pas gardé */ } } };
let LG = Math.max(0, ['fr', 'en', 'ar'].indexOf(keep.get('langue') || (navigator.language || 'en').slice(0, 2))); if (!keep.get('langue') && !/^(fr|ar)/.test(navigator.language || '')) LG = 1;
let S = null, view = 'open', F = null, last = Date.now(), made = null, paid = {}; try { paid = JSON.parse(keep.get('payes') || '{}') || {}; } catch(e){ paid = {}; }

const T = (k, ...a) => { let s = W[k][LG]; if (Array.isArray(s)) s = s[(LG ? a[0] === 1 : Math.abs(a[0]) < 2) ? 0 : 1]; return s.replace(/\{(\d)\}/g, (_, i) => a[i]); };
const loc = () => ['fr-FR', 'en-GB', 'ar'][LG] + '-u-nu-latn', esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = (v, d) => new Intl.NumberFormat(loc(), { maximumFractionDigits: d == null ? 8 : d }).format(v), usd = v => (v < 1 ? nf(v, 4) : new Intl.NumberFormat(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)) + ' $', when = (d, o) => new Intl.DateTimeFormat(loc(), o || { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const span = ms => { const m = Math.max(1, Math.round(ms / 6e4)), u = [['j', 'd', 'ي'], ['h', 'h', 'س'], ['min', 'min', 'د']].map(x => ' ' + x[LG]); return m >= 2880 ? Math.round(m / 1440) + u[0] : m >= 60 ? Math.floor(m / 60) + u[1] + (m % 60 && m < 600 ? ' ' + m % 60 + u[2] : '') : m + u[2]; };
function h(tag, at, ...kids){
  const e = document.createElement(tag);
  for (const k in at || {}){ const v = at[k]; if (v == null || v === false) continue; if (k.slice(0, 2) === 'on') e[k] = v; else if (k === 'svg') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  kids.flat(9).forEach(c => { if (c != null && c !== false) e.append(c); }); return e;
}
const P = { check: 'M5 12.5 10 17.5 19 7', warn: 'M12 4 2.8 20h18.4L12 4Zm0 6v4.6m0 2.7v.1', copy: 'M9 9h10v11H9zM5 15V4h10', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2', key: 'M14.5 9.5a4.5 4.5 0 1 0-3.9 4.46L12 15.5h2V18h2.5v2.5H20V17l-5.8-5.8c.2-.5.3-1.1.3-1.7ZM8.6 8.6h.1', file: 'M7 3h7l4 4v14H7zM14 3v4h4', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', down: 'M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 20h14', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 14.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z', half: 'M12 3.5a8.5 8.5 0 1 0 0 17zM12 3.5a8.5 8.5 0 0 1 0 17', coin: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5v9M9.2 9.7h4.2a1.9 1.9 0 0 1 0 3.8H9.2' };
const ico = n => h('span', { class: 'ic', svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>` });
const btn = (text, cls, fn, icon, more) => h('button', Object.assign({ type: 'button', class: 'b ' + (cls || ''), onclick: fn }, more), icon && ico(icon), h('span', {}, text));
const ltr = (s, cls) => h('bdi', { dir: 'ltr', class: cls }, s);
let tt = 0; function toast(s, bad){ const e = $('toast'); e.textContent = s; e.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 6000); }

/* ---------- chiffrement ---------- */
const b64 = b => { const a = new Uint8Array(b); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = async (x, n) => [...new Uint8Array(await C.digest('SHA-256', enc.encode(x)))].slice(0, n || 8).map(v => v.toString(16).padStart(2, '0')).join(''), four = s => s.toUpperCase().replace(/(.{4})(?!$)/g, '$1 ');
const passKey = async (pw, salt) => C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, await C.importKey('raw', enc.encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const save = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
const parse = s => { try { return JSON.parse(s); } catch(e){ return null; } }, stop = (k, ...a) => { throw { k, a }; };
async function seal(pkcs8, pw, id){ const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); return JSON.stringify({ app: 'amvora', type: 'private', id, salt: b64(salt), iv: b64(iv), data: b64(await C.encrypt({ name: 'AES-GCM', iv }, await passKey(pw, salt), pkcs8)) }); }
async function unseal(text, pw){
  const p = parse(text); if (p && p.app === 'amvora' && p.type === 'public') stop('ePub'); if (!p || p.app !== 'amvora' || p.type !== 'private') stop('eKey');
  let raw; try { raw = await C.decrypt({ name: 'AES-GCM', iv: un(p.iv) }, await passKey(pw, un(p.salt)), un(p.data)); } catch(e){ stop('ePw'); }
  return { id: p.id, raw };
}
async function decrypt(keyText, texts, pw){
  const k = await unseal(keyText, pw), rsa = await C.importKey('pkcs8', k.raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']), out = [];
  for (const text of texts){
    const x = parse(text); if (!x || x.app !== 'amvora' || x.type !== 'export') stop('eFile'); if (x.id && k.id && x.id !== k.id) stop('eOther', x.id, k.id);
    try { const raw = await C.decrypt({ name: 'RSA-OAEP' }, rsa, un(x.key)); out.push(Object.assign(JSON.parse(new TextDecoder().decode(await C.decrypt({ name: 'AES-GCM', iv: un(x.iv) }, await C.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), un(x.data)))), { code: four(await hex(text)) })); } catch(e){ stop('eBroken'); }
  }
  return out;
}

/* ---------- ce que dit un export ---------- */
const bank = r => r.type === 'bank', coin = r => bank(r) ? 'OMR' : String(r.asset || ''), dest = r => bank(r) ? r.iban || r.account_number || '' : r.address || '', todo = r => TODO.includes(r.status), done = r => DONE.includes(r.status);
const paidAt = r => r.completed_at || r.paid_at, worth = r => S.px && S.px[coin(r)] > 0 ? r.amount * S.px[coin(r)] : null;
async function digest(files){
  files.sort((a, b) => a.at < b.at ? -1 : 1); const by = new Map(); files.forEach(f => (f.rows || []).forEach(r => by.set(r.type + r.id + (r.id ? '' : JSON.stringify(r)), r)));
  const top = files[files.length - 1], rows = [...by.values()].map(r => Object.assign({}, r, { amount: Number(r.amount) || 0 }));
  S = { rows, at: top.at, px: top.px || null, pxAt: top.px_at, codes: files.map(f => f.code) };
  const live = rows.filter(r => !['REJECTED', 'CANCELLED'].includes(r.status) && dest(r));
  for (const r of rows){
    r.h = await hex('amvora:' + r.type + ':' + (r.id || r.reference || JSON.stringify(r)), 12); r.notes = [];
    if (bank(r)){ if (r.iban){ const ok = Checks.iban(r.iban) === 'ok'; r.notes.push([ok ? 'ok' : 'bad', ok ? 'ibanOk' : 'ibanBad']); } }
    else if (r.address){ const c = await Checks.address(String(r.network || '').toLowerCase(), r.address), n = netName(r); r.notes.push(c.state === 'net' ? ['bad', 'other', n, NET[c.other]] : c.state === 'unknown' ? ['warn', 'unknown', n] : [{ ok: 'ok', plain: 'info', bad: 'bad' }[c.state], c.state, n]); }
    if (!live.includes(r)) continue;
    const same = live.filter(x => x !== r && dest(x).toLowerCase() === dest(r).toLowerCase()), twin = same.find(x => coin(x) === coin(r) && x.amount === r.amount && Math.abs(new Date(x.created_at) - new Date(r.created_at)) < 7 * DAY), who = new Set([r, ...same].map(x => x.yor_id).filter(Boolean));
    if (twin) r.notes.push(['warn', 'dup', twin.reference || '']); if (who.size > 1) r.notes.push(['warn', 'shared', who.size]);
  }
  F = { show: rows.some(todo) ? 'pay' : 'all', q: '', sort: 's1', m: 'num', flag: false };
}
const netName = r => bank(r) ? T('bank') : NET[String(r.network || '').toLowerCase()] || String(r.network || ''), flagged = r => r.notes.some(n => n[0] === 'bad' || n[0] === 'warn');

/* ---------- la page ---------- */
function words(){
  document.documentElement.lang = ['fr', 'en', 'ar'][LG]; document.documentElement.dir = LG === 2 ? 'rtl' : 'ltr'; document.title = T('title');
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); }); document.querySelectorAll('[data-p]').forEach(e => { e.placeholder = T(e.dataset.p); }); document.querySelectorAll('[data-a]').forEach(e => { e.setAttribute('aria-label', T(e.dataset.a)); e.title = T(e.dataset.a); });
  document.querySelectorAll('[data-lang]').forEach(e => e.setAttribute('aria-pressed', String(+e.dataset.lang === LG)));
  how(); slots(); strength(); if (made) keysReady(); if (S) results();
}
function go(v){ view = v; for (const x of ['open', 'keys', 'how']){ $('v-' + x).hidden = x !== v; document.querySelector('[data-v=' + x + ']').setAttribute('aria-selected', String(x === v)); } D.hide(); if (v === 'open' && S) results(); window.scrollTo(0, 0); }
function how(){
  const list = (k, items) => [h('h3', {}, T(k)), h(items.length > 1 ? 'ol' : 'p', {}, items.length > 1 ? items.map(i => h('li', {}, T(i))) : T(items[0]))];
  $('how').replaceChildren(...['h1', 'h2', 'h3', 'h4'].map(k => h('section', { class: 'card' }, list(k, Object.keys(W).filter(x => x.length === 3 && x.startsWith(k))))));
}
/* les deux fichiers : choisis un par un, ou déposés ensemble (reconnus à leur contenu) */
const got = { key: null, exp: [] };
function slots(){
  const v = $('f3').files[0]; [['f3', v ? v.name : '', 'privS'], ['f1', got.key ? got.key.name : '', 'privS'], ['f2', got.exp.length ? got.exp.length === 1 ? got.exp[0].name : T('files', got.exp.length) : '', 'fileS']].forEach(([id, name, hint]) => { const s = $(id).closest('.slot'); s.classList.toggle('full', !!name); s.querySelector('small').textContent = name || T(hint); });
}
async function take(list, id){
  for (const f of list){ const text = await f.text(), x = parse(text), exp = id === 'f2' || (x ? x.type === 'export' : /\.amvx$/i.test(f.name)); if (exp && id !== 'f1'){ if (!got.exp.some(g => g.text === text)) got.exp.push({ name: f.name, text }); } else got.key = { name: f.name, text }; }
  $('m2').textContent = ''; slots(); if (got.key && got.exp.length) $('p3').focus();
}
$('f3').onchange = slots; /* le champ est vidé après lecture : choisir de nouveau le même fichier, refait entre-temps, le relit bien */
for (const id of ['f1', 'f2']) $(id).onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (!l.length) return; if (id === 'f2') got.exp = []; take(l, id); };
document.ondragover = e => { e.preventDefault(); document.body.classList.add('drop'); }; document.ondragleave = e => { if (!e.relatedTarget) document.body.classList.remove('drop'); };
document.ondrop = e => { e.preventDefault(); document.body.classList.remove('drop'); if (e.dataTransfer.files.length && !S){ go('open'); take(e.dataTransfer.files); } };
$('dc').onsubmit = async e => {
  e.preventDefault(); const m = $('m2'), b = $('dcb'); m.textContent = ''; if (!got.key || !got.exp.length){ m.textContent = T('eBoth'); return; }
  b.disabled = true; b.querySelector('span:last-child').textContent = T('wait');
  try { const files = await decrypt(got.key.text, got.exp.map(x => x.text), $('p3').value); if (!files.some(f => (f.rows || []).length)) stop('none'); await digest(files); $('p3').value = ''; last = Date.now(); document.body.classList.add('in'); results(); window.scrollTo(0, 0); }
  catch(err){ S = null; m.textContent = err && err.k ? T(err.k, ...(err.a || [])) : T('eBroken'); if (err && err.k === 'ePw') $('p3').select(); }
  b.disabled = false; b.querySelector('span:last-child').textContent = T('open');
};
function lock(){ S = F = null; D.hide(); $('res').replaceChildren(); $('p3').value = ''; document.body.classList.remove('in'); if ($('qr').open) $('qr').close(); $('m2').textContent = T('locked'); }
['pointerdown', 'keydown', 'wheel', 'focus'].forEach(ev => window.addEventListener(ev, () => { last = Date.now(); }, { passive: true, capture: true }));
setInterval(() => { if (!S) return; const left = IDLE - (Date.now() - last); if (left <= 0) return lock(); const e = $('left'); if (e){ const s = T('lockIn', left > 6e4 ? Math.ceil(left / 6e4) + ['\u00a0min', '\u00a0min', '\u00a0د'][LG] : Math.ceil(left / 1e3) + ['\u00a0s', '\u00a0s', '\u00a0ث'][LG]); if (e.textContent !== s) e.textContent = s; } }, 1000);

/* ---------- le résultat ---------- */
function results(){
  const R = S.rows, pay = R.filter(todo), sum = pay.map(worth), flags = pay.filter(flagged).length, age = Date.now() - new Date(S.at), wait = R.filter(r => done(r) && paidAt(r)).map(r => new Date(paidAt(r)) - new Date(r.created_at)).filter(x => x > 0).sort((a, b) => a - b), old = pay.length ? Math.max(...pay.map(r => Date.now() - new Date(r.created_at))) : 0;
  const tile = (k, v, sub) => h('div', { class: 'tile' }, h('span', {}, T(k)), h('b', {}, v), sub && h('small', {}, sub));
  $('res').replaceChildren(
    h('section', { class: 'head' }, h('div', { class: 'big' }, h('h1', {}, pay.length ? T('pay', pay.length) : T('payNone')), sum.length && sum.every(x => x != null) ? h('p', { class: 'worth' }, T('worth', usd(sum.reduce((a, b) => a + b, 0)), when(S.pxAt || S.at))) : null, h('p', { class: 'soft' }, T('exported', when(S.at)))),
      h('div', { class: 'seal' }, h('span', {}, T('code')), S.codes.map(c => ltr(c, 'mono')), h('small', {}, T('codeS'))),
      h('div', { class: 'acts' }, btn(T('csv'), '', csv, 'down', { id: 'csv' }), btn(T('lock'), 'main', lock, 'lock', { id: 'lock' }), h('small', { id: 'left' }, T('lockIn', '10' + ['\u00a0min', '\u00a0min', '\u00a0د'][LG])))),
    age > DAY ? h('p', { class: 'note warn' }, ico('warn'), h('span', {}, T('old', span(age)))) : '', flags ? h('p', { class: 'note bad' }, ico('warn'), h('span', {}, T('alerts', flags)), btn(T('show'), 'sm', () => { F.flag = true; F.show = 'pay'; F.q = ''; list(); $('list').scrollIntoView({ block: 'start' }); })) : '',
    h('section', { class: 'tiles' }, tile('kPay', nf(pay.length), old ? T('oldest', span(old)) : ''), tile('kDone', nf(R.filter(done).length)), tile('kNo', nf(R.length - pay.length - R.filter(done).length)), wait.length ? tile('kWait', span(wait[wait.length >> 1])) : ''),
    h('section', { class: 'grid first', id: 'charts' }), h('section', { class: 'card', id: 'list' }), h('section', { class: 'grid', id: 'more' }));
  list(); charts();
}
function copy(text, b, isDest){
  const label = b.querySelector('span:last-child'), was = label.textContent;
  navigator.clipboard.writeText(text).then(() => { label.textContent = T('copied'); b.classList.add('ok'); setTimeout(() => { label.textContent = was; b.classList.remove('ok'); }, 1600); if (isDest && text.length > 14) toast(T('after', '\u2066' + text.slice(0, 6), text.slice(-6) + '\u2069')); }, () => toast(T('noCopy'), true));
}
const groups = s => s.replace(/(.{4})(?!$)/g, '$1 ').split(' ').map((g, i, a) => h('span', { class: i < 2 || i > a.length - 3 ? 'k' : '' }, g));
function row(r){
  const b = bank(r), d = dest(r), at = paid[r.h], no = r.notes.some(n => n[0] === 'bad'), cp = (k, v, isDest) => v ? btn(T(k), 'sm', e => copy(String(v), e.currentTarget, isDest), 'copy') : null;
  const tone = todo(r) ? 'todo' : done(r) ? 'done' : 'no', plainAmount = String(r.amount).includes('e') ? r.amount.toFixed(8).replace(/0+$/, '') : String(r.amount);
  const show = Object.keys(FIELDS).filter(k => r[k] != null && r[k] !== '');
  return h('article', { class: 'row ' + tone + (at ? ' mine' : ''), 'data-row': r.reference || r.id || '' },
    h('div', { class: 'r1' }, h('strong', {}, ltr(nf(r.amount) + ' ' + coin(r))), S.px && worth(r) != null ? h('span', { class: 'soft' }, '≈ ' + usd(worth(r))) : null, h('span', { class: 'pill ' + tone }, T(W[r.status] ? r.status : 'PENDING')), h('span', { class: 'net' }, netName(r)), h('span', { class: 'soft end' }, r.yor_id ? ltr(r.yor_id) : null, r.yor_id ? ' · ' : '', when(r.created_at))),
    b && r.holder ? h('p', { class: 'to' }, h('span', { class: 'soft' }, T('holder') + ' '), h('b', {}, r.holder), r.bank_name ? ' · ' + r.bank_name : '') : null,
    d ? h('p', { class: 'dest mono', dir: 'ltr', title: d }, groups(d)) : null, r.memo ? h('p', { class: 'to' }, h('span', { class: 'soft' }, T('memo') + ' '), ltr(r.memo, 'mono')) : null,
    r.notes.map(n => h('p', { class: 'chk ' + n[0] }, ico(n[0] === 'ok' ? 'check' : 'warn'), h('span', {}, T(...n.slice(1))))),
    at ? h('p', { class: 'chk ok' }, ico('check'), h('span', {}, T('paidS', when(at)))) : null,
    no ? null : h('div', { class: 'r2' }, b ? [cp('cIban', r.iban, true), cp('cAcc', r.account_number, !r.iban), cp('cHold', r.holder)] : cp('cAddr', r.address, true), cp('cAmt', plainAmount), cp('cMemo', r.memo), !b && r.address ? btn(T('qr'), 'sm', () => qr(r), 'qr') : null, todo(r) ? btn(at ? T('undo') : T('paid'), 'sm ' + (at ? '' : 'main'), () => { if (at) delete paid[r.h]; else paid[r.h] = new Date().toISOString(); keep.set('payes', JSON.stringify(paid)); list(); }, at ? null : 'check') : null),
    h('details', {}, h('summary', {}, T('more')), h('dl', {}, show.map(k => { const v = /_at$/.test(k) ? when(r[k]) : k === 'fee' ? nf(r[k]) + ' ' + coin(r) : String(r[k]); return h('div', {}, h('dt', {}, FIELDS[k][LG]), h('dd', {}, h('bdi', {}, v)), btn(T('copy'), 'sm ghost', e => copy(/_at$/.test(k) ? String(r[k]) : k === 'fee' ? String(r[k]) : v, e.currentTarget), 'copy')); }))));
}
function pick(){
  const q = F.q.trim().toLowerCase(), size = r => worth(r) ?? r.amount;
  return S.rows.filter(r => (F.show === 'all' || (F.show === 'pay' ? todo(r) : F.show === 'done' ? done(r) : !todo(r) && !done(r))) && (!F.flag || flagged(r)) && (!q || [r.yor_id, r.full_name, dest(r), r.reference, r.holder, r.bank_name, r.asset, netName(r), r.amount, r.tx_hash, r.memo].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => F.sort === 's3' ? size(b) - size(a) : (new Date(a.created_at) - new Date(b.created_at)) * (F.sort === 's1' ? 1 : -1));
}
function list(){
  const R = S.rows, n = { pay: R.filter(todo).length, done: R.filter(done).length, all: R.length }; n.no = n.all - n.pay - n.done;
  const draw = () => { const L = pick(); $('rows').replaceChildren(...(L.length ? L.map(row) : [h('p', { class: 'soft none' }, T('empty'))])); };
  $('list').replaceChildren(h('h2', {}, T('list')), h('div', { class: 'bar' },
    h('div', { class: 'chips', role: 'group' }, [['pay', 'kPay'], ['done', 'kDone'], ['no', 'kNo'], ['all', 'kAll']].map(([k, w]) => h('button', { type: 'button', class: 'chip', 'data-f': k, 'aria-pressed': String(F.show === k && !F.flag), onclick: () => { F.show = k; F.flag = false; list(); } }, T(w) + ' ', h('b', {}, nf(n[k]))))),
    h('input', { id: 'q', type: 'search', placeholder: T('find'), 'aria-label': T('find'), autocomplete: 'off', spellcheck: 'false', oninput: e => { F.q = e.target.value; draw(); } }), h('select', { id: 'sort', 'aria-label': T('sort'), onchange: e => { F.sort = e.target.value; draw(); } }, ['s1', 's2', 's3'].map(k => h('option', { value: k, selected: F.sort === k }, T(k))))), h('div', { id: 'rows' }));
  $('q').value = F.q; draw();
}
function qr(r){
  $('qr').replaceChildren(h('h2', {}, nf(r.amount) + ' ' + coin(r) + ' · ' + netName(r)), h('div', { class: 'code', svg: OMXQR.svg(r.address) }), h('p', { class: 'dest mono', dir: 'ltr' }, groups(r.address)), r.memo ? h('p', { class: 'chk warn' }, ico('warn'), h('span', {}, T('qrM', '\u2066' + r.memo + '\u2069'))) : null, h('p', { class: 'soft' }, T('qrS')), btn(T('close'), 'main', () => $('qr').close(), null, { autofocus: true }));
  $('qr').showModal();
}
$('qr').onclick = e => { if (e.target === $('qr')) $('qr').close(); };
function csv(){
  const cols = [...new Set(S.rows.flatMap(r => Object.keys(r)))].filter(k => k !== 'h' && k !== 'notes'), q = v => { let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s)) s = '\'' + s; return '"' + s.replace(/"/g, '""') + '"'; };
  save('amvora-retraits.csv', '\ufeff' + [cols.map(q).join(';'), ...S.rows.map(r => cols.map(k => q(r[k])).join(';'))].join('\r\n'), 'text/csv'); toast(T('csvS'));
}

/* ---------- graphiques ---------- */
function steps(){
  const days = S.rows.map(r => new Date(r.created_at).setHours(0, 0, 0, 0)), end = Math.max(new Date(S.at).setHours(0, 0, 0, 0), ...days), first = Math.min(...days, end - 13 * DAY), n = Math.round((end - first) / DAY) + 1, kind = n <= 62 ? 'day' : n <= 430 ? 'week' : 'month', out = [], d = new Date(first);
  if (kind === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7); if (kind === 'month') d.setDate(1);
  while (+d <= end){ const a = +d; if (kind === 'day') d.setDate(d.getDate() + 1); else if (kind === 'week') d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1); out.push({ a, b: +d }); }
  return { kind, out };
}
function charts(){
  const R = S.rows, U = steps(), list = [...new Set(R.map(coin))], M = [['num', T('num')]].concat(S.px ? [['usd', T('usd')]] : [], list.map(c => ['c:' + c, c])); if (!M.some(m => m[0] === F.m)) F.m = 'num';
  const measure = r => F.m === 'num' ? 1 : F.m === 'usd' ? worth(r) || 0 : coin(r) === F.m.slice(2) ? r.amount : 0, fmt = v => F.m === 'num' ? T('wd', nf(v)).replace('{0}', nf(v)) : F.m === 'usd' ? usd(v) : nf(v) + ' ' + F.m.slice(2), count = v => T('wd', v);
  const short = a => U.kind === 'month' ? when(a, { month: 'short', year: '2-digit' }) : when(a, { day: 'numeric', month: 'short' }), full = a => U.kind === 'month' ? when(a, { month: 'long', year: 'numeric' }) : U.kind === 'week' ? T('from', when(a, { day: 'numeric', month: 'long' })) : when(a, { weekday: 'long', day: 'numeric', month: 'long' });
  const data = U.out.map(s => { const L = R.filter(r => { const x = +new Date(r.created_at); return x >= s.a && x < s.b; }); return { v: +L.reduce((n, r) => n + measure(r), 0).toFixed(8), name: full(s.a), short: short(s.a), sub: F.m === 'num' ? '' : count(L.length) }; });
  const by = f => { const m = new Map(); R.forEach(r => { const n = f(r), k = /^0x/i.test(n) ? n.toLowerCase() : n; if (!k) return; const x = m.get(k) || { name: n, v: 0, sum: {} }; x.v++; x.sum[coin(r)] = (x.sum[coin(r)] || 0) + r.amount; m.set(k, x); }); return [...m.values()].sort((a, b) => b.v - a.v).slice(0, 7); };
  const rank = (k, items, val) => items.length ? h('div', { class: 'card' }, h('h2', {}, T(k)), h('div', { svg: D.rank(items, val || (d => esc(count(d.v)))) })) : null, sums = d => Object.keys(d.sum).map(c => `<bdi dir="ltr">${esc(nf(+d.sum[c].toFixed(8)) + ' ' + c)}</bdi>`).join(', ');
  const plot = h('div', { class: 'x-plot', id: 'c-day' }), heat = h('div', { class: 'x-plot low', id: 'c-heat' }), cells = Array.from({ length: 7 }, () => Array(24).fill(0)); R.forEach(r => { const d = new Date(r.created_at); if (+d) cells[(d.getDay() + 6) % 7][d.getHours()]++; });
  const wk = o => [...Array(7)].map((_, i) => when(new Date(2024, 0, 1 + i), { weekday: o }));
  $('charts').replaceChildren(h('div', { class: 'card wide' }, h('h2', {}, T(U.kind)), M.length > 2 ? h('div', { class: 'chips', role: 'group' }, M.map(([k, w]) => h('button', { type: 'button', class: 'chip', 'data-m': k, 'aria-pressed': String(F.m === k), onclick: () => { F.m = k; charts(); } }, w))) : null, plot,
      h('details', {}, h('summary', {}, T('table')), h('table', {}, h('tr', {}, h('th', {}, T('date')), h('th', {}, M.find(m => m[0] === F.m)[1])), data.filter(d => d.v).map(d => h('tr', {}, h('td', {}, d.name), h('td', {}, h('bdi', {}, F.m === 'num' ? nf(d.v) : fmt(d.v)))))))),
    rank('state', by(r => T(W[r.status] ? r.status : 'PENDING'))));
  $('more').replaceChildren(...[rank('coin', by(coin), d => esc(count(d.v)) + ' · ' + sums(d)), rank('net', by(netName)), rank('acc', by(r => r.yor_id), d => esc(count(d.v))), rank('dest', by(dest).filter(d => d.v > 1).map(d => Object.assign(d, { name: d.name.length > 18 ? '\u2066' + d.name.slice(0, 8) + '…' + d.name.slice(-6) + '\u2069' : d.name }))), h('div', { class: 'card' }, h('h2', {}, T('heat')), heat)].filter(Boolean));
  const word = v => F.m === 'num' ? T('wd', v) : fmt(v);
  D.cols(plot, { data, fmt: word, axis: v => nf(v, 2), whole: F.m === 'num', label: T(U.kind) + ' · ' + M.find(m => m[0] === F.m)[1] }); D.heat(heat, { rows: wk('short'), cells, fmt: count, name: (d, x) => wk('long')[d] + ' ' + x + ' h', label: T('heat') });
}

/* ---------- mes clés ---------- */
const level = s => s.length < 10 ? 1 : s.length >= 16 || (s.length >= 12 && /[a-zà-ÿ]/.test(s) && /[A-Z]/.test(s) && /[\d\W]/.test(s)) ? 3 : 2;
function strength(){ const v = $('p1').value, l = v ? level(v) : 0; $('lv').className = 'lv l' + l; $('lv').querySelector('small').textContent = l ? T('lv' + l) : ''; }
$('p1').oninput = strength;
$('mk').onsubmit = async e => {
  e.preventDefault(); const a = $('p1').value, m = $('m1'), b = $('mkb'); m.textContent = ''; if (a.length < 10 || a !== $('p2').value){ m.textContent = T('ePw1'); return; }
  b.disabled = true; b.querySelector('span').textContent = T('wait');
  try {
    const k = await C.generateKey({ name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']), pub = await C.exportKey('jwk', k.publicKey), id = four(await hex(pub.n)), priv = await seal(await C.exportKey('pkcs8', k.privateKey), a, id);
    /* essai avant de rendre les fichiers : la clé privée relue avec ce mot de passe doit ouvrir ce que la clé publique a fermé */
    const back = await unseal(priv, a), rsa = await C.importKey('pkcs8', back.raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']), probe = crypto.getRandomValues(new Uint8Array(32));
    if (b64(await C.decrypt({ name: 'RSA-OAEP' }, rsa, await C.encrypt({ name: 'RSA-OAEP' }, k.publicKey, probe))) !== b64(probe)) throw new Error('essai');
    made = { id, priv, pub: JSON.stringify({ app: 'amvora', type: 'public', id, key: { kty: 'RSA', n: pub.n, e: pub.e } }), got: {} }; $('p1').value = $('p2').value = ''; strength(); keysReady();
  } catch(err){ m.textContent = String(err && err.message || err); }
  b.disabled = false; b.querySelector('span').textContent = T('mH');
};
function keysReady(){
  const step = (k, name, text) => h('div', { class: 'step' + (made.got[k] ? ' done' : '') }, btn(T(k), made.got[k] ? '' : 'main', () => { save(name, text); made.got[k] = true; keysReady(); }, made.got[k] ? 'check' : 'down', { id: k }), h('small', {}, T(k + 'S')));
  $('mk').hidden = true; $('ready').hidden = false; $('ready').replaceChildren(h('p', { class: 'chk ok' }, ico('check'), h('span', {}, T('made'))), step('d1', 'amvora-cle-privee.json', made.priv), step('d2', 'amvora-cle-publique.json', made.pub), h('p', { class: 'soft' }, T('fp', '\u2066' + made.id + '\u2069')), h('p', { class: 'note warn' }, ico('warn'), h('span', {}, T('lost'))));
}
window.onbeforeunload = e => { if (made && !made.got.d1){ e.preventDefault(); return ''; } };
$('vk').onsubmit = async e => {
  e.preventDefault(); const m = $('m3'), f = $('f3').files[0], n = $('p5').value, b = $('vkb'); m.className = 'msg'; m.textContent = ''; if (!f){ m.textContent = T('eKey'); return; } if (n && n.length < 10){ m.textContent = T('lv1'); return; }
  b.disabled = true;
  try { const k = await unseal(await f.text(), $('p4').value); if (n){ save('amvora-cle-privee.json', await seal(k.raw, n, k.id)); } m.className = 'msg good'; m.textContent = n ? T('changed') : T('good', '\u2066' + k.id + '\u2069'); $('p4').value = $('p5').value = ''; }
  catch(err){ m.textContent = err && err.k ? T(err.k) : T('eKey'); }
  b.disabled = false;
};
document.querySelectorAll('[data-see]').forEach(b => { b.onclick = () => { const i = $(b.dataset.see), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', String(on)); if (b.dataset.see === 'p1') $('p2').type = i.type; }; });
document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { LG = +b.dataset.lang; keep.set('langue', ['fr', 'en', 'ar'][LG]); words(); }; });
document.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => go(b.dataset.v); });
const dark = matchMedia('(prefers-color-scheme: dark)'), theme = v => { document.documentElement.dataset.theme = v || (dark.matches ? 'dark' : 'light'); };
theme(keep.get('theme')); dark.onchange = () => theme(keep.get('theme')); $('theme').onclick = () => { const v = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; keep.set('theme', v); theme(v); };
document.querySelectorAll('[data-i]').forEach(e => e.prepend(ico(e.dataset.i))); words(); go('open');
