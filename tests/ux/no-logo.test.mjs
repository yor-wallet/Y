/* 20.1.1.77 — demande du propriétaire (24/12/2026) : « les services qui n'ont pas d'icône ou de logo, enlève-les ».
   Dans chaque liste où l'on choisit un service ou une banque : une vraie image chargée, ou une icône dessinée ; jamais une pastille à initiales.
   Ce qui existe déjà (ancienne demande, bénéficiaire, retrait) garde son nom : rien n'est effacé. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch(); let failed = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = async (n, f) => { try { await f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', e.message.split('\n').slice(0, 6).join('\n       ')); } };
/* tuiles sans logo chargé ni icône SVG */
const bare = (page, sel) => page.$$eval(sel, async a => { a.forEach(b => b.querySelectorAll('img').forEach(i => { i.loading = 'eager'; })); await new Promise(r => setTimeout(r, 900));
  return a.filter(b => { const i = b.querySelector('.xp-logo img, .sv-logo img, .bm img'); return !(i && i.complete && i.naturalWidth > 0) && !b.querySelector('.xp-logo svg'); }).map(b => b.innerText.trim()); });
const A = await openApp(browser, url, { lang: 'fr', admin: true, settle: 900, width: 440, height: 956 }), U = await openApp(browser, url, { lang: 'fr', settle: 900, width: 402, height: 874 });
await Promise.all([(async () => {
  const { page } = A;
  await ok('transfert : dans chaque pays, chaque service a son logo ; aucun pays vide', async () => {
    await page.evaluate(() => R.go('admin-transfer-pick', { force: true })); await wait(900);
    const cc = await page.$$eval('#admin-transfer-pick .xp-chip', a => a.map(x => x.getAttribute('data-xp-c'))); assert.ok(cc.length >= 25, 'pays : ' + cc.length); const bad = [];
    const r = await page.evaluate(l => l.map(c => [c, AdminTransfer.servicesOf(c).map(x => [x.id, AdminTransfer.logoHtml(x)])]), cc);
    r.forEach(([c, l]) => { if (!l.length) bad.push(c + ' vide'); l.forEach(([id, h]) => { if (!/<img|<svg/.test(h)) bad.push(id); }); }); assert.deepEqual(bad, []);
    for (const c of ['OM', 'QA', 'CI']) { await page.click('#admin-transfer-pick .xp-chip[data-xp-c="' + c + '"]'); await wait(700); assert.deepEqual(await bare(page, '#admin-transfer-pick .xp-tile'), [], c); }
  });
  await ok('un transfert déjà commencé vers une banque sans logo garde sa banque (jamais remplacée par une autre)', async () => {
    await page.evaluate(() => { AdminTransfer.state.f = { country: 'OM', svc: 'om-ahli', account: '' }; AdminTransfer.state.step = 'num'; R.go('admin-transfer', { force: true }); }); await wait(700);
    assert.match(await page.locator('#admin-transfer .at-svc').innerText(), /Ahli/);
  });
})(), (async () => {
  const { page } = U;
  await ok('accueil et écran Services : que des logos, plus de Likecard ni de titre de famille vide', async () => {
    await page.evaluate(() => R.go('home', { force: true })); await wait(800); assert.deepEqual(await bare(page, '.sv-strip .sv-chip'), []);
    await page.evaluate(() => R.go('svc', { force: true })); await wait(900); assert.deepEqual(await bare(page, '#svc .sv-tile'), []); assert.equal(await page.locator('#svc .sv-tile').count(), 14);
    const small = await page.$$eval('#svc .sv-fam .bm', a => a.filter(e => { const i = e.querySelector('img'), p = parseFloat(getComputedStyle(i).paddingTop); return i.clientHeight - 2 * p < 28; }).map(e => e.querySelector('img').getAttribute('src'))); assert.deepEqual(small, [], 'logos trop petits');
    assert.doesNotMatch(await page.locator('#svc .sv-fam').allInnerTexts().then(a => a.join(' ')), /Likecard|cadeau/i);
    assert.equal(await page.evaluate(() => { SvcHub.open('LIKECARD'); return !!(SvcHub.state.f && SvcHub.state.f.svc === 'LIKECARD'); }), false, 'plus aucun chemin vers le formulaire');
  });
  await ok('retrait : seules les banques avec logo, plus « Autre banque »', async () => {
    await page.evaluate(() => R.go('withdraw-bank', { force: true })); await page.waitForSelector('#withdraw-bank.active [data-wb-bank]', { state: 'attached' }); await wait(500);
    assert.deepEqual(await page.$$eval('#withdraw-bank [data-wb-bank]', a => a.map(x => x.getAttribute('data-wb-bank'))), ['BMUS', 'NBOB', 'OTHR']); assert.deepEqual(await bare(page, '#withdraw-bank [data-wb-bank]'), []);
  });
})()]);
assert.deepEqual(A.logs.concat(U.logs), []);
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
