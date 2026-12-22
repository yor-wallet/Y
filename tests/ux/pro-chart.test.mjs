/* 20.1.1.67 — moteur de graphique (js/crypto/pro-chart.js) : déplacement, zoom, bougie visée, historique, direct, clavier, repos.
   Page nue, données fixes ; les gestes passent par le vrai pipeline tactile du navigateur (CDP).
   usage: node tests/ux/pro-chart.test.mjs */
import assert from 'node:assert/strict';
import { launch } from './harness.mjs';
const b = await launch(); let n = 0;
const ok = async (name, f) => { await f(); n++; console.log('  ok  ' + name); };
const near = (a, c, e, m) => assert.ok(Math.abs(a - c) <= e, (m || '') + ' ' + a + ' ≈ ' + c);
async function open(o = {}){
  const ctx = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: o.dpr || 2, hasTouch: !!o.touch, isMobile: !!o.touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference', timezoneId: 'Asia/Muscat' });
  const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;height:2600px;background:#fff}#w{position:absolute;top:200px;left:15px;width:360px}canvas{display:block;width:100%;height:280px;touch-action:pan-y}</style><div id="w"><canvas id="c"></canvas></div>');
  await page.addScriptTag({ path: 'js/crypto/pro-chart.js' });
  await page.evaluate(opt => {
    const H = 36e5, t0 = Date.UTC(2026, 10, 1), mk = (i) => { const c = 100 + Math.sin(i / 9) * 8 + i * .02, op = 100 + Math.sin((i - 1) / 9) * 8 + (i - 1) * .02; return { t: t0 + i * H, o: op, h: Math.max(op, c) + 1, l: Math.min(op, c) - 1, c, v: 10 + i % 7 }; };
    window.mk = mk; window.H = H; window.t0 = t0; window.hov = []; window.edge = []; window.asked = 0; window.draws = 0;
    const cr = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function(){ window.draws++; return cr.apply(this, arguments); };
    const D = Array.from({ length: opt.n || 300 }, (_, i) => mk(i));
    window.c = ProChart.create(document.getElementById('c'), Object.assign({ step: H, bars: 60, vol: true, ma: [7, 25], locale: 'fr-FR', fmt: (v, d) => v.toFixed(d == null ? 2 : d),
      onHover: (k, i) => hov.push(k ? i : null), onEdge: e => edge.push(e),
      more: opt.more ? async t => { asked++; await new Promise(r => setTimeout(r, 60)); const k = Math.round((t - t0) / H); return k < -200 ? [] : Array.from({ length: 150 }, (_, j) => mk(k - 150 + j)); } : null }, opt.o || {}));
    c.set(D);
  }, { n: o.n, more: !!o.more, o: o.o || null });
  await page.waitForTimeout(o.wait || 650);
  const box = await (await page.$('#c')).boundingBox(), view = () => page.evaluate(() => c.view());
  const cdp = await ctx.newCDPSession(page);
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
  const swipe = async (x0, y0, x1, y1, steps = 12, pause = 16) => { await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= steps; i++){ await touch('touchMove', [[x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]]); await page.waitForTimeout(pause); } await touch('touchEnd', []); };
  const rest = async () => { let l = null; for (let i = 0; i < 40; i++){ const v = await view(); const k = v.left + '|' + v.bars + '|' + v.lo; if (k === l) return v; l = k; await page.waitForTimeout(130); } return view(); };      /* attend la fin de tout mouvement */
  return { ctx, page, box, view, rest, touch, swipe, cy: box.y + 110, cx: box.x + 150 };
}
const end = async s => { assert.deepEqual(s.page.errs, []); await s.ctx.close(); };

