/* 20.1.1.15 — « enlève le rendu 3D pour du 2D, c'est mieux » (propriétaire, 07/12/2026) : le relief de 20.1.1.14 est retiré.
   Surfaces et boutons ronds à plat (aucune ombre, un filet fin), aucune inclinaison au toucher, en clair comme en sombre. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const SURFACES = [['home', '#home .mq-balance'], ['home', '#home .mq-asset'], ['home', '#home .am-circ'], ['home', '#home .am-bell'], ['markets', '#markets .omx-card'], ['account', '#account .kg']];
for (const theme of ['light', 'dark']){
  const { page } = await openApp(browser, url, { theme, lang: 'en' });
  console.log('\n[' + theme + ']');
  await ok('2D : aucune ombre ni biseau sur les surfaces et les boutons ronds, un filet fin à la place (contour dessiné, sans place prise)', async () => {
    for (const [scr, sel] of SURFACES){
      await page.evaluate(i => R.go(i, { force: true }), scr); await wait(600);
      const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return { sh: c.boxShadow, bw: c.outlineWidth, bs: c.outlineStyle }; }, sel);
      assert.ok(r, sel + ' missing'); assert.equal(r.sh, 'none', sel + ' still has a 3D shadow: ' + r.sh);
      assert.ok(r.bs !== 'none' && parseFloat(r.bw) > 0 && parseFloat(r.bw) <= 1, sel + ' has no hairline border');
    }
  });
  await ok('2D : rien ne s’incline au toucher', async () => {
    await page.evaluate(() => R.go('home', { force: true })); await wait(700);
    const b = await page.locator('#home .mq-asset').first().boundingBox();
    await page.mouse.move(b.x + 6, b.y + 6); await page.mouse.down(); await wait(400);
    const m = await page.evaluate(() => { const t = getComputedStyle(document.querySelector('#home .mq-asset')).transform; return t === 'none' ? null : new DOMMatrix(t).is2D; });
    await page.mouse.up();
    assert.ok(m === null || m === true, 'a 3D transform is applied');
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
