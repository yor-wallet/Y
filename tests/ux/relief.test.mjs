/* 20.1.1.75 — « de 100 % à 1 %, bien appliqué, reforme les boutons, bien organisé » (propriétaire, 23/12/2026) : une échelle de relief. */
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
  await ok('100 % : bouton principal épais (4 px), coins 16 px, au moins 52 px de haut', async () => {
    await go('wallet'); const b = await page.evaluate(read, '#wallet .btn-primary');
    assert.equal(b.edge, 4, b.sh); assert.equal(b.r, 16); assert.ok(b.h >= 52, 'hauteur ' + b.h);
  });
  await ok('60 % : bouton secondaire moins épais (3 px), même forme', async () => {
    await go('admin-transfer');
    const b = await page.evaluate(read, '#admin-transfer .btn-secondary'); assert.equal(b.edge, 3, b.sh); assert.equal(b.r, 16);
  });
  await ok('le bouton principal s’enfonce au toucher', async () => {
    await go('wallet'); const el = page.locator('#wallet .btn-primary:visible:enabled').first(); await el.scrollIntoViewIfNeeded(); await wait(300);
    const k = await el.boundingBox(); await page.mouse.move(k.x + 20, k.y + 20); await page.mouse.down(); await wait(350);
    const b = await page.evaluate(read, '#wallet .btn-primary'); await page.mouse.up(); assert.ok(b.edge <= 1, b.sh);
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
