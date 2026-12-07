/* 20.1.1.14 — « qualité 3D sur tout, mais 5 % » (demande du propriétaire, 07/12/2026) :
   - chaque surface (carte du solde, lignes d'actifs, cartes des écrans, groupes du compte) a un relief : une ombre portée
     ET un liseré de lumière intérieur en haut (biseau), en clair comme en sombre ;
   - une surface pressée s'incline vers le doigt en 3D, au plus 5 % d'un quart de tour (4,5°), puis revient à plat au relâcher ;
   - mouvement réduit : aucune inclinaison. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const MAX = 4.5;

const SURFACES = [['home', '#home .mq-balance'], ['home', '#home .mq-asset'], ['markets', '#markets .omx-card'], ['account', '#account .kg']];
const relief = (page, sel) => page.evaluate(s => {
  const el = document.querySelector(s); if (!el) return null;
  const parts = getComputedStyle(el).boxShadow.split(/,(?![^(]*\))/).map(p => p.trim());
  return { drop: parts.some(p => !/inset/.test(p) && /\s\d+(\.\d+)?px\s+\d*[1-9]\d*(\.\d+)?px/.test(p)), bevel: parts.some(p => /inset/.test(p) && /0px\s+(0\.5|1|1\.5)px/.test(p)), raw: parts.join(' ; ') };
}, sel);
const tilt = (page, sel) => page.evaluate(s => {
  const m = new DOMMatrix(getComputedStyle(document.querySelector(s)).transform);
  const d = v => Math.asin(Math.max(-1, Math.min(1, v))) * 180 / Math.PI;
  return { x: d(m.m23), y: d(m.m13), flat: m.isIdentity };
}, sel);

for (const theme of ['light', 'dark']){
  const { page } = await openApp(browser, url, { theme, lang: 'en' });
  console.log('\n[' + theme + ']');
  await ok('relief sur chaque surface : ombre portée + liseré de lumière en haut (biseau)', async () => {
    for (const [scr, sel] of SURFACES){
      await page.evaluate(i => R.go(i, { force: true }), scr); await wait(700);
      const r = await relief(page, sel);
      assert.ok(r, sel + ' is missing');
      assert.ok(r.drop && r.bevel, sel + ' has no 3D relief: ' + r.raw);
    }
  });
  await ok('une surface pressée s\'incline vers le doigt (0,5° à 4,5°), puis revient à plat', async () => {
    await page.evaluate(() => R.go('home', { force: true })); await wait(800);
    const sel = '#home .mq-asset';
    const b = await page.locator(sel).first().boundingBox();
    await page.mouse.move(b.x + 6, b.y + 6); await page.mouse.down(); await wait(450);
    const a = await tilt(page, sel);
    assert.ok(Math.abs(a.x) >= .5 && Math.abs(a.x) <= MAX + .01, 'rotateX ' + a.x.toFixed(2));
    assert.ok(Math.abs(a.y) >= .5 && Math.abs(a.y) <= MAX + .01, 'rotateY ' + a.y.toFixed(2));
    await page.mouse.move(b.x + b.width - 6, b.y + b.height - 6); await wait(450);
    const c = await tilt(page, sel);
    assert.ok(Math.sign(c.x) === -Math.sign(a.x) && Math.sign(c.y) === -Math.sign(a.y), 'the tilt follows the finger: ' + JSON.stringify([a, c]));
    assert.ok(Math.abs(c.x) <= MAX + .01 && Math.abs(c.y) <= MAX + .01, 'never more than 5 % (4.5°)');
    await page.mouse.up(); await wait(600);
    assert.equal((await tilt(page, sel)).flat, true, 'flat again after release');
  });
  await page.context().close();
}
{
  const { page } = await openApp(browser, url, { lang: 'en', reduced: true });
  console.log('\n[mouvement réduit]');
  await ok('mouvement réduit : aucune inclinaison', async () => {
    const sel = '#home .mq-asset'; const b = await page.locator(sel).first().boundingBox();
    await page.mouse.move(b.x + 6, b.y + 6); await page.mouse.down(); await wait(450);
    assert.equal((await tilt(page, sel)).flat, true);
    await page.mouse.up();
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
