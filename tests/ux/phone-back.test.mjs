/* 20.1.1.67 — le bouton « retour » du téléphone (historique du navigateur) fait ce que fait le bouton « Retour » de l'écran.
   Avant : l'écouteur du routeur attendait un drapeau que plus personne ne posait, le premier retour ne faisait rien et le second quittait l'application.
   usage : node tests/ux/phone-back.test.mjs */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch(); let bad = 0;
const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
async function open(o){
  const { ctx, page } = await openApp(b, url, Object.assign({ lang: 'fr', theme: 'light', width: 390, height: 844, touch: true }, o)); const errs = []; page.on('pageerror', e => errs.push(e.message));
  return { ctx, page, at: () => page.evaluate(() => R.current()), go: async (id, w = 450) => { await page.evaluate(i => R.go(i), id); await page.waitForTimeout(w); }, back: async (w = 500) => { await page.evaluate(() => history.back()); await page.waitForTimeout(w); }, end: async () => { assert.deepEqual(errs, []); await ctx.close(); } };
}
async function plain(){
  const s = await open(), { page } = s;
  await ok('deux écrans plus loin : un retour par écran, jusqu’à l’accueil', async () => { await s.go('crypto'); await s.go('markets'); await s.go('spot'); await s.back(); assert.equal(await s.at(), 'markets'); await s.back(); assert.equal(await s.at(), 'crypto'); await s.back(); assert.equal(await s.at(), 'home'); assert.equal(await page.evaluate(() => location.hash), '#/home'); });
  await ok('à l’accueil : rien ne bouge, le retour suivant quitte l’application', async () => { await s.back(); assert.equal(await s.at(), 'home'); assert.equal(await page.evaluate(() => !!(history.state && history.state.yorBase)), true); await s.go('history'); await s.back(); assert.equal(await s.at(), 'home'); });
  await ok('après un retour sans effet à l’accueil, un écran ouvert sans précédent garde le retour dans l’application', async () => { await s.back(); assert.equal(await s.at(), 'home');
    await page.evaluate(() => R.go('history', { reset: true })); await page.waitForTimeout(450); assert.equal(await page.evaluate(() => !!(history.state && history.state.yorTop)), true, 'le retour quitterait l’application');
    await s.back(); assert.equal(await s.at(), 'home'); });
  await ok('une feuille ouverte : le retour la ferme, l’écran reste', async () => { await s.go('spot', 900); await page.click('[data-tr="pair"]'); await page.waitForSelector('.tr-sheet'); await page.waitForTimeout(400); await s.back(600); assert.equal(await page.locator('.ov').count(), 0); assert.equal(await s.at(), 'spot'); });
  await ok('le menu latéral : le retour le ferme, l’écran reste', async () => { await page.evaluate(() => YorDrawer.open()); await page.waitForTimeout(350); assert.equal(await page.locator('.yd').count(), 1); await s.back(); assert.equal(await page.locator('.yd').count(), 0); assert.equal(await s.at(), 'spot'); });
  await ok('verrouillée au retour dans l’application : l’écran derrière ne bouge pas ; une fois ouverte, le retour marche de nouveau', async () => {
    await page.evaluate(() => { const n = Date.now.bind(Date), vis = x => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }; vis('hidden'); Date.now = () => n() + 6e4; vis('visible'); }); await page.waitForSelector('#yl-pw'); await page.waitForTimeout(300);
    await s.back(); assert.equal(await page.locator('.yl').count(), 1); assert.equal(await s.at(), 'spot'); await page.fill('#yl-pw', 'Bon-Mot-2026'); await page.keyboard.press('Enter'); await page.waitForSelector('.yl', { state: 'detached' }); await page.waitForTimeout(300); assert.equal(await s.at(), 'spot'); await s.back(); assert.equal(await s.at(), 'home'); await s.go('markets'); });
  await ok('un doigt interrompu par le système au bord de l’écran ne fait pas reculer deux fois', async () => {
    const c = await s.ctx.newCDPSession(page), t = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(p => ({ x: p[0], y: p[1], id: 1 })) }); const from = await s.at();
    await t('touchStart', [[8, 300]]); for (let i = 1; i <= 8; i++){ await t('touchMove', [[8 + i * 30, 300]]); await page.waitForTimeout(12); } await t('touchCancel', []); await page.waitForTimeout(900); assert.equal(await s.at(), from); await s.back(); assert.notEqual(await s.at(), from); });
  await s.end();
}
async function steps(){
  const s = await open({ admin: true }), { page } = s;
  await ok('un formulaire en deux étapes recule d’une étape, comme son bouton « Retour »', async () => { await s.go('transfers', 600); await s.go('admin-transfer', 600); const step = () => page.evaluate(() => AdminTransfer.state.step);
    await page.evaluate(() => { AdminTransfer.state.step = 'amt'; R.go('admin-transfer', { force: true }); }); await page.waitForTimeout(400); assert.equal(await step(), 'amt'); await s.back(); assert.equal(await s.at(), 'admin-transfer'); assert.equal(await step(), 'num'); await s.back(); assert.equal(await s.at(), 'transfers'); });
  await ok('un reçu ouvert depuis le suivi d’un retrait : le retour du téléphone fait comme sa flèche', async () => { await s.go('services', 600);
    await page.evaluate(() => { const n = Date.now(); ReceiptView.openOperation({ id: 'W1', transactionId: 'W1', reference: 'WDR-1', status: 'PENDING', createdAt: n, direction: 'OUT', __op: { type: 'withdraw_crypto', ref: 'WDR-1', direction: 'out', amount: 10, asset: 'USDT', decimals: 2, fee: 1, feeAsset: 'USDT', network: 'TRON', to: 'TEssaiAdresse000000000000000000000', hash: '', pin: true, times: [n, n, null] } }, 'services'); });
    await page.waitForFunction(() => { const h = document.querySelector('#receipt.active #rcx'); return h && h.shadowRoot && h.shadowRoot.querySelector('[data-act="back"]'); }, null, { timeout: 8000 }); await s.back(700); assert.equal(await s.at(), 'services'); });
  await s.end();
}
async function locked(){
  const s = await open({ unlock: false }), { page } = s; await page.waitForSelector('.yl', { timeout: 15000 }); await page.waitForTimeout(300);
  await ok('application verrouillée : le retour ne touche pas à l’écran derrière et ne déverrouille rien', async () => { const a = await s.at(); await s.back(); assert.equal(await page.locator('.yl').count(), 1); assert.equal(await s.at(), a); });
  await s.end();
}
async function out(){
  const s = await open({ signedOut: true }), { page } = s;
  await ok('non connecté : création de compte → connexion, puis on peut quitter', async () => { assert.equal(await s.at(), 'login'); await s.go('signup'); await s.back(); assert.equal(await s.at(), 'login'); await page.evaluate(() => { document.querySelector('#login input').value = 'essai@gmail.com'; }); await s.back(); assert.equal(await s.at(), 'login'); assert.equal(await page.evaluate(() => document.querySelector('#login input').value), 'essai@gmail.com'); assert.equal(await page.evaluate(() => !!(history.state && history.state.yorBase)), true); });
  await s.end();
}
await Promise.all([plain(), steps(), locked(), out()].map(p => p.catch(e => { bad++; console.log('  FAIL (arrêt) ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); })));
await b.close(); srv.close(); console.log(bad ? bad + ' échec(s)' : 'tout est bon'); process.exit(bad ? 1 : 0);
