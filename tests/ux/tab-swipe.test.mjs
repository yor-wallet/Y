/* 20.1.1.16 — glisser à gauche / à droite change d'onglet (Accueil · Marchés · Échange · Actifs · Compte) ; arabe : sens inversé ;
   un glissement vertical ne change rien ; fond du mode sombre = l'image du propriétaire ; onglet actif en dégradé. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function swipe(page, cdp, x0, x1, y0 = 420, y1 = y0){
  const pt = (x, y) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8) }); await wait(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(700);
}
for (const lang of ['en', 'ar']){
  const { page } = await openApp(browser, url, { theme: 'dark', lang });
  const cdp = await page.context().newCDPSession(page);
  console.log('\n[' + lang + ']');
  await page.evaluate(() => R.go('home', { force: true })); await wait(800);
  const fwd = lang === 'ar' ? [60, 330] : [330, 60], bwd = [fwd[1], fwd[0]];
  await ok('glisser vers la suite : Accueil → Marchés → Échange', async () => {
    await swipe(page, cdp, ...fwd); assert.equal(await page.evaluate(() => R.current()), 'markets');
    await swipe(page, cdp, ...fwd); assert.equal(await page.evaluate(() => R.current()), 'exchange');
  });
  await ok('glisser en sens inverse : retour à Marchés', async () => {
    await swipe(page, cdp, ...bwd); assert.equal(await page.evaluate(() => R.current()), 'markets');
  });
  await ok('un glissement vertical ne change pas d’onglet', async () => {
    await swipe(page, cdp, 200, 210, 600, 300); assert.equal(await page.evaluate(() => R.current()), 'markets');
  });
  await ok('l’écran ne reste pas décalé', async () => {
    const t = await page.evaluate(() => document.getElementById('markets').style.transform); assert.ok(!t || t === 'none', t);
  });
  if (lang === 'en') await ok('fond du mode sombre = bleu nuit uni (20.1.1.18, plus d’image derrière les cartes) ; onglet actif en dégradé', async () => {
    const r = await page.evaluate(() => ({ bg: getComputedStyle(document.getElementById('aurora')).backgroundColor, logo: getComputedStyle(document.querySelector('.amv-logo img')).content, ind: getComputedStyle(document.querySelector('#bottom-nav .nav-item[aria-current="page"]')).backgroundImage }));
    assert.equal(r.bg, 'rgb(7, 10, 19)'); assert.match(r.logo, /amvora-logo-dark-768\.webp/, 'logo sombre : ' + r.logo); assert.match(r.ind, /gradient/);
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
