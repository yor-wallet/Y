/* DYT 19.4.0 — Transfert d'argent par l'administrateur : pays → service (banque, portefeuille mobile) du catalogue, confirmé tout de suite, l'application ne déplace pas l'argent.
   Le nom enregistré d'un numéro / d'un compte s'affiche tout seul et l'emporte ; un nouveau bénéficiaire est enregistré. Un utilisateur ordinaire ne voit pas le service. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());
const calls = page => page.evaluate(() => window.__transferCalls || []);
const form = async page => { await page.waitForSelector('#admin-transfer.active .xp-tile', { state: 'attached', timeout: 8000 }); await wait(900); };
const again = async page => { await page.click('#admin-transfer-done [data-at="again"]'); await form(page); };
const pick = async (page, sel) => { await page.click('#admin-transfer.active ' + sel); await wait(1300); };
const done = async page => { await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1300); };

{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  console.log('\n[administrateur — français]');
  await ok('l’accueil propose « Transfert » ; l’écran montre les pays, puis les services d’Oman (numéro de mobile d’abord, puis les banques)', async () => {
    await page.click('#home .mq-actions > [data-nav="admin-transfer"]'); await form(page);
    assert.equal(await cur(page), 'admin-transfer');
    assert.ok(await page.locator('#admin-transfer .xp-chip').count() >= 9, 'au moins neuf pays');
    assert.equal(await page.locator('#admin-transfer .xp-chip[data-xp-c="OM"]').getAttribute('aria-pressed'), 'true');
    const first = await page.$$eval('#admin-transfer .xp-tile', a => a.map(b => b.getAttribute('data-xp-s') + ':' + b.getAttribute('data-xp-k')));
    assert.equal(first[0], 'om-number:wallet'); assert.ok(first.some(x => /^om-bank-muscat:bank$/.test(x)), 'Bank Muscat dans la liste');
    assert.equal(await page.locator('#at-phone').count(), 1);
  });
  await ok('champs vides : messages clairs, rien n’est envoyé', async () => {
    await page.click('#at-go'); await wait(300);
    assert.match(await page.locator('#at-e-phone').innerText(), /numéro omanais/);
    assert.match(await page.locator('#at-e-name').innerText(), /bénéficiaire/);
    assert.match(await page.locator('#at-e-amt').innerText(), /montant/);
    assert.equal((await calls(page)).length, 0);
    await wait(1200);                                   /* a touch right after a form error is ignored by the app while it settles: wait ~1 s */
  });
  await ok('banque (Bank Muscat) : IBAN (espaces ignorés), nom, montant → « Transfert confirmé » tout de suite', async () => {
    await pick(page, '.xp-tile[data-xp-s="om-bank-muscat"]');
    assert.equal(await page.locator('#at-acc').count(), 1); assert.equal(await page.locator('#at-phone').count(), 0);
    await page.fill('#at-acc', 'OM81 0270 0000 0000 0004 821'); await page.fill('#at-name', 'Amira Al Said'); await page.fill('#at-amt', '150');
    await page.click('#at-go'); await done(page);
    const c = (await calls(page))[0];
    assert.equal(c.p_channel, 'BANK'); assert.equal(c.p_country, 'OM'); assert.equal(c.p_service, 'om-bank-muscat'); assert.ok(/muscat/i.test(c.p_bank), 'nom de la banque : ' + c.p_bank);
    assert.equal(c.p_account, 'OM810270000000000004821'); assert.equal(c.p_phone, null); assert.equal(c.p_recipient, 'Amira Al Said'); assert.equal(c.p_amount, 150); assert.equal(c.p_tid, null);
    const t = await page.locator('#admin-transfer-done').innerText();
    assert.match(t, /Transfert confirmé/); assert.match(t, /150,000\s*OMR|150\.000\s*OMR/); assert.match(t, /Amira Al Said/); assert.match(t, /OMT0199/); assert.match(t, /Oman/);
  });
  await ok('numéro omanais : +968 saisi avec espaces, normalisé ; pas de service nommé', async () => {
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]');
    await page.fill('#at-phone', '+968 9123 4567'); await page.fill('#at-name', 'Salim Test'); await page.fill('#at-amt', '20');
    await page.click('#at-go'); await done(page);
    const c = (await calls(page))[1];
    assert.equal(c.p_channel, 'NUMBER'); assert.equal(c.p_phone, '96891234567'); assert.equal(c.p_account, null); assert.equal(c.p_bank, null); assert.equal(c.p_service, null); assert.equal(c.p_country, 'OM');
    const b = await page.evaluate(() => { const t = (Runtime.transactions || []).find(x => x.kind === 'FIAT_EXTERNAL' && x.beneficiary && x.beneficiary.phone === '96891234567'); return t && t.beneficiary; });
    assert.ok(b, 'le transfert porte son bénéficiaire pour le reçu'); assert.equal(b.name, 'Salim Test');
  });
  await ok('numéro enregistré : le nom exact s’affiche et remplit le champ ; l’envoi garde ce nom ; rien n’est enregistré en double', async () => {
    const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI';
    await page.evaluate(async n => { const u = (await sb.auth.getUser()).data.user; window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: 'CT-R9', data: { id: 'CT-R9', name: n, fullName: n, digits: '79340117', number: '79340117', country: 'OM' } }); await AuthEngine.hydrateRuntime(); }, NAME);
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]');
    await page.fill('#at-phone', '7934 0117'); await wait(1500);
    assert.equal((await page.locator('#at-who .tp-name').innerText()).trim(), NAME);
    assert.equal(await page.inputValue('#at-name'), NAME);
    await page.fill('#at-name', 'AUTRE NOM'); await page.fill('#at-amt', '10'); await page.click('#at-go'); await done(page);
    const c = (await calls(page))[2]; assert.equal(c.p_phone, '96879340117'); assert.equal(c.p_recipient, NAME, 'le nom enregistré l’emporte');
    assert.ok((await page.locator('#admin-transfer-done').innerText()).includes(NAME));
  });
  await ok('nouveau numéro : après le transfert, le nom et le numéro sont enregistrés dans le système', async () => {
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]');
    await page.evaluate(() => { const o = UserDataEngine.writeSub; window.__writes = []; UserDataEngine.writeSub = function () { window.__writes.push([...arguments]); return o.apply(this, arguments); }; });   /* the fake server does not keep the address book: the WRITE is what is checked */
    await page.fill('#at-phone', '9876 5432'); await wait(600); assert.equal(await page.locator('#at-who .tp-name').count(), 0, 'inconnu : pas de carte');
    await page.fill('#at-name', 'Nouveau Client'); await page.fill('#at-amt', '5'); await page.click('#at-go'); await done(page);
    const w = await page.evaluate(() => (window.__writes || []).filter(a => a[1] === 'contacts').map(a => a[3]));
    assert.equal(w.length, 1, 'one contact written'); assert.equal(w[0].name, 'NOUVEAU CLIENT'); assert.equal(w[0].digits, '96898765432');
  });
  await ok('autre pays (Mali) : tuiles du pays, indicatif +223, numéro de portefeuille mobile', async () => {
    await again(page); await pick(page, '.xp-chip[data-xp-c="ML"]');
    const ids = await page.$$eval('#admin-transfer .xp-tile', a => a.map(b => b.getAttribute('data-xp-s')));
    assert.ok(ids.includes('ml-orange'), 'Orange Money Mali dans la liste : ' + ids.join(','));
    assert.ok(!ids.includes('om-number'), 'pas le numéro omanais hors d’Oman');
    await pick(page, '.xp-tile[data-xp-s="ml-orange"]');
    assert.match(await page.locator('#admin-transfer .tp-ph span').innerText(), /\+223/);
    await page.fill('#at-phone', '76 12 34 56'); await page.fill('#at-name', 'Awa Test'); await page.fill('#at-amt', '30'); await page.click('#at-go'); await done(page);
    const c = (await calls(page))[4];
    assert.equal(c.p_country, 'ML'); assert.equal(c.p_service, 'ml-orange'); assert.equal(c.p_phone, '22376123456'); assert.equal(c.p_channel, 'NUMBER'); assert.ok(/orange/i.test(c.p_bank));
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true });
  console.log('\n[administrateur — arabe]');
  await ok('les pays et les services s’affichent en arabe', async () => {
    await page.evaluate(() => R.go('admin-transfer', { force: true })); await form(page);
    const chips = await page.$$eval('#admin-transfer .xp-chip b', a => a.map(b => b.textContent.trim()));
    assert.ok(chips.includes('عُمان') && chips.includes('الإمارات'), chips.join(' | '));
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  console.log('\n[utilisateur ordinaire]');
  await ok('le service « Transfert » n’est pas proposé à un utilisateur ordinaire', async () => {
    await wait(300); assert.equal(await page.locator('#home [data-nav="admin-transfer"]').count(), 0);
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
