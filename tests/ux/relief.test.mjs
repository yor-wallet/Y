/* 20.1.1.75 — échelle de relief, remplacée en 20.1.1.89 par la forme iPhone (demande du propriétaire du 28/12/2026). Les lignes restent à plat. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch(); let failed = 0;
const ok = (n, f) => f().then(() => console.log('  ok  ', n), e => { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
/* épaisseur : ombre pleine sous le bouton (x = 0, sans flou) */
const read = sel => { const e = [...document.querySelectorAll(sel)].find(x => x.offsetWidth && !x.disabled); if (!e) return null; const c = getComputedStyle(e);
  const edge = c.boxShadow.split(/,(?![^(]*\))/).map(p => (p.replace(/(rgba?|color)\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat)).find(n => n[0] === 0 && n[1] > 0 && !n[2]);
  return { edge: edge ? edge[1] : 0, sh: c.boxShadow, r: parseFloat(c.borderRadius), h: e.offsetHeight }; };
for (const theme of ['light', 'dark']) {
  const { ctx, page } = await openApp(browser, url, { theme, lang: 'fr', admin: true, width: 390, height: 844 });
  const go = async id => { await page.evaluate(i => R.go(i, { force: true }), id); await wait(800); };
  console.log('\n[' + theme + ']');
  /* 20.1.1.89 — « de la manière des nouveaux iPhone, les boutons s'affichent et puis les fenêtres » : pilules sans tranche, feuilles en verre qui montent. */
  const pill = b => b.r >= b.h / 2;
  await ok('bouton principal : pilule, sans tranche, au moins 52 px de haut', async () => {
    await go('wallet'); const b = await page.evaluate(read, '#wallet .btn-primary');
    assert.equal(b.edge, 0, b.sh); assert.ok(pill(b), 'coins ' + b.r + ' pour ' + b.h); assert.ok(b.h >= 52, 'hauteur ' + b.h);
  });
  await ok('bouton secondaire : même forme', async () => {
    await go('admin-transfer');
    const b = await page.evaluate(read, '#admin-transfer .btn-secondary'); assert.equal(b.edge, 0, b.sh); assert.ok(pill(b), 'coins ' + b.r + ' pour ' + b.h);
  });
  await ok('le bouton principal se resserre au toucher', async () => {
    await go('wallet'); const el = page.locator('#wallet .btn-primary:visible:enabled').first(); await el.scrollIntoViewIfNeeded(); await wait(300);
    const k = await el.boundingBox(); await page.mouse.move(k.x + 20, k.y + 20); await page.mouse.down(); await wait(400);
    const s = await el.evaluate(e => { const r = e.getBoundingClientRect(); return r.width / e.offsetWidth; }); await page.mouse.up(); assert.ok(s < 0.99, 'échelle ' + s);
  });
  await ok('barre du bas : capsule de verre qui flotte', async () => {
    await go('home'); const n = await page.evaluate(() => { const e = document.querySelector('#bottom-nav .nav-dock') || document.getElementById('bottom-nav'), k = e.getBoundingClientRect(), c = getComputedStyle(e);
      return { l: k.left, d: innerWidth - k.right, bas: innerHeight - k.bottom, r: parseFloat(c.borderTopLeftRadius), h: k.height, verre: c.backdropFilter }; });
    assert.ok(n.l >= 8 && n.d >= 8 && n.bas >= 8, JSON.stringify(n)); assert.ok(n.r >= n.h / 2, JSON.stringify(n)); assert.match(n.verre, /blur/);
  });
  await ok('une fenêtre : feuille en verre, coins très ronds, détachée des bords', async () => {
    await go('home'); await page.click('#home [data-ah-more]'); await wait(900);
    const n = await page.evaluate(() => { const e = [...document.querySelectorAll('.ov-panel')].find(x => x.offsetWidth), k = e.getBoundingClientRect(), c = getComputedStyle(e);
      return { l: k.left, d: innerWidth - k.right, bas: innerHeight - k.bottom, r: parseFloat(c.borderTopLeftRadius), verre: c.backdropFilter }; });
    assert.ok(n.l >= 6 && n.d >= 6 && n.bas >= 6, JSON.stringify(n)); assert.ok(n.r >= 32, JSON.stringify(n)); assert.match(n.verre, /blur/);
    await page.evaluate(() => R.overlay.close && R.overlay.close()); await wait(500);
  });
  await ok('1 % : les lignes de liste restent à plat', async () => {
    await go('markets'); assert.equal((await page.evaluate(read, '#markets .omx-row')).sh, 'none');
  });
  await ok('les petites courbes des listes ont une aire et un trait', async () => {
    await go('markets'); await wait(900);
    const n = await page.evaluate(() => { const s = document.querySelector('#markets svg.omx-spark'); return s && [s.querySelectorAll('path').length, !!s.querySelector('path.spk-a')]; });
    assert.deepEqual(n, [2, true]);
  });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