/* ---- souris ---- */
{ const s = await open(), { page, box, view, cx, cy } = s;
  await ok('au repos : le dernier cours est visible à droite, 60 bougies à l’écran', async () => { const v = await view(); assert.equal(v.n, 300); near(v.bars, 60, .01); assert.equal(v.atEnd, true); assert.ok(v.left + v.bars >= 300, JSON.stringify(v)); });
  await ok('net : le canevas a la taille exacte de l’écran (x2)', async () => { const r = await page.$eval('#c', c => [c.width, c.height]); assert.deepEqual(r, [720, 560]); });
  await ok('au repos, rien n’est redessiné', async () => { const a = await page.evaluate(() => draws); await page.waitForTimeout(700); assert.equal(await page.evaluate(() => draws), a); });
  await ok('la souris vise une bougie : la bonne, avec ses vraies valeurs', async () => { await page.mouse.move(cx, cy); await page.waitForTimeout(60); const v = await view(); const want = Math.floor(v.left + (cx - box.x) / v.bw); assert.equal(v.hover, want); assert.equal(await page.evaluate(() => hov[hov.length - 1]), want); });
  await ok('la souris sort : plus de bougie visée', async () => { await page.mouse.move(box.x + 100, box.y - 60); await page.waitForTimeout(60); assert.equal((await view()).hover, null); assert.equal(await page.evaluate(() => hov[hov.length - 1]), null); });
  await ok('glisser vers la droite montre le passé, du nombre exact de bougies', async () => { const a = await view(); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy, { steps: 6 }); await page.waitForTimeout(140); await page.mouse.up(); await page.waitForTimeout(60); const v = await view(); near(a.left - v.left, 60 / a.bw, .2, 'décalage'); assert.equal(v.atEnd, false); assert.equal(await page.evaluate(() => edge[edge.length - 1]), false); });
  await ok('la molette zoome autour du pointeur : la bougie visée ne bouge pas', async () => { const a = await view(), px = cx - box.x, ia = a.left + px / a.bw; await page.mouse.move(cx, cy); await page.waitForTimeout(400); await page.mouse.wheel(0, -240); await page.waitForTimeout(400); const v = await view(); assert.ok(v.bars < a.bars * .85, v.bars + ' < ' + a.bars); near(v.left + px / v.bw, ia, .05, 'ancre'); });
  await ok('dézoomer reste borné', async () => { for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 400); await page.waitForTimeout(400); const v = await view(); assert.ok(v.bars <= 400 && v.bars > 60, String(v.bars)); });
  await ok('double clic : retour au présent et au zoom de départ', async () => { await page.mouse.dblclick(cx, cy); await page.waitForTimeout(500); const v = await view(); near(v.bars, 60, .01); assert.equal(v.atEnd, true); assert.equal(await page.evaluate(() => edge[edge.length - 1]), true); });
  await ok('la page qui défile sous la souris ne se transforme pas en zoom', async () => { await page.mouse.move(box.x + 100, box.y - 80); await page.mouse.wheel(0, 40); await page.mouse.move(cx, cy); const a = await view(); await page.mouse.wheel(0, 40); await page.waitForTimeout(60); near((await view()).bars, a.bars, .001); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700); });
  await ok('clavier : flèches = bougie précédente, + = zoom, Fin = présent, Échap = rien', async () => {
    await page.mouse.move(box.x + 100, box.y - 90); await page.focus('#c'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(40); const i = (await view()).hover; assert.equal(i, 299); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(40); assert.equal((await view()).hover, 298);
    await page.keyboard.press('+'); await page.waitForTimeout(400); assert.ok((await view()).bars < 60); await page.keyboard.press('Home'); await page.waitForTimeout(400); assert.ok((await view()).left < 1); await page.keyboard.press('End'); await page.waitForTimeout(400); assert.equal((await view()).atEnd, true);
    await page.keyboard.press('Escape'); await page.waitForTimeout(40); assert.equal((await view()).hover, null); });
  await ok('direct : la dernière bougie change sans bouger la vue ; une nouvelle bougie fait suivre', async () => {
    await page.evaluate(() => c.reset(true)); await page.waitForTimeout(80); const a = await view();
    await page.evaluate(() => c.tick({ t: t0 + 299 * H, o: 100, h: 130, l: 99, c: 129, v: 20 })); await page.waitForTimeout(60); let v = await view(); assert.equal(v.n, 300); near(v.left, a.left, .001); assert.equal(v.last, 129); assert.ok(v.hi > 129);
    await page.evaluate(() => c.tick({ t: t0 + 300 * H, o: 129, h: 131, l: 128, c: 130, v: 1 })); await page.waitForTimeout(60); v = await view(); assert.equal(v.n, 301); near(v.left, a.left + 1, .001, 'suit'); });
  await ok('direct : quand on regarde le passé, une nouvelle bougie ne déplace pas la vue', async () => { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 120, cy, { steps: 6 }); await page.waitForTimeout(140); await page.mouse.up(); await page.waitForTimeout(80); const a = await view(); await page.evaluate(() => c.tick({ t: t0 + 301 * H, o: 130, h: 131, l: 128, c: 129, v: 1 })); await page.waitForTimeout(60); near((await view()).left, a.left, .001); });
  await ok('moyennes mobiles exactes, calculées sur les clôtures', async () => { const r = await page.evaluate(() => { const D = c.data(), i = D.length - 5, m = c.maAt(i); return [m[0], D.slice(i - 6, i + 1).reduce((a, x) => a + x.c, 0) / 7, m[1], D.slice(i - 24, i + 1).reduce((a, x) => a + x.c, 0) / 25]; }); near(r[0], r[1], 1e-9); near(r[2], r[3], 1e-9); });
  await ok('bougies ou ligne : le dessin change, la vue reste', async () => { const a = await view(), A = await page.$eval('#c', x => x.toDataURL()); await page.evaluate(() => c.type('line')); await page.waitForTimeout(80); assert.notEqual(await page.$eval('#c', x => x.toDataURL()), A); near((await view()).left, a.left, .001); });
  await end(s); }

