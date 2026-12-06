/* 20.9.14 — alertes du téléphone : après la connexion, le PREMIER toucher ouvre la demande d'autorisation du système (on ne peut pas la forcer,
   un navigateur l'exige sur un geste) ; refusée, elle n'est pas redemandée avant 7 jours ; déjà accordée, rien n'est redemandé. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const stub = perm => `(() => { window.__asks = 0; try { Object.defineProperty(Notification, 'permission', { get: () => ${JSON.stringify(perm)}, configurable: true }); Notification.requestPermission = () => { window.__asks++; return Promise.resolve('denied'); }; } catch (e) {} })();`;
for (const [perm, prior, expected, label] of [
  ['default', null, 1, 'jamais demandée : le premier toucher ouvre la demande du système, une seule fois'],
  ['default', String(Date.now() - 3600e3), 0, 'demandée il y a une heure : on ne redemande pas'],
  ['denied', null, 0, 'refusée dans le navigateur : on ne redemande pas (il la bloquerait)']
]){
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  await page.evaluate(code => { eval(code); }, stub(perm) + (prior ? `try{localStorage.setItem('fp_push_ask','${prior}')}catch(e){}` : `try{localStorage.removeItem('fp_push_ask')}catch(e){}`));
  await ok(label, async () => {
    await page.evaluate(() => { try { window.__asks = 0; } catch (e) {} });
    await page.evaluate(() => Push.autoAsk()); await wait(300);
    assert.equal(await page.evaluate(() => window.__asks), 0, 'rien avant le toucher');
    await page.mouse.click(200, 400); await wait(300); await page.mouse.click(200, 420); await wait(300);
    assert.equal(await page.evaluate(() => window.__asks), expected);
  });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? failed + ' FAILED' : 'all passed'); process.exit(failed ? 1 : 0);
