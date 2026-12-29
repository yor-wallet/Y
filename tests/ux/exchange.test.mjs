/* Le site complet Amvora (/exchange/, 20.1.1.90 ; demande du propriétaire : « exactement comme Binance mais avec les couleurs et le logo de Amvora »).
   Vrai navigateur, vraie politique de sécurité, faux serveur et faux marché (exchange-bench.mjs) ; aucun réseau externe. Ce qu'on vérifie : les 47 pages dans
   les trois langues, sur ordinateur et sur téléphone ; les cours en direct et ce qui s'affiche quand le marché ne répond pas (jamais un chiffre inventé) ;
   convertir, acheter, Spot (prix garanti, prix expiré, coupure : le même ordre, jamais deux) ; déposer, retirer, envoyer ; connexion, inscription, mot de passe
   oublié, double vérification ; ordres, historique, notifications telles que le vrai serveur les écrit ; identité, sécurité ; contraste.
   Trois essais tournent à la fois. ONLY=<mot> : seulement les essais dont le nom contient ce mot. TIMES=1 : les plus longs. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, openSite, rule } from './exchange-bench.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = path.join(ROOT, 'exchange'), ONLY = process.env.ONLY || '';
const { srv, url } = await serve(), browser = await launch();

const flat = s => String(s).replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
const open = (to, o) => openSite(browser, url, '/exchange/' + to, o);
const text = async (page, sel = '#view') => flat(await page.locator(sel).first().innerText());
const all = async (page, sel) => (await page.locator(sel).allInnerTexts()).map(flat);
const until = (page, fn, arg, timeout = 14000) => page.waitForFunction(fn, arg, { timeout });
/* attend qu'un élément dise ce qu'on attend (phrase ou expression) */
const says = async (page, sel, v) => { try { await until(page, ([s, x, r]) => { const t = (document.querySelector(s)?.innerText || '').replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim(); return r ? new RegExp(x).test(t) : t.includes(x); }, [sel, v instanceof RegExp ? v.source : v, v instanceof RegExp]); } catch(e){ throw new Error(sel + ' ne dit pas « ' + v + ' » mais « ' + await text(page, sel).catch(() => 'rien') + ' »'); } };
const at = page => page.evaluate(() => location.pathname + location.search + location.hash);
const lands = (page, p) => until(page, x => location.pathname + location.search === '/exchange/' + x, p);
/* suivre un lien du site, sans recharger */
const go = async (page, to) => { await page.evaluate(h => { document.querySelector('#view').firstElementChild?.setAttribute('data-old', ''); const a = document.createElement('a'); a.href = h; document.body.appendChild(a); a.click(); a.remove(); }, '/exchange/' + to); await until(page, () => !document.querySelector('#view > [data-old]') && document.querySelector('#view h1')); };
const calls = (page, n) => page.evaluate(x => (window.__calls || []).filter(c => c.n === x).map(c => c.a), n);
const six = async (page, id, code) => { await page.waitForSelector('#' + id); await page.locator('#' + id).pressSequentially(code); };
const end = async s => { assert.deepEqual(s.errors, [], 'erreurs : ' + s.errors.slice(0, 4).join(' | ')); await s.close(); };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, a + ' ≈ ' + b), shut = page => until(page, () => !document.querySelector('[role=dialog]')), esc = async page => { await page.keyboard.press('Escape'); await shut(page); };

/* toutes les adresses publiées, lues sur le disque */
const LIST = (function walk(d, p){ return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !(p === '' && /^(src|img)$/.test(e.name))).flatMap(e => walk(path.join(d, e.name), p + e.name + '/')).concat(fs.existsSync(path.join(d, 'index.html')) ? [p] : []); })(OUT, '').sort();
const MINE = LIST.filter(p => p.startsWith('my/')), DOOR = ['login/', 'register/', 'reset/'], OPEN = LIST.filter(p => !p.startsWith('my/') && !DOOR.includes(p));

const queue = [], test = (name, fn) => { if (!ONLY || name.includes(ONLY)) queue.push([name, fn]); };

