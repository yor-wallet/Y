/* 20.1.1.99 — ce qu'ouvre l'adresse nue : le site complet dans un navigateur, l'application partout où elle est demandée. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
import { context } from './device.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0; const ok = (n, f) => f().then(() => console.log('  ok  ', n), e => { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const app = (p, id) => p.waitForFunction(x => typeof R !== 'undefined' && R.current() === x, id, { timeout: 15000 });
const site = p => p.waitForFunction(() => location.pathname === '/exchange/' && document.querySelector('#hd .brand'), null, { timeout: 15000 });
const go = async (p, to) => { await p.goto('about:blank'); await p.goto(url + to).catch(e => { if (!/interrupted|aborted/i.test(e.message)) throw e; }); };
/* o.init : ce que l'appareil annonce avant que la page ne se charge */
const open = async (o = {}) => { const s = await openApp(browser, url, { lang: 'fr', signedOut: true, settle: 0, ...o }); if (o.init) await s.page.addInitScript(o.init); return s; };

await ok('navigateur, personne nouvelle : le site complet', async () => { const s = await open({ firstRun: true }); await site(s.page); await s.ctx.close(); });
await ok('navigateur, personne déjà connectée à l’application : le site complet aussi, dans la langue demandée', async () => {
  const s = await open({ init: () => localStorage.setItem('sb-essai-auth-token', '{}') });
  await go(s.page, ''); await site(s.page); await go(s.page, '?lang=ar'); await site(s.page);
  assert.equal(await s.page.evaluate(() => location.search + document.documentElement.lang + document.documentElement.dir), '?lang=ararrtl'); await s.ctx.close();
});
await ok('l’application n’apparaît pas, même un instant, avant le site', async () => {
  const s = await open(), p = s.page; await p.goto('about:blank');
  await p.route(/\/exchange\/$/, r => r.fulfill({ status: 204 }));      /* réponse vide : le navigateur reste sur la page de départ, on voit donc ce qu'elle montre pendant le passage */
  await p.goto(url).catch(() => {}); await p.waitForTimeout(900);
  assert.deepEqual(await p.evaluate(() => [location.pathname, [...document.querySelectorAll('*')].filter(e => getComputedStyle(e).visibility !== 'hidden').length]), ['/', 0], 'rien de visible pendant le passage'); await s.ctx.close();
});
await ok('un lien d’écran, une réponse d’e-mail, un rechargement : l’application', async () => {
  const s = await open(), p = s.page; await app(p, 'login'); await go(p, '#/signup'); await app(p, 'signup');
  await go(p, '?code=essai'); await app(p, 'login'); assert.equal(await p.evaluate(() => location.pathname), '/');
  await p.evaluate(() => history.replaceState(null, '', '/')); await p.reload(); await app(p, 'login'); assert.equal(await p.evaluate(() => location.pathname), '/'); await s.ctx.close();
});
await ok('icône installée : l’application, ou la vitrine à la toute première ouverture', async () => {
  const s = await open({ init: () => Object.defineProperty(navigator, 'standalone', { get: () => true }) }), p = s.page;
  await go(p, ''); await app(p, 'login'); assert.equal(await p.evaluate(() => location.pathname), '/'); await s.ctx.close();
  const c = await context(browser, {}), q = await c.newPage(); await q.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await q.goto(url); await q.waitForURL(/\/welcome$/, { timeout: 15000 }); await c.close();
});
await ok('sans réseau : la page gardée de l’application, jamais une page vide', async () => {
  const s = await open({ init: () => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }) }); await go(s.page, ''); await app(s.page, 'login'); await s.ctx.close();
});
await ok('« Ouvrir l’application » du site ouvre bien l’application', async () => {
  const s = await open(), p = s.page; await go(p, 'exchange/download/?lang=fr'); await p.waitForSelector('#iphone a'); assert.equal(await p.locator('#view a[href="/"]').count(), 0);
  await p.click('#iphone a'); await app(p, 'login'); await s.ctx.close();
});
/* 20.1.1.104 : le lien donné au propriétaire pour activer les e-mails (« /#/owner-rules ») mène à la connexion, puis à « Mes règles » ; pour toute autre personne, l'écran ne s'ouvre pas */
await ok('« /#/owner-rules » : connexion, puis « Mes règles » pour le propriétaire seul', async () => {
  for (const [o, want] of [[{ admin: true }, 'owner-rules'], [{ admin: true, fx: { notOwner: true } }, 'account']]) {
    const s = await openApp(browser, url, { lang: 'fr', signedOut: true, firstRun: true, hash: '#/owner-rules', settle: 0, ...o }), p = s.page;
    await app(p, 'login'); await p.waitForTimeout(900); await p.fill('#au-email', 'damyst1@gmail.com'); await p.fill('#au-pass', 'bon-mot-de-passe'); await p.click('#login .mq-btn'); await app(p, want);
    if (want === 'owner-rules') await p.waitForSelector('#owner-rules [data-ml="open"]'); await s.ctx.close();
  }
});
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
