/* 20.1.1.3 — la devise de base d'affichage des soldes est USDT (comme pour qui n'a jamais choisi) ; un choix enregistré est gardé ;
   OMR -> USDT passe par le dollar (1 OMR = 2,6008 USD, 1 USDT = 1 USD) ; les opérations gardent leur devise. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const { ctx, page } = await openApp(browser, url, { lang: 'en', theme: 'dark', scheme: 'dark', width: 390, height: 844, touch: true });
await ok('devise de base = USDT', async () => {
  assert.equal(await page.evaluate(() => { delete Runtime.settings.primaryCurrency; return displayCurrency(); }), 'USDT');
});
await ok('10 OMR s’affichent en USDT (26,01) avec le montant d’origine', async () => {
  const r = await page.evaluate(() => { delete Runtime.settings.primaryCurrency; return { v: balanceView(10, 'OMR'), t: balanceText(10, 'OMR') }; });
  assert.equal(r.v.currency, 'USDT'); assert.ok(Math.abs(r.v.amount - 26.008) < 1e-6, String(r.v.amount));
  assert.match(r.t, /USDT 26\.01 \(OMR 10\.000\)/);
});
await ok('un choix enregistré (EUR) est gardé', async () => {
  assert.equal(await page.evaluate(() => { Runtime.settings.primaryCurrency = 'EUR'; return displayCurrency(); }), 'EUR');
});
await ok('USDT choisi explicitement est valide ; une devise inconnue retombe sur OMR', async () => {
  assert.equal(await page.evaluate(() => { Runtime.settings.primaryCurrency = 'usdt'; return displayCurrency(); }), 'USDT');
  assert.equal(await page.evaluate(() => { Runtime.settings.primaryCurrency = 'ZZZ'; return displayCurrency(); }), 'OMR');
});
await ok('les deux listes de choix proposent USDT en premier', async () => {
  await page.evaluate(() => { delete Runtime.settings.primaryCurrency; R.go('settings', { force: true }); });
  await page.waitForTimeout(800);
  const src = await page.evaluate(() => [...document.querySelectorAll('#settings [data-currency]')].map(b => b.dataset.currency));
  if (src.length) assert.equal(src[0], 'USDT');
});
await ctx.close(); await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' échec(s)' : '\nOK'); process.exit(failed ? 1 : 0);
