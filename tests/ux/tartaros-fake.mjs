/* Tartaros : un réseau inventé et un faux serveur qui répond comme les fonctions explorer_* (migration 20261228_explorer_scan.sql).
   Les empreintes sont de vraies SHA-256, donc la preuve se recalcule vraiment dans le navigateur. Tous les codes commencent par DEM- : ce ne sont les comptes de personne. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { context } from './device.mjs';

export const sha = s => crypto.createHash('sha256').update(s).digest('hex');
export const OWNER = 'DEM-OWNER1', MEMBER = 'DEM-7K2M9A';
const DAY = 864e5, MIN = 6e4;

/* un tirage toujours identique */
function dice(seed) { let h = seed >>> 0; return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; }

export function world({ days = 64, seed = 20261228, now = Date.now() } = {}) {
  const r = dice(seed), pick = list => list[Math.floor(r() * list.length)];
  const codes = [OWNER, MEMBER, 'DEM-4P8T1C', 'DEM-Q6R3XV', 'DEM-9HD2WL', 'DEM-B5N7YE', 'DEM-J1S8KF', 'DEM-U3G6ZT', 'DEM-C8V4MP', 'DEM-T2L9QH', 'DEM-E7X1RB', 'DEM-W4F5JD', 'DEM-N6Y3GS', 'DEM-K9A8UC'];
  const bag = [['send', 44], ['withdraw', 18], ['deposit', 14], ['swap', 12], ['buy', 7], ['sell', 3], ['vault', 2]].flatMap(([t, n]) => Array(n).fill(t));
  const money = t => Math.round(Math.exp(1.8 + r() * r() * 6.4) * 100) / 100;
  const who = { net: { who: 'network' }, out: { who: 'outside' }, key: { who: 'key' } };
  const times = [];
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(now - d * DAY), week = date.getDay() === 5 ? .45 : 1, n = Math.round((1.2 + (days - d) / days * 5.2) * week * (.5 + r()));
    for (let i = 0; i < n; i++) { const h = Math.min(23, Math.max(0, Math.round(14 + (r() + r() + r() - 1.5) * 9))); const x = new Date(date); x.setHours(h, Math.floor(r() * 60), Math.floor(r() * 60)); if (x.getTime() < now - 4 * MIN) times.push(x.getTime()); }
  }
  times.push(now - 7 * MIN, now - 21 * MIN, now - 58 * MIN); times.sort((a, b) => a - b);
  const txs = times.map((at, i) => {
    const type = pick(bag), a = codes[Math.floor(r() * r() * codes.length)]; let b = codes[Math.floor(r() * codes.length)]; if (b === a) b = codes[(codes.indexOf(a) + 1) % codes.length];
    const from = type === 'deposit' ? who.net : { code: a }, to = type === 'deposit' ? { code: b } : type === 'send' ? { code: b } : type === 'vault' ? who.key : /^(swap|buy|sell)$/.test(type) ? who.net : who.out;
    const age = times.length - i, state = i % 53 === 7 ? 'REJECTED' : age < 9 && age % 3 === 2 ? 'PENDING' : 'CONFIRMED';
    const x = { id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, type, state, from, to, at, reference: 'TXN' + String(3000000000 + i * 7919), usd: money(type), fee: type === 'withdraw' ? 1.25 : type === 'swap' ? .15 : null, block: null, digest: null };
    if (i % 71 === 40) { delete x.usd; x.asset = 'ETH'; x.amount = .05; }
    return x;
  });
  const blocks = [{ height: 0, prev: '0'.repeat(64), at: times[0] - 3600e3, lines: [] }], entries = [];
  const put = (x, state) => {
    let b = blocks[blocks.length - 1]; if (!b.height || b.lines.length === 50) blocks.push(b = { height: b.height + 1, lines: [] });
    const line = [x.id, x.reference, x.type, JSON.stringify(x.from), JSON.stringify(x.to), x.usd ?? x.amount, x.at / 1000, state].join('|'), digest = sha(line);
    b.lines.push(line); b.at = x.at + 4e4; entries.push({ tx: x.id, block: b.height, idx: b.lines.length, digest, line, state }); x.block = b.height; x.digest = digest;
  };
  txs.forEach((x, i) => { if (x.state !== 'CONFIRMED') return; put(x, 'CONFIRMED'); if (i % 61 === 30) { x.state = 'REFUNDED'; put(x, 'REFUNDED'); } });
  blocks.forEach((b, i) => {
    b.digests = entries.filter(e => e.block === b.height).map(e => e.digest); b.n = b.digests.length; b.root = sha(b.digests.join('')); b.epoch = String(b.at / 1000); if (i) b.prev = blocks[i - 1].hash;
    b.hash = sha(['AMVORA', b.height, b.prev, b.root, b.n, b.epoch].join('|')); delete b.lines;
  });
  const holdings = codes.map((c, i) => i === 13 ? [] : [{ asset: 'USDT', usd: Math.round(40 + r() * r() * 5200) }, ...(i % 2 ? [{ asset: 'USDC', usd: Math.round(r() * 90000) / 100 }] : []), ...(i % 3 === 0 ? [{ asset: 'ETH', amount: .4 }] : [])]);
  return { txs, blocks, entries, accounts: codes.map((code, i) => ({ code, since: times[0] - (30 - i) * DAY, holdings: holdings[i] })), owner: OWNER, member: MEMBER };
}

