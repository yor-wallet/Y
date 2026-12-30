/* DYT 19.4.0 — Transfert d'argent par l'administrateur : pays → service (banque, portefeuille mobile) du catalogue, confirmé tout de suite, l'application ne déplace pas l'argent.
   Le nom enregistré d'un numéro / d'un compte s'affiche tout seul et l'emporte ; un nouveau bénéficiaire est enregistré. Un utilisateur ordinaire ne voit pas le service. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
/* 20.1.1.28 : « glisser pour confirmer » — un vrai glissé à la souris (pointer events), de la pastille jusqu'au bout */
const slide = async (page, sel) => { await page.locator(sel).scrollIntoViewIfNeeded(); await wait(150); const t = await page.locator(sel + ' .sc-thumb').boundingBox(), w = await page.locator(sel).boundingBox(); const rtl = await page.evaluate(() => document.documentElement.dir === 'rtl');
  const x0 = t.x + t.width / 2, y = t.y + t.height / 2, x1 = rtl ? w.x + 12 : w.x + w.width - 12; await page.mouse.move(x0, y); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + (x1 - x0) * i / 10, y); await page.mouse.up(); };
const cur = page => page.evaluate(() => R.current());
const calls = page => page.evaluate(() => window.__transferCalls || []);
const form = async page => { await page.waitForSelector('#admin-transfer.active #at-next', { state: 'attached', timeout: 8000 }); await wait(900); };
const again = async page => { await page.click('#admin-transfer-done [data-at="again"]'); await form(page); };
const toPick = async page => { await page.click('#admin-transfer.active .at-svc'); await page.waitForSelector('#admin-transfer-pick.active .xp-tile', { state: 'attached', timeout: 8000 }); await wait(900); };
const pick = async (page, sel) => { await toPick(page); await page.click('#admin-transfer-pick.active ' + sel); await form(page); };
const seed = (page, id, name, digits, country = 'OM') => page.evaluate(async ([id, n, d, c]) => { const u = (await sb.auth.getUser()).data.user; window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: id, data: { id, name: n, fullName: n, digits: d, number: d, country: c } }); await AuthEngine.hydrateRuntime(); }, [id, name, digits, country]);
const next = async page => { await page.click('#at-next'); await page.waitForSelector('#admin-transfer.active .at-amtp', { state: 'attached', timeout: 4000 }); await wait(500); };
const done = async page => { await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); await wait(1300); };

