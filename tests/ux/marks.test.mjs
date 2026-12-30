/* 20.1.1.66 — demande du propriétaire : « avec les vrais logos SVG, jamais des emojis ».
   - chaque service a un SVG sain, posé dans une plaque à sa couleur, jamais coupé ;
   - aucun emoji à l'écran, dans les trois langues ;
   - portefeuille : la répartition affiche les vraies parts, la courbe change de période ;
   - Spot : bougies ou ligne, volume dessiné. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch();
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 10).join(' | ')); } };
const go = async (p, id, w = 700) => { await p.evaluate(i => { Runtime.hideBalance = false; R.go(i, { force: true }); }, id); await p.waitForTimeout(w); };
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
/* les images des plaques : chargées, dedans, plaque colorée */
const plates = (p, sel) => p.$$eval(sel, a => a.map(e => { const i = e.querySelector('img'), r = i.getBoundingClientRect(), q = e.getBoundingClientRect(), c = getComputedStyle(e).backgroundColor;
  return { src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, inside: r.left >= q.left - .6 && r.right <= q.right + .6 && r.top >= q.top - .6 && r.bottom <= q.bottom + .6, fit: getComputedStyle(i).objectFit, white: /^rgb\(255, 255, 255\)$|^rgba\(.*, 0\)$/.test(c) }; }));
const good = (l, n, w) => { assert.equal(l.length, n, w + ' : ' + l.length); l.forEach(x => { assert.match(x.src, /^assets\/logos\/svc\/[a-z-]+\.svg$/); assert.ok(x.ok && x.inside && x.fit === 'contain' && !x.white, w + ' ' + JSON.stringify(x)); }); };

