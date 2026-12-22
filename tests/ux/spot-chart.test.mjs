/* 20.1.1.67 — « de vrais graphiques interactifs dans la partie crypto » : Spot, détail d'un actif, portefeuille.
   Le moteur seul (déplacement, zoom, clavier…) est couvert par pro-chart.test.mjs ; ici : les vraies bougies, la lecture, l'historique,
   le plein écran, le direct, l'indisponibilité et les trois langues, dans l'application.
   usage : node tests/ux/spot-chart.test.mjs */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch(); let bad = 0;
const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const near = (a, c, e, m) => assert.ok(Math.abs(a - c) <= e, (m || '') + ' ' + a + ' ≈ ' + c), sleep = ms => new Promise(r => setTimeout(r, ms));
const usd = v => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

/* une page, ses requêtes de marché, ses doigts */
async function app(o, screen){
  const { ctx, page } = await openApp(b, url, Object.assign({ lang: 'fr', theme: 'light', width: 390, height: 844, touch: true, start: 'crypto' }, o)); const errs = [], asks = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('request', r => { if (/\/api\/v3\/(klines|depth|trades)/.test(r.url())) asks.push(r.url().split('/api/v3/')[1]); });
  await page.evaluate(([s, sym]) => { Runtime.hideBalance = false; if (sym) OMX.state.cur = sym; R.go(s); }, [screen, o.sym]); await page.waitForTimeout(o.settle2 || 1500);
  const cdp = await ctx.newCDPSession(page), sel = o.cv || '#tr-cv';
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
  const box = async () => { await page.evaluate(s => { const c = document.querySelector(s), r = c.getBoundingClientRect(), sc = c.closest('.screen'); if (sc && (r.top < 90 || r.bottom > innerHeight - 110)) sc.scrollTop += r.top - 200; }, sel); await page.waitForTimeout(350); return (await page.$(sel)).boundingBox(); };
  const state = (s = sel) => page.evaluate(q => { const c = document.querySelector(q), p = c && c.__pc; if (!p) return null; const D = p.data(), v = p.view(); return Object.assign(v, { n: D.length, first: D[0], z: D[D.length - 1], aimed: v.hover == null ? null : D[v.hover] }); }, s);
  const read = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#tr-ohlc [data-r]')].map(e => [e.dataset.r, e.textContent])));
  const swipe = async (x0, x1, y, n = 12) => { await touch('touchStart', [[x0, y]]); for (let i = 1; i <= n; i++){ await touch('touchMove', [[x0 + (x1 - x0) * i / n, y]]); await sleep(16); } await touch('touchEnd', []); };
  const rest = async () => { let l = ''; for (let i = 0; i < 30; i++){ const v = await state(), k = v.left.toFixed(3) + '|' + v.bars.toFixed(3); if (k === l) return v; l = k; await sleep(140); } return state(); };
  return { ctx, page, errs, asks, touch, box, state, read, swipe, rest, end: async () => { assert.deepEqual(errs, []); await ctx.close(); } };
}

