/* Tartaros, l’explorateur du réseau Amvora (/tartaros, 20.1.1.84 ; nommé en 20.1.1.85) : le second site. Vrai navigateur, vraie politique de sécurité, faux serveur qui répond comme les
   fonctions explorer_*. Ce qu'on vérifie : un visiteur ne voit ni nom ni montant ni référence, la preuve d'une transaction, la chaîne (même couleur
   des deux côtés d'un lien), le fil en direct, la connexion (et la double vérification), les gestes du propriétaire, l'arabe, les petits écrans. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './harness.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = process.env.SHOTS || '';

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const now = Date.now();
function world() {
  const txs = [
    ['send', 'CONFIRMED', 'USDT', 25, 'out', true], ['bill', 'CONFIRMED', 'OMR', 7.5, 'out', true], ['topup', 'CONFIRMED', 'OMR', 1, null, false],
    ['withdraw', 'PENDING', 'BTC', 0.0021, 'out', true], ['deposit', 'CONFIRMED', 'OMR', 120, 'in', false], ['swap', 'CONFIRMED', 'USDC', 40, 'out', false],
    ['transfer', 'CONFIRMED', 'OMR', 33, 'out', false], ['send', 'CONFIRMED', 'ETH', 0.05, 'in', true], ['service', 'CONFIRMED', 'OMR', 3, 'out', false],
    ['transfer', 'REJECTED', 'OMR', 9, 'out', true], ['topup', 'CONFIRMED', 'OMR', 2, null, false], ['bill', 'CONFIRMED', 'OMR', 12, null, false],
    ['send', 'CONFIRMED', 'SOL', 1.2, 'out', false], ['deposit', 'CONFIRMED', 'OMR', 50, 'in', true], ['buy', 'CONFIRMED', 'BTC', 0.001, null, false],
    ['vault', 'CONFIRMED', 'USDT', 5, 'out', false], ['send', 'CONFIRMED', 'USDT', 10, 'out', false], ['topup', 'CONFIRMED', 'OMR', 1.5, null, false],
    ['bill', 'CONFIRMED', 'OMR', 4, null, false], ['transfer', 'CONFIRMED', 'OMR', 8, 'out', false], ['send', 'CONFIRMED', 'BNB', 0.3, 'out', false],
    ['deposit', 'CONFIRMED', 'OMR', 15, 'in', false]
  ].map(([type, state, asset, amount, dir, mine], i) => ({ id: 'id-' + i, type, state, asset, amount, dir, mine, at: now - (i * 47 + 3) * 60000,
    reference: 'REF' + String(10000000 + i), digest: state === 'CONFIRMED' ? sha('tx' + i) : null, block: null }));
  const blocks = [{ height: 0, hash: sha('b0'), prev: '0'.repeat(64), at: now - 864e5 * 9 }];
  for (let h = 1; h <= 5; h++) blocks.push({ height: h, hash: sha('b' + h), prev: blocks[h - 1].hash, at: now - (6 - h) * 3600e3 * 5 });
  const sealed = txs.filter(x => x.digest);
  sealed.forEach((x, i) => { x.block = 5 - Math.floor(i / 4); if (x.block < 1) x.block = 1; });
  return { txs, blocks };
}

/* le faux serveur, exécuté dans la page à la place de la bibliothèque Supabase */
const MOCK = `(() => {
  const X = window.__X, W = X.world, ss = window.sessionStorage;
  const listeners = []; window.__calls = [];
  const signed = () => !!ss.getItem('mock-session');
  const aal = () => ss.getItem('mock-aal') || 'aal1';
  const role = () => !signed() || (X.mfa && aal() !== 'aal2') ? 'visitor' : X.as;
  const open = () => ss.getItem('mock-open') === '1';
  const err = m => ({ data: null, error: { message: m } });
  const head = b => ({ height: b.height, hash: b.hash, prev: b.prev, at: b.at, block_ok: X.broken !== b.height, prev_ok: true, next_ok: b.height < W.blocks.length - 1 ? true : null });
  const bn = b => W.txs.filter(x => x.block === b).length;
  const visible = x => role() === 'owner' || x.mine;
  const item = x => ({ key: x.digest || x.reference, type: x.type, state: x.state, at: x.at, block: x.block, digest: x.digest, reference: x.reference, asset: x.asset, amount: x.amount, dir: x.dir });
  const pub = x => ({ type: x.type, state: x.state, block: x.block, digest: x.digest, at: x.at });
  const F = {
    explorer_status() { const r = role(); const o = { role: r, public_feed: open(), needs_code: signed() && !!X.mfa && aal() !== 'aal2', now: Date.now() };
      if (r !== 'visitor' || open()) o.last = head(W.blocks[W.blocks.length - 1]);
      if (r === 'owner') Object.assign(o, { blocks: W.blocks.length, entries: W.txs.filter(x => x.digest).length, pending: W.txs.filter(x => x.state === 'PENDING').length });
      return { data: o, error: null }; },
    explorer_feed(a) { const r = role(); if (r === 'visitor' && !open()) return err('sign_in');
      if (X.down) return err('TypeError: Failed to fetch');
      let l = W.txs.slice().sort((p, q) => q.at - p.at);
      if (r === 'visitor') return { data: { items: l.filter(x => x.digest).slice(0, a.p_limit).map(pub), next: null }, error: null };
      l = l.filter(x => r === 'owner' || x.mine); if (a.p_state) l = l.filter(x => x.state === a.p_state);
      if (a.p_before) l = l.slice(l.findIndex(x => x.id === a.p_before_id) + 1);
      const page = l.slice(0, a.p_limit);
      return { data: { items: page.map(item), next: l.length > a.p_limit ? { at: new Date(page[page.length - 1].at).toISOString(), id: page[page.length - 1].id } : null }, error: null }; },
    explorer_find(a) { const q = a.p_q; const t = W.txs.find(x => x.digest === q); if (t) return { data: { type: 'tx', key: q }, error: null };
      if (W.blocks.some(b => b.hash === q)) return { data: { type: 'block_hash', key: q }, error: null };
      if (/^\\d+$/.test(q)) return { data: (role() !== 'visitor' || open()) && W.blocks[+q] ? { type: 'block', key: +q } : { type: 'none' }, error: null };
      const r = signed() && W.txs.find(x => x.reference === q.toUpperCase() && visible(x));
      return { data: r ? { type: 'tx', key: r.reference } : { type: 'none' }, error: null }; },
    explorer_tx(a) { const k = a.p_key, x = W.txs.find(y => y.digest === k) || (role() !== 'visitor' && W.txs.find(y => y.reference === k.toUpperCase() && visible(y)));
      if (!x) return { data: { found: false }, error: null };
      const b = x.block == null ? null : W.blocks[x.block];
      const o = { found: true, role: role(), mine: x.mine, type: x.type, state: x.state, at: x.at, sealed: !!b,
        history: b ? [Object.assign(head(b), { state: x.state, digest: x.digest, intact: X.tampered !== x.digest })] : [] };
      if (role() === 'owner' || (role() === 'member' && x.mine)) o.private = { reference: x.reference, asset: x.asset, amount: x.amount, fee: 0, dir: x.dir };
      return { data: o, error: null }; },
    explorer_blocks(a) { if (role() === 'visitor' && !open()) return err('sign_in');
      const l = W.blocks.slice().reverse().filter(b => a.p_before == null || b.height < a.p_before).slice(0, a.p_limit);
      return { data: { blocks: l.map(b => Object.assign(head(b), role() === 'owner' ? { n: bn(b.height) } : {})), next: l.length && l[l.length - 1].height > 0 ? l[l.length - 1].height : null }, error: null }; },
    explorer_block(a) { if (role() === 'visitor' && !open() && a.p_hash == null) return err('sign_in');
      const b = a.p_hash != null ? W.blocks.find(x => x.hash === a.p_hash) : W.blocks[a.p_height]; if (!b) return { data: { found: false }, error: null };
      const o = Object.assign({ found: true, role: role() }, head(b), role() === 'owner' ? { n: bn(b.height) } : {});
      if (role() === 'visitor' && !open()) return { data: Object.assign(o, { items: null }), error: null };
      o.items = W.txs.filter(x => x.block === b.height && (role() !== 'member' || x.mine)).map(x => Object.assign({ type: x.type, state: x.state, digest: x.digest, intact: true },
        role() === 'owner' || (role() === 'member' && x.mine) ? { reference: x.reference, asset: x.asset, amount: x.amount, dir: x.dir } : {}));
      return { data: o, error: null }; },
    explorer_public_set(a) { if (role() !== 'owner') return err('forbidden'); ss.setItem('mock-open', a.p_on ? '1' : '0'); return { data: { public_feed: a.p_on }, error: null }; },
    amvora_verify() { if (role() !== 'owner') return err('forbidden'); return { data: { ok: true, blocks: W.blocks.length, entries: W.txs.filter(x => x.digest).length, bad_block: null, altered: [] }, error: null }; }
  };
  const emit = ev => listeners.forEach(f => f(ev, signed() ? { user: { id: 'u-' + X.as, email: ss.getItem('mock-session') } } : null));
  const session = () => signed() ? { user: { id: 'u-' + X.as, email: ss.getItem('mock-session') } } : null;
  window.supabase = { createClient: (url, key, opts) => {
    window.__clientOpts = { storageKey: opts.auth.storageKey, sessionOnly: opts.auth.storage === window.sessionStorage };
    return {
      rpc: async (fn, args) => { window.__calls.push([fn, args]); if (X.offline) return err('TypeError: Failed to fetch'); return F[fn] ? F[fn](args || {}) : err('unknown ' + fn); },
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

const { srv, url } = await serve(0);
const browser = await chromium.launch();
let failed = 0;
async function open(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.width || 1180, height: o.height || 860 }, deviceScaleFactor: o.scale || 1, colorScheme: o.scheme || 'light', locale: 'fr-FR', serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const logs = []; page.on('pageerror', e => logs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });
  await page.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => console.error('CSP violation: ' + e.violatedDirective + ' ' + e.blockedURI)); });
  const w = o.world || world();
  await page.addInitScript(([w, x]) => { window.__X = Object.assign({ world: w, as: 'owner' }, x); }, [w, o.x || {}]);
  if (o.signed) await page.addInitScript(() => { if (!sessionStorage.getItem('mock-init')) { sessionStorage.setItem('mock-init', '1'); sessionStorage.setItem('mock-session', 'proprio@example.com'); sessionStorage.setItem('mock-aal', 'aal1'); } });
  if (o.open) await page.addInitScript(() => { if (!sessionStorage.getItem('mock-openinit')) { sessionStorage.setItem('mock-openinit', '1'); sessionStorage.setItem('mock-open', '1'); } });
  await page.route('**/js/vendor/supabase-2.45.4/supabase.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: MOCK }));
  await page.goto(url + 'tartaros/' + (o.query || '?lang=fr') + (o.hash || ''));
  await page.waitForSelector('#view h1');
  return { page, ctx, logs, w };
}
const text = async (page, sel = '#view') => (await page.locator(sel).innerText()).replace(/\s+/g, ' ');
const go = async (page, hash, wait = 'h1') => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(120); await page.waitForSelector('#view ' + wait); };
const noLogs = logs => assert.deepEqual(logs, [], 'erreurs : ' + logs.join(' | '));
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'défilement horizontal');
async function test(name, fn) {
  try { await fn(); console.log('  ok  ', name); }
  catch (e) { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); }
}

await test('visiteur : la recherche et l’explication, aucune opération, rien de privé, connexion gardée dans l’onglet', async () => {
  const { page, ctx, logs } = await open();
  assert.match(await text(page), /Vérifier une transaction.*Comment une transaction est vérifiée.*Une empreinte.*Un bloc.*Une chaîne/);
  assert.equal(await page.locator('#view .x-list').count(), 0, 'pas de fil pour un visiteur');
  assert.deepEqual(await page.evaluate(() => window.__calls.map(c => c[0])), ['explorer_status']);
  assert.deepEqual(await page.evaluate(() => window.__clientOpts), { storageKey: 'amvora-explorer', sessionOnly: true });
  assert.equal((await text(page, '#accountText')).trim(), 'Se connecter');
  assert.equal(await text(page, '.x-name'), 'TARTAROS'); assert.match(await page.title(), /^Tartaros — /);
  await go(page, '#/transactions'); assert.match(await text(page), /Réservé aux personnes connectées/);
  await go(page, '#/blocks'); assert.match(await text(page), /Réservé aux personnes connectées/);
  noLogs(logs); await ctx.close();
});

await test('visiteur : un lien collé montre « Authentique » et la preuve, sans nom ni montant ni référence', async () => {
  const { page, ctx, logs, w } = await open();
  const x = w.txs[0];
  await page.fill('#find input', 'https://y.amvora.workers.dev/tartaros/#/tx/' + x.digest.toUpperCase());
  await page.click('#find button');
  await page.waitForSelector('.x-verdict.ok');
  const s = await text(page);
  assert.match(s, /Authentique Inscrite au registre Amvora et inchangée depuis\./);
  assert.match(s, /Opération Envoi État Confirmée/);
  assert.match(s, /Les montants et les noms restent privés/);
  assert.ok(!/USDT|REF1000|Montant −/.test(s), 'aucun montant ni référence : ' + s);
  assert.equal(await page.locator('.x-step').count(), 4);
  assert.equal(await page.locator('.x-dot.no').count(), 0);
  assert.equal(await page.locator('.x-step a').getAttribute('href'), '#/hash/' + w.blocks[x.block].hash, 'un visiteur ouvre le bloc par son empreinte');
  await page.click('[data-act="copy"].x-btn');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), url + 'tartaros/#/tx/' + x.digest);
  await page.click('[data-act="qr"]'); await page.waitForSelector('#qr svg');
  assert.ok((await page.locator('#qr svg path').getAttribute('d')).length > 200, 'un vrai code QR');
  await page.click('.x-step a'); await page.waitForFunction(() => /vérifié/.test(document.querySelector('.x-verdict h1')?.textContent || ''));
  assert.match(await text(page), /Bloc \d vérifié.*Connectez-vous pour voir vos opérations de ce bloc/);
  noLogs(logs); await ctx.close();
});

await test('visiteur : empreinte inconnue « Introuvable » ; une référence demande de se connecter', async () => {
  const { page, ctx, logs, w } = await open();
  await page.fill('#find input', 'f'.repeat(64)); await page.click('#find button');
  await page.waitForFunction(() => document.querySelector('#findMsg').textContent);
  assert.match(await text(page, '#findMsg'), /Rien ne correspond/);
  await page.fill('#find input', w.txs[0].reference); await page.click('#find button');
  await page.waitForFunction(() => /connectez-vous/.test(document.querySelector('#findMsg').textContent));
  await go(page, '#/tx/' + 'a'.repeat(64), '.x-verdict');
  assert.match(await text(page), /Introuvable Ceci n’est pas dans le registre Amvora/);
  noLogs(logs); await ctx.close();
});

await test('propriétaire connecté : compteurs, chaîne (même couleur des deux côtés), fil avec montants, détail avec référence', async () => {
  const { page, ctx, logs, w } = await open({ signed: true });
  await page.waitForSelector('#feed a.x-row');
  const s = await text(page);
  assert.match(s, /6 ?blocs scellés.*inscriptions.*1 ?en cours/);
  assert.match(s, /La chaîne/); assert.match(s, /25 USDT/);
  assert.equal(await page.locator('#chain .x-blk').count(), 4);
  const pairs = await page.locator('#chain .x-blk').evaluateAll(els => els.map(e => { const [p, h] = e.querySelectorAll('.x-pair'); return { p: p.textContent, pc: p.className, h: h.textContent, hc: h.className }; }));
  for (let i = 1; i < pairs.length; i++) { assert.equal(pairs[i].p, pairs[i - 1].h, 'le précédent reprend l’empreinte'); assert.equal(pairs[i].pc, pairs[i - 1].hc, 'même couleur'); assert.notEqual(pairs[i].hc, pairs[i - 1].hc); }
  assert.equal(await page.locator('#feed .x-row:not(.head)').count(), 8);
  assert.equal(await text(page, '#accountText'), 'Mon accès');
  await page.click('#feed .x-row:not(.head) >> nth=0'); await page.waitForSelector('.x-verdict');
  assert.match(await text(page), new RegExp('Montant −25 USDT Référence ' + w.txs[0].reference));
  noLogs(logs); await ctx.close();
});

await test('propriétaire : toutes les transactions, filtres, « Voir plus », blocs et bloc', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/transactions' });
  await page.waitForSelector('#feed a.x-row');
  assert.equal(await page.locator('#feed .x-row:not(.head)').count(), 20);
  await page.click('[data-act="more"]'); await page.waitForFunction(() => document.querySelectorAll('#feed .x-row:not(.head)').length === 22);
  assert.equal(await page.locator('[data-act="more"]').count(), 0);
  await page.click('[data-act="filter"][data-v="PENDING"]'); await page.waitForFunction(() => document.querySelectorAll('#feed .x-row:not(.head)').length === 1);
  assert.match(await text(page, '#feed'), /Retrait En cours −0,0021 BTC Pas encore inscrite/);
  await page.click('#feed a.x-row'); await page.waitForSelector('.x-verdict.wait');
  assert.match(await text(page), /En cours Elle sera inscrite au registre dès sa confirmation/);
  assert.equal(await page.locator('.x-step').count(), 0);
  await go(page, '#/blocks', '.x-row');
  assert.equal(await page.locator('#blocks .x-row').count(), 6);
  await page.click('#blocks a[href="#/block/5"]'); await page.waitForSelector('.x-verdict.ok');
  assert.match(await text(page), /Bloc 5 vérifié.*Opérations du bloc/);
  assert.equal(await page.locator('.x-list a.x-row').count(), 4);
  noLogs(logs); await ctx.close();
});

await test('le fil est en direct : une nouvelle opération arrive sans recharger ; une coupure se dit', async () => {
  const { page, ctx, logs } = await open({ signed: true });
  await page.waitForSelector('#feed a.x-row');
  await page.evaluate(() => window.__X.world.txs.push({ id: 'neuf', type: 'send', state: 'CONFIRMED', asset: 'USDT', amount: 99, dir: 'out', mine: true, at: Date.now(), reference: 'REF99999999', digest: 'c'.repeat(64), block: 5 }));
  await page.waitForSelector('#feed .x-row.x-new', { timeout: 12000 });
  assert.match(await text(page, '#feed .x-row.x-new'), /Envoi Confirmée −99 USDT/);
  await page.evaluate(() => { window.__X.down = true; });
  await page.waitForFunction(() => /Connexion perdue/.test(document.querySelector('#live').textContent), null, { timeout: 12000 });
  assert.equal(await page.locator('#feed .x-row:not(.head)').count(), 8, 'la dernière lecture reste affichée');
  noLogs(logs); await ctx.close();
});

await test('membre : ses opérations seulement, pas de compteurs ni de montant des autres', async () => {
  const { page, ctx, logs, w } = await open({ signed: true, x: { as: 'member' } });
  await page.waitForSelector('#feed a.x-row');
  const s = await text(page);
  assert.match(s, /Vos dernières opérations/); assert.ok(!/blocs scellés|120 OMR/.test(s), s);
  const other = w.txs.find(x => !x.mine && x.digest);
  await go(page, '#/tx/' + other.digest, '.x-verdict');
  assert.match(await text(page), /Authentique.*Les montants et les noms restent privés/);
  noLogs(logs); await ctx.close();
});

await test('anomalie : une empreinte modifiée est dite, jamais « Authentique »', async () => {
  const w = world();
  const { page, ctx, logs } = await open({ world: w, x: { tampered: w.txs[0].digest }, hash: '#/tx/' + w.txs[0].digest });
  await page.waitForSelector('.x-verdict.bad');
  assert.match(await text(page), /Anomalie détectée/);
  assert.ok(await page.locator('.x-dot.no').count() >= 1);
  noLogs(logs); await ctx.close();
});

await test('connexion : mauvais mot de passe, double vérification, puis déconnexion de cet onglet seulement', async () => {
  const { page, ctx, logs } = await open({ x: { mfa: true }, hash: '#/account' });
  await page.fill('#login [name=email]', 'proprio@example.com'); await page.fill('#login [name=password]', 'wrong'); await page.click('#login button');
  await page.waitForFunction(() => document.querySelector('#err').textContent);
  assert.match(await text(page, '#err'), /E-mail ou mot de passe incorrect/);
  await page.fill('#login [name=password]', 'bon-mot-de-passe'); await page.click('#login button');
  await page.waitForSelector('#code');
  await page.fill('#code [name=code]', '000000'); await page.click('#code button');
  await page.waitForFunction(() => document.querySelector('#err') && document.querySelector('#err').textContent);
  await go(page, '#/transactions'); assert.match(await text(page), /Réservé aux personnes connectées/, 'sans le code, rien de plus qu’un visiteur');
  await go(page, '#/account', '#code');
  await page.fill('#code [name=code]', '123456'); await page.click('#code button');
  await page.waitForSelector('[data-act="check"]');
  assert.match(await text(page), /Propriétaire du réseau proprio@example\.com/);
  await page.click('[data-act="signout"]'); await page.waitForSelector('#login');
  assert.deepEqual(await page.evaluate(() => window.__signOut), { scope: 'local' }, 'la session de l’application n’est pas fermée');
  noLogs(logs); await ctx.close();
});

await test('propriétaire : contrôle de la chaîne ; ouvrir le fil demande une seconde confirmation', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/account' });
  await page.waitForSelector('[data-act="check"]');
  await page.click('[data-act="check"]'); await page.waitForFunction(() => /Chaîne intacte/.test(document.querySelector('#checked').textContent));
  assert.equal(await page.locator('[role=switch]').getAttribute('aria-checked'), 'false');
  await page.click('[role=switch]');
  assert.equal(await page.evaluate(() => window.__calls.filter(c => c[0] === 'explorer_public_set').length), 0, 'rien avant la confirmation');
  await page.click('[data-act="publicyes"]');
  await page.waitForFunction(() => document.querySelector('[role=switch]') && document.querySelector('[role=switch]').getAttribute('aria-checked') === 'true');
  assert.deepEqual(await page.evaluate(() => window.__calls.find(c => c[0] === 'explorer_public_set')[1]), { p_on: true });
  await page.click('[role=switch]');
  await page.waitForFunction(() => document.querySelector('[role=switch]').getAttribute('aria-checked') === 'false');
  noLogs(logs); await ctx.close();
});

await test('fil ouvert aux visiteurs : types et états, jamais de montant ni de référence', async () => {
  const { page, ctx, logs } = await open({ open: true });
  await page.waitForSelector('#feed a.x-row');
  const s = await text(page);
  assert.ok(!/OMR|USDT|BTC|REF1000|Montant/.test(s), s);
  assert.equal(await page.locator('#feed .x-row:not(.head)').count(), 8);
  await go(page, '#/transactions', '#feed a.x-row');
  assert.equal(await page.locator('.x-filters').count(), 0);
  noLogs(logs); await ctx.close();
});

await test('arabe, anglais, téléphone : sens de lecture, langue gardée, aucun défilement horizontal, thème', async () => {
  const { page, ctx, logs } = await open({ signed: true, width: 360, height: 740, query: '?lang=ar' });
  await page.waitForSelector('#feed a.x-row');
  assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  assert.match(await text(page, '#nav'), /الرئيسية.*المعاملات.*الكتل/);
  await noOverflow(page);
  for (const h of ['#/transactions', '#/blocks', '#/about', '#/account', '#/verify']) { await go(page, h); await page.waitForTimeout(250); await noOverflow(page); }
  await page.selectOption('#lang', 'en'); await page.waitForFunction(() => document.documentElement.dir === 'ltr');
  assert.match(await text(page), /Check a transaction/);
  assert.equal(await page.evaluate(() => localStorage.getItem('amvora-explorer-lang')), 'en');
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('#theme');
  assert.notEqual(await page.evaluate(() => document.documentElement.dataset.theme), before);
  await go(page, '#/'); await page.waitForSelector('#feed a.x-row'); await noOverflow(page);
  noLogs(logs); await ctx.close();
});

await test('mise en page : outils sur la ligne du nom, menu jamais coupé, champ de recherche plein, à six largeurs et trois langues', async () => {
  for (const width of [1280, 1100, 900, 390, 360, 320]) for (const lang of ['fr', 'en', 'ar']) {
    const { page, ctx, logs } = await open({ width, height: 800, query: '?lang=' + lang });
    const m = await page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      const b = box('.x-brand'), tl = box('.x-tools'), i = box('#find input');
      return { sameRow: tl.top < b.bottom && b.top < tl.bottom, input: i.height, name: box('.x-sub').width,
        clipped: [...document.querySelectorAll('#nav a, .x-tools > *, .x-brand')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5 || r.width < 1; }).map(e => e.textContent.trim() || e.id),
        label: document.querySelector('#account').textContent.trim(), over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const at = width + ' ' + lang;
    assert.ok(m.sameRow, 'outils passés à la ligne : ' + at);
    assert.ok(m.input >= 48, 'champ écrasé (' + m.input + ') : ' + at);
    assert.deepEqual(m.clipped, [], 'coupé : ' + at);
    assert.ok(m.name > 20, 'nom du site absent : ' + at);
    assert.ok(m.label.length > 1, 'le bouton d’accès garde son nom : ' + at);
    assert.ok(m.over <= 1, 'défilement horizontal : ' + at);
    noLogs(logs); await ctx.close();
  }
});

await test('serveur muet : l’écran le dit et propose de réessayer', async () => {
  const { page, ctx } = await open({ x: { offline: true } });
  assert.match(await text(page), /Le serveur ne répond pas.*Réessayer/);
  await page.evaluate(() => { window.__X.offline = false; });
  await page.click('[data-act="retry"]'); await page.waitForSelector('#find');
  await ctx.close();
});

await test('le service worker de l’application laisse ce site au réseau ; aucun emoji', async () => {
  const rule = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/if \(\/(\^.*?)\/\.test\(url\.pathname\)\) return;\s*\/\* Tartaros/);
  assert.ok(rule, 'règle du service worker');
  for (const p of ['/tartaros', '/tartaros/', '/tartaros/app.js', '/explorer/']) assert.match(p, new RegExp(rule[1]));
  for (const p of ['/', '/index.html', '/tartarosx']) assert.doesNotMatch(p, new RegExp(rule[1]));
  /* l'adresse d'un jour d'avant (liens déjà copiés) mène au nouveau nom */
  const red = fs.readFileSync(path.join(ROOT, '_redirects'), 'utf8');
  assert.match(red, /^\/explorer \/tartaros\/ 307$/m); assert.match(red, /^\/explorer\/\* \/tartaros\/:splat 307$/m);
  for (const f of ['tartaros/app.js', 'tartaros/index.html', 'tartaros/site.css'])
    assert.ok(!/\p{Extended_Pictographic}/u.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), 'emoji dans ' + f);
});

if (SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (name, o, hash, sel) => { const { page, ctx, w } = await open(o); if (hash) await go(page, typeof hash === 'function' ? hash(w) : hash, sel || 'h1'); else if (sel) await page.waitForSelector(sel); await page.waitForTimeout(700); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!o.full }); await ctx.close(); };
  await shot('accueil', { signed: true, scale: 2, width: 1100, height: 1150 }, null, '#feed a.x-row');
  await shot('preuve', { scale: 2, width: 1100, height: 1150, full: true }, w => '#/tx/' + w.txs[0].digest, '.x-step');
  await shot('telephone', { signed: true, scale: 2, width: 390, height: 844, scheme: 'dark' }, null, '#feed a.x-row');
  await shot('arabe', { signed: true, scale: 2, width: 390, height: 844, query: '?lang=ar' }, null, '#feed a.x-row');
  await shot('visiteur', { scale: 2, width: 390, height: 844 }, null, '.x-how');
}

await browser.close(); srv.close();
console.log(failed ? failed + ' échec(s)' : 'tout passe');
process.exit(failed ? 1 : 0);