await ok('les fichiers SVG sont sains : ni script, ni image en pixels cachée, ni lien extérieur', () => {
  const d = 'assets/logos/svc/', l = fs.readdirSync(d); assert.equal(l.length, 15);
  for (const f of l) { const s = fs.readFileSync(d + f, 'utf8'); assert.match(f, /\.svg$/); assert.ok(!/<script|<image|\son\w+=|https?:\/\/(?!www\.w3\.org)/i.test(s), f); assert.ok(s.length < 40000, f + ' ' + s.length); }
});
{
  const { ctx, page } = await openApp(b, url, { lang: 'fr', theme: 'light', width: 360 });
  await ok('Services : quatorze logos SVG sur leur couleur, aucun service sans logo', async () => { await go(page, 'svc', 1300); good(await plates(page, '#svc .sv-tile .bm'), 14, 'services'); assert.equal(await page.locator('#svc .sv-fam .sv-nm').count(), 0); });
  await ok('« À la une » : plus aucune publicité de factures (demande du propriétaire) ; les logos des cryptos sont chargés et ne se recouvrent pas entièrement', async () => { await go(page, 'home', 1000); assert.equal(await page.locator('#home .om-pr .om-pl.bm').count(), 0);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('#home .om-pr img')].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })));   /* hors de l'écran, ces images attendent d'être vues */
    const l = await page.$$eval('#home .om-pr', a => a.map(c => [...c.querySelectorAll('.om-pl-c')].map(e => { const i = e.querySelector('img'), r = e.getBoundingClientRect(); return { ok: !i || (i.complete && i.naturalWidth > 0), at: Math.round(r.top) + ':' + Math.round(r.left) }; })).filter(x => x.length));
    assert.ok(l.length >= 2, JSON.stringify(l)); l.forEach(c => { assert.equal(c.length, 3); assert.ok(c.every(x => x.ok), JSON.stringify(c)); assert.equal(new Set(c.map(x => x.at)).size, 3, JSON.stringify(c)); }); });
  await ok('Portefeuille : les parts affichées sont celles des vrais montants et font 100 %', async () => {
    await go(page, 'wallet', 1500);
    const r = await page.evaluate(() => ({ p: [...document.querySelectorAll('#wa-alloc .wa-leg b')].map(x => parseFloat(x.textContent)), n: [...document.querySelectorAll('#wa-alloc .wa-leg li span.ltr')].map(x => x.textContent), arcs: [...document.querySelectorAll('#wa-alloc circle')].map(c => parseFloat(c.getAttribute('stroke-dasharray'))),
      real: (() => { const v = {}; Runtime.wallets.forEach(w => { const k = OMXMarket.get(w.asset); if (k && Number(w.balance) > 0) v[w.asset] = (v[w.asset] || 0) + Number(w.balance) * k.price; }); const s = Object.values(v).reduce((a, x) => a + x, 0); return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x / s * 100])); })() }));
    assert.ok(r.p.length >= 2 && Math.abs(r.p.reduce((a, x) => a + x, 0) - 100) < .3, JSON.stringify(r));
    r.n.forEach((k, i) => { assert.ok(Math.abs(r.real[k] - r.p[i]) < .2, k + ' ' + JSON.stringify(r)); assert.ok(Math.abs(r.arcs[i] - (r.p[i] - 1.4)) < .2, 'arc ' + k); });
  });
  await ok('Portefeuille : la courbe change de période ; montants masqués = ni courbe ni parts', async () => {
    const d = () => page.evaluate(() => { const c = document.querySelector('#wa-ch canvas'); return c.__pc && c.toDataURL(); }); const a = await d(); assert.ok(a);
    await page.click('[data-wa-per="1Y"]'); await page.waitForTimeout(700); assert.equal(await page.getAttribute('[data-wa-per="1Y"]', 'aria-pressed'), 'true'); assert.notEqual(await d(), a);
    assert.deepEqual(await page.$$eval('[data-wa-per]', l => l.map(x => x.textContent)), ['1J', '1S', '1M', '1A']);
    await page.evaluate(() => { Runtime.hideBalance = true; R.go('wallet', { force: true }); }); await page.waitForTimeout(600); assert.equal(await page.locator('#wa-alloc,#wa-value').count(), 0);
  });
  await ok('Spot : bougies ou ligne, le dessin change et le choix est annoncé', async () => {
    await go(page, 'spot', 1500); const shot = () => page.evaluate(() => document.getElementById('tr-cv').toDataURL()); const a = await shot();
    await page.click('[data-tr-view="line"]'); await page.waitForTimeout(150); assert.equal(await page.getAttribute('[data-tr-view="line"]', 'aria-pressed'), 'true'); assert.equal(await page.getAttribute('[data-tr-view="candle"]', 'aria-pressed'), 'false'); assert.notEqual(await shot(), a);
    assert.equal(await page.getAttribute('[data-tr-view="line"]', 'aria-label'), 'Ligne');
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(b, url, { admin: true, lang: 'fr', theme: 'light', width: 360 });
  await ok('Factures et Crédit : logos entiers dans leur plaque, noms des opérateurs entiers', async () => {
    await go(page, 'admin-bills', 1000); good(await plates(page, '#admin-bills .bl-op .bm'), 4, 'factures');
    const cut = await page.$$eval('#admin-bills .bl-op', l => l.filter(x => { const g = document.createRange(); g.selectNodeContents(x.querySelector('b')); const a = g.getBoundingClientRect(), c = x.getBoundingClientRect(); return a.left < c.left || a.right > c.right; }).length); assert.equal(cut, 0);
    await go(page, 'topup', 1000); good(await plates(page, '#topup .tp-ops3 .bm'), 3, 'crédit');
    assert.equal(await page.$eval('#tp-tid', e => getComputedStyle(e).borderTopWidth), '0px', 'champ TID : un seul cadre');
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(b, url, { lang: 'ar', theme: 'dark', width: 390 });
  await ok('Portefeuille en arabe : le nom est à droite, la part au bord gauche de la légende', async () => {
    await go(page, 'wallet', 1200); const r = await page.$$eval('#wa-alloc .wa-leg li', l => l.map(x => { const q = x.getBoundingClientRect(), g = x.querySelector('b').getBoundingClientRect(), n = x.querySelector('span.ltr').getBoundingClientRect(); return { left: Math.round(g.left - q.left), order: n.left > g.right }; }));
    assert.ok(r.length >= 2); r.forEach(x => { assert.ok(x.left <= 1 && x.order, JSON.stringify(r)); });
  });
  await ctx.close();
}
for (const lang of ['fr', 'en', 'ar']) {
  const { ctx, page } = await openApp(b, url, { lang, theme: 'dark', width: 390 });
  await ok('aucun emoji à l’écran (' + lang + ')', async () => {
    for (const id of ['home', 'crypto', 'wallet', 'markets', 'spot', 'exchange', 'svc', 'history', 'account', 'settings', 'notifications', 'transfers']) {
      await go(page, id, 350); const t = await page.evaluate(() => document.body.innerText); const m = t.match(EMOJI); assert.ok(!m, id + ' : ' + (m && 'U+' + m[0].codePointAt(0).toString(16)));
    }
  });
  await ctx.close();
}
await b.close(); srv.close(); console.log(bad ? bad + ' échec(s)' : 'marks : tout passe'); process.exit(bad ? 1 : 0);
