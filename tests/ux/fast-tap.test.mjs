/* 20.9.13 — onglets : au toucher (pointerdown tactile) l'écran change tout de suite, sans attendre le relâchement ;
   le clic qui suit ne refait pas la navigation ; à la souris, c'est le clic habituel.
   Base 20.1.1 (barre d'onglets DYT de la maquette : Accueil · Marchés · Échange · Actifs · Compte) : l'onglet testé est « Marchés ». */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  const sel = '#bottom-nav [data-nav="history"]';   /* 20.1.1.36 : zone principale (Accueil · Crypto · Paiements · Activité · Plus) */
  await ok('toucher : l’écran change dès le pointerdown, avant tout relâchement', async () => {
    const r = await page.evaluate(sel => {
      const el = document.querySelector(sel), b = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, clientX: b.x + 5, clientY: b.y + 5, button: 0 }));
      return R.current();
    }, sel);
    assert.equal(r, 'history');
  });
  await ok('le clic qui suit ne re-rend pas l’écran', async () => {
    await wait(700);
    const n = await page.evaluate(sel => { let c = 0; R.on(() => c++); document.querySelector(sel).click(); return c; }, sel);
    await wait(200);
    assert.equal(await page.evaluate(() => R.current()), 'history');
    assert.equal(n, 0);
  });
  await ok('souris : le clic navigue comme avant', async () => {
    await page.evaluate(() => R.go('home', { reset: true })); await wait(800);
    await page.click(sel); await wait(400);
    assert.equal(await page.evaluate(() => R.current()), 'history');
  });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs.filter(l => /error/i.test(l)), []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? failed + ' FAILED' : 'all passed'); process.exit(failed ? 1 : 0);