/* ---------- Spot : lire, remonter le temps, zoomer, changer de durée ---------- */
async function reading(){
  const s = await app({}, 'spot'), { page, asks } = s;
  await ok('Spot : 300 vraies bougies d’une heure, demandées une seule fois ; la lecture donne la dernière', async () => {
    assert.deepEqual(asks.filter(x => /^klines/.test(x)), ['klines?symbol=BTCUSDT&interval=1h&limit=300']); const v = await s.state(), r = await s.read(), k = v.z;
    assert.equal(v.n, 300); assert.deepEqual([r.o, r.h, r.l, r.c], [k.o, k.h, k.l, k.c].map(usd)); const p = (k.c / k.o - 1) * 100; assert.equal(r.p, (p < 0 ? '−' : '+') + Math.abs(p).toFixed(2) + '%');
    assert.equal(r.t, await page.evaluate(t => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t), k.t)); });
  await ok('appui long puis glisser : la bougie sous le doigt ; un appui ailleurs rend la dernière', async () => {
    const c = await s.box(); await s.touch('touchStart', [[c.x + 90, c.y + 100]]); await sleep(420); await s.touch('touchMove', [[c.x + 150, c.y + 100]]); await sleep(120); const v = await s.state(), r = await s.read();
    assert.equal(v.hover, Math.floor(v.left + 150 / v.bw)); assert.deepEqual([r.o, r.c], [v.aimed.o, v.aimed.c].map(usd)); assert.notEqual(r.c, usd(v.z.c));
    assert.match(await page.getAttribute('#tr-cv', 'aria-valuetext'), new RegExp('Ouv\\. ' + usd(v.aimed.o).replace('.', '\\.'))); await s.touch('touchEnd', []); await sleep(400);
    await page.touchscreen.tap(c.x + 60, c.y + 90); await sleep(500); assert.equal((await s.state()).hover, null); assert.equal((await s.read()).c, usd(v.z.c)); });
  await ok('glisser vers le passé : bouton de retour, puis la suite de l’historique, sans faire bouger la vue', async () => {
    const c = await s.box(), a = await s.state(); assert.equal(await page.$eval('.mc-now', e => e.classList.contains('on')), false);
    for (let i = 0; i < 8 && !asks.some(x => /endTime/.test(x)); i++) await s.swipe(c.x + 40, c.x + 270, c.y + 100, 7);
    const v = await s.rest(), l = asks.filter(x => /endTime/.test(x)); assert.ok(l.length >= 1, String(asks)); assert.equal(l[0], 'klines?symbol=BTCUSDT&interval=1h&limit=500&endTime=' + (a.first.t - 1)); assert.ok(v.n >= 800, String(v.n));
    assert.equal(await page.evaluate(() => { const D = document.getElementById('tr-cv').__pc.data(); return D.every((k, i) => !i || k.t - D[i - 1].t === 36e5); }), true, 'aucun trou, aucun doublon'); assert.equal(await page.$eval('.mc-now', e => e.classList.contains('on')), true); });
  await ok('le bouton ramène au dernier cours et disparaît', async () => { await page.click('.mc-now'); await sleep(500); const v = await s.rest(); assert.equal(v.atEnd, true); assert.equal(await page.$eval('.mc-now', e => e.classList.contains('on')), false); });
  await ok('+ et − : moins, puis plus de bougies, le dernier cours reste à l’écran', async () => {
    const a = await s.state(); await page.click('[data-mc="in"]'); await sleep(450); const p = await s.state(); near(p.bars, a.bars / 1.4, .02); assert.ok(p.left + p.bars >= p.n - .1); await page.click('[data-mc="out"]'); await page.waitForTimeout(450); near((await s.state()).bars, a.bars, .05); });
  await ok('autre durée : la bonne requête, le prix, le carnet et les transactions restent', async () => {
    const n = asks.length, px = await page.textContent('#tr-px'); await page.click('[data-tr-tf="4H"]'); assert.equal(await page.textContent('#tr-px'), px); assert.ok(await page.locator('#tr-book .tb-row').count() > 10); await sleep(700);
    assert.deepEqual(asks.slice(n), ['klines?symbol=BTCUSDT&interval=4h&limit=300']); assert.equal(await page.getAttribute('[data-tr-tf="4H"]', 'aria-pressed'), 'true'); assert.equal(await page.getAttribute('[data-tr-tf="1H"]', 'aria-pressed'), 'false');
    assert.equal(await page.evaluate(() => { const D = document.getElementById('tr-cv').__pc.data(); return D[9].t - D[8].t; }), 144e5); });
  await ok('durée déjà vue : bougies aussitôt, puis seulement celles qui manquent', async () => {
    await page.evaluate(() => { const D = Date.UTC(2026, 10, 22, 15, 20) - Date.now(), n = Date.now.bind(Date); Date.now = () => n() + D; });      /* l'heure du téléphone suit celle des données d'essai */
    await page.route(/\/klines/, async r => { await sleep(700); await r.fallback(); }); const n = asks.length; await page.click('[data-tr-tf="1H"]'); await sleep(60); const v = await s.state(); assert.equal(v.n, 300); assert.equal(v.z.t, Date.UTC(2026, 10, 22, 15));
    assert.equal(await page.$eval('#tr-cv', e => e.classList.contains('wait')), false); await sleep(1100); assert.deepEqual(asks.slice(n), ['klines?symbol=BTCUSDT&interval=1h&limit=3']); assert.equal((await s.state()).n, 300); await page.unroute(/\/klines/); });
  await ok('moyennes mobiles : valeurs exactes ; la troisième à la demande', async () => {
    const m = () => page.evaluate(() => { const D = document.getElementById('tr-cv').__pc.data(), avg = n => D.slice(-n).reduce((a, x) => a + x.c, 0) / n; return [...document.querySelectorAll('[data-tr-ma]')].map(e => [e.getAttribute('aria-pressed'), e.querySelector('b').textContent, avg(Number(e.dataset.trMa))]); });
    let r = await m(); assert.deepEqual(r.map(x => x[0]), ['true', 'true', 'false']); assert.equal(r[0][1], usd(r[0][2])); assert.equal(r[1][1], usd(r[1][2])); assert.equal(r[2][1], '—');
    await page.click('[data-tr-ma="99"]'); await page.click('[data-tr-ma="7"]'); r = await m(); assert.deepEqual(r.map(x => x[0]), ['false', 'true', 'true']); assert.equal(r[0][1], '—'); assert.equal(r[1][1], usd(r[1][2])); assert.equal(r[2][1], usd(r[2][2])); });
  await ok('la durée, le dessin et les moyennes choisis sont encore là après un rechargement', async () => {
    await page.click('[data-tr-tf="15m"]'); await page.click('[data-tr-view="line"]'); await sleep(300); await page.reload(); await page.waitForSelector('.yl #yl-pw'); await page.fill('#yl-pw', 'Bon-Mot-2026'); await page.keyboard.press('Enter'); await page.waitForSelector('.screen.active', { timeout: 15000 });
    await page.evaluate(() => R.go('spot')); await sleep(1200); assert.deepEqual(await page.$$eval('#tr-card [aria-pressed="true"]', l => l.map(e => e.dataset.trTf || e.dataset.trView || e.dataset.trMa)), ['15m', '25', '99', 'line']); assert.equal((await s.state()).type, 'line'); });
  await s.end();
}