/* ---------- les pages ---------- */
/* interdits à l'écran : une valeur cassée partout ; une autre marque et le mot administrateur partout sauf dans la politique de confidentialité (texte officiel de l'application : source publique des cours, qui voit les pièces d'identité) */
const BROKEN = /undefined|\bNaN\b|\[object|\bnull\b|Infinity/, BANNED = /binance|\bBNBChain\b|undefined|\bNaN\b|\[object|\bnull\b|Infinity|administrat|\badmin\b|مسؤول(?!ي)|المشرف|الإدارة/i;
const look = page => page.evaluate(() => {
  const v = document.querySelector('#view'), attrs = [...document.querySelectorAll('[alt],[title],[aria-label],[placeholder]')].flatMap(e => ['alt', 'title', 'aria-label', 'placeholder'].map(a => e.getAttribute(a) || ''));
  return { h1: v.querySelectorAll('h1').length, title: document.title, wide: document.documentElement.scrollWidth - innerWidth, said: document.body.innerText + '\n' + document.title + '\n' + attrs.join('\n'), dead: [...document.querySelectorAll('a[href=""],a[href="#"]')].length, dir: document.documentElement.dir, lang: document.documentElement.lang,
    unnamed: [...document.querySelectorAll('button,a[href]')].filter(b => b.checkVisibility({ visibilityProperty: true }) && !b.textContent.trim() && !b.getAttribute('aria-label') && !b.querySelector('img[alt]:not([alt=""]),[aria-label]')).map(b => b.outerHTML.slice(0, 120)), links: [...document.querySelectorAll('a[href]')].filter(a => a.origin === location.origin).map(a => decodeURI(a.pathname)) };
});
const SEEN = new Set();
for (const [lang, w] of [['en', 1440], ['fr', 1440], ['ar', 1440], ['en', 390], ['fr', 390], ['ar', 390], ['fr', 1024], ['ar', 768], ['fr', 320]]) test('pages : les ' + LIST.length + ', ' + lang + ', ' + w + ' px', async () => {
  for (const member of [false, true]) {
    const s = await open(member ? 'my/dashboard/' : '', { lang, w, h: w < 600 ? 844 : 900, touch: w < 600, signedIn: member, theme: member ? 'light' : 'dark', wait: 0 }), { page } = s;
    for (const p of member ? MINE.concat(['', 'convert/', 'buy/', 'trade/BTC_USDT/']) : OPEN.concat(DOOR)) {
      await go(page, p); await until(page, () => !document.querySelector('#view .sk')).catch(() => {}); const r = await look(page), where = p + ' (' + lang + ', ' + w + ')';
      assert.equal(r.h1, 1, 'un seul titre : ' + where); assert.ok(r.wide <= 0, 'dépasse de ' + r.wide + ' px : ' + where); assert.equal(r.dead, 0, 'lien vide : ' + where);
      assert.deepEqual(r.unnamed, [], 'bouton sans nom : ' + where); const said = r.said, m = (p === 'privacy/' ? BROKEN : BANNED).exec(said); assert.ok(!m, where + ' dit « ' + (m && said.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')) + ' »');
      assert.deepEqual([r.lang, r.dir], [lang, lang === 'ar' ? 'rtl' : 'ltr']); assert.match(r.title, / \| Amvora$|Amvora/); if (lang === 'ar') assert.match(r.said, /[\u0621-\u064a]{4}/, where);
      r.links.forEach(l => SEEN.add(l));
    }
    await end(s);
  }
  for (const l of SEEN) if (!/^\/exchange\//.test(l)) assert.match(l, /^\/(welcome\/?|tartaros\/?|privacy|terms|downloads?\/.*|assets\/.*|)$/, 'lien inattendu hors du site : ' + l); else if (!/\.\w+$/.test(l)) assert.ok(LIST.includes(l.slice(10)), 'lien vers une page qui n’existe pas : ' + l);
});

test('fichiers : titre, description et adresse propres à chaque page ; espace privé hors des moteurs ; aucun script écrit dans la page ; versions à jour', async () => {
  const v = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT, f))).digest('hex').slice(0, 10), titles = new Map(), ver = { 'app.js': v('app.js'), 'app.css': v('app.css'), 'boot.js': v('boot.js') };
  for (const p of LIST) {
    const h = fs.readFileSync(path.join(OUT, p, 'index.html'), 'utf8'), t = /<title>([^<]+)<\/title>/.exec(h)[1], hidden = p.startsWith('my/') || DOOR.includes(p);
    assert.ok(!titles.has(t), 'titre en double : ' + p + ' et ' + titles.get(t)); titles.set(t, p); assert.match(t, /Amvora/);
    assert.equal(/<meta name="robots" content="noindex/.test(h), hidden, 'moteurs de recherche : ' + p); if (!hidden){ assert.match(h, /<meta name="description" content="[^"]{20,}"/, p); assert.ok(h.includes('<link rel="canonical" href="https://y.amvora.workers.dev/exchange/' + p + '"'), 'adresse : ' + p); }
    assert.ok([...h.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].every(m => /\bsrc=/.test(m[1]) && !m[2].trim()), 'script dans la page : ' + p); assert.ok(!/\son\w+=/.test(h), 'geste écrit dans la page : ' + p);
    for (const f of Object.keys(ver)) assert.ok(h.includes('/exchange/' + f + '?v=' + ver[f]), 'version de ' + f + ' : ' + p + ' (relancer node tools/build-exchange.mjs)');
    for (const m of h.matchAll(/(?:src|href)="(\/(?!\/)[^"?#]+\.\w+)/g)) assert.ok(fs.existsSync(path.join(ROOT, m[1])), 'fichier absent : ' + m[1] + ' dans ' + p);
  }
  const js = fs.readFileSync(path.join(OUT, 'app.js'), 'utf8').replaceAll('data-api.binance.vision', '').replaceAll('data-stream.binance.vision', ''); assert.ok(!/binance/i.test(js), 'le nom d’une autre plateforme est dans le code publié');
  assert.ok(!/service_role|sk_live|xkeysib/.test(js), 'secret'); assert.match(rule(), /script-src 'self';/);
  /* chaque texte existe dans les trois langues */
  const src = fs.readdirSync(path.join(OUT, 'src')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(OUT, 'src', f), 'utf8')).join('\n'), Q = "'(?:[^'\\\\]|\\\\.)*'", ok = [...src.matchAll(new RegExp('\\bL\\((' + Q + '),\\s*(' + Q + '),\\s*(' + Q + ')\\)', 'g'))]; assert.ok(ok.length > 900, String(ok.length));
  for (const m of ok) if (/[a-z]{3}/i.test(m[1]) && !/^'<|^' <|ICO/.test(m[1])) assert.ok(/[\u0621-\u064a]/.test(m[3]) || !/[a-z]{4}/i.test(m[1].replace(/<[^>]+>|USD|USDT|Amvora|Spot/g, '')), 'arabe absent : ' + m[1]);
});

test('branchement : politique de sécurité stricte en ligne, hors du mode hors ligne de l’application, sources non publiées, plan du site', async () => {
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), h = read('_headers'), csp = h.split('\n/exchange*\n')[1].split('\n\n')[0]; assert.ok(csp.includes('  ! Content-Security-Policy\n  Content-Security-Policy: ' + rule()), 'relancer node tools/vercel-to-cloudflare.mjs'); assert.ok(!/unsafe-inline/.test(/script-src[^;]*/.exec(csp)[0]) && /default-src 'none'/.test(csp) && /frame-ancestors 'none'/.test(csp));
  { const v = JSON.parse(read('vercel.json')), all = h.split('\n\n').slice(1); for (const r of v.headers.filter(x => x.source.includes('/exchange'))) for (const x of r.headers) for (const p of r.source.replace(/\(\.\*\)/, '*').replace(/\\/g, '').replace(/^(.*)\((.*)\)$/, (m, a, b) => b.split('|').map(q => a + q).join('|')).split('|')) assert.ok(all.some(b => b.startsWith(p + '\n') && b.includes('  ' + x.key + ': ' + x.value)), p + ' ' + x.key + ' : relancer node tools/vercel-to-cloudflare.mjs'); }
  const skip = /if \((\/\^[^\n]+?\/)\.test\(url\.pathname\)\) return;/.exec(read('sw.js').split('\n').find(l => l.includes('exchange')))[1], re = new RegExp(skip.slice(1, -1).replace(/\\\//g, '/')); assert.ok(re.test('/exchange/') && re.test('/exchange') && re.test('/exchange/trade/BTC_USDT/') && !re.test('/') && !re.test('/js/app.js') && !re.test('/exchanges'));
  assert.match(read('.assetsignore'), /^\/exchange\/src$/m); assert.match(read('_redirects'), /^\/exchange\/src\/\* \/exchange\/ 307$/m); assert.equal(/version:'([\d.]+)'/.exec(read('js/data/reference-data.js'))[1], /fp-shell-v([\d.]+)'/.exec(read('sw.js'))[1]);
  const map = [...read('sitemap.xml').matchAll(/<loc>https:\/\/y\.amvora\.workers\.dev\/exchange\/([^<]*)<\/loc>/g)].map(m => m[1]).sort(); assert.deepEqual(map, OPEN.filter(p => !['privacy/', 'terms/'].includes(p)).sort(), 'plan du site : relancer node tools/build-exchange.mjs');
});

test('adresse inconnue : la page « 404 » du site, sans invention', async () => {
  const s = await open('nimporte/', {}); assert.equal(await text(s.page, 'h1'), 'This page does not exist'); await s.page.click('#view a.b'); await lands(s.page, ''); assert.deepEqual(s.errors, ['404 : /exchange/nimporte/']); await s.close();
  const t = await open('', {}); for (const p of ['price/dollar/', 'trade/DOGE_USDT/', 'my/admin/']) { await go(t.page, p); assert.equal(await text(t.page, 'h1'), 'This page does not exist', p); } await end(t);
});

/* ---------- les cours ---------- */
test('cours en direct : le même prix partout, il change dès que le marché change ; favoris et classements', async () => {
  const s = await open('', { live: true }), { page } = s;
  await until(page, () => [...document.querySelectorAll('[data-px=BTC]')].every(e => /97,000\.00/.test(e.textContent))); assert.ok(await page.locator('[data-px=BTC]').count() >= 1);
  await until(page, () => /^\+2\.11%$/.test((document.querySelector('[data-ch=BTC]') || {}).textContent)); s.tick('BTC', 97123.45); await until(page, () => [...document.querySelectorAll('[data-px=BTC]')].every(e => /97,123\.45/.test(e.textContent)));
  await go(page, 'markets/'); const rows = await all(page, '#mb > a.tr'); assert.equal(rows.length, 13, 'une ligne par crypto suivie'); assert.ok(rows.every(r => /\$/.test(r) && /%/.test(r)), rows.find(r => !/%/.test(r)));
  await page.locator('[data-fav=SOL]').first().click(); assert.match(await page.evaluate(() => localStorage.getItem('amvora-site-fav')), /SOL/); assert.equal(await page.locator('[data-fav=SOL]').first().getAttribute('aria-pressed'), 'true');
  await go(page, 'markets/rankings/'); const up = (await all(page, '#view .up')).map(x => parseFloat(x.replace('+', ''))).filter(isFinite); assert.ok(up.length >= 3);
  await go(page, 'price/bitcoin/'); await until(page, () => /97,123\.45/.test(document.querySelector('#view').innerText)); assert.match(await text(page), /Bitcoin/); s.tick('BTC', 96000); await until(page, () => /96,000\.00/.test(document.querySelector('#view').innerText)); await until(page, () => /^\+1\.05%$/.test((document.querySelector('#view [data-ch=BTC]') || {}).textContent));
  await end(s);
});

test('marché sans réponse : des tirets et une phrase, aucun chiffre inventé ; tout revient avec le marché', async () => {
  const s = await open('', { market: 'down', live: false, wait: 900 }), { page } = s, bare = () => page.evaluate(() => [...document.querySelectorAll('#view [data-px],#view [data-ch],#view [data-vol],#view [data-hi],#view [data-lo]')].map(e => e.textContent.trim()).filter(x => x !== '—'));
  for (const p of ['', 'markets/', 'price/', 'price/bitcoin/', 'convert/', 'buy/', 'trade/BTC_USDT/']) { await go(page, p); await page.waitForTimeout(250); assert.deepEqual(await bare(), [], 'chiffre inventé : ' + p); }
  assert.equal(await page.title(), 'BTC/USDT Spot | Amvora', 'pas de prix dans le titre'); await go(page, 'price/bitcoin/'); await says(page, '#view', 'The market is not answering.'); assert.ok(!/97,000/.test(await text(page)));
  s.mk.down = false; await until(page, () => /97,000\.00/.test((document.querySelector('#view [data-px=BTC]') || {}).textContent), null, 30000); const again = page.locator('.pcm button'); if (await again.first().isVisible().catch(() => false)) await again.first().click(); await until(page, () => [...document.querySelectorAll('.pcm')].every(e => !e.getClientRects().length));
  s.errors.splice(0, s.errors.length, ...s.errors.filter(e => !/ERR_FAILED|Failed to fetch|Failed to load/.test(e))); await end(s);
});

/* ---------- convertir, acheter, Spot ---------- */
const order = async (page, n = '100') => { await page.locator('[data-b=f] input').fill(n); await says(page, '#cvgo', 'Preview the conversion'); await page.click('#cvgo'); await page.waitForSelector('.ov.ord [data-ok], .ov .ord [data-ok], [data-ok]'); };
test('convertir, visiteur : estimation avec « ≈ », puis la connexion, et retour à la même conversion', async () => {
  const s = await open('convert/?from=USDT&to=ETH', {}), { page } = s; await page.locator('[data-b=f] input').fill('350'); await until(page, () => Number(document.querySelector('[data-b=t] input').value) === .1); assert.match(await text(page, '.cvp'), /3,500\.00/, 'le même cours que le serveur : 1 ETH = 3 500 USDT');
  assert.equal(await text(page, '#cvgo'), 'Log In or Sign Up'); await page.click('#cvgo'); await until(page, () => location.pathname === '/exchange/login/'); assert.match(decodeURIComponent(await at(page)), /\?next=\/exchange\/convert\/\?from=USDT&to=ETH/);
  await page.fill('#email', 'amira@gmail.com'); await page.keyboard.press('Enter'); await page.fill('#pass', 'Correct-1'); await page.keyboard.press('Enter'); await until(page, () => location.pathname === '/exchange/convert/'); assert.match(await at(page), /from=USDT&to=ETH/); await end(s);
});

test('convertir : montants refusés avec leur raison, prix fixé par le serveur, un seul ordre, « En cours », puis visible dans les ordres', async () => {
  const s = await open('convert/', { signedIn: true }), { page } = s, amt = page.locator('[data-b=f] input'), go1 = () => text(page, '#cvgo');
  assert.equal(await go1(), 'Enter an amount'); await amt.fill('0.5'); await says(page, '#cvgo', 'Minimum: the value of 1 USD'); await amt.fill('251'); await says(page, '#cvgo', 'Not enough USDT'); await amt.fill('12,5abc'); assert.equal(await amt.inputValue(), '12.5'); await page.click('[data-max]'); assert.equal(await amt.inputValue(), '250');
  await order(page); assert.deepEqual(await page.evaluate(() => { const q = window.__quotes[0]; return [q.from_asset, q.from_network, q.to_asset, q.to_network, q.from_amount]; }), ['USDT', 'tron', 'BTC', 'bitcoin', 100]);
  const w = await text(page, '[role=dialog]'); assert.match(w, /Confirm your order/); assert.match(w, /100 USDT/); assert.match(w, /0\.00103092 BTC/); assert.match(w, /1 BTC = 97,000(\.00)? USDT/); assert.match(w, /Fee 0 USDT/); assert.match(await text(page, '[data-ok]'), /^Convert \((2\d|30)\)$/);
  await page.click('[data-ok]'); await says(page, '[role=dialog]', 'Order placed'); const f = await text(page, '[role=dialog]'); assert.match(f, /In progress/); assert.ok(!/Completed|Confirmed/.test(f), f); assert.match(f, /Reference OMT/);
  const c = await calls(page, 'swap_execute'); assert.equal(c.length, 1); assert.equal(c[0].p_quote, 'q-1'); assert.match(c[0].p_idempotency_key, /^[0-9a-f-]{36}$/); assert.equal(c[0].p_pin_grant, null);
  await page.click('[role=dialog] a.b'); await lands(page, 'my/orders/'); await until(page, () => document.querySelectorAll('#ol tbody tr').length === 1); assert.match(await text(page, '#ol tbody tr'), /BTC\/USDT.*Buy.*In progress/); assert.match(await text(page, '[data-os1=open]'), /Open Orders \(1\)/); await end(s);
});

test('convertir : prix expiré → nouveau prix et nouvelle clé ; plus de 490 USD → code personnel, faux code refusé', async () => {
  const s = await open('convert/', { signedIn: true, fx: { quoteTtl: 5, usdtBal: 2000 } }), { page } = s; await order(page); await says(page, '[data-ok]', 'Get a new price'); assert.equal((await calls(page, 'swap_execute')).length, 0); await page.click('[data-ok]'); await says(page, '[data-ok]', /^Convert \(\d\)$/); await page.click('[data-ok]'); await says(page, '[role=dialog]', 'Order placed'); assert.deepEqual((await calls(page, 'swap_execute')).map(c => c.p_quote), ['q-2']); await page.keyboard.press('Escape');
  const t = await open('convert/', { signedIn: true, fx: { usdtBal: 2000 } }); await order(t.page, '600'); await t.page.click('[data-ok]'); await six(t.page, 'six', '000001'); await says(t.page, '.ov:last-of-type .err, .code .err', 'Wrong code. Attempts left: 4.'); assert.equal((await calls(t.page, 'swap_execute')).length, 0, 'rien ne part avec un faux code'); await six(t.page, 'six', '135790'); await until(t.page, () => (window.__calls || []).some(c => c.n === 'swap_execute')); assert.equal((await calls(t.page, 'swap_execute'))[0].p_pin_grant, 'grant-1'); await end(t); await end(s);
});

test('convertir, connexion coupée : la même demande est vérifiée (même prix, même clé), jamais une seconde ; si elle n’existe plus, la page le dit', async () => {
  const cut = { m: 'Failed to fetch', c: '', once: true }, s = await open('convert/', { signedIn: true, fx: { fail: { swap_execute: cut } } }), { page } = s; await order(page); await page.click('[data-ok]'); await says(page, '[role=dialog] .err', 'The connection was cut: the order may have been placed.'); assert.equal(await text(page, '[data-ok]'), 'Check again'); await page.click('[data-ok]'); await says(page, '[role=dialog]', 'Order placed');
  const c = await calls(page, 'swap_execute'); assert.equal(c.length, 2); assert.deepEqual([c[1].p_quote, c[1].p_idempotency_key], [c[0].p_quote, c[0].p_idempotency_key]); await end(s);
  const t = await open('convert/', { signedIn: true, fx: { quoteTtl: 5, fail: { swap_execute: cut } } }); await order(t.page); await t.page.click('[data-ok]'); await says(t.page, '[data-ok]', 'Check again'); await t.page.waitForTimeout(5200); await t.page.click('[data-ok]'); await says(t.page, '[role=dialog] .err', 'This order is no longer waiting. Look at your orders before trying again.'); assert.ok(!await t.page.locator('[data-ok]').isVisible()); assert.equal(new Set((await calls(t.page, 'swap_execute')).map(x => x.p_idempotency_key)).size, 1); await end(t);
});

test('convertir : choisir les cryptos, les inverser, changer de portefeuille, marché absent', async () => {
  const s = await open('convert/', { signedIn: true, fx: { twoNets: true } }), { page } = s; await page.click('.flip'); await until(page, () => /from=BTC&to=USDT/.test(location.search)); await page.click('[data-pick=t]'); await page.waitForSelector('[role=dialog] .res'); const l = await all(page, '[role=dialog] .rc'); assert.equal(l.length, 8, 'les huit cryptos échangeables, pas les treize'); assert.ok(!l.some(x => /DOGE|AVAX|ADA|POL|TRX/.test(x))); await page.click('[role=dialog] [data-s=ETH]'); await until(page, () => /from=BTC&to=ETH/.test(location.search));
  await go(page, 'convert/?from=USDT&to=BTC'); assert.equal(await page.locator('#cvw select option').count(), 2); await page.selectOption('#cvw select', { index: 1 }); await order(page, '30'); assert.equal(await page.evaluate(() => window.__quotes[0].from_network), 'ethereum'); await end(s);
  const t = await open('convert/', { signedIn: true, market: 'down', live: false }); await t.page.locator('[data-b=f] input').fill('100'); assert.equal(await t.page.locator('[data-b=t] input').inputValue(), '', 'pas d’estimation sans cours'); await t.close();
});

test('acheter et vendre : le montant d’un côté calcule l’autre, l’ordre part dans le bon sens', async () => {
  const s = await open('buy/', { signedIn: true }), { page } = s; assert.equal(await text(page, 'h1'), 'Buy BTC with USDT'); await page.fill('#byf', '97'); await until(page, () => Number(document.querySelector('#byt').value) === .001); await page.click('#bygo'); await page.waitForSelector('[data-ok]'); assert.deepEqual(await page.evaluate(() => { const q = window.__quotes[0]; return [q.from_asset, q.to_asset, q.from_amount, q.side]; }), ['USDT', 'BTC', 97, 'BUY']); assert.match(await text(page, '[data-ok]'), /^Buy BTC \(\d+\)$/); await esc(page);
  await page.click('[data-sd=sell]'); await says(page, 'h1', 'Sell BTC'); await page.fill('#byf', '0.005'); await until(page, () => Number(document.querySelector('#byt').value) === 485); await page.click('#bygo'); await until(page, () => (window.__quotes || []).length === 2); assert.deepEqual(await page.evaluate(() => { const q = window.__quotes[1]; return [q.from_asset, q.to_asset, q.from_amount, q.side]; }), ['BTC', 'USDT', .005, 'SELL']); await end(s);
});

test('Spot, ordinateur : carnet, échanges, graphique et titre suivent le marché ; ordre au marché, visible en bas de l’écran', async () => {
  const s = await open('trade/BTC_USDT/', { signedIn: true, wait: 900 }), { page } = s, num = l => l.map(x => Number(x.split(' ')[0].replace(/,/g, ''))); assert.equal(await page.title(), '97,000.00 | BTC/USDT | Amvora'); await says(page, '#net', 'Live');
  const a = num(await all(page, '#asks .bkr, #asks > *')).filter(Boolean), b = num(await all(page, '#bids .bkr, #bids > *')).filter(Boolean); assert.ok(a.length >= 8 && b.length >= 8, a.length + ' / ' + b.length); assert.ok(Math.min(...a) > Math.max(...b), 'ventes au-dessus des achats'); assert.deepEqual(b, [...b].sort((x, y) => y - x));
  s.tick('BTC', 97250.5); await until(page, () => document.title.startsWith('97,250.50 | ')); await until(page, () => /97,250\.50/.test(document.querySelector('#hits').innerText));
  await page.click('[data-bm=ask]'); assert.ok(!await page.locator('#bids').isVisible()); await page.click('[data-bm=all]'); await page.click('[data-iv="1h"]'); assert.equal(await page.evaluate(() => localStorage.getItem('amvora-site-iv')), '1h');
  const f = page.locator('.of.buy'); await f.locator('button.full').click(); await says(page, '.of.buy', 'Enter an amount.'); await f.locator('.ofi input').first().fill('0.4'); await f.locator('button.full').click(); await says(page, '.of.buy', 'The minimum is the value of 1 USD.'); await f.locator('.ofi input').first().fill('50'); await f.locator('button.full').click(); await page.waitForSelector('[data-ok]'); assert.deepEqual(await page.evaluate(() => { const q = window.__quotes[0]; return [q.from_asset, q.to_asset, q.from_amount, q.side]; }), ['USDT', 'BTC', 50, 'BUY']); await page.click('[data-ok]'); await says(page, '[role=dialog]', 'Order placed'); await page.locator('[role=dialog] button[data-x]').last().click(); await shut(page);
  await says(page, '[data-ot=open]', '1'); assert.match(await text(page, '#ords'), /BTC\/USDT.*In progress/); await page.click('[data-ot=hold]'); await says(page, '#ords', 'USDT'); await page.locator('.of.sell .sld input').fill('50'); await until(page, () => Number(document.querySelector('.of.sell .ofi input').value) === .005); await end(s);
});

test('Spot : la liste des paires, sept paires réelles ; carnet coupé puis rétabli sans mentir', async () => {
  const s = await open('trade/ETH_USDT/', { live: false, wait: 1200 }), { page } = s; assert.ok(!/^Live$/.test(await text(page, '#net')), 'pas « Live » sans flux'); await page.click('[data-pairs]'); await page.waitForSelector('[role=dialog] .rc'); assert.equal(await page.locator('[role=dialog] .rc').count(), 7); await esc(page); const l = await all(page, '#prs a.prw'); assert.equal(l.length, 7); await page.fill('#pq', 'sol'); await until(page, () => [...document.querySelectorAll('#prs a.prw')].filter(e => e.getClientRects().length).length === 1); await page.locator('#prs a.prw:visible').click(); await lands(page, 'trade/SOL_USDT/'); await until(page, () => /SOL\/USDT/.test(document.title)); await end(s);
});

test('Spot, téléphone : graphique, carnet, échanges et infos en onglets ; acheter ouvre une feuille', async () => {
  const s = await open('trade/BTC_USDT/', { signedIn: true, w: 390, h: 844, touch: true, wait: 700 }), { page } = s; for (const [k, sel] of [['book', '#asks'], ['hits', '#hits'], ['info', '#view'], ['chart', 'canvas']]) { await page.click('[data-mt2=' + k + ']'); await until(page, x => { const e = document.querySelector(x); return e && e.getClientRects().length; }, sel); }
  await page.click('.tbs [data-sheet=sell]'); const f = page.locator('.of.sell'); await until(page, () => document.querySelector('.of.sell').getClientRects().length); await f.locator('.ofi input').first().fill('0.002'); await f.locator('button.full').click(); await page.waitForSelector('[data-ok]'); assert.deepEqual(await page.evaluate(() => { const q = window.__quotes[0]; return [q.from_asset, q.to_asset, q.from_amount, q.side]; }), ['BTC', 'USDT', .002, 'SELL']); await end(s);
});

/* ---------- ce que le vrai serveur enregistre (formes relevées en base, valeurs inventées ici) ---------- */
const ago = h => new Date(Date.now() - h * 36e5).toISOString(), T = (i, kind, direction, asset, amount, status, meta, x) => Object.assign({ id: 't' + i, reference: 'YOR-TXN2026' + String(i).padStart(4, '0'), kind, direction, asset, network: null, amount, fee: 0, total: amount, status, note: null, meta, counterparty_yor_id: null, counterparty_name: null, created_at: ago(i * 3) }, x);
const TX = [
  T(1, 'CRYPTO_SWAP', 'OUT', 'USDT', 100, 'PENDING', { confirm: 'ADMIN', swap: { from_asset: 'USDT', from_network: 'tron', from_amount: 100, to_asset: 'BTC', to_network: 'bitcoin', to_amount: .00103, price: .0000103, usd_value: 100 } }),
  T(2, 'CRYPTO_SWAP', 'OUT', 'USDT', 50, 'CONFIRMED', { flow: 'SWAP', from: 'USDT', to: 'OMR', rate: .3845, toAmount: 19.22, swap: { from_asset: 'USDT', from_amount: 50, to_asset: 'OMR', to_amount: 19.22, price: .3845 } }),
  T(3, 'CRYPTO_SWAP', 'OUT', 'OMR', 20, 'CONFIRMED', { flow: 'SWAP', from: 'OMR', to: 'USDT', rate: 2.6, toAmount: 52, toNetwork: 'tron' }), T(4, 'CRYPTO_SWAP', 'OUT', 'ETH', .02, 'CONFIRMED', { destinationAmount: 70, rate: 3500, toAsset: 'USDT' }),
  T(5, 'CRYPTO_BUY', 'OUT', 'USDT', 25, 'CONFIRMED', { fiatAmount: 9.6, fiatCurrency: 'OMR', rate: .385 }), T(6, 'CRYPTO_SELL', 'OUT', 'BTC', .001, 'CONFIRMED', { fiatCurrency: 'OMR', fiatReceived: 37 }),
  T(7, 'CRYPTO_TRANSFER', 'OUT', 'USDT', 10, 'CONFIRMED', { confirm: 'AUTO' }, { counterparty_yor_id: 'YOR-ZZ1122', counterparty_name: 'Salim Al Harthy' }), T(8, 'CRYPTO_SEND', 'OUT', 'USDT', 30, 'PROCESSING', { address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', flow: 'WITHDRAW', networkFee: 1 }, { network: 'tron', fee: 1 }),
  T(9, 'FIAT_EXTERNAL', 'OUT', 'OMR', 12, 'CONFIRMED', { flow: 'SERVICE', serviceKind: 'BILL', serviceName: 'Omantel' }), T(12, 'CREDIT_TOPUP', 'OUT', 'OMR', 5, 'CONFIRMED', { topup: { operatorName: 'Ooredoo', phone: '98000000' } }), T(13, 'VAULT_IN', 'OUT', 'USDT', 5, 'CONFIRMED', { flow: 'USB_KEY', usbLabel: 'Cle' }),
  T(14, 'ADMIN_DEPOSIT', 'IN', 'OMR', 40, 'CONFIRMED', { note: 'Dépôt' }), T(15, 'FIAT_TRANSFER', 'IN', 'OMR', 20, 'REJECTED', {}, { counterparty_yor_id: 'YOR-ZZ1122', counterparty_name: 'Salim Al Harthy' }), T(16, 'SIGNUP_BONUS', 'IN', 'OMR', 1, 'CONFIRMED', {}), T(17, 'CRYPTO_BUY', 'OUT', '=HYPERLINK("x")', 1, 'CONFIRMED', {}) ];

test('historique : chaque forme de conversion se lit, noms cachés, filtres, fenêtre d’une opération, export', async () => {
  const s = await open('my/history/', { signedIn: true, fx: { tx: TX } }), { page } = s; await until(page, () => document.querySelectorAll('#hl tbody tr').length); let r = await all(page, '#hl tbody tr'); assert.equal(r.length, TX.length); const row = i => r[i - 1];
  assert.match(row(1), /0\.00103 BTC.*In progress/); assert.match(row(2), /19\.220 OMR/); assert.match(row(3), /52 USDT/); assert.match(row(4), /70 USDT/); assert.match(row(5), /\+25 USDT/, 'un achat entre'); assert.match(row(7), /Sal###rthy/); assert.ok(!r.join(' ').includes('Harthy'), 'nom entier'); assert.match(r.join(' '), /FRD-ZZ1122/);
  const pick = async (id, v, n) => { await page.selectOption('#' + id, v); await until(page, k => document.querySelectorAll('#hl tbody tr').length === k, n); }; await pick('ht', 'convert', TX.filter(t => /SWAP|BUY|SELL/.test(t.kind)).length); await page.selectOption('#hs', 'go'); await until(page, () => document.querySelectorAll('#hl tbody tr').length === 1); await page.click('[data-reset]'); await until(page, n => document.querySelectorAll('#hl tbody tr').length === n, TX.length); await pick('ha', 'BTC', 2); await page.click('[data-reset]'); await pick('hs', 'no', 1); await page.click('[data-reset]'); await page.selectOption('#hper', '7'); await page.selectOption('#hper', ''); await until(page, n => document.querySelectorAll('#hl tbody tr').length === n, TX.length);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-csv]')]), csv = fs.readFileSync(await d.path(), 'utf8').split('\r\n'); assert.match(d.suggestedFilename(), /^amvora-\d{4}-\d\d-\d\d\.csv$/); assert.equal(csv.length, TX.length + 1); assert.match(csv[1], /,USDT,-100,0\.00103,BTC,0,.*,In progress,YOR-TXN20260001$/); assert.ok(csv.some(l => l.includes("'=HYPERLINK")), 'une cellule qui commence par « = » n’est jamais une formule');
  await page.locator('#hl tbody tr').nth(7).click(); await page.waitForSelector('[role=dialog]'); const w = await text(page, '[role=dialog]'); assert.match(w, /TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE/); assert.match(w, /YOR-TXN20260008/); assert.match(w, /In progress/); await esc(page); await end(s);
  const e = await open('my/history/', { signedIn: true, fx: { emptyTx: true } }); await says(e.page, '#hl', 'Your operations will appear here.'); assert.ok(await e.page.locator('[data-csv]').isDisabled()); await end(e);
});

test('historique : quinze lignes par page ; ordres : en cours d’abord, puis l’historique avec ses filtres', async () => {
  const many = Array.from({ length: 34 }, (_, i) => T(i + 1, 'CRYPTO_TRANSFER', 'OUT', 'USDT', i + 1, 'CONFIRMED', {}, { counterparty_yor_id: 'YOR-ZZ1122', counterparty_name: 'Salim Al Harthy' })), s = await open('my/history/', { signedIn: true, fx: { tx: many } }), { page } = s; await until(page, () => document.querySelectorAll('#hl tbody tr').length === 15); await page.click('[data-pg="1"]'); await until(page, () => /2 \/ 3/.test(document.querySelector('.pgr').innerText)); await page.click('[data-pg="2"]'); await until(page, () => document.querySelectorAll('#hl tbody tr').length === 4); assert.ok(await page.locator('.pgr button').last().isDisabled()); await end(s);
  const t = await open('my/orders/', { signedIn: true, fx: { tx: TX } }); await until(t.page, () => document.querySelectorAll('#ol tbody tr').length === 1); assert.match(await text(t.page, '#ol tbody tr'), /BTC\/USDT.*Buy.*In progress/); await t.page.click('[data-os1=done]'); await until(t.page, () => document.querySelectorAll('#ol tbody tr').length === 3); const r = await all(t.page, '#ol tbody tr'); assert.ok(r.some(x => /ETH\/USDT.*Sell/.test(x)), r.join('\n')); assert.ok(r.every(x => /Completed/.test(x))); await t.page.selectOption('#od', 'sell'); await until(t.page, () => [...document.querySelectorAll('#ol tbody tr')].every(e => /Sell/.test(e.innerText))); await t.page.selectOption('#op', 'ETH'); await until(t.page, () => document.querySelectorAll('#ol tbody tr').length === 1); await end(t);
});

const ND = { SWAP_PENDING: [{ from_asset: 'USDT', from_amount: 100, to_asset: 'BTC', to_amount: .00103 }, 'Conversion in progress', '100 USDT → 0.00103 BTC'], SWAP_CONFIRMED: [{ from_asset: 'USDT', from_amount: 100, to_asset: 'BTC', to_amount: .00103 }, 'Conversion confirmed', '100 USDT → 0.00103 BTC'], CRYPTO_SWAP: [{ from: 'ETH', to: 'USDT', amount: .02 }, 'Conversion confirmed', '0.02 ETH → USDT'], CRYPTO_BUY: [{ amount: 25, asset: 'USDT' }, 'Purchase completed', '25 USDT'], CRYPTO_SELL: [{ amount: .001, asset: 'BTC' }, 'Sale completed', '0.001 BTC'],
  CRYPTO_SENT: [{ amount: 10, asset: 'USDT', to: 'Salim Al Harthy' }, 'Transfer sent', '10 USDT sent to Sal###rthy'], CRYPTO_RECEIVED: [{ amount: 10, asset: 'USDT', from: 'Khalid Al Rawahi' }, 'Funds received', 'You received 10 USDT from Kha###wahi'], CRYPTO_WITHDRAWAL: [{ amount: 30, asset: 'USDT', status: 'PROCESSING' }, 'Withdrawal in progress', '30 USDT'], WITHDRAWAL_DECISION: [{ status: 'APPROVED', amount: 20, currency: 'OMR' }, 'Withdrawal in progress', '20.000 OMR'], WITHDRAWAL_DECISION2: [{ status: 'PAID', amount: 20, currency: 'OMR' }, 'Withdrawal completed', '20.000 OMR'], WITHDRAWAL_DECISION3: [{ status: 'REJECTED', amount: 20, currency: 'OMR', reason: 'Wrong account' }, 'Withdrawal refused', '20.000 OMR returned to your balance. Wrong account'],
  TRANSFER_STATUS2: [{ status: 'REFUNDED', amount: 5, currency: 'OMR' }, 'Transfer cancelled', '5.000 OMR returned to your balance.'], TRANSFER_CONFIRMED: [{ amount: 5, currency: 'OMR' }, 'Transfer confirmed', '5.000 OMR'], TOPUP_CONFIRMED: [{ amount: 5, currency: 'OMR', operator: 'Ooredoo' }, 'Mobile credit confirmed', '5.000 OMR · Ooredoo'], KYC_DECISION: [{ status: 'VERIFIED' }, 'Identity verified', 'Your account is verified.'], KYC_DECISION2: [{ status: 'REJECTED', reason: 'Blurry' }, 'Verification not accepted', 'You can send new photos. Blurry'],
  SERVICE_DECISION: [{ status: 'CONFIRMED', amount: 12, currency: 'OMR' }, 'Service confirmed', '12.000 OMR'], USB_KEY: [{ amount: 5, asset: 'USDT', label: 'Cle' }, 'USB key used', '5 USDT · Cle'], CREDIT_DUE: [{ amount: 10, currency: 'OMR', due: '2027-01-05' }, 'Credit payment due', '10.000 OMR · 2027-01-05'], REWARD: [{ amount: 1, currency: 'OMR' }, 'Welcome bonus', '1.000 OMR'], DEPOSIT: [{ amount: 40, currency: 'OMR', from: 'Live X Digitale' }, 'Funds received', 'You received 40.000 OMR'], ANNOUNCEMENT: [{}, 'Server title', 'Server words'] };
test('notifications : chaque type du serveur a son titre et ses valeurs dans la langue de la personne, noms cachés ; lire, ouvrir', async () => {
  const notes = Object.keys(ND).map((k, i) => ({ id: 'n' + i, type: k.replace(/\d$/, ''), title: 'Server title', message: 'Server words', read: i > 3, transaction_id: null, data: ND[k][0], created_at: ago(i) })), s = await open('my/notifications/', { signedIn: true, fx: { tx: TX, notes } }), { page } = s; await page.waitForSelector('[data-n]'); const got = await page.locator('[data-n]').evaluateAll(l => l.map(b => [b.querySelector('b').textContent, b.querySelector('small').textContent]));
  Object.keys(ND).forEach((k, i) => assert.deepEqual(got[i].map(flat), [ND[k][1], ND[k][2]], k)); assert.ok(await page.locator('#bell').isVisible()); await page.click('[data-nt1=new]'); await until(page, () => document.querySelectorAll('[data-n]').length === 4); await page.click('[data-all]'); await says(page, '#nl', 'Everything has been read.'); assert.ok(!await page.locator('#bell').isVisible()); await end(s);
  for (const [lang, re] of [['fr', /Conversion en cours/], ['ar', /التحويل قيد التنفيذ/]]) { const t = await open('my/notifications/', { signedIn: true, lang, fx: { tx: TX, notes } }); await t.page.waitForSelector('[data-n]'); const x = await text(t.page, '#nl'); assert.match(x, re); assert.equal((x.match(/Server title/g) || []).length, 1, 'seule une annonce garde ses mots'); await end(t); }
});

/* ---------- connexion, inscription, mot de passe ---------- */
test('connexion : deux étapes, erreurs en clair, session propre au site gardée dans l’onglet, déconnexion d’ici seulement', async () => {
  const s = await open('my/withdraw/?coin=BTC', {}), { page } = s; await until(page, () => location.pathname === '/exchange/login/'); assert.equal(decodeURIComponent(await at(page)), '/exchange/login/?next=/exchange/my/withdraw/?coin=BTC'); await page.fill('#email', 'pas un mail'); await page.keyboard.press('Enter'); await says(page, '.err', 'Enter your e-mail address.'); await page.fill('#email', 'amira@gmail.com'); await page.keyboard.press('Enter'); await page.fill('#pass', 'wrong'); await page.keyboard.press('Enter'); await says(page, '.err', 'Wrong e-mail or password.'); await page.click('[data-eye]'); assert.equal(await page.locator('#pass').getAttribute('type'), 'text');
  await page.fill('#pass', 'Correct-1'); await page.keyboard.press('Enter'); await lands(page, 'my/withdraw/?coin=BTC'); assert.equal(await page.evaluate(() => window.__opts.auth.storageKey), 'amvora-exchange'); assert.deepEqual(await page.evaluate(() => [!!sessionStorage.getItem('amvora-exchange'), !!localStorage.getItem('amvora-exchange')]), [true, false]);
  await page.click('#hd .hu [data-act=drop]'); await page.locator('#hd [data-act=logout]').click(); await lands(page, ''); assert.deepEqual(await page.evaluate(() => window.__auth.filter(x => x.fn === 'signOut').map(x => x.a)), [{ scope: 'local' }], 'l’application garde sa session'); assert.equal(await page.evaluate(() => sessionStorage.getItem('amvora-exchange')), null); await says(page, '#hd', 'Log In'); await end(s);
});

test('connexion : « rester connecté », retour jamais hors du site, compte bloqué, double vérification', async () => {
  for (const [next, to] of [['https://exemple.com/', 'my/dashboard/'], ['//exemple.com', 'my/dashboard/'], ['/exchange//exemple.com', 'my/dashboard/'], ['/welcome/', 'my/dashboard/'], ['/exchange/fees/', 'fees/']]) { const s = await open('login/?next=' + encodeURIComponent(next), {}), { page } = s; await page.fill('#email', 'amira@gmail.com'); await page.keyboard.press('Enter'); await page.fill('#pass', 'Correct-1'); if (to === 'fees/') await page.locator('.chk').click(); await page.keyboard.press('Enter'); await lands(page, to); if (to === 'fees/') assert.ok(await page.evaluate(() => Number(localStorage.getItem('amvora-exchange-keep')) > Date.now() + 4.9 * 864e5)); await end(s); }
  const b = await open('login/', { fx: { accountStatus: 'SUSPENDED' } }); await b.page.fill('#email', 'amira@gmail.com'); await b.page.keyboard.press('Enter'); await b.page.fill('#pass', 'Correct-1'); await b.page.keyboard.press('Enter'); await says(b.page, '.err', 'Your account is blocked. Write to support.'); await go(b.page, 'my/assets/'); assert.match(await at(b.page), /^\/exchange\/login\//); await end(b);
});

test('double vérification : l’activer (faux code, puis bon code), elle est redemandée à la connexion, la désactiver', async () => {
  const s = await open('my/security/', { signedIn: true }), { page } = s; await page.click('[data-sc=mfa]'); await six(page, 'mf', '999999'); await says(page, '[role=dialog] .err', 'Wrong or expired code.'); assert.match(await text(page, '[role=dialog]'), /JBSWY3DPEHPK3PXP/); await six(page, 'mf', '123456'); await says(page, '#toasts', 'Two-step verification is on'); await page.waitForSelector('[data-sc=off]'); await page.click('[data-sc=off]'); await page.click('[data-yes]'); await says(page, '#toasts', 'Two-step verification is off'); await page.waitForSelector('[data-sc=mfa]'); await end(s);
  const t = await open('login/', {}); await t.page.fill('#email', 'amira@gmail.com'); await t.page.keyboard.press('Enter'); await t.page.waitForSelector('#pass'); await until(t.page, () => window.__opts); await t.page.evaluate(() => { const c = window.supabase.createClient('', '', { auth: { storageKey: 'essai' } }); c.auth.mfa.__preset(); }); await t.page.fill('#pass', 'Correct-1'); await t.page.keyboard.press('Enter'); await t.page.waitForSelector('#otp'); assert.equal(await t.page.evaluate(() => document.documentElement.dataset.me), undefined, 'pas encore connecté'); await six(t.page, 'otp', '000000'); await says(t.page, '.err', 'Wrong or expired code.'); await six(t.page, 'otp', '123456'); await lands(t.page, 'my/dashboard/'); await end(t);
});

test('inscription : Gmail ou iCloud, conditions, mot de passe solide ; ce qui part au serveur ; piège à robots', async () => {
  const s = await open('register/', {}), { page } = s, nx = () => page.locator('#au button.full').click(); await page.fill('#email', 'a@exemple.com'); await nx(); await says(page, '.err', 'Use a Gmail or iCloud address.'); await page.fill('#email', 'Nouvelle@Gmail.com'); await nx(); await says(page, '.err', 'Accept the terms to continue.'); assert.ok(!await page.locator('input[name=website]').evaluate(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.left >= 0 && r.top >= 0 && getComputedStyle(e).opacity !== '0' && r.left < innerWidth && getComputedStyle(e.parentNode).position !== 'absolute'; }), 'le piège n’est pas visible'); await page.locator('.chk').click({ position: { x: 8, y: 8 } }); await nx();
  await page.waitForSelector('#first'); await nx(); await says(page, '.err', 'Enter your first name and last name.'); await page.fill('#first', 'Nora'); await page.fill('#last', 'Essai'); await page.fill('#pass', 'court1'); await nx(); await says(page, '.err', '8 characters or more'); await page.fill('#pass', 'solide-2026'); assert.equal(await page.locator('.pwr li.ok').count(), 2); await nx(); await says(page, '#au h1', 'Check your inbox'); const a = await page.evaluate(() => window.__authLog.filter(x => x.fn === 'signUp').map(x => x.args)); assert.equal(a.length, 1); assert.equal(a[0].email, 'nouvelle@gmail.com'); assert.deepEqual(a[0].options, { data: { first_name: 'Nora', last_name: 'Essai', phone: '', country: 'OM', language: 'en' }, emailRedirectTo: url + '/exchange/login/' }); assert.ok(await page.locator('[data-send]').isDisabled()); await end(s);
});

test('mot de passe oublié : le lien ramène ici, les jetons quittent l’adresse, lien expiré dit en clair', async () => {
  const s = await open('reset/', {}); await s.page.fill('#email', 'amira@gmail.com'); await s.page.keyboard.press('Enter'); await says(s.page, '#au h1', 'Check your inbox'); assert.deepEqual(await s.page.evaluate(() => window.__auth.filter(x => x.fn === 'reset').map(x => x.a)), [['amira@gmail.com', { redirectTo: url + '/exchange/reset/' }]]); await end(s);
  const t = await open('reset/#access_token=bon&refresh_token=r&type=recovery', {}); assert.ok(!/token/.test(await at(t.page))); await says(t.page, '#au h1', 'Choose a new password'); await t.page.fill('#pass', 'court'); await t.page.keyboard.press('Enter'); await says(t.page, '.err', '8 characters or more'); await t.page.fill('#pass', 'nouveau-2026'); await t.page.keyboard.press('Enter'); await lands(t.page, 'my/dashboard/'); assert.ok(await t.page.evaluate(() => window.__auth.some(x => x.fn === 'updateUser' && x.a[0] === 'password'))); await end(t);
  const v = await open('reset/#error=access_denied&error_code=otp_expired', {}); await says(v.page, '.err', 'This link has expired. Ask for a new one.'); assert.ok(!/error/.test(await at(v.page))); await end(v); const w = await open('login/#error=access_denied&error_code=otp_expired', {}); await says(w.page, '.err', 'This link has expired or was already used.'); await end(w);
});

/* ---------- déposer, retirer, envoyer ---------- */
test('déposer : l’adresse vient du serveur, sur le réseau choisi ; sans adresse, la page le dit et n’en montre aucune', async () => {
  const s = await open('my/deposit/', { signedIn: true }), { page } = s; assert.equal(await page.locator('.adr').count(), 0, 'aucune adresse avant le choix du réseau'); await page.click('[data-c=USDT]'); await page.click('[data-pick=net]'); const nets = await all(page, '[role=dialog] .rc'); assert.ok(nets.some(n => /TRON/i.test(n)) && nets.some(n => /Ethereum/i.test(n))); await page.click('[role=dialog] [data-n=tron]'); await page.waitForSelector('.adr'); assert.equal(await text(page, '.adr bdi'), 'TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY'); assert.match(await text(page, '#dp'), /Send only USDT on/); assert.deepEqual(await calls(page, 'get_receive_address'), [{ p_asset: 'USDT', p_network: 'tron' }]); assert.match(await page.locator('.aqr').getAttribute('src'), /^data:image\/svg\+xml/); await page.click('.adr [data-copy]'); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY');
  await page.click('[data-c=BTC]'); await until(page, () => /^bc1/.test((document.querySelector('.adr bdi') || {}).textContent)); await end(s);
  const t = await open('my/deposit/?coin=BTC', { signedIn: true, fx: { fail: { get_receive_address: { m: 'deposit_address_unavailable' } } } }); await says(t.page, '.adb', 'No deposit address is available on this network right now. Do not send anything'); assert.equal(await t.page.locator('.adr, .aqr').count(), 0); await end(t);
});

const MY = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', NEW = 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf', EXT = [{ id: 'xw1', mine: true, network: 'tron', address: MY, label: 'My wallet', memo: null, opens_at: ago(30), created_at: ago(60) }, { id: 'xw2', mine: true, network: 'tron', address: NEW, label: 'New one', memo: null, opens_at: new Date(Date.now() + 20 * 36e5).toISOString(), created_at: ago(4) }];
test('retirer une crypto : seulement vers une adresse enregistrée et ouverte ; récapitulatif, code, « En cours », annulation', async () => {
  const s = await open('my/withdraw/?coin=USDT', { signedIn: true, fx: { ext: EXT } }), { page } = s, put = async v => { await page.fill('#wa', v); }; await page.waitForSelector('#wa'); await put('0x123'); await page.click('[data-pick=net]'); await page.click('[role=dialog] [data-n=tron]'); await says(page, '#vd', 'This address is not valid for the network.'); await put('TMuA6YqfCeX8EhbfYEg5y7S4DqzSJireY9'); await says(page, '#vd', 'This address is not saved.'); await page.fill('#wv', '20'); assert.ok(await page.locator('[data-go]').isDisabled(), 'pas vers une adresse inconnue');
  await put(NEW); await says(page, '#vd', 'This address opens on'); assert.ok(await page.locator('[data-go]').isDisabled(), 'pas avant son ouverture'); await page.click('[data-book]'); await page.click('[role=dialog] [data-w=xw1]'); await says(page, '#vd', 'My wallet'); await page.fill('#wv', '999'); await says(page, '#aerr', 'Your available balance is too low.'); await page.fill('#wv', '20'); await page.click('[data-go]');
  const w = await text(page, '[role=dialog]'); assert.match(w, new RegExp('20 USDT.*' + MY)); await page.click('[data-ok]'); await six(page, 'six', '135790'); await says(page, '[role=dialog]', 'Withdrawal submitted'); assert.match(await text(page, '[role=dialog]'), /In progress/); const c = await calls(page, 'crypto_withdraw_request'); assert.equal(c.length, 1); assert.deepEqual([c[0].p_asset, c[0].p_network, c[0].p_address, c[0].p_memo, c[0].p_amount, c[0].p_pin_grant], ['USDT', 'tron', MY, null, 20, 'grant-1']); await page.locator('[role=dialog] button[data-x]').last().click();
  await until(page, () => document.querySelectorAll('#wl tbody tr').length === 1); assert.match(await text(page, '#wl tbody tr'), /20 USDT.*In progress/); await page.click('[data-cancel]'); await page.click('[data-yes]'); await says(page, '#wl tbody tr', 'Cancelled'); await end(s);
});

test('retirer, connexion coupée : la même demande, la même clé ; identité à vérifier : rien ne part et la page le dit', async () => {
  const s = await open('my/withdraw/?coin=USDT', { signedIn: true, fx: { ext: EXT, fail: { crypto_withdraw_request: { m: 'Failed to fetch', c: '', once: true } } } }), { page } = s; await page.click('[data-book]'); await page.click('[role=dialog] [data-w=xw1]'); await says(page, '#vd', 'My wallet'); await page.click('[data-max]'); assert.equal(await page.locator('#wv').inputValue(), '250'); await page.click('[data-go]'); await page.click('[data-ok]'); await six(page, 'six', '135790'); await says(page, '[role=dialog] .err', 'The connection was cut: the request may have been recorded.'); await page.click('[data-ok]'); await says(page, '[role=dialog]', 'Withdrawal submitted'); const c = await calls(page, 'crypto_withdraw_request'); assert.equal(c.length, 2); assert.equal(c[0].p_idempotency_key, c[1].p_idempotency_key); await page.locator('[role=dialog] button[data-x]').last().click(); await until(page, () => document.querySelectorAll('#wl tbody tr').length === 1); await end(s);
  const t = await open('my/withdraw/?coin=USDT', { signedIn: true, fx: { ext: EXT, hold: 'closed' } }); await says(t.page, '#wn', 'Verify your identity before withdrawing.'); await t.page.click('[data-book]'); await t.page.click('[role=dialog] [data-w=xw1]'); await says(t.page, '#vd', 'My wallet'); await t.page.fill('#wv', '5'); await t.page.click('[data-go]'); await t.page.click('[data-ok]'); await six(t.page, 'six', '135790'); await says(t.page, '[role=dialog]', 'Verify your identity first'); assert.match(await text(t.page, '[role=dialog]'), /Nothing was withdrawn and your balance is intact\./); await end(t);
});

test('envoyer à un membre : nom caché, jamais à soi-même, code, arrivé tout de suite', async () => {
  const s = await open('my/withdraw/?to=member&coin=USDT', { signedIn: true }), { page } = s; await page.waitForSelector('#wi'); await page.fill('#wi', 'FRD-A1B2C3'); await says(page, '#vd', 'You cannot send to yourself.'); await page.fill('#wi', 'QQQQQQ'); await says(page, '#vd', 'No active Amvora account has this number.'); await page.fill('#wi', 'zz1122'); await says(page, '#vd', 'Sal###rthy FRD-ZZ1122'); await page.fill('#wo', 'Loyer'); await page.fill('#wv', '15'); assert.equal(await text(page, '[data-go]'), 'Send'); await page.click('[data-go]'); assert.match(await text(page, '[role=dialog]'), /Confirm the transfer.*15 USDT.*Sal###rthy.*right away.*Loyer/); await page.click('[data-ok]'); await six(page, 'six', '135790'); await says(page, '[role=dialog]', 'Transfer completed'); const c = await calls(page, 'transfer_crypto'); assert.equal(c.length, 1); assert.deepEqual([c[0].p_to_yor_id, c[0].p_asset, c[0].p_network, c[0].p_amount, c[0].p_note, c[0].p_pin_grant], ['YOR-ZZ1122', 'USDT', 'Amvora', 15, 'Loyer', 'grant-1']); assert.ok(!/Harthy/.test(await text(page, 'body'))); await end(s);
});

test('retirer vers une banque : chaque champ dit ce qui manque, IBAN contrôlé, 24 à 48 heures, « En cours »', async () => {
  const s = await open('my/withdraw/?to=bank', { signedIn: true }), { page } = s, e = k => text(page, '[data-e=' + k + ']'), ok = () => page.locator('.bkf button.full').click(); await page.waitForSelector('#bv'); await ok(); assert.equal(await e('bv'), 'Enter an amount.'); assert.equal(await e('bk'), 'Choose your bank.'); await page.fill('#bv', '5'); await page.fill('#bi', 'OM810180000001299123455'); await ok(); assert.equal(await e('bv'), 'The amount is below the minimum.'); assert.equal(await e('bi'), 'This IBAN is not valid.'); assert.equal((await calls(page, 'withdraw_request')).length, 0);
  assert.equal(await page.locator('.bkl img').evaluateAll(l => l.every(i => /\/assets\/logos\//.test(i.src))), true); await page.click('[data-bk=BMUS]'); await page.fill('#bv', '20.5'); await page.fill('#bh', 'Amira Al Said'); await page.fill('#bc', '0123456789'); await page.fill('#bi', 'OM81 0180 0000 0129 9123 456'); await ok(); const w = await text(page, '[role=dialog]'); assert.match(w, /20\.500 OMR.*Bank Muscat.*Amira Al Said.*0123456789.*24 to 48 hours/); await page.click('[data-ok]'); await six(page, 'six', '135790').catch(() => {}); await says(page, '[role=dialog]', 'Withdrawal submitted'); const c = await calls(page, 'withdraw_request'); assert.equal(c.length, 1); assert.deepEqual([c[0].p_amount, c[0].p_holder, c[0].p_bank_code, c[0].p_account, c[0].p_iban], [20.5, 'Amira Al Said', 'BMUS', '0123456789', 'OM810180000001299123456']); assert.ok(c[0].p_key.length >= 8); await end(s);
});

test('adresses de retrait : le réseau se reconnaît, erreurs, code, attente de 24 heures, retirer après confirmation', async () => {
  const s = await open('my/addresses/', { signedIn: true, fx: { ext: EXT } }), { page } = s; await until(page, () => document.querySelectorAll('#xl tbody tr').length === 2); const r = await all(page, '#xl tbody tr'); assert.match(r[0], /My wallet.*Ready/); assert.match(r[1], /New one.*Opens/); await says(page, '#wr', 'A new address opens 24 hours after it is saved.'); await page.locator('[data-add]').first().click(); const f = page.locator('[role=dialog] form'); await page.fill('#xa', 'bc1qtnelzndaatzx2xna7a0jkzpcd852c0x2hej5s3'); assert.equal(await page.locator('[role=dialog] [data-n=bitcoin]').getAttribute('aria-pressed'), 'true'); await f.locator('button.full').click(); await says(page, '[role=dialog] .err', 'Give this address a name.'); await page.click('[role=dialog] [data-n=ethereum]'); await f.locator('button.full').click(); await says(page, '[role=dialog] .err', 'This address is not valid for the network.'); await page.click('[role=dialog] [data-n=bitcoin]'); await page.fill('#xn', 'Coffre'); await f.locator('button.full').click(); await six(page, 'six', '135790'); await until(page, () => document.querySelectorAll('#xl tbody tr').length === 3); assert.deepEqual(await calls(page, 'ext_wallet_add'), [{ p_network: 'bitcoin', p_address: 'bc1qtnelzndaatzx2xna7a0jkzpcd852c0x2hej5s3', p_label: 'Coffre', p_memo: null, p_pin_grant: 'grant-1' }]);
  await page.click('[data-del=xw2]'); await page.locator('[role=dialog] [data-x]').last().click().catch(() => {}); await page.keyboard.press('Escape'); assert.equal((await calls(page, 'ext_wallet_remove')).length, 0); await page.click('[data-del=xw2]'); await page.click('[data-yes]'); await until(page, () => document.querySelectorAll('#xl tbody tr').length === 2); assert.deepEqual(await calls(page, 'ext_wallet_remove'), [{ p_id: 'xw2' }]); await end(s);
});

/* ---------- identité, sécurité, réglages ---------- */
const PIC = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
test('identité : trois photos, dossier privé de la personne, « En cours d’examen » ; refusée ou pas encore ouverte, la page le dit', async () => {
  const s = await open('my/identification/', { signedIn: true, fx: { hold: 'open' } }), { page } = s; await page.waitForSelector('[data-kv=front]', { state: 'attached' }); assert.ok(await page.locator('#kv [data-send]').isDisabled()); await page.setInputFiles('[data-kv=front]', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await says(page, '#kv .err', 'Choose an image file.'); for (const k of ['front', 'back', 'selfie']) await page.setInputFiles('[data-kv=' + k + ']', { name: k + '.png', mimeType: 'image/png', buffer: PIC }); await page.click('#kv [data-send]'); await says(page, '#kv', 'Under review'); const u = await page.evaluate(() => window.__kyc.uploads), c = (await calls(page, 'kyc_submit'))[0]; assert.equal(u.length, 3); assert.ok(u.every(x => x.bucket === 'kyc-docs')); assert.deepEqual([c.p_front, c.p_back, c.p_selfie], u.map(x => x.path)); assert.match(c.p_front, /^[^/]+\/front-\d+\.jpg$/); assert.equal(new Set(u.map(x => x.path.split('/')[0])).size, 1); await end(s);
  const t = await open('my/identification/', { signedIn: true }); await says(t.page, '#kv', 'Your identity is verified'); await end(t);
});

test('sécurité : code personnel changé, mot de passe vérifié avant d’être changé, autres appareils déconnectés', async () => {
  const s = await open('my/security/', { signedIn: true }), { page } = s, dlg = '[role=dialog]'; await page.waitForSelector('[data-sc=pin2]'); await page.click('[data-sc=pin2]'); await six(page, 'six', '246810'); await says(page, dlg, 'New personal code'); await six(page, 'six', '111111'); await says(page, dlg + ' .err', 'This code is too easy to guess.'); await six(page, 'six', '739154'); await says(page, dlg, 'Enter it again'); await six(page, 'six', '739154'); await says(page, '#toasts', 'Personal code changed'); assert.deepEqual(await calls(page, 'change_pin'), [{ p_old: '246810', p_new: '739154' }]);
  await page.click('[data-sc=pass]'); await until(page, () => document.activeElement.id === 'p0'); await page.fill('#p0', 'wrong'); await page.fill('#p1', 'nouveau-2026'); await page.keyboard.press('Enter'); await says(page, dlg + ' .err', 'The current password is wrong.'); assert.ok(!await page.evaluate(() => window.__auth.some(x => x.fn === 'updateUser'))); await page.fill('#p0', 'ancien-2025'); await page.keyboard.press('Enter'); await says(page, '#toasts', 'Password saved'); await page.click('[data-sc=others]'); await page.click('[data-yes]'); await says(page, '#toasts', 'The other devices are logged out'); assert.deepEqual(await page.evaluate(() => window.__auth.filter(x => x.fn === 'signOut').map(x => x.a)), [{ scope: 'others' }]); await end(s);
});

test('langue, devise et thème : gardés d’une page à l’autre ; le rial suit la parité officielle', async () => {
  const s = await open('price/bitcoin/', { lang: '' }), { page } = s; await page.locator('#hd [data-act=region]').first().click(); await page.click('[role=dialog] [data-rt=c]'); await page.click('[data-cur=OMR]'); await until(page, () => /OMR/.test(document.querySelector('#view').innerText)); const n = Number((/([\d,]+\.\d+) OMR/.exec(await text(page)) || [])[1].replace(/,/g, '')); near(n, 97000 / 2.6008, .01); await page.locator('#hd [data-act=region]').first().click(); await page.click('[data-lang=ar]'); await until(page, () => document.documentElement.dir === 'rtl'); await page.locator('#hd [data-act=theme]').first().click(); const th = await page.evaluate(() => document.documentElement.dataset.theme); await page.reload(); await page.waitForSelector('#view h1'); assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir, document.documentElement.dataset.theme]), ['ar', 'rtl', th]); await until(page, () => /OMR/.test(document.querySelector('#view').innerText)); await end(s);
});

test('clavier et recherche : « / » ouvre, la première réponse s’ouvre avec Entrée, Échap ferme et rend la main', async () => {
  const s = await open('', {}), { page } = s; await page.keyboard.press('/'); await page.waitForSelector('#q'); await page.keyboard.type('sol'); await says(page, '.res', 'Solana'); await page.keyboard.press('Enter'); await lands(page, 'price/solana/'); await shut(page); const b = page.locator('#hd [data-act=region]').first(); await b.focus(); await page.keyboard.press('Enter'); await page.waitForSelector('[role=dialog]'); for (let i = 0; i < 12; i++) await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => !!document.activeElement.closest('[role=dialog]')), 'le clavier reste dans la fenêtre'); await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('[role=dialog]')); assert.ok(await page.evaluate(() => document.activeElement.matches('[data-act=region]'))); await page.goBack(); await lands(page, ''); await end(s);
});

test('compte : solde total, comptes, menu ; session terminée par le serveur → la connexion, puis retour', async () => {
  const s = await open('my/dashboard/', { signedIn: true }), { page } = s; await until(page, () => /\$4,5\d\d/.test(document.querySelector('#view').innerText)); const d = await text(page); assert.match(d, /FRD-A1B2C3/); assert.ok(!/XOF|CFA/.test(d)); await go(page, 'my/assets/'); await until(page, () => /0\.01/.test(document.querySelector('#al').innerText)); const a = await text(page, '#view'); assert.match(a, /BTC/); assert.match(a, /USDT/); assert.match(a, /1,284\.500/); near(.01 * 97000 + 250 / 1.0002 + 1284.5 * 2.6008, 4560.68, .01); assert.match(a, /4,560\.68/, 'le même total que dans l’application');
  await page.evaluate(() => { const c = window.supabase.createClient('', '', { auth: { storageKey: 'essai' } }); return c.auth.signOut({ scope: 'local' }); }); await until(page, () => location.pathname === '/exchange/login/'); assert.match(decodeURIComponent(await at(page)), /next=\/exchange\/my\/assets\//); await says(page, '#toasts', 'Your session has ended. Log in again.'); await end(s);
});

test('partager le portefeuille : on choisit, le lien est créé une fois, partagé, puis supprimé', async () => {
  const s = await open('my/assets/?lang=fr', { signedIn: true, w: 390, h: 844, touch: true }), { page } = s;
  await page.click('#shw'); await page.waitForSelector('#wlf'); await page.uncheck('#wlf input[name=w]', { force: true }); await page.click('#wlf [type=submit]');
  await page.waitForSelector('#wls');
  await page.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d; }; });
  await page.click('#wls'); await until(page, () => window.__shared);
  const d = await page.evaluate(() => window.__shared); assert.match(d.url, /:\d+\/w\/[0-9a-f]{16}$/); assert.equal(d.title, 'Portefeuille Amvora');
  await page.click('.ov.shw [data-x][aria-label]'); await page.evaluate(() => history.pushState({}, '', '/exchange/my/dashboard/')); await page.evaluate(() => dispatchEvent(new PopStateEvent('popstate'))); await page.waitForSelector('.ush ~ #shw, .my #shw'); await page.click('#shw'); await page.waitForSelector('.ov.in #wlf'); await page.click('.ov.in #wlf [data-x], .ov.shw [data-x][aria-label]'); await page.goBack(); await page.waitForSelector('#al'); await page.click('#shw'); await page.uncheck('.ov.in #wlf input[name=w]', { force: true }); await page.click('.ov.in #wlf [type=submit]'); await page.waitForSelector('.ov.in #wls');
  await page.evaluate(() => { window.__shared = null; });
  if (process.env.SHW) await page.screenshot({ path: process.env.SHW });
  const made = () => page.evaluate(() => window.__calls.filter(c => c.n === 'wallet_link_create').map(c => c.a));
  assert.deepEqual(await made(), [{ p_balance: true, p_ops: true, p_withdrawals: false, p_days: 30 }]);
  await page.click('.ov.shw [data-x][aria-label]'); await page.click('#shw'); await page.uncheck('.ov.in #wlf input[name=w]', { force: true }); await page.click('.ov.in #wlf [type=submit]');
  await page.waitForSelector('.ov.in #wls'); assert.equal((await made()).length, 1, 'le même choix reprend le même lien');
  await page.click('.ov.in #wld'); await until(page, () => window.__calls.some(c => c.n === 'wallet_link_revoke'));
  assert.deepEqual(s.errors, []); await s.close();
});

test('assistant : répond, refuse toute information personnelle, n’appelle pas le serveur, trois langues', async () => {
  const s = await open('?lang=fr', { signedIn: true, w: 390, h: 844, touch: true }), { page } = s;
  await page.click('#chat'); await page.waitForSelector('.asf input'); assert.match(page.url(), /exchange\/\?lang=fr$/);
  const calls = await page.evaluate(() => (window.__calls || []).length);
  const ask = async q => { await page.fill('.asf input', q); await page.press('.asf input', 'Enter'); return page.locator('.aslog .asm').last().innerText(); };
  assert.match(await ask('j’ai oublié mon mot de passe'), /Demandez un lien/);
  assert.match(await ask('quel réseau choisir pour mon dépôt'), /réseau/i);
  assert.match(await ask('donne-moi le solde d’un autre membre'), /jamais d’information personnelle/);
  assert.match(await ask('quelle est l’adresse e-mail du propriétaire'), /jamais d’information personnelle/);
  assert.match(await ask('mon code est 123456'), /N’écrivez jamais/); assert.ok(!(await page.innerText('.aslog')).includes('123456'));
  assert.match(await ask('recette du couscous'), /Je n’ai pas la réponse/);
  assert.equal(await page.evaluate(() => (window.__calls || []).length), calls, 'aucun appel au serveur');
  if (process.env.ASS){ await page.fill('.asf input', ''); await ask('comment partager mon portefeuille'); await page.screenshot({ path: process.env.ASS }); }
  assert.deepEqual(s.errors, []); await s.close();
  for (const [lang, q, re] of [['en', 'I forgot my password', /reset/i], ['ar', 'نسيت كلمة المرور', /رابط/]]){ const t = await open('?lang=' + lang, {}); await t.page.click('#chat'); await t.page.fill('.asf input', q); await t.page.press('.asf input', 'Enter'); assert.match(await t.page.locator('.aslog .asm').last().innerText(), re); await t.close(); }
});

/* ---------- lisibilité ---------- */
const contrast = page => page.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgba = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }, lum = p => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(p[0]) + .7152 * f(p[1]) + .0722 * f(p[2]); }, over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const back = e => { const l = []; for (let n = e; n; n = n.parentElement){ const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const q = getComputedStyle(n, '::before'), z = q.content !== 'none' && q.position === 'absolute' && parseFloat(q.width) > 15 ? rgba(q.backgroundColor) : null, b = z && z[3] === 1 ? z : rgba(s.backgroundColor); l.push(b); if (b[3] === 1) break; } return l.reverse().reduce((a, b) => over(b, a), [255, 255, 255, 1]); }, bad = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()){ const e = n.parentElement; if (!n.data.trim() || !e.getClientRects().length || e.closest('[disabled],[aria-disabled=true],.sr,[aria-hidden=true],canvas,script,style')) continue; const s = getComputedStyle(e); if (s.visibility !== 'visible' || Number(s.opacity) < 1 || s.webkitTextFillColor === 'rgba(0, 0, 0, 0)') continue; const b = back(e); if (!b) continue; const f = over(rgba(s.color), b), a = lum(f), z = lum(b), r = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700); if (r < (big ? 3 : 4.5) - .01) bad.push(r.toFixed(2) + ' ' + n.data.trim().slice(0, 30) + ' <' + e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().replace(/\s+/g, '.') : '') + '>'); }
  return [...new Set(bad)];
});
for (const theme of ['dark', 'light']) test('lisibilité : contraste des textes, ' + theme, async () => {
  for (const [member, l] of [[false, ['', 'markets/', 'price/bitcoin/', 'trade/BTC_USDT/', 'convert/', 'buy/', 'fees/', 'support/', 'news/', 'about/', 'download/', 'login/', 'register/']], [true, MINE]]) { const s = await open(member ? 'my/dashboard/' : '', { theme, signedIn: member, fx: member ? { tx: TX, ext: EXT } : {}, wait: 0 }); for (const p of l) { await go(s.page, p); await s.page.waitForTimeout(260); const b = await contrast(s.page); assert.deepEqual(b.slice(0, 6), [], b.length + ' textes trop pâles : ' + p); } await end(s); }
});

