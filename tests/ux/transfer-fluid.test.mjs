/* 20.1.1.64 — saisie, choix du moyen et reçu du transfert : nom entier sur UNE ligne (saisie, montant, écran final, reçu),
   heure d'Oman partout, changement de pays sans reconstruire la page. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const FULL = 'HAMZ##################ASNI';
const { page, ctx } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
const w = ms => page.waitForTimeout(ms);
const lines = sel => page.$eval(sel, e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; });
await page.evaluate(async n => { const u = (await sb.auth.getUser()).data.user; window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: 'CT-AAAA0001', data: { id: 'CT-AAAA0001', name: n, fullName: n, digits: '96771250', number: '96771250', country: 'OM', createdAt: '2026-12-21T00:00:00Z' } }); await AuthEngine.hydrateRuntime(); }, FULL);
await w(500);
await page.evaluate(() => R.go('admin-transfer', { force: true })); await w(1100);

await ok('changer de pays ne reconstruit pas la page du choix', async () => {
  await page.click('#admin-transfer .at-svc'); await w(1000);
  await page.evaluate(() => { window.__keep = document.querySelector('#admin-transfer-pick .xp-countries'); });
  await page.click('#admin-transfer-pick [data-xp-c="CI"]'); await w(300);
  assert.equal(await page.evaluate(() => window.__keep.isConnected), true, 'la bande des pays reste la même');
  assert.equal(await page.getAttribute('#admin-transfer-pick [data-xp-c="CI"]', 'aria-pressed'), 'true');
  assert.equal(await page.getAttribute('#admin-transfer-pick [data-xp-c="OM"]', 'aria-pressed'), 'false');
  assert.equal(await page.locator('#admin-transfer-pick [data-xp-s="om-bank-muscat"]').count(), 0, 'les services sont ceux du pays choisi');
  await page.click('#admin-transfer-pick [data-xp-c="OM"]'); await w(300);
  assert.equal(await page.locator('#admin-transfer-pick [data-xp-s="om-bank-muscat"]').count(), 1);
  assert.equal(await page.locator('#admin-transfer-pick [data-xp-s="om-number"] .xp-logo svg').count(), 1, 'icône téléphone, pas un « + »');
  await page.click('#admin-transfer-pick [data-xp-s="om-number"]'); await w(1100);
});
await ok('page de saisie : nom entier, sur une ligne', async () => {
  assert.equal(await page.innerText('#admin-transfer [data-at-ben="96771250"] b'), FULL);
  await page.fill('#at-phone', '96771250'); await w(400);
  assert.equal(await page.innerText('#at-who .tp-name'), FULL); assert.equal(await lines('#at-who .tp-name'), 1);
  await page.click('#at-next'); await w(900);
  assert.equal(await page.innerText('#admin-transfer .at-hname'), FULL); assert.equal(await lines('#admin-transfer .at-hname'), 1);
});
await ok('écran final : nom entier sur une ligne, heure d’Oman', async () => {
  await page.fill('#at-amt', '25.5');
  const t = await page.locator('#at-go .sc-thumb').boundingBox(), g = await page.locator('#at-go').boundingBox();
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width - 8, t.y + t.height / 2, { steps: 10 }); await page.mouse.up();
  await page.waitForSelector('#admin-transfer-done.active .at-om-name', { timeout: 9000 }); await w(1300);
  assert.equal(await page.innerText('#admin-transfer-done .at-om-name'), FULL); assert.equal(await lines('#admin-transfer-done .at-om-name'), 1);
  const hm = await page.evaluate(() => new Date().toLocaleTimeString('fr-FR', { timeZone: 'Asia/Muscat', hour: '2-digit' }).slice(0, 2));
  assert.ok((await page.innerText('#admin-transfer-done .at-om-rows')).includes(' ' + hm + ':'), 'heure d’Oman');
});
await ok('reçu : nom entier sur une ligne', async () => {
  await page.click('#admin-transfer-done [data-at="receipt"]'); await w(2500);
  const sel = '.screen.active .rc-row.rc-long dd bdi';
  assert.equal(await page.innerText(sel), FULL); assert.equal(await lines(sel), 1);
});
await ctx.close(); await browser.close(); srv.close();
console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
