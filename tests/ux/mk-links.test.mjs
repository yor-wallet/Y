/* 20.1.1.16 — « les boutons Spot / Réseaux sont trop vilains et vides, donne-leur plus de style et de vie » (propriétaire, 07/12/2026).
   Chaque bouton : une pastille colorée avec une icône, un titre, une ligne d'explication, une flèche ; fond en dégradé (pas un aplat),
   au moins 64 px de haut ; une petite animation vivante (désactivée en mouvement réduit) ; en clair et en sombre, en fr et en ar.
   20.1.1.18 (« Amvora 26 », 2D) : la carte est pleine avec un filet ; le dégradé teinté est son voile ::before, l'icône flotte doucement. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const [theme, lang] of [['light', 'fr'], ['dark', 'fr'], ['light', 'ar']]){
  const { page } = await openApp(browser, url, { theme, lang });
  console.log('\n[' + theme + ' ' + lang + ']');
  await page.evaluate(() => R.go('markets', { force: true })); await wait(800);
  const info = await page.evaluate(() => [...document.querySelectorAll('#markets .mk-links .mk-tile')].map(b => {
    const c = getComputedStyle(b), r = b.getBoundingClientRect(), ico = b.querySelector('.mk-ico'), ic = ico && getComputedStyle(ico);
    const sub = b.querySelector('.mk-sub');
    return { nav: b.dataset.nav, h: r.height, w: r.width, bg: getComputedStyle(b, '::before').backgroundImage, svg: !!(ico && ico.querySelector('svg')), icoBg: ic && ic.backgroundImage,
      title: (b.querySelector('.mk-t') || {}).textContent || '', sub: sub ? sub.textContent.trim() : '', subVis: sub ? sub.getBoundingClientRect().height > 0 : false,
      chev: !!b.querySelector('.mk-go svg'), anim: ico ? getComputedStyle(ico).animationName : '', overflow: b.scrollWidth > b.clientWidth + 1 };
  }));
  await ok('deux tuiles Spot et Réseaux, cliquables vers leurs écrans', async () => {
    assert.deepEqual(info.map(i => i.nav), ['spot', 'networks']);
  });
  await ok('chaque tuile a une pastille dégradée avec une icône, un titre, une explication visible et une flèche', async () => {
    for (const i of info){
      assert.ok(i.svg, i.nav + ': no icon'); assert.match(i.icoBg || '', /gradient/, i.nav + ': icon disc is not a gradient');
      assert.ok(i.title.trim().length > 1, i.nav + ': no title'); assert.ok(i.sub.length > 3 && i.subVis, i.nav + ': no visible subtitle');
      assert.ok(i.chev, i.nav + ': no arrow'); assert.ok(!i.overflow, i.nav + ': content overflows');
    }
  });
  await ok('fond en dégradé teinté (voile ::before sur une carte à filet, pas un aplat), au moins 64 px de haut', async () => {
    for (const i of info){ assert.match(i.bg, /gradient/, i.nav + ': flat background'); assert.ok(i.h >= 64, i.nav + ' height ' + i.h); }
  });
  await ok('vivant : la pastille est animée', async () => {
    for (const i of info) assert.ok(i.anim && i.anim !== 'none', i.nav + ': no animation');
  });
  await ok('le toucher ouvre l’écran', async () => {
    await page.click('#markets .mk-tile[data-nav="networks"]'); await wait(700);
    assert.equal(await page.evaluate(() => R.current()), 'networks');
  });
  await page.context().close();
}
{
  const { page } = await openApp(browser, url, { theme: 'light', lang: 'en', reducedMotion: 'reduce' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => R.go('markets', { force: true })); await wait(700);
  await ok('mouvement réduit : aucune animation', async () => {
    const a = await page.evaluate(() => [...document.querySelectorAll('#markets .mk-ico')].map(e => getComputedStyle(e).animationName));
    assert.ok(a.length === 2 && a.every(n => n === 'none'), String(a));
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
