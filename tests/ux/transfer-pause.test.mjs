/* 20.1.1.74 — « désactive les transferts, message dès que le numéro est saisi » : rien ne part, le message donne l'heure d'Oman. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const paused of [true, false]){
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(p => { window.__paused = p ? '2099-01-01T02:00:00Z' : null; R.go('topup', { force: true }); }, paused);
  await page.waitForSelector('#tp-phone'); await wait(900);
  await ok(paused ? 'numéro saisi pendant la pause : le message, avec l’heure d’Oman' : 'sans pause : aucun message', async () => {
    await page.fill('#tp-phone', '99657790'); await wait(600);
    const box = await page.evaluate(() => document.getElementById('pause-box')?.innerText || '');
    if (!paused) return assert.equal(box, '');
    assert.match(box, /Service technique/); assert.match(box, /06:00/); assert.match(box, /التحويلات متوقفة/);
  });
  if (paused) await ok('au moment d’envoyer : le message revient et rien ne part', async () => {
    await page.click('#pause-ok'); assert.equal(await page.locator('#pause-box').count(), 0);
    const before = await page.evaluate(() => R.current());
    await page.locator('#tp-go').dispatchEvent('click'); await wait(500);
    assert.equal(await page.locator('#pause-box').count(), 1); assert.equal(await page.evaluate(() => R.current()), before);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', admin: true });
  await page.evaluate(() => { window.__paused = '2099-01-01T02:00:00Z'; R.go('admin-transfer', { force: true }); });
  await page.waitForSelector('#at-phone'); await wait(900);
  await ok('arabe, page du numéro de transfert : le message dès le numéro saisi, une seule fois en arabe', async () => {
    await page.fill('#at-phone', '99657790'); await wait(600);
    const box = await page.evaluate(() => document.getElementById('pause-box')?.innerText || '');
    assert.match(box, /خدمة فنية/); assert.match(box, /06:00/); assert.equal(await page.locator('.pause-ar').count(), 0);
  });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
