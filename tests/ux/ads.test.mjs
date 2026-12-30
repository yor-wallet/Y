/* 20.1.1.78 — annonces (js/ui/ads.js) : chaque annonce ouvre un vrai écran, le cours est le vrai, la croix masque pour 24 h, rien ne bouge en
   mouvement réduit ni après un toucher, les textes tiennent sur 320 px dans les trois langues. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch('--window-size=500,1100');
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const go = async (p, id, w = 700) => { await p.evaluate(i => R.go(i, { force: true }), id); await p.waitForTimeout(w); };
const until = async (p, f, a, ms = 4000) => { const t0 = Date.now(); for (;;) { if (await p.evaluate(f, a)) return true; if (Date.now() - t0 > ms) return false; await p.waitForTimeout(80); } };
const opens = async (p, screen) => {
  await go(p, screen); const n = await p.locator('#' + screen + ' [data-ad-go]').count(); assert.ok(n >= 1, screen + ' : aucune annonce');
  for (let i = 0; i < n; i++) { await go(p, screen, 250); const g = await p.evaluate(([s, k]) => { const e = document.querySelectorAll('#' + s + ' [data-ad-go]')[k]; e.click(); return e.dataset.adGo; }, [screen, i]);
    const want = g.split(/[:#]/)[0]; assert.ok(await until(p, w => R.current() === w, want), screen + ' → ' + g + ' ouvre ' + await p.evaluate(() => R.current())); }
  return n;
};
{
  const { ctx, page } = await openApp(b, url, { lang: 'fr', theme: 'light', width: 390 });
  await ok('personne ordinaire : chaque annonce de l’accueil, de Crypto et des Marchés ouvre son écran', async () => { for (const s of ['home', 'crypto', 'markets']) await opens(page, s); });
  await ok('jamais d’écran réservé à l’administrateur', async () => { for (const s of ['home', 'crypto', 'markets']) { await go(page, s, 300); assert.equal(await page.locator('#' + s + ' :is([data-ad-go="topup"],[data-ad-go="admin-bills"])').count(), 0); } });
  await ok('le cours du Bitcoin est celui du marché ; sans cours, il n’est pas annoncé', async () => {
    await go(page, 'crypto'); const r = await page.evaluate(() => [document.querySelector('.ad [data-ad-v]').textContent, omxUsd(OMXMarket.get('BTC').price)]); assert.equal(r[0], r[1]);
    const none = await page.evaluate(() => { const g = OMXMarket.get; OMXMarket.get = () => null; const h = Ads.banner('crypto'); OMXMarket.get = g; return h; }); assert.ok(none && !none.includes('asset:BTC'));
  });
  await ok('le compteur suit la bannière ; elle garde sa place quand l’écran se redessine', async () => {
    await go(page, 'crypto'); await page.evaluate(() => { const t = document.querySelector('#crypto .ad-tr'); t.scrollTo({ left: t.children[2].offsetLeft, behavior: 'instant' }); });
    assert.ok(await until(page, () => document.querySelector('#crypto .ad-n b').textContent === '3')); await go(page, 'crypto', 500);
    assert.equal(await page.$eval('#crypto .ad-tr', t => Math.round(t.scrollLeft / t.clientWidth)), 2);
  });
  await ok('la croix (44 px) masque la bannière, qui revient après 24 h', async () => {
    await go(page, 'markets'); const q = await page.locator('#markets [data-ad-x]').boundingBox(); assert.ok(q.width >= 44 && q.height >= 44);
    await page.click('#markets [data-ad-x]'); assert.equal(await page.locator('#markets .ad').count(), 0); await go(page, 'markets', 300); assert.equal(await page.locator('#markets .ad').count(), 0);
    await page.evaluate(() => localStorage.setItem('amv.ads.markets', String(Date.now() - 864e5 - 1000))); await go(page, 'markets', 300); assert.equal(await page.locator('#markets .ad').count(), 1);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(b, url, { admin: true, lang: 'fr', theme: 'dark', width: 390 });
  await ok('administrateur : chaque annonce de l’accueil ouvre son écran', async () => { assert.equal(await opens(page, 'home'), 4); });   /* 20.1.1.95 : une ligne et trois bannières */
  await ok('aucune publicité pour le paiement des factures', async () => { await go(page, 'home', 300); assert.equal(await page.locator('#home .ad [data-ad-go="admin-bills"]').count(), 0); assert.doesNotMatch(await page.innerText('#home .ad'), /factur/i); });
  await ok('avance seule, mais pas dans les 8 s après un toucher', async () => {
    await go(page, 'home', 400); await page.evaluate(() => document.querySelector('#home .ad').scrollIntoView({ block: 'center' }));
    const n = () => page.$eval('#home .ad-n b', e => e.textContent); await page.mouse.click(200, 12); const a = await n(); await page.waitForTimeout(6500); assert.equal(await n(), a, 'a bougé après un toucher');
    assert.ok(await until(page, x => document.querySelector('#home .ad-n b').textContent !== x, a, 9000), 'n’avance pas');
  });
  await ctx.close();
}
for (const lang of ['fr', 'en', 'ar']) {
  const { ctx, page } = await openApp(b, url, { admin: true, lang, theme: 'light', width: 320 });
  await ok(lang + ' 320 px : textes et boutons entiers, rien ne se recouvre', async () => {
    for (const s of ['home', 'crypto', 'markets']) { await go(page, s, 500);
      const r = await page.$$eval('#' + s + ' .ad-s', l => l.map(x => { const q = x.getBoundingClientRect(), a = [...x.querySelectorAll('.ad-tx > *')].map(e => e.getBoundingClientRect()), v = x.querySelector('.ad-v').getBoundingClientRect(), c = x.querySelector('.ad-cta');
        return { t: x.querySelector('b').textContent, h: a.every(e => e.top >= q.top + 6 && e.bottom <= q.bottom - 6), w: a.every(e => e.right <= v.left + 1 || e.left >= v.right - 1), pad: parseFloat(getComputedStyle(c).paddingLeft) >= 12, cut: c.scrollWidth > c.clientWidth }; }));
      r.forEach(x => assert.ok(x.h && x.w && x.pad && !x.cut, s + ' ' + JSON.stringify(x)));
      const n = await page.$eval('#' + s + ' .ad', a => { const q = a.getBoundingClientRect(), n = a.querySelector('.ad-n').getBoundingClientRect(), x = a.querySelector('.ad-x').getBoundingClientRect(); return Math.abs((n.left + n.right) / 2 - (x.left + x.right) / 2) < 20 && q.left >= 0 && q.right <= innerWidth; }); assert.ok(n, s + ' : compteur et croix du même côté'); }
  });
  await ctx.close();
}
await b.close(); srv.close(); console.log(bad ? bad + ' échec(s)' : 'tout passe'); process.exit(bad ? 1 : 0);
