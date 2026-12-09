/* DYT 19.3.6 — l'écran de connexion et d'inscription NE BOUGE PAS quand on touche un champ (propriétaire, 30/11/2026) :
   les vagues décoratives dépassaient de 6 % sous l'écran, le conteneur restait défilable et le navigateur le faisait glisser pour montrer le champ. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const [screen, height] of [['signup', 700], ['signup', 568], ['signup', 844], ['login', 568]]) {
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, width: screen === 'signup' && height === 568 ? 320 : 390, height, signedOut: true, touch: true });
  await ok(`${screen} · écran ${height} px : toucher chaque champ ne fait rien bouger`, async () => {
    await page.evaluate(s => R.go(s, { force: true }), screen); await wait(1200);
    const snap = () => page.evaluate(s => { const m = document.querySelector('#' + s + ' .mq'); return { top: [...document.querySelectorAll('#' + s + ' input')].filter(i => !i.closest('[aria-hidden="true"]')).map(i => Math.round(i.getBoundingClientRect().top)), scroll: [m.scrollTop, document.scrollingElement.scrollTop] }; }, screen);
    const before = await snap(); assert.ok(before.top.length >= 2, 'champs présents');
    const ins = await page.$$('#' + screen + ' input:not(#su-hp)');
    for (let k = 0; k < ins.length; k++) {
      await ins[k].click({ force: true }).catch(() => {}); await wait(400);
      const now = await snap();
      assert.deepEqual(now.top, before.top, `champ ${k} : les champs ont bougé`); assert.deepEqual(now.scroll, [0, 0], `champ ${k} : défilement`);
    }
  });
  await ok(`${screen} · ${height} px : pas d'erreur de page`, async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
