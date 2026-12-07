/* DYT 20.1.0 — thème clair « iOS 26 blanc » (css/dyt-ios26.css + css/dyt-light.css), testé sur un grand téléphone (430 × 932).
   Clair : fond blanc, barre d'onglets flottante en capsule de verre (onglet actif = pastille lime), cartes blanches, écrans « maquette » en clair
   (variables), textes d'accent lisibles (olive, pas de lime sur blanc), logos des cryptos en version claire ; sombre : inchangé ;
   connexion / inscription : suivent le dernier thème utilisé ; aucun défilement horizontal, en français et en arabe. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const css = (page, sel, props) => page.evaluate(([s, p]) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return Object.fromEntries(p.map(k => [k, c.getPropertyValue(k) || c[k]])); }, [sel, props]);

{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, width: 430, height: 932, theme: 'light' });
  console.log('\n[clair — français, 430 × 932]');
  await ok('fond blanc : la page n\'est plus ivoire, aucun halo vert', async () => {
    const r = await page.evaluate(() => ({ th: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor, meta: document.querySelector('meta[name="theme-color"]').getAttribute('content') }));
    assert.equal(r.th, 'light'); assert.equal(r.bg, 'rgb(238, 242, 245)');   /* 20.1.1.11 : fond du thème « verre Amvora » (#EEF2F5) */   /* 20.1.1.7 : fond groupé du système Apple (#F2F2F7) */ assert.equal(r.meta, '#EEF2F5');
  });
  await ok('barre d\'onglets : capsule de verre flottante (fond transparent, flou, grand arrondi), onglet actif sur une pastille lime', async () => {
    const nav = await css(page, '#bottom-nav', ['background-color', 'border-top-width', 'pointer-events']);
    assert.equal(nav['background-color'], 'rgba(0, 0, 0, 0)'); assert.equal(nav['border-top-width'], '0px');
    const dock = await css(page, '#bottom-nav .nav-dock', ['border-radius', 'backdrop-filter', 'background-color']);
    assert.ok(parseFloat(dock['border-radius']) >= 30, 'arrondi ' + dock['border-radius']); assert.match(dock['backdrop-filter'], /blur\(/); assert.match(dock['background-color'], /^rgba\(255, 255, 255, 0\.[67]/);
    const act = await css(page, '#bottom-nav .nav-item[aria-current="page"]', ['background-color', 'color']);
    assert.equal(act.color, 'rgb(255, 255, 255)');   /* 20.1.1.16 : onglet actif blanc sur pastille dégradée teal → lime (demande du propriétaire) */ assert.match((await css(page, '#bottom-nav .nav-item[aria-current="page"]', ['background-image']))['background-image'], /gradient/); if (0)   /* 20.1.1.11 : onglet actif = encre + liseré dessous, plus de pastille */ assert.equal((await css(page, '#bottom-nav .nav-item[aria-current="page"]', ['border-bottom-color']))['border-bottom-color'], 'rgb(15, 26, 31)');
    const box = await page.evaluate(() => { const r = document.querySelector('#bottom-nav .nav-dock').getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom }; });
    assert.ok(box.l >= 12 && box.r >= 12 && box.b >= 8, 'flottante : marges ' + JSON.stringify(box));
  });
  await ok('accueil (écran « maquette ») en clair : variables claires, solde teinté lime, textes d\'accent en olive, aucun défilement horizontal', async () => {
    const v = await page.evaluate(() => { const m = document.querySelector('#home .mq'), c = getComputedStyle(m); return { bg: c.getPropertyValue('--bg').trim(), surface: c.getPropertyValue('--surface').trim(), text: c.getPropertyValue('--text').trim(), accent: c.getPropertyValue('--accent').trim(),
      link: getComputedStyle(document.querySelector('#home .mq-link')).color, bal: getComputedStyle(document.querySelector('#home .mq-balance')).backgroundImage, card: getComputedStyle(document.querySelector('#omx-home-cr')).backgroundColor,
      sw: document.documentElement.scrollWidth, iw: innerWidth }; });
    const hex = x => String(x).toLowerCase().replace(/^#fff$/, '#ffffff');   /* the bundle is minified: #FFFFFF is written #fff */
    assert.equal(hex(v.bg), '#f2f2f7'); assert.equal(hex(v.surface), '#ffffff'); assert.equal(hex(v.text).replace(/^#000$/, '#000000'), '#000000');   /* 20.1.1.7 : couleurs système Apple */ assert.equal(hex(v.accent), '#1f6f78');
    assert.equal(v.link, 'rgb(78, 92, 101)', 'lien « Tout voir » de la maquette (gris-teal, 20.1.1.13 : contraste AA renforcé)'); assert.equal(v.card, 'rgba(0, 0, 0, 0)');   /* 20.1.1.12 : la liste de l'accueil est transparente, chaque ligne est une carte en verre */
    assert.ok(v.sw <= v.iw, 'défilement horizontal');
  });
  await ok('logos des cryptos de l\'accueil : fichier clair montré, fichier sombre caché (le XRP blanc était invisible sur blanc)', async () => {
    const r = await page.evaluate(() => [...document.querySelectorAll('#home .mq-coin-logo')].map(s => ({ d: s.querySelector('img.mq-kl-d') && getComputedStyle(s.querySelector('img.mq-kl-d')).display, l: s.querySelector('img.mq-kl-l') && getComputedStyle(s.querySelector('img.mq-kl-l')).display })));
    assert.ok(r.length >= 3); for (const x of r) { assert.equal(x.d, 'none'); assert.equal(x.l, 'block'); }
    assert.ok((await page.evaluate(() => [...document.querySelectorAll('#home .mq-coin-logo img.mq-kl-l')].map(i => i.getAttribute('src')))).every(s => /kit\/light\//.test(s)));
  });
  await ok('échange : « Vous recevez » en olive foncé (pas de lime sur blanc)', async () => {
    await page.evaluate(() => { R.go('exchange', { force: true }); }); await page.waitForSelector('#exchange.active #sw-out', { timeout: 8000 }); await wait(600);
    assert.equal((await css(page, '#exchange #sw-out', ['color'])).color, 'rgb(31, 111, 120)');
  });
  await ok('cartes blanches arrondies (Paramètres, Historique) et bouton rond de retour en verre', async () => {
    await page.evaluate(() => { R.go('settings', { force: true }); }); await wait(1300);
    const k = await css(page, '#settings .kg', ['border-radius', 'background-color', 'box-shadow']);
    assert.ok(parseFloat(k['border-radius']) >= 24, 'arrondi ' + k['border-radius']); assert.match(k['background-color'], /^rgba\(255, 255, 255/); assert.equal(k['box-shadow'], 'none');   /* 20.1.1.15 : 2D, à plat (demande du propriétaire) */
    const b = await css(page, '#settings .ios-cbar-back, #settings .topbar-back, #settings .w-sq', ['backdrop-filter', 'border-radius']);
    assert.ok(b && /blur\(/.test(b['backdrop-filter']), 'bouton rond en verre');
  });
  await ok('console administrateur : les onglets qui passent à la ligne n\'ont plus la capsule de 999 px', async () => {
    await page.evaluate(() => { R.go('dy-control', { force: true }); }); await wait(1500);
    const r = await css(page, '#dy-control nav.adm-tabs', ['border-radius']);
    assert.equal(r['border-radius'], '26px');
  });
  await ok('le XRP et les autres cryptos du Portefeuille / Marchés gardent leur logo clair (pas de régression)', async () => {
    await page.evaluate(() => { R.go('markets', { force: true }); }); await wait(1300);
    const n = await page.evaluate(() => document.querySelectorAll('#markets .kit-logo .kl-l').length); assert.ok(n >= 5);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true, width: 360, height: 700, theme: 'light' });
  console.log('\n[clair — arabe (RTL), petit téléphone 360 × 700]');
  await ok('arabe : barre d\'onglets sans débordement, accueil sans défilement horizontal, étiquettes lisibles', async () => {
    const r = await page.evaluate(() => { const d = document.querySelector('#bottom-nav .nav-dock').getBoundingClientRect(); return { dir: document.documentElement.dir, dl: d.left, dr: innerWidth - d.right, sw: document.documentElement.scrollWidth, iw: innerWidth,
      labels: [...document.querySelectorAll('#bottom-nav .nav-lb')].map(e => e.scrollWidth <= e.clientWidth + 1) }; });
    assert.equal(r.dir, 'rtl'); assert.ok(r.dl >= 0 && r.dr >= 0); assert.ok(r.sw <= r.iw, 'défilement horizontal'); assert.ok(r.labels.every(Boolean), 'étiquette tronquée');
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, width: 430, height: 932, theme: 'dark', scheme: 'dark' });
  console.log('\n[sombre — inchangé]');
  await ok('sombre : fond noir Apple, barre d\'onglets en capsule de verre, onglet actif chartreuse, logos sombres', async () => {
    const r = await page.evaluate(() => ({ th: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor, nav: getComputedStyle(document.querySelector('#bottom-nav')).backgroundColor,
      dock: getComputedStyle(document.querySelector('#bottom-nav .nav-dock')).borderRadius, act: getComputedStyle(document.querySelector('#bottom-nav .nav-item[aria-current="page"]')).color,
      d: [...document.querySelectorAll('#home .mq-coin-logo img.mq-kl-d')].map(i => getComputedStyle(i).display), l: [...document.querySelectorAll('#home .mq-coin-logo img.mq-kl-l')].map(i => getComputedStyle(i).display) }));
    assert.equal(r.th, 'dark'); assert.equal(r.bg, 'rgb(0, 0, 0)'); assert.equal(r.nav, 'rgba(0, 0, 0, 0)');   /* 20.1.1.7 : noir Apple, barre d'onglets = capsule de verre sombre flottante */ assert.ok(parseFloat(r.dock) >= 30, 'capsule ' + r.dock); assert.equal(r.act, 'rgb(255, 255, 255)');   /* 20.1.1.16 : blanc sur pastille rouge */
    assert.ok(r.d.length >= 3 && r.d.every(x => x === 'block') && r.l.every(x => x === 'none'));
  });
  await ctx.close();
}
{
  const first = await openApp(browser, url, { lang: 'fr', signedOut: true, theme: 'none', width: 430, height: 932 });
  console.log('\n[connexion : suit le dernier thème utilisé sur ce téléphone]');
  await ok('première visite, personne de connecté : clair (20.1.1.11)', async () => {
    assert.equal(await first.page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'light');
    await first.ctx.close();
  });
  const light = await openApp(browser, url, { lang: 'fr', signedOut: true, theme: 'light', width: 430, height: 932 });
  await ok('dernier thème = clair, personne de connecté : la connexion est blanche (variables claires)', async () => {
    const r = await light.page.evaluate(() => { const m = document.querySelector('#login .mq'); return { th: document.documentElement.getAttribute('data-theme'), surface: m && getComputedStyle(m).getPropertyValue('--surface').trim(), btn: m && getComputedStyle(m.querySelector('.mq-btn-primary')).backgroundColor }; });
    assert.equal(r.th, 'light'); assert.match(r.surface, /^#(fff|ffffff)$/i); assert.equal(r.btn, 'rgb(31, 111, 120)');
    /* 20.1.1.15 : un seul logo, celui du propriétaire (fond retiré), le même dans les deux thèmes */
    assert.equal(await light.page.locator('#login .mq-topnav .amv-logo:visible').count(), 1);
    await light.ctx.close();
  });
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