/* le faux serveur, exécuté dans la page à la place de la bibliothèque Supabase */
export const MOCK = `(() => {
  const X = window.__X, W = X.world, ss = window.sessionStorage, listeners = []; window.__calls = [];
  const signed = () => !!ss.getItem('mock-session'), aal = () => ss.getItem('mock-aal') || 'aal1';
  const role = () => !signed() || (X.mfa && aal() !== 'aal2') ? 'visitor' : X.as;
  const open = () => ss.getItem('mock-open') === '1', pays = () => ss.getItem('mock-pays') === '1', me = () => role() === 'member' ? W.member : W.owner;
  const err = m => ({ data: null, error: { message: m } }), ok = data => ({ data, error: null }), has = (x, c) => x.from.code === c || x.to.code === c;
  const mine = x => has(x, me()), sees = x => role() === 'owner' || (role() === 'member' && mine(x)), last = () => W.blocks[W.blocks.length - 1];
  const dir = (x, c) => x.to.code === c ? 'in' : x.from.code === c ? 'out' : null;
  const head = b => ({ height: b.height, hash: b.hash, prev: b.prev, at: b.at, block_ok: X.broken !== b.height, prev_ok: X.broken !== b.height - 1, next_ok: b === last() ? null : X.broken !== b.height });
  const value = x => Object.assign(x.usd != null ? { usd: x.usd } : { asset: x.asset, amount: x.amount }, x.fee != null ? { fee: x.fee } : {});
  const full = (x, c) => Object.assign({ reference: x.reference, dir: dir(x, c), from: x.from, to: x.to }, value(x));
  const sorted = () => W.txs.filter(x => role() === 'owner' || mine(x)).sort((p, q) => q.at - p.at || (q.id < p.id ? -1 : 1));
  const usd = l => Math.round(l.reduce((a, x) => a + (x.usd || 0), 0) * 100) / 100, vol = x => x.state === 'CONFIRMED' && x.type !== 'deposit' && x.type !== 'bonus';
  const F = {
    visit_list() { if (role() !== 'owner') return err('forbidden'); const t = Date.now(); return ok([{ site: 'amvora', path: '/exchange/', ip: '10.0.0.1', ua: 'Mozilla/5.0 (iPhone) Safari', hits: 3, last_at: new Date(t - 6e4).toISOString(), email: null }, { site: 'tartaros', path: '/tartaros/', ip: '10.0.0.2', ua: 'Mozilla/5.0 (Linux; Android 10) Chrome/1', hits: 1, last_at: new Date(t - 2 * 864e5).toISOString(), email: 'a@b.test' }]); },
    login_failed() { return null; },
    explorer_status() {
      const r = role(), o = { role: r, public_feed: open(), public_amounts: pays(), needs_code: signed() && !!X.mfa && aal() !== 'aal2', now: Date.now() };
      if (r !== 'visitor' || open()) o.last = { height: last().height, hash: last().hash, at: last().at };
      if (signed()) Object.assign(o, { code: X.as === 'member' ? W.member : W.owner, pending: W.txs.filter(x => x.state === 'PENDING' && (r === 'owner' || mine(x))).length });
      if (r === 'owner') Object.assign(o, { blocks: W.blocks.length, entries: W.entries.length, operations: W.txs.length });
      return ok(o);
    },
    explorer_feed(a) {
      const r = role(); if (r === 'visitor' && !open()) return err('sign_in'); if (X.down) return err('TypeError: Failed to fetch');
      if (r === 'visitor') return ok({ next: null, items: W.txs.filter(x => x.digest).sort((p, q) => q.at - p.at).slice(0, a.p_limit).map(x => Object.assign({ key: x.digest, type: x.type, state: x.state, block: x.block, digest: x.digest, at: W.blocks[x.block].at }, pays() ? value(x) : {})) });
      const c = a.p_code && a.p_code.toUpperCase(), all = sorted().filter(x => (!a.p_state || x.state === a.p_state) && (!a.p_type || x.type === a.p_type) && (!a.p_from || x.at >= Date.parse(a.p_from)) && (!a.p_to || x.at < Date.parse(a.p_to)) && (!c || has(x, c)));
      const l = a.p_before ? all.slice(all.findIndex(x => x.id === a.p_before_id) + 1) : all, page = l.slice(0, a.p_limit), end = page[page.length - 1];
      return ok({ items: page.map(x => Object.assign({ key: x.digest || x.reference, type: x.type, state: x.state, at: x.at, block: x.block, digest: x.digest }, full(x, c || (r === 'member' ? me() : null)))),
        next: l.length > a.p_limit ? { at: new Date(end.at).toISOString(), id: end.id } : null, total: a.p_before ? null : all.length });
    },
    explorer_find(a) {
      const q = a.p_q.trim(), t = W.entries.find(x => x.digest === q); if (t) return ok({ type: 'tx', key: q });
      if (W.blocks.some(b => b.hash === q)) return ok({ type: 'block_hash', key: q });
      if (/^\\d+$/.test(q)) return ok((role() !== 'visitor' || open()) && W.blocks[+q] ? { type: 'block', key: +q } : { type: 'none' });
      const x = signed() && W.txs.find(y => y.reference === q.toUpperCase() && sees(y)); if (x) return ok({ type: 'tx', key: x.reference });
      return ok(role() === 'owner' && W.accounts.some(y => y.code === q.toUpperCase()) || (signed() && q.toUpperCase() === me()) ? { type: 'account', key: q.toUpperCase() } : { type: 'none' });
    },
    explorer_tx(a) {
      const k = a.p_key, e0 = W.entries.find(e => e.digest === k.toLowerCase()), x = e0 ? W.txs.find(y => y.id === e0.tx) : role() !== 'visitor' && W.txs.find(y => y.reference === k.toUpperCase() && sees(y));
      if (!x) return ok({ found: false });
      const list = W.entries.filter(e => e.tx === x.id), e = list[list.length - 1], b = e && W.blocks[e.block];
      const o = { found: true, role: role(), mine: signed() && mine(x), type: x.type, state: x.state, at: x.at, sealed: list.some(y => y.state === x.state), history: list.map(y => Object.assign(head(W.blocks[y.block]), { state: y.state, digest: y.digest, intact: X.tampered !== y.digest })) };
      if (sees(x)) o.private = { reference: x.reference, dir: dir(x, me()), from: x.from, to: x.to };
      if (sees(x) || pays()) o.value = value(x);
      if (e && (role() !== 'visitor' || open())) o.depth = last().height - e.block;
      if (e && role() === 'owner') o.check = { height: b.height, prev: b.prev, hash: b.hash, root: b.root, n: b.n, epoch: b.epoch, idx: e.idx, digest: e.digest, line: X.lied === e.digest ? e.line + '0' : e.line, digests: b.digests };
      return ok(o);
    },
    explorer_blocks(a) {
      const r = role(); if (r === 'visitor' && !open()) return err('sign_in');
      const l = W.blocks.slice().reverse().filter(b => a.p_before == null || b.height < a.p_before).slice(0, a.p_limit), low = l.length ? l[l.length - 1].height : 0, inside = b => W.entries.filter(e => e.block === b.height).map(e => W.txs.find(x => x.id === e.tx));
      return ok({ blocks: l.map(b => Object.assign(head(b), r === 'owner' ? { n: b.n, size: b.n, usd: usd(inside(b)) } : r === 'member' ? { mine: inside(b).filter(mine).length } : { n: b.n, size: b.n })), next: low > 0 ? low : null });
    },
    explorer_block(a) {
      const r = role(); if (r === 'visitor' && !open() && a.p_hash == null) return err('sign_in');
      const b = a.p_hash != null ? W.blocks.find(x => x.hash === a.p_hash.toLowerCase()) : W.blocks[a.p_height]; if (!b) return ok({ found: false });
      const o = Object.assign({ found: true, role: r }, head(b)); if (r === 'visitor' && !open()) return ok(Object.assign(o, { items: null }));
      o.depth = last().height - b.height; if (r !== 'member') o.n = b.n; o.size = b.n; if (r === 'owner') Object.assign(o, { root: b.root, epoch: b.epoch, digests: b.digests });
      o.items = W.entries.filter(e => e.block === b.height).map(e => [e, W.txs.find(x => x.id === e.tx)]).filter(p => r !== 'member' || mine(p[1])).map(([e, x]) => Object.assign({ key: e.digest, type: x.type, state: e.state, digest: e.digest, at: x.at, block: b.height, idx: e.idx, intact: X.tampered !== e.digest }, sees(x) ? full(x, r === 'member' ? me() : null) : pays() ? value(x) : {}));
      return ok(o);
    },
    wallet_link_view(a) {
      const l = JSON.parse(ss.getItem('mock-links') || '[]').find(x => x.code === a.p_code && !x.off); if (!l) return ok({ found: false });
      const p = W.accounts.find(x => x.code === W.member);
      return ok(Object.assign({ found: true, code: W.member.slice(0, 3) + '###' + W.member.slice(-3), now: Date.now(), expires: Date.now() + 864e5 }, l.balance ? { holdings: p.holdings } : {}, l.ops ? { ops: walletOps(false, false) } : {}, l.withdrawals ? { withdrawals: walletOps(true, false) } : {}));
    },
    wallet_link_mine() { return role() === 'visitor' ? err('sign_in') : ok({ links: JSON.parse(ss.getItem('mock-links') || '[]').filter(l => !l.off), ops: walletOps(true, true).concat(walletOps(false, true)) }); },
    wallet_link_create(a) { const l = JSON.parse(ss.getItem('mock-links') || '[]'), code = String(l.length + 1).padStart(16, 'a'); l.push({ id: 'L' + l.length, code, balance: a.p_balance, ops: a.p_ops, withdrawals: a.p_withdrawals, expires: Date.now() + a.p_days * 864e5 }); ss.setItem('mock-links', JSON.stringify(l)); return ok({ code }); },
    wallet_link_revoke(a) { const l = JSON.parse(ss.getItem('mock-links') || '[]'); l.find(x => x.id === a.p_id).off = true; ss.setItem('mock-links', JSON.stringify(l)); return ok({ ok: true }); },
    wallet_hide(a) { const h = JSON.parse(ss.getItem('mock-hidden') || '[]').filter(x => x !== a.p_tx); if (a.p_hidden) h.push(a.p_tx); ss.setItem('mock-hidden', JSON.stringify(h)); return ok({ ok: true }); },
    explorer_account(a) {
      if (role() === 'visitor') return err('sign_in');
      const c = a.p_code.trim().toUpperCase(), p = W.accounts.find(x => x.code === c); if (!p || (role() !== 'owner' && c !== me())) return ok({ found: false });
      const l = W.txs.filter(x => has(x, c)), way = d => l.filter(x => dir(x, c) === d), sum = l2 => usd(l2.filter(x => x.state === 'CONFIRMED'));
      return ok({ found: true, code: c, mine: c === me(), since: p.since, holdings: p.holdings, n: l.length, first: l.length ? Math.min(...l.map(x => x.at)) : null, last: l.length ? Math.max(...l.map(x => x.at)) : null, in_n: way('in').length, in_usd: sum(way('in')), out_n: way('out').length, out_usd: sum(way('out')) });
    },
    explorer_accounts() { return role() !== 'owner' ? err('forbidden') : ok({ accounts: W.accounts.map(p => { const l = W.txs.filter(x => has(x, p.code)); return Object.assign({ n: l.length, last: l.length ? Math.max(...l.map(x => x.at)) : null }, p); }) }); },
    explorer_stats(a) {
      const r = role(); if (r === 'visitor' && !open()) return err('sign_in');
      const cash = r !== 'visitor' || pays(), day = ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); }, name = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const all = W.txs.filter(x => (r !== 'member' || mine(x)) && (!a.p_code || has(x, a.p_code.toUpperCase()))), today = day(Date.now()), span = a.p_days || Math.max(1, ...all.map(x => Math.round((today - day(x.at)) / 864e5) + 1)), away = x => Math.round((today - day(x.at)) / 864e5);
      const w = all.filter(x => away(x) < span), b = all.filter(x => away(x) >= span && away(x) < 2 * span), days = [...Array(span)].map(() => [0, cash ? 0 : null]), hours = {}, types = {}, states = {}, flows = {}, sizes = Array(7).fill(0); let max = null;
      for (const x of w) {
        const i = span - 1 - away(x), d = new Date(x.at), hk = (d.getDay() + 6) % 7 + 1 + ',' + d.getHours(); days[i][0]++; hours[hk] = (hours[hk] || 0) + 1; states[x.state] = (states[x.state] || 0) + 1;
        const t = types[x.type] = types[x.type] || { type: x.type, n: 0, usd: cash ? 0 : null }; t.n++; if (cash && x.state === 'CONFIRMED') t.usd += x.usd || 0;
        const f = x.from.code || x.from.who, g = x.to.code || x.to.who, k = f + '>' + g, y = flows[k] = flows[k] || { from: f, to: g, n: 0, usd: 0 }; y.n++; if (vol(x)) y.usd += x.usd || 0;
        if (vol(x) && x.usd != null) { if (cash) days[i][1] += x.usd; sizes[[10, 50, 100, 500, 1000, 10000].filter(e => x.usd >= e).length]++; if (!max || x.usd > max.usd) max = { usd: x.usd, type: x.type, at: name(day(x.at)), key: x.digest }; }
      }
      const sum = l => cash ? usd(l.filter(vol)) : null;
      return ok({ from: name(new Date(today - (span - 1) * 864e5)), to: name(today), money: cash, days, types: Object.values(types).sort((p, q) => q.n - p.n), states, hours: Object.entries(hours).map(([k, n]) => [...k.split(',').map(Number), n]), total: { n: w.length, usd: sum(w) }, prev: a.p_days ? { n: b.length, usd: sum(b) } : null,
        unpriced: cash ? w.filter(x => vol(x) && x.usd == null).length : null, sizes: cash ? sizes : null, max: cash ? max : null, flows: r === 'visitor' ? null : Object.values(flows).sort((p, q) => q.n - p.n) });
    },
    explorer_public_set(a) { if (role() !== 'owner') return err('forbidden'); if (a.p_on != null) ss.setItem('mock-open', a.p_on ? '1' : '0'); if (a.p_amounts != null) ss.setItem('mock-pays', a.p_amounts ? '1' : '0'); return ok({ public_feed: open(), public_amounts: pays() }); },
    amvora_verify() { return role() !== 'owner' ? err('forbidden') : ok({ ok: true, blocks: W.blocks.length, entries: W.entries.length, bad_block: null, altered: [] }); }
  };
  function walletOps(out, own) {
    const hidden = JSON.parse(ss.getItem('mock-hidden') || '[]');
    return W.txs.filter(x => has(x, W.member) && (x.type === 'withdraw') === out && (own || !hidden.includes(x.id))).sort((p, q) => q.at - p.at).slice(0, 25)
      .map(x => Object.assign({ at: x.at, type: x.type, state: x.state, dir: dir(x, W.member), value: value(x), digest: x.digest || null }, own ? { id: x.id, hidden: hidden.includes(x.id) } : {}));
  }
  const session = () => signed() ? { user: { id: 'u-' + X.as, email: ss.getItem('mock-session') } } : null, emit = ev => listeners.forEach(f => f(ev, session()));
  window.supabase = { createClient: (url, key, opts) => {
    window.__clientOpts = { storageKey: opts.auth.storageKey, sessionOnly: opts.auth.storage === window.sessionStorage }; window.__opts = opts;
    return {
      rpc: async (fn, args) => { window.__calls.push([fn, args]); if (X.wait) await new Promise(f => setTimeout(f, X.wait)); if (X.offline) return err('TypeError: Failed to fetch'); return F[fn] ? JSON.parse(JSON.stringify(F[fn](args || {}))) : err('unknown ' + fn); },
      auth: {
        getSession: async () => ({ data: { session: session() }, error: null }),
        onAuthStateChange: f => { listeners.push(f); setTimeout(() => f('INITIAL_SESSION', session()), 0); return { data: { subscription: { unsubscribe() {} } } }; },
        signInWithPassword: async ({ email, password }) => { if (password === 'wrong') return { error: { message: 'Invalid login credentials' } }; ss.setItem('mock-session', email); ss.setItem('mock-aal', 'aal1'); emit('SIGNED_IN'); return { data: {}, error: null }; },
        signOut: async o => { window.__signOut = o; ss.removeItem('mock-session'); ss.removeItem('mock-aal'); emit('SIGNED_OUT'); return { error: null }; },
        mfa: {
          getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: aal(), nextLevel: X.mfa ? 'aal2' : 'aal1' }, error: null }),
          listFactors: async () => ({ data: { totp: [{ id: 'f1', status: 'verified' }] }, error: null }),
          challengeAndVerify: async ({ code }) => { if (code !== '123456') return { error: { message: 'bad' } }; ss.setItem('mock-aal', 'aal2'); emit('MFA_CHALLENGE_VERIFIED'); return { error: null }; }
        }
      }
    };
  } };
})();`;

