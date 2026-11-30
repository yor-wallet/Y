/* DYT 19.3.4 — Transfert d'argent par l'administrateur (banque ou numéro), RÉSERVÉ À L'ADMINISTRATEUR : confirmé tout de suite, l'application ne déplace pas l'argent.
   Un utilisateur ordinaire ne voit pas le service. Les champs faux ne partent pas. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());
const calls = page => page.evaluate(() => window.__transferCalls || []);

{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  console.log('\n[administrateur — français]');
  await ok('l’accueil propose « Transfert » à l’administrateur, qui ouvre l’écran (banque par défaut)', async () => {
    await page.click('#home .mq-actions > [data-nav="admin-transfer"]'); await wait(800);
    assert.equal(await cur(page), 'admin-transfer');
    assert.equal(await page.locator('#admin-transfer [data-at-ch="BANK"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#at-bank').count(), 1); assert.equal(await page.locator('#at-acc').count(), 1);
  });
  await ok('champs vides : messages clairs, rien n’est envoyé', async () => {
    await page.click('#at-go'); await wait(300);
    assert.match(await page.locator('#at-e-acc').innerText(), /IBAN/);
    assert.match(await page.locator('#at-e-name').innerText(), /bénéficiaire/);
    assert.match(await page.locator('#at-e-amt').innerText(), /montant/);
    assert.equal((await calls(page)).length, 0);
    await wait(1200);                                   /* a touch right after a form error is ignored by the app while it settles: wait ~1 s */
  });
  await ok('banque : compte OM + 21 chiffres (espaces ignorés), nom, montant → « Transfert confirmé » tout de suite, sans argent déplacé', async () => {
    await page.fill('#at-bank', 'Bank Muscat'); await page.fill('#at-acc', 'OM81 0270 0000 0000 0004 821'); await page.fill('#at-name', 'Amira Al Said'); await page.fill('#at-amt', '150'); await page.fill('#at-tid', 'BM-778812');
    await page.click('#at-go'); await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1500);
    const c = (await calls(page))[0];
    assert.equal(c.p_channel, 'BANK'); assert.equal(c.p_bank, 'Bank Muscat'); assert.equal(c.p_account, 'OM810270000000000004821'); assert.equal(c.p_phone, null);
    assert.equal(c.p_recipient, 'Amira Al Said'); assert.equal(c.p_amount, 150); assert.equal(c.p_tid, 'BM-778812'); assert.match(c.p_idempotency_key, /^[0-9a-f-]{36}$/);
    const t = await page.locator('#admin-transfer-done').innerText();
    assert.match(t, /Transfert confirmé/); assert.match(t, /150,000\s*OMR|150\.000\s*OMR/); assert.match(t, /Amira Al Said/); assert.match(t, /OMT0199/);
  });
  await ok('numéro : +968 saisi avec espaces, normalisé ; le choix « Numéro » remplace le compte', async () => {
    await page.click('#admin-transfer-done [data-at="again"]'); await page.waitForSelector('#admin-transfer.active [data-at-ch="NUMBER"]', { state: 'attached', timeout: 8000 }); await wait(1200);
    await page.click('#admin-transfer.active [data-at-ch="NUMBER"]'); await page.waitForSelector('#at-phone', { state: 'attached', timeout: 8000 }); await wait(1200);
    await page.fill('#at-phone', '+968 9123 4567'); await page.fill('#at-name', 'Salim Test'); await page.fill('#at-amt', '20');
    await page.click('#at-go'); await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1500);
    const c = (await calls(page))[1];
    assert.equal(c.p_channel, 'NUMBER'); assert.equal(c.p_phone, '96891234567'); assert.equal(c.p_account, null); assert.equal(c.p_bank, null);
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  console.log('\n[utilisateur ordinaire]');
  await ok('le service « Transfert » n’est pas proposé à un utilisateur ordinaire', async () => {
    await wait(300);
    assert.equal(await page.locator('#home [data-nav="admin-transfer"]').count(), 0);
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