{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  console.log('\n[administrateur — français]');
  await ok('l’accueil propose « Transfert » : page du numéro (Oman par défaut) ; les pays et banques ont leur propre page', async () => {
    /* 20.1.1.41 : l'accueil de l'administrateur (maquette) n'a plus de bouton « Envoyer » ; l'onglet « Transferts » du bas ouvre la page
       Transferts ; la page du numéro reste l'écran admin-transfer. 20.1.1.83 : « Télécom » a pris la place de cet onglet ; la page
       Transferts s'ouvre par le bouton en coin de l'accueil */
    await page.click('#home [data-ah-more]'); await page.waitForSelector('[data-ah-go="transfers"]'); await wait(600);
    await page.click('[data-ah-go="transfers"]'); await wait(900); assert.equal(await cur(page), 'transfers');
    assert.equal(await page.locator('#transfers [data-om-tile="local"]').count(), 1); assert.equal(await page.locator('#transfers [data-om-tile="intl"]').count(), 1);
    await page.evaluate(() => R.go('admin-transfer', { force: true })); await form(page);
    assert.equal(await cur(page), 'admin-transfer');
    assert.equal(await page.locator('#admin-transfer .xp-chip').count(), 0, 'pas de pays sur la page du numéro');
    assert.equal(await page.locator('#admin-transfer .xp-tile').count(), 0, 'pas de banques sur la page du numéro');
    assert.equal(await page.locator('#at-phone').count(), 1);
    await toPick(page); assert.equal(await cur(page), 'admin-transfer-pick');
    assert.ok(await page.locator('#admin-transfer-pick .xp-chip').count() >= 9, 'au moins neuf pays');
    assert.equal(await page.locator('#admin-transfer-pick .xp-chip[data-xp-c="OM"]').getAttribute('aria-pressed'), 'true');
    const first = await page.$$eval('#admin-transfer-pick .xp-tile', a => a.map(b => b.getAttribute('data-xp-s') + ':' + b.getAttribute('data-xp-k')));
    assert.equal(first[0], 'om-number:wallet'); assert.ok(first.some(x => /^om-bank-muscat:bank$/.test(x)), 'Bank Muscat dans la liste');
    await page.click('#admin-transfer-pick .xp-tile[data-xp-s="om-number"]'); await form(page);
    assert.equal(await cur(page), 'admin-transfer', 'le choix ramène à la page du numéro');
  });
  await ok('étape 1 : numéro seul, « Suivant » désactivé ; plus de champ « nom » à taper', async () => {
    assert.equal(await page.locator('#at-name').count(), 0, 'le nom vient du bénéficiaire');
    assert.equal(await page.locator('#at-next').isDisabled(), true);
    assert.equal((await calls(page)).length, 0);
  });
  await ok('banque (Bank Muscat) : compte inconnu → « Compte introuvable », ajout sur place, Suivant, montant, « Transfert confirmé »', async () => {
    await pick(page, '.xp-tile[data-xp-s="om-bank-muscat"]');
    assert.equal(await page.locator('#at-acc').count(), 1); assert.equal(await page.locator('#at-phone').count(), 0);
    await page.fill('#at-acc', 'OM81 0270 0000 0000 0004 821'); await wait(150);
    assert.match(await page.locator('#at-who .rc-ko').innerText(), /Compte introuvable/);
    assert.equal(await page.locator('#at-next').isDisabled(), true, 'pas de suite sans bénéficiaire');
    await page.click('#at-who [data-rc-add]'); await page.fill('#at-name', 'Amira Al Said'); await page.click('#at-save'); await wait(600);
    assert.match(await page.locator('#at-who .rc-ok .tp-name').innerText(), /AMI###SAID/);
    await next(page); assert.equal(await page.locator('#at-tid').count(), 0, 'compte bancaire : aucun SMS, pas de champ');
    assert.match(await page.locator('#admin-transfer .at-head').innerText(), /AMI###SAID/);
    await slide(page, '#at-go'); await wait(300);
    assert.match(await page.locator('#at-e-amt').innerText(), /montant/); assert.equal((await calls(page)).length, 0);
    await wait(1200);
    await page.fill('#at-amt', '150');
    { /* 20.1.1.28 : relâché à mi-course → la pastille revient, rien ne part ; glissé jusqu'au bout → envoi + 3 s d'animation */
      const t = await page.locator('#at-go .sc-thumb').boundingBox(), w = await page.locator('#at-go').boundingBox();
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await page.mouse.down(); await page.mouse.move(t.x + t.width / 2 + (w.width - t.width) * .45, t.y + t.height / 2, { steps: 6 }); await page.mouse.up(); await wait(600);
      assert.equal((await calls(page)).length, 0, 'mi-course : rien ne part');
      const back = await page.locator('#at-go .sc-thumb').boundingBox(); assert.ok(Math.abs(back.x - t.x) < 2, 'la pastille revient au départ (' + (back.x - t.x) + ')'); }
    const t0 = Date.now(); await slide(page, '#at-go'); await wait(400);
    assert.equal(await page.locator('#at-go').getAttribute('aria-busy'), 'true'); assert.match(await page.locator('#at-go .sc-txt').innerText(), /Envoi en cours/);
    assert.equal((await calls(page)).length, 1, 'l’envoi part dès la fin du glissé');
    await page.waitForSelector('#admin-transfer-done.active', { state: 'attached', timeout: 8000 }); const dt = Date.now() - t0;
    assert.ok(dt >= 2900 && dt < 5000, 'animation de 3 s (' + dt + ' ms)'); await wait(1300);
    const c = (await calls(page))[0];
    assert.equal(c.p_channel, 'BANK'); assert.equal(c.p_country, 'OM'); assert.equal(c.p_service, 'om-bank-muscat'); assert.ok(/muscat/i.test(c.p_bank), 'nom de la banque : ' + c.p_bank);
    assert.equal(c.p_account, 'OM810270000000000004821'); assert.equal(c.p_phone, null); assert.match(c.p_recipient, /AMIRA AL SAID/i); assert.equal(c.p_amount, 150); assert.equal(c.p_tid, null);
    const t = await page.locator('#admin-transfer-done').innerText();
    assert.match(t, /Transfert confirmé/); assert.match(t, /150,000\s*OMR|150\.000\s*OMR/); assert.match(t, /AMI###SAID/); assert.doesNotMatch(t, /AMIRA AL SAID/i); assert.match(t, /OMT0199/); assert.match(t, /Oman/);
    assert.equal(await page.locator('#admin-transfer-done [data-at="receipt"]').count(), 1, 'bouton « Voir le reçu »');
  });
  await ok('numéro enregistré (+968 avec espaces) : nom tout de suite, montant rapide, envoi', async () => {
    await seed(page, 'CT-S1', 'Salim Test', '91234567');
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]');
    const t0 = Date.now(); await page.fill('#at-phone', '+968 9123 4567');
    await page.waitForSelector('#at-who .rc-ok', { timeout: 400 }); assert.ok(Date.now() - t0 < 400, 'immédiat');
    assert.equal((await page.locator('#at-who .tp-name').innerText()).trim(), 'Sal###Test');
    assert.equal(await page.locator('#at-next').isDisabled(), false);
    await next(page);
    assert.match(await page.locator('#admin-transfer .at-hnum').innerText(), /\+968 ?9123 ?4567/);   /* 20.1.1.36 : numéro d'un bloc, comme OMPay (+96898979485) */
    await page.click('#admin-transfer [data-at-amt="20"]'); assert.equal(await page.inputValue('#at-amt'), '20');
    await slide(page, '#at-go'); await done(page);
    const c = (await calls(page))[1];
    assert.equal(c.p_channel, 'NUMBER'); assert.equal(c.p_phone, '96891234567'); assert.equal(c.p_account, null); assert.equal(c.p_bank, null); assert.equal(c.p_service, null); assert.equal(c.p_country, 'OM'); assert.equal(c.p_recipient, 'Salim Test'); assert.equal(c.p_amount, 20);
    await wait(800);
    const b = await page.evaluate(() => { const t = (Runtime.transactions || []).find(x => x.kind === 'FIAT_EXTERNAL' && x.beneficiary && x.beneficiary.phone === '96891234567'); return t && t.beneficiary; });
    assert.ok(b, 'le transfert porte son bénéficiaire pour le reçu'); assert.equal(b.name, 'Sal###Test');
  });
  await ok('référence de la banque : seulement vers un numéro omanais ; fausse, elle bloque ; bonne, elle part et s’affiche ; jamais gardée pour un autre', async () => {
    const n0 = (await calls(page)).length;
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]'); await page.fill('#at-phone', '91234567'); await wait(150); await next(page);
    assert.equal(await page.locator('#at-tid').getAttribute('placeholder'), 'Sans elle, aucun SMS envoyé'); assert.equal(await page.inputValue('#at-tid'), '');
    await page.fill('#at-amt', '20'); await page.fill('#at-tid', '1234'); await slide(page, '#at-go'); await wait(300);
    assert.match(await page.locator('#at-e-tid').innerText(), /Référence incorrecte/); assert.equal((await calls(page)).length, n0, 'rien ne part'); await wait(1100);
    await page.fill('#at-tid', '8724 9927 ٥١٩٥ 989578'); assert.equal(await page.inputValue('#at-tid'), '872499275195989578', 'espaces et chiffres arabes'); assert.equal(await page.locator('#at-e-tid').innerText(), '');
    await page.click('#admin-transfer [data-at-back]'); await form(page); await next(page); assert.equal(await page.inputValue('#at-tid'), '872499275195989578', 'même destinataire : gardée');
    await page.click('#admin-transfer [data-at-back]'); await form(page); await seed(page, 'CT-REF', 'Autre Test', '92345678'); await page.fill('#at-phone', '92345678'); await wait(150); await next(page); assert.equal(await page.inputValue('#at-tid'), '', 'autre destinataire : effacée');
    await page.fill('#at-tid', 'FT26364AB7781'); if (!(await page.inputValue('#at-amt'))) await page.fill('#at-amt', '20'); await slide(page, '#at-go'); await done(page);
    const c = (await calls(page)).slice(-1)[0]; assert.equal(c.p_tid, 'FT26364AB7781'); assert.equal(c.p_phone, '96892345678');
    assert.match(await page.locator('#admin-transfer-done .at-om-rows').innerText(), /Référence de la banque\s+FT26364AB7781/);
    await page.evaluate(() => { window.__transferCalls.pop(); });          /* les essais suivants comptent les appels */
  });
  await ok('rangée « Bénéficiaires » : un toucher écrit le numéro et affiche le nom masqué à l’identique', async () => {
    const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI';
    await seed(page, 'CT-R9', NAME, '79340117');
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]');
    await page.click('#admin-transfer [data-at-ben="79340117"]'); await wait(150);
    assert.equal(await page.inputValue('#at-phone'), '79340117');
    assert.equal((await page.locator('#at-who .tp-name').innerText()).trim(), NAME);
    await next(page); await page.fill('#at-amt', '10'); await slide(page, '#at-go'); await done(page);
    const c = (await calls(page))[2]; assert.equal(c.p_phone, '96879340117'); assert.equal(c.p_recipient, NAME);
    assert.ok((await page.locator('#admin-transfer-done').innerText()).includes(NAME));
  });
  await ok('incomplet : rien ; complet inconnu : « Compte introuvable » ; l’ajout enregistre le bénéficiaire', async () => {
    await again(page); await pick(page, '.xp-tile[data-xp-s="om-number"]');
    await page.evaluate(() => { const o = UserDataEngine.writeSub; window.__writes = []; UserDataEngine.writeSub = function () { window.__writes.push([...arguments]); return o.apply(this, arguments); }; });
    await page.fill('#at-phone', '9876 54'); await wait(150); assert.equal(await page.locator('#at-who > *').count(), 0, 'incomplet : rien');
    await page.fill('#at-phone', '9876 5432'); await wait(150);
    assert.match(await page.locator('#at-who .rc-ko').innerText(), /Compte introuvable/); assert.equal(await page.locator('#at-who .tp-name').count(), 0);
    await page.click('#at-who [data-rc-add]'); await page.fill('#at-name', 'Nouveau Client'); await page.click('#at-save'); await wait(600);
    const w = await page.evaluate(() => (window.__writes || []).filter(a => a[1] === 'contacts').map(a => a[3]));
    assert.equal(w.length, 1, 'one contact written'); assert.equal(w[0].name, 'NOUVEAU CLIENT'); assert.equal(w[0].digits, '96898765432');
  });
  await ok('autre pays (Mali) : tuiles du pays, indicatif +223, numéro de portefeuille mobile', async () => {
    await seed(page, 'CT-ML', 'Awa Test', '22376123456', 'ML');
    await toPick(page); await page.click('#admin-transfer-pick .xp-chip[data-xp-c="ML"]'); await wait(1300);
    const ids = await page.$$eval('#admin-transfer-pick .xp-tile', a => a.map(b => b.getAttribute('data-xp-s')));
    assert.ok(ids.includes('ml-orange'), 'Orange Money Mali dans la liste : ' + ids.join(','));
    assert.ok(!ids.includes('om-number'), 'pas le numéro omanais hors d’Oman');
    await page.click('#admin-transfer-pick .xp-tile[data-xp-s="ml-orange"]'); await form(page);
    assert.match(await page.locator('#admin-transfer .at-svc').innerText(), /Orange/);
    assert.match(await page.locator('#admin-transfer .tp-ph span').innerText(), /\+223/);
    await page.fill('#at-phone', '76 12 34 56'); await wait(150); assert.equal((await page.locator('#at-who .tp-name').innerText()).trim(), 'Awa###Test');
    await next(page); await page.fill('#at-amt', '30'); await slide(page, '#at-go'); await done(page);
    const c = (await calls(page)).slice(-1)[0];
    assert.equal(c.p_tid, null, 'numéro étranger : aucun SMS, pas de champ');
    assert.equal(c.p_country, 'ML'); assert.equal(c.p_service, 'ml-orange'); assert.equal(c.p_phone, '22376123456'); assert.equal(c.p_channel, 'NUMBER'); assert.ok(/orange/i.test(c.p_bank)); assert.equal(c.p_recipient, 'Awa Test');
  });
  await ok('détails 20.1.1.22 : numéro groupé à la frappe, effacer, Entrée = Suivant, montant nettoyé, montant rapide choisi, retour = étape 1', async () => {
    await seed(page, 'CT-D1', 'DETAIL TEST', '92907955');
    await page.evaluate(() => R.go('admin-transfer', { force: true })); await wait(400);
    await toPick(page); await page.click('#admin-transfer-pick .xp-chip[data-xp-c="OM"]'); await wait(1000);
    await page.click('#admin-transfer-pick .xp-tile[data-xp-s="om-number"]'); await form(page);
    await page.fill('#at-phone', ''); await page.type('#at-phone', '92907955');
    assert.equal(await page.inputValue('#at-phone'), '9290 7955', 'groupé 4 + 4');
    assert.equal(await page.locator('#admin-transfer [data-at-ben="92907955"]').getAttribute('aria-pressed'), 'true', 'le rond du bénéficiaire est choisi');
    await page.click('#admin-transfer [data-at-clr]'); assert.equal(await page.inputValue('#at-phone'), ''); assert.equal(await page.locator('#at-who > *').count(), 0);
    await page.type('#at-phone', '92907955'); await page.press('#at-phone', 'Enter');
    await page.waitForSelector('#admin-transfer.active .at-amtp', { state: 'attached', timeout: 4000 }); await wait(400);
    await page.type('#at-amt', '0012,34567a');
    assert.equal(await page.inputValue('#at-amt'), '12.345', 'virgule → point, 3 décimales, pas de lettre ni de zéro devant');
    await page.click('#admin-transfer [data-at-amt="50"]');
    assert.equal(await page.locator('#admin-transfer [data-at-amt="50"]').getAttribute('aria-pressed'), 'true');
    await page.click('#admin-transfer [data-action="back"]'); await form(page);
    assert.equal(await cur(page), 'admin-transfer'); assert.equal(await page.locator('#at-next').count(), 1, 'retour à l’étape du numéro');
    assert.equal((await page.locator('#at-who .tp-name').innerText()).trim(), 'DET###TEST', 'le numéro et le nom sont gardés');
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true });
  console.log('\n[administrateur — arabe]');
  await ok('les pays et les services s’affichent en arabe', async () => {
    await page.evaluate(() => R.go('admin-transfer', { force: true })); await form(page);
    await toPick(page);
    const chips = await page.$$eval('#admin-transfer-pick .xp-chip b', a => a.map(b => b.textContent.trim()));
    assert.ok(chips.includes('عُمان') && chips.includes('الإمارات'), chips.join(' | '));
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    await page.click('#admin-transfer-pick .xp-tile[data-xp-s="om-number"]'); await form(page);
    await page.fill('#at-phone', '9111 2222'); await wait(150);
    assert.match(await page.locator('#at-who .rc-ko').innerText(), /الحساب غير موجود/);
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  console.log('\n[utilisateur ordinaire]');
  await ok('le service « Transfert » n’est pas proposé à un utilisateur ordinaire', async () => {
    await wait(300); assert.equal(await page.locator('#home [data-nav="admin-transfer"]').count(), 0);
    assert.equal(await page.locator('#home [data-nav="transfers"], #bottom-nav [data-nav="transfers"]').count(), 0, 'ni bouton ni onglet Transferts');
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}

{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  console.log('\n[noms longs des bénéficiaires]');
  await ok('un long nom masqué s\'affiche en entier dans la liste des bénéficiaires (rien n\'est coupé)', async () => {
    const LONG = 'ABDU' + '#'.repeat(25) + 'SOUD';
    await seed(page, 'CT-LONGNAME', LONG, '79933931');
    await page.evaluate(() => R.go('admin-transfer', { force: true })); await form(page);
    const r = await page.evaluate(() => { const b = [...document.querySelectorAll('#admin-transfer .at-bf-it b')].find(x => x.textContent.startsWith('ABDU')); if (!b) return null; const cs = getComputedStyle(b); return { txt: b.textContent, clipped: b.scrollWidth > b.clientWidth + 1 || cs.textOverflow === 'ellipsis' && b.scrollWidth > b.clientWidth, nowrap: cs.whiteSpace === 'nowrap' }; });
    assert.ok(r, 'bénéficiaire affiché');
    assert.equal(r.txt, LONG, 'le texte est complet');
    assert.equal(r.nowrap, false, 'le nom peut passer à la ligne');
    assert.equal(r.clipped, false, 'aucun morceau du nom n\'est coupé');
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
