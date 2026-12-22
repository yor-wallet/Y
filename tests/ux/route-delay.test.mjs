/* 20.1.1.68 — demande du propriétaire (22/12/2026) :
   - l'envoi crypto entre utilisateurs est confirmé tout de suite (plus de montant « mis de côté ») ;
   - un retrait bancaire d'une personne ordinaire annonce sa validation sous 24 à 48 heures (jamais pour l'administrateur) ;
   - Binance reste « En cours », sans ce délai bancaire ;
   - une animation du trajet de l'argent (moi → destinataire), arrêtée quand le mouvement est réduit, à plat. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function pin(page){ await page.waitForSelector('.ps #ps-dots', { timeout: 8000 }); await wait(300); for (const k of '482913') await page.keyboard.press(k); }
const dots = (page, scope) => page.$$eval(scope + ' .am-rt-track i', els => els.map(e => getComputedStyle(e).animationName));
const shadows = (page, scope) => page.$$eval(scope + ' .am-route, ' + scope + ' .am-route *', els => els.filter(e => ['', '::before', '::after'].some(p => getComputedStyle(e, p || null).boxShadow !== 'none')).length);

async function bankReview(page){
  await page.evaluate(() => R.go('withdraw-bank')); await page.waitForSelector('#withdraw-bank.active #wb-next'); await wait(700);
  await page.click('#withdraw-bank [data-wb-bank="BMUS"]');
  await page.fill('#wb-amt', '25'); await page.dispatchEvent('#wb-amt', 'input');
  await page.fill('#wb-acc', '0123456789'); await page.dispatchEvent('#wb-acc', 'input');
  await wait(900); await page.click('#wb-next');
  await page.waitForSelector('#withdraw-confirm.active #wr-go'); await wait(400);
}
async function bankSend(page){
  await page.check('#wr-ok'); await page.click('#wr-go');
  await page.waitForSelector('#withdraw-track.active .wd-steps', { timeout: 8000 }); await wait(900);
}

{
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900 });
  console.log('\n[personne ordinaire]');
  await ok('envoi interne : récapitulatif sans « mis de côté », avec le trajet vers le destinataire', async () => {
    await page.evaluate(() => R.go('send-internal')); await page.waitForSelector('#send-internal.active #si-to'); await wait(600);
    await page.click('[data-si-src="USDT/tron"]'); await wait(500);
    await page.fill('#si-to', 'FRD-ZZ1122'); await page.dispatchEvent('#si-to', 'blur'); await wait(700);
    await page.fill('#si-amt', '10'); await wait(900); await page.click('#si-next');
    await page.waitForSelector('#send-internal-review.active #si-go'); await wait(400);
    assert.doesNotMatch(await page.locator('#send-internal-review').innerText(), /mis de côté/i);
    assert.equal(await page.locator('#send-internal-review .am-route.is-ready').count(), 1);
    assert.match(await page.locator('#send-internal-review .am-rt-to').innerText(), /SA/);
  });
  await ok('envoi interne : confirmé tout de suite, trajet terminé, les trois étapes cochées', async () => {
    await page.click('#si-go'); await pin(page);
    await page.waitForSelector('#send-internal-done.active .si-steps', { timeout: 8000 }); await wait(900);
    const txt = await page.locator('#send-internal-done').innerText();
    assert.match(txt, /Transfert confirmé/); assert.doesNotMatch(txt, /administrateur|mis de côté/i);
    assert.equal(await page.locator('#send-internal-done .am-route.is-done').count(), 1);
    assert.equal(await page.locator('#send-internal-done .wd-step.ok').count(), 3);
    assert.equal(await page.locator('#send-internal-done .omx-prog').count(), 0);
    assert.equal(await page.evaluate(() => Runtime.wallets.find(w => w.asset === 'USDT').availableBalance), 240);
  });
  await ok('retrait bancaire : « 24 à 48 heures » au récapitulatif, trajet vers la banque choisie', async () => {
    await bankReview(page);
    const txt = await page.locator('#withdraw-confirm').innerText();
    assert.match(txt, /24 à 48 heures/); assert.doesNotMatch(txt, /administrateur|équipe/i);
    assert.equal(await page.locator('#withdraw-confirm .am-route.is-ready .am-rt-to img[src$="om-bank-muscat.png"]').count(), 1);
  });
  await ok('suivi bancaire : « En cours », « 24 à 48 heures », points animés vers la banque, à plat', async () => {
    await bankSend(page);
    const txt = await page.locator('#withdraw-track').innerText();
    assert.match(txt, /En cours/); assert.match(txt, /24 à 48 heures/); assert.doesNotMatch(txt, /administrateur|équipe|confirmé sur/i);
    assert.equal(await page.locator('#withdraw-track .am-route.is-wait .am-rt-to img[src$="om-bank-muscat.png"]').count(), 1);
    const a = await dots(page, '#withdraw-track'); assert.equal(a.length, 3); assert.ok(a.every(n => n === 'amRoute'), a.join());
    assert.equal(await shadows(page, '#withdraw-track'), 0);
  });
  await ok('Binance : « En cours » seulement (pas le délai bancaire), trajet vers Binance', async () => {
    await page.evaluate(() => R.go('withdraw')); await wait(900);
    await page.click('#withdraw [data-wd="binance"]'); await page.waitForSelector('#withdraw-crypto.active #wc-next'); await wait(600);
    await page.click('[data-wd-asset="USDT"]'); await wait(400);
    await page.click('[data-wd="net"]'); await page.waitForSelector('.omx-sheet [data-net="tron"]'); await page.click('.omx-sheet [data-net="tron"]'); await wait(600);
    await page.fill('#wc-addr', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'); await page.fill('#wc-amt', '20'); await page.dispatchEvent('#wc-amt', 'input'); await wait(900);
    await page.click('#wc-next'); await page.waitForSelector('#withdraw-confirm.active #wr-go'); await wait(400);
    assert.doesNotMatch(await page.locator('#withdraw-confirm').innerText(), /24 à 48/);
    assert.equal(await page.locator('#withdraw-confirm .am-route .am-rt-to img[src*="binance"]').count(), 1);
    await page.check('#wr-ok'); await page.click('#wr-go'); await pin(page);
    await page.waitForSelector('#withdraw-track.active .wd-steps', { timeout: 8000 }); await wait(900);
    const txt = await page.locator('#withdraw-track').innerText();
    assert.match(txt, /En cours/); assert.doesNotMatch(txt, /24 à 48|administrateur|équipe/i);
    assert.equal(await page.locator('#withdraw-track .am-route.is-wait .am-rt-to img[src*="binance"]').count(), 1);
  });
  await ok('annulation : le trajet s’arrête (plus aucun point animé)', async () => {
    await page.click('#withdraw-track [data-wd="cancel"]'); await page.waitForSelector('.wd-ask [data-ask="yes"]');
    await page.click('.wd-ask [data-ask="yes"]'); await wait(1300);
    assert.equal(await page.locator('#withdraw-track .am-route.is-fail').count(), 1);
    assert.equal((await dots(page, '#withdraw-track')).filter(n => n !== 'none').length, 0);
  });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true });
  console.log('\n[administrateur]');
  await ok('retrait bancaire : aucun délai « 24 à 48 heures » pour l’administrateur', async () => {
    await bankReview(page);
    assert.doesNotMatch(await page.locator('#withdraw-confirm').innerText(), /24 à 48/);
    await bankSend(page);
    assert.doesNotMatch(await page.locator('#withdraw-track').innerText(), /24 à 48/);
  });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, reduced: true });
  console.log('\n[mouvement réduit]');
  await ok('le trajet reste visible mais ne bouge pas', async () => {
    await bankReview(page); await bankSend(page);
    assert.equal(await page.locator('#withdraw-track .am-route.is-wait').count(), 1);
    assert.equal((await dots(page, '#withdraw-track')).filter(n => n !== 'none').length, 0);
  });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'ar', settle: 900 });
  console.log('\n[arabe]');
  await ok('« 24 إلى 48 » et trajet de droite à gauche', async () => {
    await bankReview(page);
    assert.match(await page.locator('#withdraw-confirm').innerText(), /24 إلى 48|٢٤ إلى ٤٨/);
    await bankSend(page);
    const x = await page.evaluate(() => {
      const r = document.querySelector('#withdraw-track .am-route'), q = s => r.querySelector(s).getBoundingClientRect().x;
      const d = r.querySelector('.am-rt-track i'), an = d.getAnimations()[0]; an.pause();
      const at = t => { an.currentTime = t; return d.getBoundingClientRect().x; };
      return { from: q('.am-rt-from'), to: q('.am-rt-to'), a: at(100), b: at(500) };
    });
    assert.ok(x.from > x.to, 'départ à droite : ' + JSON.stringify(x)); assert.ok(x.b < x.a, 'les points vont vers la gauche : ' + JSON.stringify(x));
  });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
