/* 20.1.1.70 — demande du propriétaire (22/12) : « chaque nouvel utilisateur, moi-même je peux confirmer leur compte depuis mon centre de contrôle »,
   « connaître leur localisation », « on doit les inviter à donner l'accès ». La position n'est lue et envoyée qu'après « Activer ». */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const geo = async ctx => { await ctx.grantPermissions(['geolocation']); await ctx.setGeolocation({ latitude: 23.5881, longitude: 58.3829, accuracy: 15 }); };
const sent = page => page.evaluate(() => window.__locSet || []);

await ok('invitation sur l’accueil : rien n’est envoyé avant « Activer », puis la position part et l’invitation disparaît', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr' }); await geo(ctx);
  await page.evaluate(() => R.go('home', { force: true }));
  await page.waitForSelector('#loc-invite', { timeout: 8000 }); await wait(800);
  assert.deepEqual(await sent(page), [], 'aucun envoi sans accord');
  assert.ok(!/administrat/i.test(await page.locator('#loc-invite').innerText()));
  await page.click('#loc-invite [data-loc="on"]');
  await page.waitForFunction(() => (window.__locSet || []).length === 1, null, { timeout: 8000 });
  const [a] = await sent(page);
  assert.equal(a.p_lat, 23.5881); assert.equal(a.p_lng, 58.3829);
  await page.waitForSelector('#loc-invite', { state: 'detached' });
  await ctx.close();
});

await ok('« Plus tard » : l’invitation se ferme, rien n’est envoyé, elle ne revient pas tout de suite', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr' }); await geo(ctx);
  await page.evaluate(() => R.go('home', { force: true })); await page.waitForSelector('#loc-invite', { timeout: 8000 });
  await page.click('#loc-invite [data-loc="later"]');
  await page.waitForSelector('#loc-invite', { state: 'detached' });
  await page.evaluate(() => R.go('history', { force: true })); await wait(300);
  await page.evaluate(() => R.go('home', { force: true })); await wait(1200);
  assert.equal(await page.locator('#loc-invite').count(), 0);
  assert.deepEqual(await sent(page), []);
  await ctx.close();
});

await ok('réglages : « Ma position » montre l’état et permet d’arrêter le partage', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr' }); await geo(ctx);
  await page.evaluate(() => R.go('settings', { force: true }));
  const row = page.locator('#settings [data-k="location"]').first();
  await row.waitFor({ timeout: 8000 }); assert.match(await row.innerText(), /Ma position[\s\S]*Désactivée/);
  await row.click();
  await page.waitForFunction(() => (window.__locSet || []).length === 1, null, { timeout: 8000 });
  await page.waitForFunction(() => /Activée/.test(document.querySelector('#settings [data-k="location"]').innerText));
  await wait(600); await page.locator('#settings [data-k="location"]').first().click();
  await page.waitForFunction(() => window.__locCleared === 1, null, { timeout: 8000 });
  await page.waitForFunction(() => /Désactivée/.test(document.querySelector('#settings [data-k="location"]').innerText));
  await ctx.close();
});

await ok('panneau : compte non confirmé marqué dans la liste, un bouton le confirme, et la position partagée est affichée avec la carte', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(() => { window.__unconfirmed = true; window.__userLoc = { lat: 23.5881, lng: 58.3829, accuracy: 15, updated_at: '2026-12-22T10:00:00Z' }; });
  await page.evaluate(() => R.go('dy-control', { force: true })); await wait(800);
  await page.click('[data-adm="users"]'); await page.waitForSelector('[data-au]', { timeout: 8000 });
  assert.match(await page.locator('[data-au]').first().innerText(), /À confirmer/);
  await page.click('[data-au]'); await page.waitForSelector('#admin-user .au-hero', { timeout: 8000 });
  await page.waitForSelector('#au-loc a', { timeout: 8000 });
  assert.equal(await page.locator('#au-loc a').getAttribute('href'), 'https://www.google.com/maps?q=23.5881,58.3829');
  assert.match(await page.locator('#au-loc').innerText(), /15 m/);
  await page.click('#au-confirm');
  await page.waitForFunction(() => window.__confirmed === 1 && !document.getElementById('au-confirm'), null, { timeout: 8000 });
  assert.match(await page.locator('#admin-user .au-dl').first().innerText(), /E-mail confirmé\s*Oui/i);
  await ctx.close();
});

await ok('panneau : sans partage, la page le dit ; aucune invitation pour le propriétaire', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(() => R.go('home', { force: true })); await wait(1500);
  assert.equal(await page.locator('#loc-invite').count(), 0);
  await page.evaluate(() => AdminUsers.open('YOR-A1B2C3')); await page.waitForSelector('#au-loc', { timeout: 8000 });
  assert.match(await page.locator('#au-loc').innerText(), /pas partagée/i);
  assert.equal(await page.locator('#au-confirm').count(), 0, 'compte déjà confirmé : pas de bouton');
  await ctx.close();
});

await browser.close(); srv.close();
if (failed) { console.log(failed + ' FAILED'); process.exit(1); } else console.log('ALL PASSED');
