/* Amvora 20.1.1.23 — COMPTES et NOMS MASQUÉS (demande du propriétaire du 09/12/2026).
   - « chaque nom doit être caché, même les précédents transferts » : maskName (« ADAM TOURE » → « ADA###OURE »), appliqué à la lecture
     des opérations et des notifications et aux écrans (bénéficiaire reconnu, rangée des bénéficiaires, contacts, console) ;
   - « consulter les nouveaux utilisateurs, les bloquer ou restreindre leur accès, connaître leur activité » : Console → Utilisateurs →
     page « admin-user » (activité réelle du serveur), choix Actif / Restreint / Bloqué, motif exigé, un seul appel ;
   - côté de la personne : compte restreint = bandeau permanent (sans le mot administrateur), bloqué = déconnexion. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));

await ok('maskName : format du propriétaire, déjà masqué intact, numéros intacts', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr' });
  const r = await page.evaluate(() => [maskName('ADAM TOURE'), maskName('ALI ########AMIS'), maskName('92907955'), maskName('Ali'), maskName('Sara Ali'), maskName('  MOHAMED  SALIM  '), maskName(''), maskNamesIn('12.500 OMR → ADAM TOURE · AT-1')]);
  assert.deepEqual(r, ['ADA###OURE', 'ALI ########AMIS', '92907955', 'A###', 'Sar###Ali', 'MOH###ALIM', '', '12.500 OMR → ADA###OURE · AT-1']);
  await ctx.close();
});

await ok('transfert : le bénéficiaire reconnu et la rangée des bénéficiaires affichent le nom masqué', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(async () => { window.__tables.user_items.push({ user_id: (window.__tables.profiles[0] || {}).id, collection: 'contacts', item_id: 'CT-ADAM0001', data: { id: 'CT-ADAM0001', name: 'ADAM TOURE', fullName: 'ADAM TOURE', digits: '92907955', number: '92907955', country: 'OM', verified: true, createdAt: Date.now() } }); await AuthEngine.hydrateRuntime(); });
  await page.evaluate(() => R.go('admin-transfer', { force: true })); await page.waitForSelector('#at-phone', { state: 'attached' }); await wait(500);
  await page.fill('#at-phone', '92907955'); await wait(500);
  const who = await page.locator('#at-who .rc-name').innerText();
  assert.equal(who, 'ADA###OURE');
  const row = await page.locator('.at-bf-it b').allInnerTexts();
  assert.ok(row.includes('ADA###OURE') && !row.some(x => /ADAM TOURE/.test(x)), 'rangée : ' + row.join(','));
  const html = await page.evaluate(() => document.getElementById('admin-transfer').innerHTML);
  assert.ok(!/ADAM TOURE/.test(html), 'le nom complet ne doit apparaître nulle part sur la page');
  await ctx.close();
});

await ok('console : la liste des utilisateurs masque le nom, toucher une personne ouvre sa page avec son activité', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(() => R.go('dy-control', { force: true })); await wait(800);
  await page.click('[data-adm="users"]'); await page.waitForSelector('[data-au]', { timeout: 8000 });
  const name = await page.locator('[data-au] .ad-who b').first().innerText();
  assert.equal(name, 'Ami###Said');
  await page.click('[data-au]'); await page.waitForSelector('#admin-user .au-hero', { timeout: 8000 });
  const t = await page.locator('#admin-user').innerText();
  assert.ok(/ADA###OURE|Ada###oure/i.test(t) && !/Adam Toure/.test(t), 'nom masqué sur la page : ' + t.slice(0, 120));
  for (const s of ['adam@example.com', 'dernière connexion', 'opérations', 'sp-111', 'actif', 'restreint', 'bloqué', 'transfert', 'dépôt']) assert.ok(t.toLowerCase().includes(s), 'manque : ' + s);
  assert.equal(await page.locator('#au-apply').isDisabled(), true, 'rien à appliquer tant que le statut ne change pas');
  await ctx.close();
});

await ok('restreindre : motif exigé (aucun appel sans motif), puis un seul appel, statut et journal mis à jour ; réactiver sans motif', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(() => AdminUsers.open('YOR-A1B2C3')); await page.waitForSelector('#admin-user .au-hero', { timeout: 8000 });
  await page.click('[data-au-st="RESTRICTED"]'); await page.click('#au-apply'); await wait(400);
  assert.match(await page.locator('#au-err').innerText(), /motif/i);
  assert.equal(await page.evaluate(() => window.__statusCalls || 0), 0);
  await wait(1000);   /* un toucher pendant le défilement qui suit le message d'erreur est ignoré (CLAUDE.md) */
  await page.fill('#au-reason', 'Activité suspecte'); await page.click('#au-apply');
  await page.waitForFunction(() => /Restreint/.test((document.querySelector('#admin-user .au-hero .au-chip') || {}).textContent || ''), null, { timeout: 8000 });
  assert.equal(await page.evaluate(() => window.__statusCalls), 1);
  assert.ok((await page.locator('#admin-user .au-log').innerText()).includes('Activité suspecte'));
  await page.click('[data-au-st="SUSPENDED"]'); await page.fill('#au-reason', 'Fraude'); await page.click('#au-apply');
  await page.waitForFunction(() => /Bloqué/.test((document.querySelector('#admin-user .au-hero .au-chip') || {}).textContent || ''), null, { timeout: 8000 });
  await page.click('[data-au-st="ACTIVE"]'); await page.click('#au-apply');
  await page.waitForFunction(() => /Actif/.test((document.querySelector('#admin-user .au-hero .au-chip') || {}).textContent || ''), null, { timeout: 8000 });
  assert.equal(await page.evaluate(() => window.__statusCalls), 3);
  await ctx.close();
});

await ok('arabe : page lisible, statuts traduits', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', admin: true });
  await page.evaluate(() => AdminUsers.open('YOR-A1B2C3')); await page.waitForSelector('#admin-user .au-hero', { timeout: 8000 });
  const t = await page.locator('#admin-user').innerText();
  for (const s of ['نشط', 'مقيّد', 'محظور', 'النشاط']) assert.ok(t.includes(s), 'manque : ' + s);
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  assert.ok(w.sw <= w.iw, 'défilement horizontal');
  await ctx.close();
});

await ok('personne au compte restreint : bandeau permanent, sans le mot administrateur', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', accountStatus: 'RESTRICTED' });
  await page.evaluate(() => R.go('home', { force: true }));
  await page.waitForSelector('#acc-gate', { timeout: 8000 });
  const t = await page.locator('#acc-gate').innerText();
  assert.match(t, /restreint/i); assert.ok(!/administrat/i.test(t));
  await ctx.close();
});

await ok('compte actif : aucun bandeau', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr' });
  await page.evaluate(() => R.go('home', { force: true })); await wait(1500);
  assert.equal(await page.locator('#acc-gate').count(), 0);
  await ctx.close();
});

await browser.close(); srv.close();
if (failed) { console.log(failed + ' FAILED'); process.exit(1); } else console.log('ALL PASSED');
