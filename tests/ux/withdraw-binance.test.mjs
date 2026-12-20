/* 20.1.1.56 — retrait crypto « Binance » : un simple bouton « Binance » sur la page des retraits (titre seul, aucun guide ni
   explication), l'écran porte le titre « Binance », la vérification indique « Binance » comme destination, et le choix survit
   au changement de crypto et de réseau. Le bouton « Retrait crypto » ordinaire, lui, n'indique aucune destination. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const lang of ['fr', 'en', 'ar']) {
  const { ctx, page } = await openApp(browser, url, { lang, settle: 900 });
  console.log('\n[' + lang + ']');
  await page.evaluate(() => R.go('withdraw')); await wait(800);
  await ok('la page des retraits a un bouton « Binance » avec son nom seulement', async () => {
    assert.equal(await page.locator('#withdraw [data-wd="binance"]').count(), 1);
    assert.equal((await page.innerText('#withdraw [data-wd="binance"]')).trim(), 'Binance');
    assert.equal(await page.locator('#withdraw [data-wd="binance"] small').count(), 0, 'aucune explication sous le nom');
  });
  await page.click('#withdraw [data-wd="crypto"]'); await page.waitForSelector('#withdraw-crypto.active #wc-next');
  await ok('le retrait crypto ordinaire : titre ordinaire, aucun guide, aucun choix de destination', async () => {
    assert.ok(!/Binance/.test(await page.innerText('#withdraw-crypto')));
    assert.equal(await page.locator('#withdraw-crypto [data-wd-dest], #wd-bn').count(), 0);
  });
  await page.evaluate(() => R.go('withdraw')); await wait(600);
  await page.click('#withdraw [data-wd="binance"]'); await page.waitForSelector('#withdraw-crypto.active #wc-next'); await wait(300);
  await ok('Binance : l\u2019écran s\u2019intitule « Binance » et n\u2019affiche aucun guide ni avertissement ajouté', async () => {
    const txt = await page.innerText('#withdraw-crypto');
    assert.equal((await page.innerText('#withdraw-crypto .topbar-title')).trim(), 'Binance');
    assert.equal(await page.locator('#wd-bn, #withdraw-crypto .wd-bn, #withdraw-crypto ol').count(), 0);
    assert.ok(!/wd\.bn|wd\.dest/.test(txt), 'clé de traduction visible');
  });
  await page.click('[data-wd-asset="USDT"]'); await wait(400);
  await page.click('[data-wd="net"]'); await page.waitForSelector('.omx-sheet [data-net="tron"]'); await page.click('.omx-sheet [data-net="tron"]'); await wait(500);
  await page.fill('#wc-addr', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'); await page.fill('#wc-amt', '50'); await page.dispatchEvent('#wc-amt', 'input'); await wait(700);
  await page.click('#wc-next'); await page.waitForSelector('#withdraw-confirm.active #wr-go');
  await ok('la vérification indique « Binance » comme destination, avec l\u2019adresse saisie', async () => {
    const t = await page.innerText('#withdraw-confirm .wd-review');
    assert.ok(/Binance/.test(t)); assert.ok(/TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t/.test(t));
  });
  await ctx.close();
}
await browser.close(); srv.close();
if (failed) { console.log('\n' + failed + ' échec(s)'); process.exit(1); }
console.log('\ntout est bon');