/* ---------- plein écran ---------- */
async function full(){
  const s = await app({}, 'spot'), { page } = s; await s.box(); const open = async () => { await page.click('[data-mc="big"]'); await sleep(500); }, parts = () => page.evaluate(() => ({ ov: document.querySelectorAll('.ov').length, cards: document.querySelectorAll('#tr-card').length, home: !!document.querySelector('#tr-spot > #tr-card'), full: document.querySelector('#tr-card') && document.querySelector('#tr-card').classList.contains('is-full') }));
  await page.click('[data-mc="in"]'); await sleep(400); await page.evaluate(() => { window.__c = document.getElementById('tr-cv').__pc; }); const h0 = await page.$eval('#tr-card', e => e.offsetHeight), v0 = await s.state();
  await ok('plein écran : le même graphique, au même zoom, dans une vraie boîte de dialogue qui couvre tout', async () => {
    await open(); const r = await page.evaluate(() => { const p = document.querySelector('.mc-ov .ov-panel'), q = p.getBoundingClientRect(), v = document.getElementById('tr-cv').getBoundingClientRect(); return { role: p.getAttribute('role'), name: p.getAttribute('aria-label'), q: [q.x, q.y, q.width, q.height], h: v.height, same: document.getElementById('tr-cv').__pc === window.__c, px: document.getElementById('tr-fpx').textContent, main: document.getElementById('tr-px').textContent }; });
    assert.deepEqual(r.q, [0, 0, 390, 844]); assert.equal(r.role, 'dialog'); assert.equal(r.name, 'BTC/USDT'); assert.ok(r.same); assert.ok(r.h > 420, String(r.h)); assert.equal(r.px, r.main); const v = await s.state(); near(v.bw, v0.bw, .05, 'largeur d’une bougie'); assert.equal(v.atEnd, true); });
  await ok('en plein écran, les commandes agissent toujours', async () => { await page.click('.mc-full [data-tr-tf="4H"]'); await sleep(700); assert.equal(await page.evaluate(() => { const D = document.getElementById('tr-cv').__pc.data(); return D[9].t - D[8].t; }), 144e5); await page.click('.mc-full [data-tr-view="line"]'); assert.equal((await s.state()).type, 'line'); await page.click('.mc-full [data-tr-view="candle"]'); });
  await ok('Échap : la carte revient à sa place, même hauteur, le bouton reprend le focus', async () => { await page.keyboard.press('Escape'); await sleep(500); assert.deepEqual(await parts(), { ov: 0, cards: 1, home: true, full: false }); assert.equal(await page.$eval('#tr-card', e => e.offsetHeight), h0); assert.equal(await page.evaluate(() => document.activeElement.dataset.mc), 'big'); });
  await ok('le retour du téléphone ferme le plein écran sans quitter Spot ; la croix aussi', async () => { await open(); await page.evaluate(() => history.back()); await sleep(500); assert.equal(await page.evaluate(() => R.current()), 'spot'); assert.deepEqual(await parts(), { ov: 0, cards: 1, home: true, full: false }); await open(); await page.click('[data-mc="small"]'); await sleep(500); assert.deepEqual(await parts(), { ov: 0, cards: 1, home: true, full: false }); });
  await ok('partir pendant le plein écran : rien ne reste derrière, Spot se rouvre normalement', async () => { await open(); await page.evaluate(() => R.go('markets')); await sleep(600); assert.equal(await page.evaluate(() => document.querySelectorAll('.ov').length), 0); await page.evaluate(() => R.go('spot')); await sleep(900); assert.deepEqual(await parts(), { ov: 0, cards: 1, home: true, full: false }); assert.equal((await s.state()).n, 300); await open(); assert.equal((await parts()).full, true); await page.keyboard.press('Escape'); });
  await s.end();
}

