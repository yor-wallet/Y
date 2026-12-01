/* DYT 20.0.0 — Factures Omantel / Ooredoo / Vodafone (administrateur seul), testées sur un grand téléphone (430 × 932).
   Logos officiels (jamais de faux logo), numéro contrôlé, facture payée à la saisie, délai affiché, aucun défilement horizontal ;
   un utilisateur ordinaire n'a pas l'écran ; l'animation de changement de thème existe et respecte « réduire les animations ». */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());
const calls = page => page.evaluate(() => window.__billCalls || []);
const open = async page => { await page.evaluate(() => { R.go('admin-bills', { force: true }); }); await page.waitForSelector('#admin-bills.active .xp-tile', { state: 'attached', timeout: 8000 }); await wait(1000); };

{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, width: 430, height: 932 });
  console.log('\n[administrateur — grand téléphone 430 × 932, français]');
  await ok('l’écran montre Omantel, Ooredoo, Vodafone (logo officiel SVG) et Awasr (icône fournie par le propriétaire) avec la note de délai de 8 h', async () => {
    await open(page);
    assert.equal(await cur(page), 'admin-bills');
    const tiles = await page.$$eval('#admin-bills .xp-tile', a => a.map(b => b.getAttribute('data-bl-op') + ':' + (b.querySelector('img') || {}).getAttribute?.('src')));
    assert.deepEqual(tiles, ['OMANTEL:assets/logos/om-omantel.svg', 'OOREDOO:assets/logos/om-ooredoo.svg', 'VODAFONE:assets/logos/om-vodafone.svg', 'AWASR:assets/logos/om-awasr.png']);   /* Awasr : l'icône fournie par le propriétaire (PNG) */
    assert.match(await page.locator('#bl-delay').innerText(), /8 h/);
    assert.ok(fs.existsSync('assets/logos/om-awasr.png'), 'om-awasr png');
    for (const f of ['om-omantel', 'om-ooredoo', 'om-vodafone']) { assert.ok(fs.existsSync('assets/logos/' + f + '.svg') && fs.existsSync('assets/logos/' + f + '.png'), f + ' svg + png'); }
  });
  await ok('aucun défilement horizontal sur un grand téléphone ; capture enregistrée', async () => {
    const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert.ok(w.sw <= w.iw, 'défilement horizontal : ' + JSON.stringify(w));
    await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/bills-430.png' : '/tmp/bills-430.png' });
  });
  await ok('champs vides : messages clairs, rien n’est envoyé', async () => {
    await page.click('#bl-add'); await wait(300);
    assert.match(await page.locator('#bl-e-op').innerText(), /opérateur/);
    assert.match(await page.locator('#bl-e-phone').innerText(), /numéro omanais/);
    assert.match(await page.locator('#bl-e-amt').innerText(), /montant/);
    assert.equal((await calls(page)).length, 0);
    await wait(1200);
  });
  await ok('Ooredoo + numéro +968 avec espaces + montant : la facture est enregistrée payée tout de suite', async () => {
    await page.click('#admin-bills [data-bl-op="OOREDOO"]'); await wait(1300);
    await page.fill('#bl-phone', '+968 9123 4567'); await page.fill('#bl-amt', '12,5');
    await page.click('#bl-add'); await wait(1500);
    const c = (await calls(page))[0];
    assert.equal(c.p_operator, 'OOREDOO'); assert.equal(c.p_phone, '96891234567'); assert.equal(c.p_amount, 12.5); assert.ok(c.p_idempotency_key && c.p_idempotency_key.length >= 8);
    const row = await page.locator('#bl-list .bl-row').first().innerText();
    assert.match(row, /Ooredoo/); assert.match(row, /Payée/); assert.match(row, /12[,.]500/);
    assert.equal(await page.locator('#bl-list .bl-row button').count(), 0, 'plus de bouton de confirmation');
  });
  await ok('numéro invalide : refusé avant l’envoi', async () => {
    await page.click('#admin-bills [data-bl-op="OMANTEL"]'); await wait(1300);
    await page.fill('#bl-phone', '12345'); await page.fill('#bl-amt', '5');
    await page.click('#bl-add'); await wait(400);
    assert.match(await page.locator('#bl-e-phone').innerText(), /numéro omanais/);
    assert.equal((await calls(page)).length, 1);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true, width: 430, height: 932 });
  console.log('\n[administrateur — arabe]');
  await ok('arabe : écran en RTL, note de délai en arabe, logos présents, aucun défilement horizontal', async () => {
    await open(page);
    const d = await page.evaluate(() => ({ dir: document.documentElement.dir, delay: document.getElementById('bl-delay').textContent, imgs: document.querySelectorAll('#admin-bills .xp-tile img').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert.equal(d.dir, 'rtl'); assert.match(d.delay, /8 ساعات/); assert.equal(d.imgs, 4); assert.ok(d.sw <= d.iw, 'défilement horizontal');
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, width: 430, height: 932 });
  console.log('\n[utilisateur ordinaire]');
  await ok('un utilisateur ordinaire n’a pas l’écran des factures (renvoyé à l’accueil)', async () => {
    await page.evaluate(() => { R.go('admin-bills', { force: true }); }); await wait(1500);
    assert.equal(await page.locator('#admin-bills .xp-tile').count(), 0);
  });
  await ctx.close();
}
{
  console.log('\n[animation de changement de thème]');
  await ok('la feuille de style définit le dévoilement circulaire et respecte « réduire les animations »', async () => {
    const css = fs.readFileSync('css/dyt-theme-fx.css', 'utf8');
    assert.match(css, /dyt-theme-reveal/); assert.match(css, /prefers-reduced-motion: reduce/); assert.match(css, /clip-path: circle/);
    const built = fs.readFileSync('css/app.css', 'utf8'); assert.match(built, /dyt-theme-reveal/);
    const js = fs.readFileSync('js/features/kit-settings.js', 'utf8'); assert.match(js, /prefers-reduced-motion: reduce/); assert.match(js, /data-theme-fx/);
  });
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