/* ---- doigts ---- */
{ const s = await open({ touch: true }), { page, box, view, rest, touch, swipe, cx, cy } = s;
  await ok('un doigt à l’horizontale déplace le graphique, la page ne bouge pas', async () => { const a = await view(); await swipe(cx - 40, cy, cx + 60, cy, 10, 30); const v = await rest(); assert.ok(a.left - v.left > 100 / a.bw * .8, (a.left - v.left) + ''); assert.equal(await page.evaluate(() => scrollY), 0); });
  await ok('un doigt à la verticale fait défiler la page, le graphique ne bouge pas', async () => { const a = await rest(); await swipe(cx, cy + 60, cx, cy - 90, 12, 16); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => scrollY) > 60); near((await view()).left, a.left, .001); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200); });
  await ok('un geste vif continue sur sa lancée puis s’arrête', async () => { await page.evaluate(() => c.reset(true)); const a = await rest(); await swipe(cx - 60, cy, cx + 60, cy, 5, 8); const m = await view(); const v = await rest(); assert.ok(m.left - v.left > .5, 'élan ' + (m.left - v.left)); await page.waitForTimeout(300); near((await view()).left, v.left, .001, 'arrêt'); assert.ok(a.left > v.left); });
  await ok('deux doigts qui s’écartent zooment autour de leur milieu', async () => { await page.evaluate(() => c.reset(true)); const a = await rest(), mid = cx - box.x, ia = a.left + mid / a.bw; await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]); for (let i = 1; i <= 8; i++){ await touch('touchMove', [[cx - 30 - i * 5, cy], [cx + 30 + i * 5, cy]]); await page.waitForTimeout(16); } await touch('touchEnd', []); const v = await rest(); near(v.bars, a.bars * 60 / 140, 1.5, 'zoom'); near(v.left + mid / v.bw, ia, .35, 'milieu'); });
  await ok('un appui montre la bougie touchée et la garde ; un second appui l’efface', async () => { await page.evaluate(() => c.reset(true)); const v = await rest(); await touch('touchStart', [[cx, cy]]); await page.waitForTimeout(40); await touch('touchEnd', []); await page.waitForTimeout(420); assert.equal((await view()).hover, Math.floor(v.left + (cx - box.x) / v.bw)); await touch('touchStart', [[cx, cy]]); await page.waitForTimeout(40); await touch('touchEnd', []); await page.waitForTimeout(420); assert.equal((await view()).hover, null); });
  await ok('appui long puis glisser : on lit les bougies une à une, ni la vue ni la page ne bougent', async () => { const a = await rest(); await touch('touchStart', [[cx, cy]]); await page.waitForTimeout(420); const h0 = (await view()).hover; assert.notEqual(h0, null); for (let i = 1; i <= 8; i++){ await touch('touchMove', [[cx + i * 8, cy + i * 6]]); await page.waitForTimeout(16); } const v = await view(); assert.ok(v.hover > h0 + 5, v.hover + ' > ' + h0); near(v.left, a.left, .001); assert.equal(await page.evaluate(() => scrollY), 0); await touch('touchEnd', []); await page.waitForTimeout(60); });
  await end(s); }