/* ---------- direct ---------- */
async function stream(){
  const s = await app({ ws: 'live', wsRate: 25, wsBar: 60 }, 'spot'), { page } = s;
  await ok('direct : le graphique, la lecture et le prix donnent le même cours', async () => { for (let i = 0; i < 6; i++){ const r = await page.evaluate(() => { const D = document.getElementById('tr-cv').__pc.data(); return [D[D.length - 1].c, document.getElementById('tr-px').textContent, document.querySelector('#tr-ohlc [data-r="c"]').textContent]; }); assert.equal(r[1], usd(r[0])); assert.equal(r[2], r[1]); await sleep(170); } });
  await ok('marché très actif (80 messages par seconde) : au plus 6 dessins par seconde', async () => {
    await page.evaluate(() => { document.getElementById('tr-cv').__pc.reset(true); const f = CanvasRenderingContext2D.prototype.clearRect; window.__n = 0; CanvasRenderingContext2D.prototype.clearRect = function(){ if (this.canvas.id === 'tr-cv') window.__n++; return f.apply(this, arguments); }; }); await sleep(400);
    const a = await page.evaluate(() => window.__n); await sleep(2500); const n = await page.evaluate(() => window.__n) - a; assert.ok(n >= 6 && n <= 16, n + ' dessins en 2,5 s'); });
  await ok('nouvelle bougie : ajoutée, la vue suit ; en regardant le passé, la vue ne bouge pas', async () => {
    const a = await s.state(); await page.waitForFunction(n => document.getElementById('tr-cv').__pc.data().length > n, a.n, { timeout: 6000 }); const v = await s.state(); assert.equal(v.atEnd, true); near(v.left - a.left, v.n - a.n, .01);
    const c = await s.box(); await s.swipe(c.x + 60, c.x + 260, c.y + 100, 8); await sleep(300); const p = await s.rest(); assert.equal(p.atEnd, false); await page.waitForFunction(n => document.getElementById('tr-cv').__pc.data().length > n, p.n, { timeout: 6000 }); near((await s.state()).left, p.left, .01, 'immobile'); });
  await ok('Acheter / Vendre : le même graphique, à la même place ; libellés, unité et bouton changent', async () => {
    const a = await s.state(); await page.evaluate(() => { window.__e = document.getElementById('tr-cv'); window.__a = window.__e.__pc; }); await page.click('[data-tr-side="SELL"]'); await sleep(150);
    const r = await page.evaluate(() => ({ same: document.getElementById('tr-cv') === window.__e && window.__e.__pc === window.__a, on: [...document.querySelectorAll('.tr-side button')].map(x => x.getAttribute('aria-pressed') + ['on', 'sell'].filter(c => x.classList.contains(c)).join(' ')), l: document.querySelector('.tr-lbl').textContent, u: document.querySelector('.tr-field > span').textContent, go: document.getElementById('tr-go').textContent, c: document.getElementById('tr-go').className }));
    assert.ok(r.same); near((await s.state()).left, a.left, .01); assert.deepEqual(r.on, ['false', 'trueon sell']); assert.equal(r.u, 'BTC'); assert.equal(r.go, 'Vendre BTC'); assert.match(r.c, /tr-sell/); assert.doesNotMatch(r.c, /tr-buy/); await page.click('[data-tr-side="BUY"]'); assert.equal(await page.textContent('#tr-go'), 'Acheter BTC'); });
  await ok('écran caché : plus rien n’est dessiné ; de retour, les bougies manquées sont relues', async () => {
    const vis = v => page.evaluate(x => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, v); await vis('hidden'); await sleep(400); const a = await page.evaluate(() => window.__n), k = s.asks.length; await sleep(900); assert.equal(await page.evaluate(() => window.__n), a);
    await vis('visible'); await sleep(900); assert.ok(s.asks.slice(k).some(x => /^klines/.test(x))); assert.ok(await page.evaluate(() => window.__n) > a); });
  await ok('écran quitté : le graphique est détruit', async () => { await page.evaluate(() => { window.__e = document.getElementById('tr-cv'); R.go('markets'); }); await sleep(300); assert.equal(await page.evaluate(() => window.__e.__pc), null); });
  await s.end();
}

