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
    await page.fill('#at-bank', 'Bank Muscat'); await page.fill('#at-acc', 'OM81 0270 0000 0000 0004 821'); await page.fill('#at-name', 'Amira Al Said'); await page.fill('#at-amt', '150');
    await page.click('#at-go'); await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1500);
    const c = (await calls(page))[0];
    assert.equal(c.p_channel, 'BANK'); assert.equal(c.p_bank, 'Bank Muscat'); assert.equal(c.p_account, 'OM810270000000000004821'); assert.equal(c.p_phone, null);
    assert.equal(c.p_recipient, 'Amira Al Said'); assert.equal(c.p_amount, 150); assert.equal(c.p_tid, null); assert.match(c.p_idempotency_key, /^[0-9a-f-]{36}$/);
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
    const b = await page.evaluate(() => { const t = (Runtime.transactions || []).find(x => x.kind === 'FIAT_EXTERNAL' && x.beneficiary && x.beneficiary.phone === '96891234567'); return t && t.beneficiary; });
    assert.ok(b, 'the transfer carries its beneficiary for the receipt'); assert.equal(b.name, 'Salim Test'); assert.equal(b.phone, '96891234567');
  });
  await ok('numéro enregistré : le nom exact s’affiche et remplit le champ ; l’envoi garde ce nom ; rien n’est enregistré en double', async () => {
    const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI';
    await page.evaluate(async n => { const u = (await sb.auth.getUser()).data.user; window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: 'CT-R9', data: { id: 'CT-R9', name: n, fullName: n, digits: '79340117', number: '79340117', country: 'OM' } }); await AuthEngine.hydrateRuntime(); }, NAME);
    await page.click('#admin-transfer-done [data-at="again"]'); await page.waitForSelector('#admin-transfer.active [data-at-ch="NUMBER"]', { state: 'attached', timeout: 8000 }); await wait(1200);
    await page.click('#admin-transfer.active [data-at-ch="NUMBER"]'); await page.waitForSelector('#at-phone', { state: 'attached', timeout: 8000 }); await wait(1200);
    await page.fill('#at-phone', '7934 0117'); await wait(1500);
    assert.equal((await page.locator('#at-who .tp-name').innerText()).trim(), NAME);
    assert.equal(await page.inputValue('#at-name'), NAME);
    await page.fill('#at-name', 'AUTRE NOM'); await page.fill('#at-amt', '10'); await page.click('#at-go');
    await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1200);
    const c = (await calls(page))[2]; assert.equal(c.p_phone, '96879340117'); assert.equal(c.p_recipient, NAME, 'le nom enregistré l’emporte');
    assert.ok((await page.locator('#admin-transfer-done').innerText()).includes(NAME));
    assert.equal(await page.evaluate(() => Runtime.contacts.filter(x => String(x.number || x.digits).endsWith('79340117')).length), 1);
  });
  await ok('nouveau numéro : après le transfert, le nom et le numéro sont enregistrés dans le système', async () => {
    await page.click('#admin-transfer-done [data-at="again"]'); await page.waitForSelector('#admin-transfer.active [data-at-ch="NUMBER"]', { state: 'attached', timeout: 8000 }); await wait(1200);
    await page.click('#admin-transfer.active [data-at-ch="NUMBER"]'); await page.waitForSelector('#at-phone', { state: 'attached', timeout: 8000 }); await wait(1200);
    await page.evaluate(() => { const o = UserDataEngine.writeSub; window.__writes = []; UserDataEngine.writeSub = function () { window.__writes.push([...arguments]); return o.apply(this, arguments); }; });   /* the fake server does not keep the address book: the WRITE is what is checked */
    await page.fill('#at-phone', '9876 5432'); await wait(600); assert.equal(await page.locator('#at-who .tp-name').count(), 0, 'inconnu : pas de carte');
    await page.fill('#at-name', 'Nouveau Client'); await page.fill('#at-amt', '5'); await page.click('#at-go');
    await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1500);
    const w = await page.evaluate(() => (window.__writes || []).filter(a => a[1] === 'contacts').map(a => a[3]));
    assert.equal(w.length, 1, 'one contact written'); assert.equal(w[0].name, 'NOUVEAU CLIENT');      /* the address book keeps names in capitals */
    assert.equal(w[0].digits, '96898765432'); assert.equal(await page.evaluate(() => AdminTransfer.state.saveErr), undefined);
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
