/* DYT 15.0.1 — Transfert de crédit, RÉSERVÉ À L'ADMINISTRATEUR : opérateur + numéro + montant + Envoyer = confirmé tout de suite
   (SMS envoyé par le serveur), message exact du propriétaire, rien d'autre d'obligatoire. Un utilisateur ordinaire ne voit pas le service. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
/* 20.1.1.28 : « glisser pour confirmer » — un vrai glissé à la souris (pointer events), de la pastille jusqu'au bout */
const slide = async (page, sel) => { await page.locator(sel).evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(150); const t = await page.locator(sel + ' .sc-thumb').boundingBox(), w = await page.locator(sel).boundingBox(); const rtl = await page.evaluate(() => document.documentElement.dir === 'rtl');
  const x0 = t.x + t.width / 2, y = t.y + t.height / 2, x1 = rtl ? w.x + 12 : w.x + w.width - 12; await page.mouse.move(x0, y); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + (x1 - x0) * i / 10, y); await page.mouse.up(); };
const cur = page => page.evaluate(() => R.current());
/* the receipt (kit, 19.3.0) lives in a shadow root */
const rcTxt = page => page.evaluate(() => { const h = document.querySelector('#rcx'); const r = h && h.shadowRoot && h.shadowRoot.getElementById('rc-root'); return r ? r.innerText : ''; });
const known = page => page.evaluate(async () => { const u = (await sb.auth.getUser()).data.user; for (const [i, n, d] of [['K1', 'OMAR TEST', '92888435'], ['K2', 'SARA TEST', '71234567']]) window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: 'CT-' + i, data: { id: 'CT-' + i, name: n, fullName: n, digits: d, number: d, country: 'OM' } }); await AuthEngine.hydrateRuntime(); });
const owner = 'تمت عملية تحويل مبلغ 1.000 ريال بنجاح إلى الرقم 96892888435. (TID: 872499275195989578).';
{
  console.log('\n[administrateur — français]');
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  await known(page);
  await ok('l’accueil propose « Crédit » à l’administrateur', async () => {
    await page.click('#home [data-ah-more]'); await wait(700);
    assert.deepEqual(await page.$$eval('[data-ah-go]', a => a.map(b => b.getAttribute('data-ah-go'))), ['admin-bills', 'topup']);   /* 20.1.1.41 : accueil de l'administrateur (maquette) — tuiles Factures · Crédit */
    await page.click('[data-ah-go="topup"]'); await wait(900); assert.equal(await cur(page), 'topup');
    assert.deepEqual(await page.$$eval('#topup [data-tp-op]', a => a.map(b => b.textContent.trim())), ['Ooredoo', 'Omantel', 'Vodafone']);
  });
  await ok('champs faux : messages clairs, rien n’est envoyé', async () => {
    await slide(page, '#tp-go'); await wait(300);
    assert.match(await page.locator('#tp-e-phone').innerText(), /numéro mobile omanais valide/);
    assert.match(await page.locator('#tp-e-amt').innerText(), /montant n’est pas valide/);
    assert.equal(await page.evaluate(() => (window.__topupCalls || []).length), 0);
  });
  await ok('numéro enregistré (19.1.2) : le nom exact, tel qu’enregistré, s’affiche dès la saisie ; correspondance exacte ; numéro inconnu = case pour l’enregistrer', async () => {
    await page.evaluate(() => { Runtime.contacts.push({ id: 'CT-T1', name: 'MOHA#############EDRA', fullName: 'MOHA#############EDRA', digits: '98581978', number: '98581978', country: 'OM' }); });
    await wait(1300); await page.fill('#tp-phone', '9858 1978'); await wait(1300);      /* the « decoding » effect lasts less than a second */
    assert.equal((await page.locator('#tp-who .tp-name').innerText()).trim(), 'MOHA#############EDRA');
    assert.match(await page.locator('#tp-who .tp-num').innerText(), /\+968 9858 1978/);
    await page.fill('#tp-phone', '7758 1978'); await wait(300);                          /* same last six digits, another number: never the same name */
    assert.equal(await page.locator('#tp-who .tp-name').count(), 0);
    assert.match(await page.locator('#tp-who .rc-ko').innerText(), /Compte introuvable/, '20.1.1.21 : un numéro sans nom = « Compte introuvable »');
    await page.click('[data-tp-amt="1"]'); await slide(page, '#tp-go'); await wait(300);
    assert.match(await page.locator('#tp-e-phone').innerText(), /Ajoutez/); assert.equal(await page.evaluate(() => (window.__topupCalls || []).length), 0, 'rien n’est envoyé');
    await wait(1200); await page.click('#tp-who [data-rc-add]');
    assert.equal(await page.locator('#tp-name').count(), 1); assert.equal(await page.locator('#tp-save').count(), 1);
    await page.fill('#tp-phone', '');
  });
  await ok('reçu d’un transfert de crédit (19.1.2) : le nom enregistré pour le numéro, exactement comme enregistré', async () => {
    await page.evaluate(() => {
      const tx = { id: 'tx-top-9', reference: 'DYT-TOP-0009', kind: 'CREDIT_TOPUP', type: 'TRANSFER', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 1, fee: 0, vat: 0, total: 1, createdAt: Date.now(), beneficiary: { name: 'Omantel · 96898581978' }, topupPhone: '96898581978' };
      Runtime.transactions.unshift(tx);
      Runtime.receipts.push({ id: 'rc-top-9', transactionId: tx.id, status: 'SUCCESS', direction: 'OUT', kind: 'CREDIT_TOPUP', amount: 1, currency: 'OMR', fee: 0, total: 1, reference: tx.reference, createdAt: tx.createdAt, beneficiary: tx.beneficiary, topupPhone: tx.topupPhone });
      ReceiptView.forget(); R.go('receipt', { force: true });
    }); await page.waitForSelector('#rcx .rc-ticket', { timeout: 8000 }); await wait(1200);
    assert.match(await rcTxt(page), /Nom\s+MOHA#############EDRA/);
    assert.match(await rcTxt(page), /Numéro\s+\+968 9858 1978/, '19.2.2: the number next to the name');
    await page.evaluate(() => R.go('topup', { force: true })); await wait(900);
  });
  await ok('Envoyer : confirmé tout de suite, message exact, TID de l’opérateur, sans code ni deuxième étape', async () => {
    await wait(1300); await page.fill('#tp-phone', '9288 8435'); await page.click('[data-tp-amt="1"]'); await page.fill('#tp-tid', '872499275195989578'); await slide(page, '#tp-go'); await wait(4700);
    assert.equal(await cur(page), 'topup-done');
    assert.match(await page.locator('#topup-done .bl-ok').innerText(), /Crédit envoyé/);   /* 20.1.1.44 : écran de la maquette (08) */
    await page.waitForSelector('#tp-msg', { timeout: 8000 });   /* le texte exact du SMS, dans la carte du SMS réel (sms_log) */
    assert.equal(await page.locator('#tp-msg').innerText(), 'تمت عملية تحويل مبلغ 1.000 ريال بنجاح إلى الرقم 96892888435. (TID: 872499275195989578).');
    assert.match(await page.locator('#topup-done .bl-ok').innerText(), /TID\s+872499275195989578/);
    const c = await page.evaluate(() => window.__topupCalls);
    assert.equal(c.length, 1);
    assert.deepEqual({ ...c[0], p_idempotency_key: !!c[0].p_idempotency_key }, { p_operator: 'OOREDOO', p_phone: '96892888435', p_amount: 1, p_tid: '872499275195989578', p_idempotency_key: true });
  });
  await ok('historique : l’opération apparaît avec l’opérateur et le numéro', async () => {
    await page.evaluate(() => R.go('history', { force: true })); await wait(900);
    assert.match(await page.locator('#history').innerText(), /Ooredoo · 96892888435/);
  });
  await ok('sans TID saisi : l’opération a son propre numéro (envoyée avec p_tid vide)', async () => {
    await page.evaluate(() => R.go('topup', { force: true })); await wait(900);
    await page.fill('#tp-phone', '71234567'); await page.fill('#tp-amt', '2.5'); await page.click('[data-tp-op="VODAFONE"]'); await slide(page, '#tp-go'); await wait(4700);
    const c = await page.evaluate(() => window.__topupCalls);
    assert.equal(c.length, 2); assert.equal(c[1].p_tid, null); assert.equal(c[1].p_operator, 'VODAFONE'); assert.equal(c[1].p_phone, '96871234567');
    assert.match(await page.locator('#topup-done .bl-ok').innerText(), /Crédit envoyé/);   /* 20.1.1.44 : écran de la maquette (08) */
  });
  await ok('bénéficiaire enregistré (19.2.2) : le nom exact et le numéro sur l’écran de fin, le reçu et le PDF ; rien ne déborde', async () => {
    const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI';                          /* the name as the operator shows it, 40 signs, no space */
    await page.evaluate(async n => { const u = (await sb.auth.getUser()).data.user;
      window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: 'CT-R1', data: { id: 'CT-R1', name: n, fullName: n, digits: '79340117', number: '79340117', country: 'OM' } });
      await AuthEngine.hydrateRuntime(); }, NAME);
    await page.evaluate(() => R.go('topup', { force: true })); await wait(1300);
    await page.fill('#tp-phone', '7934 0117'); await wait(1300);
    assert.equal((await page.locator('#tp-who .tp-name').innerText()).trim(), NAME, 'known as soon as typed');
    await page.click('[data-tp-amt="10"]'); await slide(page, '#tp-go'); await wait(5000);
    assert.equal(await cur(page), 'topup-done');
    const done = await page.locator('#topup-done').innerText();
    assert.match(done, new RegExp('Destinataire\\s+' + NAME)); assert.match(done, /\+968 7934 0117/);
    await page.evaluate(() => {
      const tx = { id: 'tx-top-7', reference: 'DYT-TOP-0007', kind: 'CREDIT_TOPUP', type: 'TRANSFER', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 10, fee: 0, vat: 0, total: 10, createdAt: Date.now(), beneficiary: { name: 'Vodafone · 96879340117' }, topupPhone: '96879340117' };
      Runtime.transactions.unshift(tx);
      Runtime.receipts.push({ id: 'rc-top-7', transactionId: tx.id, status: 'SUCCESS', direction: 'OUT', kind: 'CREDIT_TOPUP', amount: 10, currency: 'OMR', fee: 0, total: 10, reference: tx.reference, createdAt: tx.createdAt, beneficiary: tx.beneficiary, topupPhone: tx.topupPhone });
      ReceiptView.forget(); R.go('receipt', { force: true });
    }); await page.waitForSelector('#rcx .rc-ticket', { timeout: 8000 }); await wait(1500);
    const rc = await rcTxt(page);
    assert.match(rc, new RegExp('Nom\\s+' + NAME)); assert.match(rc, /Numéro\s+\+968 7934 0117/); assert.match(rc, /Opérateur\s+Vodafone/);
    assert.ok(await page.evaluate(() => { const r = document.querySelector('#rcx').shadowRoot.getElementById('rc-root'); return [...r.querySelectorAll('.rc-row')].every(d => d.scrollWidth <= d.clientWidth + 1); }), 'no row overflows');
  });
  await ok('pas d’erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[arabe — le message du propriétaire, mot pour mot]');
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true });
  await known(page);
  await ok('message exact, de droite à gauche', async () => {
    await page.evaluate(() => R.go('topup', { force: true })); await wait(900);
    await page.fill('#tp-phone', '92888435'); await page.fill('#tp-amt', '1'); await page.fill('#tp-tid', '872499275195989578'); await slide(page, '#tp-go'); await wait(4700);
    assert.equal(await page.locator('#tp-msg').innerText(), owner);
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  });
  await ok('pas d’erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[utilisateur ordinaire · TID déjà utilisé]');
  let a = await openApp(browser, url, { lang: 'fr', settle: 900 });
  await ok('un utilisateur ordinaire ne voit pas « Crédit » et ne peut pas ouvrir l’écran', async () => {
    assert.deepEqual(await a.page.$$eval('#home .om-acts [data-nav]', x => x.map(b => b.getAttribute('data-nav'))), ['svc', 'send-internal', 'deposit']);   /* 20.1.1.36 : sans droit administrateur, Recharger = Paiements, Envoyer = envoi interne */
    await a.page.evaluate(() => R.go('topup', { force: true })); await wait(900); assert.equal(await cur(a.page), 'home');
  });
  await a.ctx.close();
  a = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, topup: 'dup' });
  await known(a.page);
  await ok('TID déjà utilisé : message clair, rien de confirmé', async () => {
    await a.page.evaluate(() => R.go('topup', { force: true })); await wait(900);
    await a.page.fill('#tp-phone', '92888435'); await a.page.fill('#tp-amt', '1'); await a.page.fill('#tp-tid', '872499275195989578'); await slide(a.page, '#tp-go'); await wait(4700);
    assert.match(await a.page.locator('.wd-hero').innerText(), /Non envoyé/);
    assert.match(await a.page.locator('.wd-msg').innerText(), /déjà utilisé/);
    assert.equal(await a.page.locator('#tp-msg').count(), 0);
  });
  await a.ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
