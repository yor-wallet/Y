/* 20.1.1.55 — retrait crypto « vers Binance » : choix de destination, guide en 3 étapes (jamais visible par défaut),
   « Destination : Binance » dans la vérification, et la demande part avec les champs habituels (aucune donnée inventée). */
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
  await page.click('#withdraw [data-wd="crypto"]'); await page.waitForSelector('#withdraw-crypto.active #wc-next');
  await page.click('[data-wd-asset="USDT"]'); await wait(300);
  await ok('par défaut : pas de guide Binance', async () => { assert.equal(await page.locator('#wd-bn').count(), 0); assert.equal(await page.locator('[data-wd-dest="ext"].on').count(), 1); });
  await page.click('[data-wd-dest="bn"]'); await wait(500);
  await ok('Binance choisi : le guide (3 étapes + avertissement) apparaît, avec les textes de la langue', async () => {
    assert.equal(await page.locator('#wd-bn li').count(), 3);
    const txt = await page.innerText('#wd-bn'); assert.ok(/Binance/.test(txt));
    assert.equal(await page.locator('[data-wd-dest="bn"].on').count(), 1);
    assert.ok(!/wd\.bn|wd\.dest/.test(await page.innerText('#withdraw-crypto')), 'clé de traduction visible');
  });
  await page.click('[data-wd="net"]'); await page.waitForSelector('.omx-sheet [data-net="tron"]'); await page.click('.omx-sheet [data-net="tron"]'); await wait(500);
  await ok('le choix survit au changement de réseau', async () => { assert.equal(await page.locator('#wd-bn').count(), 1); });
  await page.fill('#wc-addr', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'); await page.fill('#wc-amt', '50'); await page.dispatchEvent('#wc-amt', 'input'); await wait(700);
  await page.click('#wc-next'); await page.waitForSelector('#withdraw-confirm.active #wr-go');
  await ok('la vérification indique « Binance » comme destination', async () => { const t = await page.innerText('#withdraw-confirm .wd-review'); assert.ok(/Binance/.test(t)); assert.ok(/TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t/.test(t)); });
  await ctx.close();
}
await browser.close(); srv.close();
if (failed) { console.log('\n' + failed + ' échec(s)'); process.exit(1); }
console.log('\ntout est bon');
