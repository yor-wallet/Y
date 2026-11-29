/* 15.2.0 — right-to-left details that are not about text: a number pad is never mirrored (1 2 3 stay left to right in Arabic, as on the PIN lock and on phones). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
console.log('\n[droite à gauche : claviers numériques]');
for (const lang of ['en', 'ar']) {
  const { ctx, page, logs } = await openApp(browser, url, { lang, theme: 'dark', scheme: 'dark', width: 390, height: 844, touch: true });
  await ok(lang + ' : Swap (18.1.0, maquette 05) — clavier du téléphone, montants isolés de gauche à droite', async () => {
    await page.evaluate(() => R.go('exchange', { force: true })); await page.waitForTimeout(900);
    assert.equal(await page.locator('#sw-amt').getAttribute('inputmode'), 'decimal');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#exchange .mq-quote .mq-num')).direction), 'ltr');
  });
  await ok(lang + ' : la page est bien dans le sens de la langue, sans erreur', async () => {
    assert.equal(await page.evaluate(() => document.documentElement.dir), lang === 'ar' ? 'rtl' : 'ltr');
    assert.deepEqual(logs, []);
  });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