/* ---------- marché indisponible, clavier, arabe ---------- */
async function off(){
  const s = await app({ lang: 'ar', theme: 'dark', touch: false, settle2: 300 }, 'markets'), { page } = s; let down = true; await page.route(/\/klines/, r => down ? r.abort() : r.fallback());
  await ok('marché indisponible : un message et « Réessayer », jamais un dessin inventé ; puis les vraies bougies', async () => {
    await page.evaluate(() => R.go('spot')); await sleep(900); assert.equal(await page.locator('#tr-note.on').innerText(), await page.evaluate(() => t('omx.noChart') + '\n' + t('omx.retry'))); const v = await s.state(); assert.equal(v.n, 0); down = false; await page.click('#tr-note [data-mc="retry"]'); await sleep(900); assert.equal(await page.locator('#tr-note.on').count(), 0); assert.equal((await s.state()).n, 300); });
  await ok('arabe : dates en arabe, chiffres de la police arabe, valeurs lues de gauche à droite', async () => { const r = await s.read(); assert.match(r.t, /نوفمبر/); const c = await page.evaluate(() => [getComputedStyle(document.querySelector('.mc-cv')).fontFamily, getComputedStyle(document.querySelector('#tr-ohlc dd')).direction, getComputedStyle(document.querySelector('#tr-ohlc')).direction]); assert.match(c[0], /Amvora AR/); assert.deepEqual(c.slice(1), ['ltr', 'rtl']); });
  await ok('clavier : flèche = bougie précédente, annoncée ; Échap = dernier cours', async () => { await page.focus('#tr-cv'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await sleep(80); const v = await s.state(); assert.equal(v.hover, 298); assert.equal((await s.read()).c, usd(v.aimed.c)); assert.equal(await page.getAttribute('#tr-cv', 'aria-valuenow'), '298'); assert.match(await page.getAttribute('#tr-cv', 'aria-valuetext'), /الإغلاق/); await page.keyboard.press('Escape'); await sleep(60); assert.equal((await s.state()).hover, null); });
  await s.end();
}

/* ---------- détail d'un actif, portefeuille ---------- */
async function curves(){
  const s = await app({ sym: 'BTC', cv: '#omx-ch canvas', ticker: true, tickRate: 250 }, 'asset'), { page, asks } = s, txt = () => page.evaluate(() => ['.mc-a', '.mc-p', '.mc-d'].map(q => document.querySelector('.screen.active .mc-read ' + q).textContent));
  const sum = v => { const d = v.z.c - v.first.c, p = d / v.first.c * 100; return [(d < 0 ? '−' : '+') + '$' + usd(Math.abs(d)), (p < 0 ? '−' : '+') + Math.abs(p).toFixed(2) + '%']; };
  await ok('actif : écart et pourcentage de la période, calculés sur les vraies bougies ; le bout suit le cours', async () => { assert.ok(asks.includes('klines?symbol=BTCUSDT&interval=15m&limit=96')); for (let i = 0; i < 4; i++){ const r = await page.evaluate(() => { const D = document.querySelector('#omx-ch canvas').__pc.data(), z = D[D.length - 1]; return { v: { first: D[0], z }, t: ['.mc-a', '.mc-p'].map(q => document.querySelector('#omx-ch ' + q).textContent), live: [...document.querySelector('#asset .omx-ap').childNodes].filter(x => !(x.classList && x.classList.contains('m-odo'))).map(x => x.textContent).join(''), n: D.length };      /* sans le calque des chiffres qui roulent */ }); assert.equal(r.n, 96); assert.deepEqual(r.t, sum(r.v)); assert.equal('$' + usd(r.v.z.c), r.live); await sleep(330); } });
  await ok('le doigt lit une valeur et sa date ; relâcher rend l’écart', async () => { const c = await s.box(); await s.touch('touchStart', [[c.x + 80, c.y + 70]]); await sleep(120); const v = await s.state(), r = await txt(); assert.equal(v.hover, Math.floor(v.left + 80 / v.bw)); assert.equal(r[0], '$' + usd(v.aimed.c)); assert.match(r[2], /\d{1,2} nov\.,? \d\d:\d\d/); await s.touch('touchEnd', []); await sleep(150); assert.match((await txt())[0], /^[+−]\$/); });
  await ok('autre période : l’ancienne courbe reste, estompée, jusqu’à l’arrivée de la nouvelle', async () => {
    await page.route(/\/klines/, async r => { await sleep(600); await r.fallback(); }); await page.click('[data-omx-per="1M"]'); await sleep(200); let r = await page.evaluate(() => [document.querySelector('#omx-ch').classList.contains('wait'), document.querySelector('#omx-ch canvas').__pc.data().length, document.querySelectorAll('#omx-ch .omx-chart-load').length]); assert.deepEqual(r, [true, 96, 0]); await sleep(900);
    r = await page.evaluate(() => { const D = document.querySelector('#omx-ch canvas').__pc.data(); return [document.querySelector('#omx-ch').classList.contains('wait'), D.length, D[9].t - D[8].t]; }); assert.deepEqual(r, [false, 180, 144e5]); assert.ok(asks.includes('klines?symbol=BTCUSDT&interval=4h&limit=180')); });
  await ok('période relue dans les vingt secondes : aucune nouvelle demande', async () => { const n = asks.length; await page.click('[data-omx-per="1D"]'); await sleep(150); assert.equal((await s.state()).n, 96); await page.click('[data-omx-per="1M"]'); await sleep(150); assert.equal((await s.state()).n, 180); assert.equal(asks.length, n); await page.unroute(/\/klines/); });
  await ok('portefeuille : chaque point est la somme des quantités par les cours du même instant', async () => {
    await page.evaluate(() => { window.__o = document.querySelector('#omx-ch canvas'); R.go('wallet'); }); await sleep(1300); assert.equal(await page.evaluate(() => window.__o.__pc), null, 'courbe quittée = détruite');
    const r = await page.evaluate(async () => { const by = {}; Runtime.wallets.forEach(w => { if (Number(w.balance) > 0 && omxAsset(w.asset)) by[w.asset] = (by[w.asset] || 0) + Number(w.balance); }); const k = Object.keys(by), all = await Promise.all(k.map(x => OMXMarket.candles(x, OMX.state.waPer))), D = document.querySelector('#wa-ch canvas').__pc.data(), n = D.length; return { n, k: k.length, d: [0, 40, n - 2].map(i => [D[i].c, k.reduce((a, x, j) => a + by[x] * all[j][all[j].length - n + i].c, 0)]) }; }); assert.ok(r.k >= 2 && r.n > 100, JSON.stringify(r)); r.d.forEach(x => near(x[0], x[1], 1e-6)); });
  await ok('portefeuille : le bout de la courbe suit la valeur en direct', async () => { for (let i = 0; i < 3; i++){ await page.waitForFunction(() => { const by = {}; Runtime.wallets.forEach(w => { if (Number(w.balance) > 0) by[w.asset] = (by[w.asset] || 0) + Number(w.balance); }); const D = document.querySelector('#wa-ch canvas').__pc.data(); return Math.abs(D[D.length - 1].c - Object.keys(by).reduce((a, x) => a + by[x] * OMXMarket.get(x).price, 0)) < .01; }, null, { timeout: 4000 }); await sleep(400); } });
  await s.end();
}
await Promise.all([reading(), full(), stream(), off(), curves()].map(p => p.catch(e => { bad++; console.log('  FAIL (arrêt) ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); })));
await b.close(); srv.close(); console.log(bad ? bad + ' échec(s)' : 'tout est bon'); process.exit(bad ? 1 : 0);