/* une page de Tartaros prête à l'emploi. o : width, height, scale, scheme, query, hash, signed, open (fil public), pays (montants publics), clock, world, x (as: 'member', mfa, down, offline, broken, tampered, lied) */
export function CSP() {
  const v = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  return v.headers.filter(h => h.source.startsWith('/tartaros')).flatMap(h => h.headers).find(h => h.key === 'Content-Security-Policy')?.value || '';
}

export async function openTartaros(browser, url, o = {}) {
  const ctx = await context(browser, { viewport: { width: o.width || 1280, height: o.height || 900 }, deviceScaleFactor: o.scale || 1, colorScheme: o.scheme || 'light', reducedMotion: o.calm ? 'reduce' : 'no-preference', locale: 'fr-FR', hasTouch: !!o.touch, isMobile: !!o.touch, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] }, o.machine);
  const page = await ctx.newPage(), logs = [], w = o.world || world(); page.setDefaultTimeout(14000);
  page.on('pageerror', e => logs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });
  await page.addInitScript(([w2, x, flags]) => {
    window.__X = Object.assign({ world: w2, as: 'owner' }, x);
    document.addEventListener('securitypolicyviolation', e => console.error('CSP violation: ' + e.violatedDirective + ' ' + e.blockedURI));
    if (sessionStorage.getItem('mock-init')) return; sessionStorage.setItem('mock-init', '1');
    if (flags.signed) { sessionStorage.setItem('mock-session', 'proprio@example.com'); sessionStorage.setItem('mock-aal', 'aal1'); }
    if (flags.open) sessionStorage.setItem('mock-open', '1'); if (flags.pays) sessionStorage.setItem('mock-pays', '1');
  }, [w, o.x || {}, { signed: o.signed, open: o.open, pays: o.pays }]);
  if (o.clock) await page.clock.install();                                                       /* horloge pilotée : dix secondes d'attente se passent en un instant */
  await page.route('**/js/vendor/supabase-2.45.4/supabase.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: MOCK }));
  const asked = []; await page.route('https://data-api.binance.vision/**', r => { asked.push(r.request().url()); return o.noprice ? r.abort() : r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: r.request().url().includes('klines') ? '[[0,"3000","3000","3000","3000","1"]]' : '{"price":"3100"}' }); });
  /* chaque essai tourne sous la protection réellement envoyée en ligne (vercel.json -> _headers) */
  const policy = CSP();
  if (policy) await page.route(u => u.pathname === '/tartaros/', async r => { const got = await r.fetch(); await r.fulfill({ response: got, headers: { ...got.headers(), 'content-security-policy': policy } }); });
  await page.goto(url + 'tartaros/' + (o.query || '?lang=fr') + (o.hash || ''));
  await page.waitForSelector('#view h1');
  return { page, ctx, logs, w, asked };
}