/* ---- historique ---- */
{ const s = await open({ more: true, n: 120 }), { page, view, cx, cy } = s;
  await ok('en remontant le temps, les bougies plus anciennes se chargent et la vue ne saute pas', async () => {
    for (let k = 0; k < 2; k++){ await page.mouse.move(cx - 100, cy); await page.mouse.down(); await page.mouse.move(cx + 140, cy, { steps: 8 }); await page.waitForTimeout(130); await page.mouse.up(); await page.waitForTimeout(250); }
    const r = await page.evaluate(() => { const D = c.data(), v = c.view(); return { asked, n: D.length, sorted: D.every((x, i) => !i || x.t === D[i - 1].t + H), t: D[Math.max(0, Math.round(v.left + 5))].t }; });
    assert.ok(r.asked >= 1 && r.n >= 270, JSON.stringify(r)); assert.ok(r.sorted, 'bougies en ordre, sans trou ni doublon');
    const a = await page.evaluate(() => { const v = c.view(); return c.data()[Math.floor(v.left + 10)].t; }); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => { const v = c.view(); return c.data()[Math.floor(v.left + 10)].t; }), a); });
  await ok('quand il n’y a plus rien de plus ancien, on n’insiste pas', async () => { await page.focus('#c'); for (let k = 0; k < 8; k++){ await page.keyboard.press('Home'); await page.waitForTimeout(420); } const q = await page.evaluate(() => asked); for (let k = 0; k < 3; k++){ await page.keyboard.press('Home'); await page.waitForTimeout(150); } assert.equal(await page.evaluate(() => asked), q); assert.ok(q <= 6, String(q)); });
  await end(s); }

/* ---- courbe de valeur : le doigt lit la courbe ---- */
{ const s = await open({ touch: true, n: 168, o: { type: 'line', vol: false, ma: [], axisY: false, fit: true, scrub: true } }), { page, box, view, swipe, touch, cx, cy } = s;
  await ok('courbe : toute la période tient dans la largeur', async () => { const v = await view(); near(v.left, 0, .01); near(v.bars, 168, .01); });
  await ok('courbe : le doigt qui glisse lit la valeur, la courbe ne bouge pas, tout s’efface quand il part', async () => { await touch('touchStart', [[box.x + 40, cy]]); for (let i = 1; i <= 8; i++){ await touch('touchMove', [[box.x + 40 + i * 20, cy]]); await page.waitForTimeout(16); } const v = await view(); near(v.left, 0, .01); near(v.hover, 200 / box.width * 168, 2); await touch('touchEnd', []); await page.waitForTimeout(80); assert.equal((await view()).hover, null); });
  await end(s); }

/* ---- mouvement réduit, vide, destruction ---- */
{ const s = await open({ reduced: true, wait: 120 }), { page, view, cx, cy } = s;
  await ok('mouvement réduit : tout est immédiat, sans élan', async () => { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 80, cy, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(40); const a = await view(); await page.waitForTimeout(300); near((await view()).left, a.left, .0001); await page.evaluate(() => c.toEnd()); await page.waitForTimeout(40); assert.equal((await view()).atEnd, true); });
  await ok('sans données : pas d’erreur, rien d’inventé', async () => { await page.evaluate(() => c.set([])); await page.waitForTimeout(60); await page.mouse.move(cx + 5, cy); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(40); const v = await view(); assert.equal(v.n, 0); assert.equal(v.hover, null); });
  await ok('détruit : plus aucun écouteur ni dessin', async () => { await page.evaluate(() => { c.destroy(); window.k = draws; }); await page.mouse.move(cx + 25, cy); await page.mouse.wheel(0, 100); await page.waitForTimeout(80); assert.equal(await page.evaluate(() => draws - k), 0); });
  await end(s); }
await b.close(); console.log('pro-chart : ' + n + ' contrôles, tout passe');