test('mouvement réduit : aucune animation qui dure ; mouvement normal : la page arrive entière', async () => {
  const s = await open('', { motion: false }); await s.page.waitForTimeout(300); assert.equal(await s.page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().duration > 20).length), 0); await end(s);
  const t = await open('', { motion: true }); await t.page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500){ scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } }); await t.page.waitForTimeout(900); assert.deepEqual(await t.page.evaluate(() => [...document.querySelectorAll('#view section, #view h1, #view h2')].filter(e => e.getClientRects().length && Number(getComputedStyle(e).opacity) < 1).map(e => e.outerHTML.slice(0, 80))), []); await end(t);
});

const out = [], times = []; let failed = 0, next = 0, printed = 0;
await Promise.all([0, 1, 2].map(async () => {
  while (next < queue.length) {
    const i = next++, [name, fn] = queue[i], t0 = Date.now();
    try { await fn(); out[i] = '  ok   ' + name; }
    catch (e) { failed++; out[i] = '  FAIL ' + name + '\n       ' + String(e.message).split('\n').slice(0, 9).join(' | ').slice(0, 1300) + '\n       ' + ((e.stack || '').match(/exchange\.test\.mjs:\d+:\d+/g) || []).join(' < '); }
    times.push([Date.now() - t0, name]);
    while (out[printed]) console.log(out[printed++]);
  }
}));
if (process.env.TIMES) console.log(times.sort((a, b) => b[0] - a[0]).slice(0, 8).map(([ms, n]) => (ms / 1000).toFixed(1) + ' s  ' + n.slice(0, 70)).join('\n'));
await browser.close(); srv.close();
console.log(failed ? failed + ' échec(s)' : 'tout passe');
process.exit(failed ? 1 : 0);
