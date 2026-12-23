/* 20.1.1.76 — « Comptes », « Détail d'une opération » et « Bénéficiaires » (maquettes AMV-11, AMV-36, AMV-25 validées par le propriétaire le 23/12/2026). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join('\n       ')); });
const open = (o = {}) => openApp(browser, url, Object.assign({ lang: 'fr', settle: 900, width: 390, height: 844, theme: 'dark' }, o));
const go = async (page, id) => { await page.evaluate(i => R.go(i), id); await page.waitForSelector('#' + id + '.active'); await page.waitForTimeout(350); };
const wide = page => page.evaluate(() => { const s = document.querySelector('.screen.active'); return s.scrollWidth - s.clientWidth; });

await Promise.all([
ok('Comptes : ouvert depuis Plus, soldes du serveur, masqués avec l’œil', async () => {
  const { ctx, page, logs } = await open();
  await go(page, 'account'); await page.click('#account [data-nav="accounts"]'); await page.waitForSelector('#accounts.active');
  await page.evaluate(() => { Runtime.hideBalance = false; R.go('accounts', { force: true }); });
  const r = await page.evaluate(() => { const a = Runtime.accounts.find(x => x.currency === 'OMR'); return { av: moneyText(a.availableBalance), re: moneyText(a.reservedBalance), txt: document.getElementById('accounts').innerText, id: dispId(Runtime.ctx.yorId) };
    function moneyText(v){ return CurrencyEngine.format(v, 'OMR').replace(/[^\d.,\s\u202f\u00a0]/g, '').trim(); } });
  assert.ok(r.txt.includes(r.av), 'disponible absent'); assert.ok(r.txt.includes(r.re), 'réservé absent'); assert.ok(r.txt.includes(r.id));
  await page.evaluate(() => { Runtime.hideBalance = true; R.go('accounts', { force: true }); });
  const h = await page.innerText('#accounts'); assert.ok(!h.includes(r.av), 'solde visible alors qu’il est masqué');
  assert.equal(await wide(page), 0); assert.deepEqual(logs, []); await ctx.close();
}),
ok('Détail : une ligne d’Activité ouvre le détail réel, puis le reçu ; retour à l’Activité', async () => {
  const { ctx, page, logs } = await open();
  await go(page, 'history'); const id = await page.getAttribute('#history .tx-row >> nth=0', 'data-tx');
  await page.click('#history .tx-row >> nth=0'); await page.waitForSelector('#tx-detail.active'); await page.waitForTimeout(500);
  const r = await page.evaluate(i => { const x = Runtime.transactions.find(t => t.id === i); return { ref: dispId(x.reference), txt: document.getElementById('tx-detail').innerText }; }, id);
  assert.ok(r.txt.includes(r.ref), 'référence absente');
  await page.click('#tx-detail [data-td="receipt"]'); await page.waitForSelector('#receipt.active');
  await page.evaluate(i => TxDetail.open(i), id); await page.waitForSelector('#tx-detail.active'); await page.click('#tx-detail [data-action="back"]'); await page.waitForSelector('#tx-detail:not(.active)', { state: 'attached' });
  assert.deepEqual(logs, []); await ctx.close();
}),
ok('Détail : « Confirmé » seulement si le serveur l’a dit ; jamais le mot administrateur', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(async () => { const out = []; for (const st of ['SUCCESS', 'PENDING', 'REJECTED']) { const x = Object.assign({}, Runtime.transactions[0], { id: 'z-' + st, status: st }); Runtime.transactions.push(x); TxDetail.open(x.id); await new Promise(r => setTimeout(r, 150)); out.push([st, document.querySelector('#tx-detail .td-st').textContent, document.getElementById('tx-detail').innerText]); } return out; });
  assert.equal(r[0][1], 'Confirmé'); assert.equal(r[1][1], 'En cours'); assert.equal(r[2][1], 'Refusé');
  for (const x of r) assert.ok(!/admin/i.test(x[2])); await ctx.close();
}),
ok('Détail : lien direct sans opération = Activité', async () => {
  const { ctx, page } = await open(); await page.evaluate(() => R.go('tx-detail')); await page.waitForSelector('#history.active'); await ctx.close();
}),
ok('Bénéficiaires : vide, identifiant inconnu refusé, ajout après réponse du serveur, envoi prérempli, retrait', async () => {
  const { ctx, page, logs } = await open();
  await page.evaluate(() => { window.__w = []; const w = UserDataEngine.writeSub, d = UserDataEngine.deleteSub; UserDataEngine.writeSub = (...a) => { window.__w.push(['w', ...a]); return w(...a); }; UserDataEngine.deleteSub = (...a) => { window.__w.push(['d', ...a]); return d(...a); }; });
  await go(page, 'account'); await page.click('#account [data-nav="beneficiaries"]'); await page.waitForSelector('#beneficiaries.active .ds-empty');
  await page.click('#beneficiaries [data-bn="add"]'); await page.waitForSelector('#bn-id');
  await page.fill('#bn-id', 'FRD-NOPE99'); await page.click('#bn-ok'); await page.waitForTimeout(300);
  assert.ok((await page.textContent('#bn-err')).length > 5); assert.equal(await page.evaluate(() => Runtime.beneficiaries.length), 0);
  const me = await page.evaluate(() => dispId(Runtime.ctx.yorId)); await page.fill('#bn-id', me); await page.click('#bn-ok'); await page.waitForTimeout(200); assert.equal(await page.evaluate(() => Runtime.beneficiaries.length), 0, 'son propre compte accepté');
  await page.fill('#bn-id', 'frd-zz1122'); await page.click('#bn-ok'); await page.waitForSelector('#beneficiaries [data-bn-go]');
  const w = await page.evaluate(() => window.__w[0]); assert.equal(w[2], 'beneficiaries'); assert.equal(w[3], 'YOR-ZZ1122');
  const txt = await page.innerText('#beneficiaries'); assert.ok(!txt.includes('Salim Al Harthy'), 'nom entier visible'); assert.ok(txt.includes('###')); assert.ok(txt.includes('FRD-ZZ1122'));
  await page.click('#beneficiaries [data-bn="add"]'); await page.fill('#bn-id', 'FRD-ZZ1122'); await page.click('#bn-ok'); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => Runtime.beneficiaries.length), 1, 'doublon'); await page.evaluate(() => R.overlay.close()); await page.waitForTimeout(400);
  await page.click('#beneficiaries [data-bn-go]'); await page.waitForSelector('#send-internal.active .si-who'); assert.equal(await page.inputValue('#si-to'), 'FRD-ZZ1122');
  await go(page, 'beneficiaries'); await page.click('#beneficiaries [data-bn-del]'); await page.waitForSelector('#bn-del-ok'); await page.click('#bn-del-ok'); await page.waitForSelector('#beneficiaries .ds-empty');
  assert.equal(await page.evaluate(() => window.__w[window.__w.length - 1][0]), 'd'); assert.deepEqual(logs, []); await ctx.close();
}),
ok('320 px, arabe, clair : aucun débordement', async () => {
  const { ctx, page } = await open({ lang: 'ar', theme: 'light', width: 320 });
  await page.evaluate(() => Runtime.beneficiaries.push({ id: 'YOR-ZZ1122', kind: 'AMVORA', yorId: 'YOR-ZZ1122', name: 'Salim Al Harthy' }));
  for (const s of ['accounts', 'beneficiaries']) { await go(page, s); assert.equal(await wide(page), 0, s); assert.match(await page.innerText('#' + s), /FRD-[A-Z0-9]+/); assert.ok(!/FRD-\S*[٠-٩]/.test(await page.innerText('#' + s)), 'identifiant en chiffres arabes'); }
  await page.evaluate(() => TxDetail.open(Runtime.transactions[0].id)); await page.waitForTimeout(300); assert.equal(await wide(page), 0, 'détail'); await ctx.close();
})]);
await ok('pendant le glissement d’un écran, la page garde la couleur de l’application (clair et sombre)', async () => {
  for (const [theme, want] of [['light', 'rgb(230, 238, 252)'], ['dark', 'rgb(3, 10, 31)']]) { const { ctx, page } = await open({ theme, cores: 8 });
    const bg = await page.evaluate(async () => { R.go('wallet'); for (let i = 0; i < 40; i++) { const e = document.querySelector('.screen.ios-entering'); if (e) return getComputedStyle(e).backgroundColor; await new Promise(r => setTimeout(r, 8)); } return 'aucune transition'; });
    assert.equal(bg, want); await ctx.close(); } });
await browser.close(); srv.close();
console.log(failed ? failed + ' FAILED' : 'ALL PASSED'); process.exit(failed ? 1 : 0);
