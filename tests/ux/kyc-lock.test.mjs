/* 20.1.1.98 — nouveau compte : la vérification d'identité d'abord, aucune autre page (application et site /exchange/).
   Un compte neuf n'ouvre que « verify » ; menus absents ; liens, retour et raccourcis y ramènent ; caméra → « en attente », toujours fermé ;
   refus → formulaire et motif ; validation → le compte s'ouvre tout seul ; sans réseau, il reste fermé ; un ancien compte ne voit rien. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
import { serve as serveX, openSite } from './exchange-bench.mjs';
const { srv, url } = await serve(), X = await serveX(), browser = await launch(), SHOTS = process.env.SHOTS;
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.stack || e).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const fake = page => page.evaluate(() => { window.LiveCapture.open = async () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }); });
const cur = page => page.evaluate(() => R.current());

for (const [lang, theme] of [['fr', 'light'], ['ar', 'dark']]) {
  const { ctx, page, logs } = await openApp(browser, url, { lang, theme, settle: 900, fx: { kycNew: true } });
  await ok('app ' + lang + ' : seule la vérification s’ouvre, sans menu ni retour', async () => {
    await page.waitForSelector('#verify.active #kv-front'); await wait(400);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lock-${lang}.png` });
    assert.equal(await page.locator('#bottom-nav').isVisible(), false); assert.equal(await page.locator('#verify [data-action="back"]').count(), 0); assert.equal(await page.locator('#verify [data-action="sign-out"]').isVisible(), true);
    for (const id of ['home', 'wallet', 'markets', 'exchange', 'withdraw', 'send-internal', 'svc', 'settings', 'history', 'profile', 'usb', 'crypto']) { await page.evaluate(x => R.go(x, { force: true }), id); assert.equal(await cur(page), 'verify', id); }
    await page.evaluate(() => R.back()); assert.equal(await cur(page), 'verify'); await page.goBack().catch(() => {}); await wait(300); assert.equal(await cur(page), 'verify');
    await page.evaluate(() => { location.hash = '#/wallet'; }); await wait(300); assert.equal(await cur(page), 'verify');
    assert.equal(await page.locator('.screen.active').count(), 1);
  });
  await ok('app ' + lang + ' : documents envoyés → page d’attente, toujours fermée', async () => {
    await fake(page); for (const k of ['front', 'back', 'selfie']) { await page.click('#kv-' + k); await wait(350); }
    await page.click('#kv-send'); await page.waitForSelector('#verify .omx-block'); await wait(700); if (SHOTS) await page.screenshot({ path: `${SHOTS}/wait-${lang}.png` });
    assert.equal(await page.locator('#verify [data-nav]').count(), 0); await page.evaluate(() => R.go('home', { force: true })); assert.equal(await cur(page), 'verify');
    assert.doesNotMatch(await page.innerText('#verify'), /administrat|admin|المشرف/i);
  });
  await ok('app ' + lang + ' : refus → formulaire et motif ; validation → le compte s’ouvre', async () => {
    await page.evaluate(async () => { window.__kyc.decide(false, 'Photo floue'); await KycLock.check(); }); await page.waitForSelector('#verify #kv-front'); assert.match(await page.innerText('#verify'), /Photo floue/); assert.equal(await cur(page), 'verify');
    await page.evaluate(async () => { window.__kyc.decide(true); await KycLock.check(); }); await wait(500); assert.equal(await cur(page), 'home'); assert.equal(await page.locator('#bottom-nav').isVisible(), true);
    await page.evaluate(() => R.go('wallet')); assert.equal(await cur(page), 'wallet');
  });
  await ok('app ' + lang + ' : aucune erreur', async () => assert.deepEqual(logs, [])); await ctx.close();
}
await ok('app : sans réponse du serveur, un compte connu comme fermé reste fermé', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'en', settle: 900, fx: { kycNew: true } }); await page.waitForSelector('#verify.active');
  await page.evaluate(async () => { window.__FX.kycDown = true; await KycLock.check(); R.go('home', { force: true }); }); assert.equal(await cur(page), 'verify'); await ctx.close();
});
await ok('app : un ancien compte et l’administrateur ne voient rien', async () => {
  for (const o of [{}, { admin: true }]) { const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, ...o }); assert.equal(await cur(page), 'home'); assert.equal(await page.evaluate(() => document.documentElement.classList.contains('kyc-lock')), false); await ctx.close(); }
});
const site = (to, o) => openSite(browser, X.url, '/exchange/' + to, o), here = page => page.evaluate(() => location.pathname);
for (const w of [1440, 390]) await ok('site ' + w + ' px : toutes les pages ramènent à l’identité, puis attente, puis ouverture', async () => {
  const s = await site('my/dashboard/', { lang: 'fr', w, h: 844, touch: w < 600, signedIn: true, fx: { kycNew: true } }), { page } = s, id = '/exchange/my/identification/';
  await page.waitForSelector('[data-kv=front]'); assert.equal(await here(page), id); if (SHOTS) await page.screenshot({ path: `${SHOTS}/site-${w}.png` });
  for (const p of ['', 'markets/', 'price/bitcoin/', 'trade/BTC_USDT/', 'convert/', 'my/withdraw/', 'my/settings/', 'support/']) { await page.evaluate(h => { const a = document.createElement('a'); a.href = '/exchange/' + h; document.body.appendChild(a); a.click(); a.remove(); }, p); await wait(250); assert.equal(await here(page), id, p); }
  assert.ok((await page.locator('#kv').boundingBox()).width >= Math.min(w - 40, 600), 'la carte garde sa largeur');
  assert.equal(await page.locator('.mya').isVisible(), false); assert.equal(await page.locator('#hd nav').isVisible(), false); assert.equal(await page.locator('.my [data-act=logout]').first().isVisible(), true);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await fake(page); for (const k of ['front', 'back', 'selfie']) await page.click('[data-kv=' + k + ']'); await page.click('#kv [data-send]'); await page.waitForFunction(() => /En cours d’examen/.test(document.querySelector('#kv').innerText)); if (SHOTS) await page.screenshot({ path: `${SHOTS}/site-wait-${w}.png` });
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '/exchange/my/assets/'; document.body.appendChild(a); a.click(); a.remove(); }); await wait(250); assert.equal(await here(page), id);
  await page.evaluate(() => window.__kyc.decide(true)); await page.waitForFunction(() => location.pathname === '/exchange/my/dashboard/', null, { timeout: 26000 }); assert.equal(await page.locator('#ft').isVisible(), true);
  assert.deepEqual(s.errors, []); await s.close();
});
await browser.close(); srv.close(); X.srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
