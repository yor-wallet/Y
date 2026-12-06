/* 20.9.12 — bouton « Convertir le crédit OMR en USDT » (administrateur seulement, écran Échanger) :
   un premier toucher demande confirmation (rien n'est envoyé), le second envoie admin_omr_to_usdt avec TOUT le disponible, une seule fois,
   puis les soldes affichés changent. Un utilisateur ordinaire ne voit pas le bouton. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = page => page.evaluate(() => window.__omrUsdtCalls || []);
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  await page.evaluate(() => R.go('exchange', { force: true })); await wait(1000);
  await ok('administrateur : le bouton est sur l’écran Échanger et donne le montant à convertir', async () => {
    assert.equal(await page.locator('#sw-omr').count(), 1);
    assert.match(await page.locator('#sw-omr').innerText(), /OMR.*USDT/);
  });
  await ok('premier toucher : confirmation demandée, rien n’est envoyé', async () => {
    await page.click('#sw-omr'); await wait(300);
    assert.equal((await calls(page)).length, 0);
    assert.match(await page.locator('#sw-omr').innerText(), /1[\s ,.]?284[.,]500.*3[\s ,.]?340[.,]\d+/);
  });
  await ok('second toucher : une seule demande, tout le crédit (montant vide = tout), les soldes changent', async () => {
    await page.click('#sw-omr'); await wait(1500);
    const c = await calls(page); assert.equal(c.length, 1); assert.equal(c[0].p_amount, null); assert.ok(String(c[0].p_idempotency_key).length >= 8);
    assert.equal(await page.evaluate(() => (a => Number(a.availableBalance ?? a.available_balance))(Runtime.accounts.find(a => a.currency === 'OMR'))), 0);
    assert.ok(await page.evaluate(() => Runtime.wallets.filter(w => w.asset === 'USDT').reduce((n, w) => n + Number(w.availableBalance ?? w.available_balance ?? 0), 0)) > 3000);
  });
  await ok('crédit à zéro : le bouton ne propose plus rien', async () => {
    await page.evaluate(() => R.go('exchange', { force: true })); await wait(800);
    assert.equal(await page.locator('#sw-omr').count(), 0);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  await page.evaluate(() => R.go('exchange', { force: true })); await wait(1000);
  await ok('utilisateur ordinaire : pas de bouton', async () => { assert.equal(await page.locator('#sw-omr').count(), 0); });
  await ctx.close();
}
await browser.close(); srv.close();
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall passed');
