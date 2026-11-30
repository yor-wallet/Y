/* DYT 19.3.7 — les opérations crypto et les transferts (crédit, argent) ne se mélangent pas (propriétaire, 30/11/2026) :
   l'onglet « Actifs » ne liste que le crypto ; les transferts ont leur propre page « Transferts », réservée à l'administrateur. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const seed = page => page.evaluate(() => {
  const mk = (id, kind, asset, name, amt) => ({ id, reference: 'REF-' + id, kind, type: kind, direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: amt, fee: 0, vat: 0, total: amt, asset, confirm: asset ? 'ADMIN' : undefined, createdAt: Date.now() - 1000, beneficiary: { name, phone: '+96871515528' } });
  Runtime.transactions = [mk('c1', 'CRYPTO_SWAP', 'USDT', 'Cryptoman', 5), mk('t1', 'CREDIT_TOPUP', undefined, 'Transferman', 1), mk('t2', 'FIAT_EXTERNAL', undefined, 'Banqueman', 4.5)];
});
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  console.log('\n[administrateur]');
  await ok('l’onglet Actifs ne montre que le crypto', async () => {
    await seed(page); await page.evaluate(() => R.go('wallet', { force: true })); await wait(1200);
    const t = await page.locator('#wallet .lt-recent').innerText();
    assert.match(t, /Cryptoman|USDT/); assert.doesNotMatch(t, /Transferman|Banqueman/);
  });
  await ok('la page « Transferts » ne montre que les transferts, séparés du crypto', async () => {
    await seed(page); await page.evaluate(() => R.go('transfers', { force: true })); await wait(1200);
    assert.equal(await page.evaluate(() => R.current()), 'transfers');
    const t = await page.locator('#tf-list').innerText();
    assert.match(t, /Transferman/); assert.match(t, /Banqueman/); assert.doesNotMatch(t, /Cryptoman/);
  });
  await ok('le formulaire de transfert renvoie vers la page « Transferts »', async () => {
    await page.evaluate(() => R.go('admin-transfer', { force: true })); await wait(900);
    assert.equal(await page.locator('#admin-transfer [data-nav="transfers"]').count(), 1);
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  console.log('\n[utilisateur ordinaire]');
  await ok('la page « Transferts » n’est pas accessible : retour à l’accueil', async () => {
    await page.evaluate(() => R.go('transfers', { force: true })); await wait(1200);
    assert.equal(await page.evaluate(() => R.current()), 'home');
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
