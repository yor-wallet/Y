/* Bannière de notification façon iPhone (20.1.1.48, demande du propriétaire du 18/12/2026 : « la petite bannière qui descend
   en haut quand on reçoit un message WhatsApp sur l'iPhone, le même style d'apparence »).
   Mesuré dans la vraie application (faux Supabase) :
   - TOUTES les notifications dans l'application (InAppNotif.show / showCall, OMBanner) prennent la même bannière : en haut, sous l'encoche,
     icône de l'application, titre en gras + « maintenant » à droite, message sur deux lignes au plus ;
   - elle descend du haut (départ au-dessus de l'écran), reste ~5 s, remonte seule ; le doigt la retient (le minuteur s'arrête) ;
   - glisser vers le haut la ferme ; un toucher ouvre l'écran prévu (par défaut : Notifications) ;
   - une seule à la fois ; 2D à plat (aucune ombre) ; arabe : RTL ; mouvement réduit : pas d'animation. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const open = (o = {}) => openApp(browser, url, Object.assign({ lang: 'fr', settle: 900, width: 390, height: 844, theme: 'light' }, o));
const LONG = 'Vous avez reçu 25,000 OMR de ADA###OURE. Le montant est disponible dans votre compte principal depuis maintenant.';

await ok('toutes les notifications de l\'application prennent la bannière façon iPhone (une seule à la fois)', async () => {
  const { ctx, page } = await open();
  await page.evaluate(m => { InAppNotif.showCall({ title: 'Transfert reçu', message: m }); }, LONG);
  await page.waitForSelector('.om-banner.in'); await wait(800);
  assert.equal(await page.$$eval('.notif-call, .notif-ios', l => l.length), 0, 'plus d\'ancienne carte');
  const b = await page.evaluate(() => {
    const e = document.querySelector('.om-banner'), r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    const msg = e.querySelector('.om-bn-b'), mr = msg.getBoundingClientRect(), lh = parseFloat(getComputedStyle(msg).lineHeight);
    const t = e.querySelector('.om-bn-t'), time = e.querySelector('.om-bn-time'), ic = e.querySelector('.om-bn-ic').getBoundingClientRect();
    return { top: r.top, w: r.width, radius: parseFloat(cs.borderTopLeftRadius), shadow: cs.boxShadow, title: t.textContent, tw: getComputedStyle(t).fontWeight,
      time: time && time.textContent, timeRight: time && time.getBoundingClientRect().right > r.right - 40, lines: Math.round(mr.height / lh), icon: ic.width, iconLeft: ic.left < r.left + 30 };
  });
  assert.ok(b.top >= 4 && b.top <= 20, 'en haut, sous l\'encoche : ' + b.top);
  assert.ok(b.w >= 340 && b.w <= 380, 'presque toute la largeur : ' + b.w);
  assert.ok(b.radius >= 20, 'coins arrondis façon iOS : ' + b.radius);
  assert.equal(b.shadow, 'none', '2D à plat');
  assert.equal(b.title, 'Transfert reçu'); assert.ok(Number(b.tw) >= 600, 'titre en gras');
  assert.ok(b.time && b.timeRight, '« maintenant » à droite du titre');
  assert.equal(b.lines, 2, 'message sur deux lignes au plus');
  assert.ok(b.icon >= 36 && b.icon <= 42 && b.iconLeft, 'icône de l\'application à gauche : ' + b.icon);
  await page.evaluate(() => InAppNotif.show({ title: 'Deuxième', message: 'x' }));
  await wait(450);
  assert.equal(await page.$$eval('.om-banner', l => l.length), 1, 'une seule bannière à la fois');
  assert.equal(await page.$eval('.om-banner .om-bn-t', e => e.textContent), 'Deuxième');
  await ctx.close();
});

await ok('elle descend du haut, reste, puis remonte seule ; le doigt la retient', async () => {
  const { ctx, page } = await open();
  const y0 = await page.evaluate(() => { const e = OMBanner.show({ title: 'A', body: 'b' }); return e.getBoundingClientRect().bottom; });
  assert.ok(y0 <= 0, 'départ au-dessus de l\'écran : ' + y0);
  await page.waitForSelector('.om-banner.in'); await wait(700);
  const y1 = await page.$eval('.om-banner', e => e.getBoundingClientRect().top);
  assert.ok(y1 > 0, 'arrivée visible : ' + y1);
  const box = await page.$eval('.om-banner', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(box.x, box.y); await page.mouse.down();
  await wait(5600);
  assert.equal(await page.$$eval('.om-banner.in', l => l.length), 1, 'retenue tant que le doigt est posé');
  await page.mouse.up();
  await wait(5600);
  assert.equal(await page.$$eval('.om-banner', l => l.length), 0, 'repartie seule après le relâcher');
  await ctx.close();
});

await ok('glisser vers le haut la ferme sans rien ouvrir ; un toucher ouvre Notifications', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => OMBanner.show({ title: 'A', body: 'b' }));
  await page.waitForSelector('.om-banner.in'); await wait(600);
  let box = await page.$eval('.om-banner', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(box.x, box.y); await page.mouse.down();
  await page.mouse.move(box.x, box.y - 20, { steps: 4 });
  const follow = await page.$eval('.om-banner', e => e.getBoundingClientRect().top);
  assert.ok(follow < 10, 'suit le doigt vers le haut : ' + follow);
  await page.mouse.move(box.x, box.y - 60, { steps: 4 }); await page.mouse.up();
  await wait(600);
  assert.equal(await page.$$eval('.om-banner', l => l.length), 0, 'fermée');
  assert.equal(await page.evaluate(() => R.current()), 'home', 'rien d\'ouvert');
  await page.evaluate(() => InAppNotif.showCall({ title: 'Transfert reçu', message: 'm' }));
  await page.waitForSelector('.om-banner.in'); await wait(600);
  await page.click('.om-banner');
  await wait(700);
  assert.equal(await page.evaluate(() => R.current()), 'notifications', 'un toucher ouvre Notifications');
  await ctx.close();
});

await ok('arabe : de droite à gauche ; mouvement réduit : pas d\'animation', async () => {
  const { ctx, page } = await open({ lang: 'ar', reduced: true });
  await page.evaluate(() => InAppNotif.showCall({ title: 'تم استقبال تحويل', message: 'تم استقبال 5.000 ر.ع' }));
  await page.waitForSelector('.om-banner.in');
  const r = await page.evaluate(() => { const e = document.querySelector('.om-banner'), cs = getComputedStyle(e); return { dir: cs.direction, tr: cs.transitionDuration, ic: e.querySelector('.om-bn-ic').getBoundingClientRect().left > e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2 }; });
  assert.equal(r.dir, 'rtl'); assert.ok(r.ic, 'icône à droite en arabe');
  assert.ok(r.tr.split(',').every(v => parseFloat(v) < 0.01), 'pas d\'animation : ' + r.tr);
  await ctx.close();
});

await browser.close(); srv.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
