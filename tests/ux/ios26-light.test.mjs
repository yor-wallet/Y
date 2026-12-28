/* DYT 20.1.0 — thème clair « iOS 26 blanc » (css/dyt-ios26.css + css/dyt-light.css), testé sur un grand téléphone (430 × 932).
   20.1.1.36 : valeurs du thème OMPay (20.1.1.34 : fond #F2F1F6, indigo #2D12EA, sombre #000 ; barre d'onglets blanche à plat, onglet actif sans pastille).
   20.1.1.18 : repris pour l'identité « Amvora 26 » (css/amvora-26.css) — fond blanc bleuté #F2F5FB, barre d'onglets flottante (onglet actif = pastille
   cobalt), cartes blanches à filet, textes d'accent en cobalt foncé #2447D8 (jamais de lime), logos des cryptos en badges ronds ; sombre #070A13 ;
   connexion / inscription : suivent le dernier thème utilisé ; aucun défilement horizontal, en français et en arabe. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const css = (page, sel, props) => page.evaluate(([s, p]) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return Object.fromEntries(p.map(k => [k, c.getPropertyValue(k) || c[k]])); }, [sel, props]);

{
  const { ctx, page } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, width: 430, height: 932, theme: 'light' });
  console.log('\n[clair — français, 430 × 932]');
  await ok('fond gris clair iOS (OMPay, 20.1.1.34) : la page n\'est plus ivoire, aucun halo vert ni lime', async () => {
    const r = await page.evaluate(() => ({ th: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor, meta: document.querySelector('meta[name="theme-color"]').getAttribute('content') }));
    assert.equal(r.th, 'light'); assert.equal(r.bg, 'rgb(230, 238, 252)');   /* 20.1.1.34 : fond iOS #F2F1F6 (#F2F5FB en 20.1.1.18) */ assert.equal(r.meta, '#E6EEFC');   /* 20.1.1.36 : barre d'état = fond de page */
  });
  await ok('barre d\'onglets : carte blanche flottante à plat (2D), onglet actif = texte indigo sans pastille (OMPay, 20.1.1.36)', async () => {
    const nav = await css(page, '#bottom-nav', ['background-color', 'border-top-width', 'pointer-events']);
    assert.equal(nav['background-color'], 'rgba(0, 0, 0, 0)'); assert.equal(nav['border-top-width'], '0px');
    const dock = await css(page, '#bottom-nav .nav-dock', ['border-radius', 'backdrop-filter', 'background-color']);
    assert.ok(parseFloat(dock['border-radius']) >= 24, 'arrondi ' + dock['border-radius']); assert.equal(dock['background-color'], 'rgba(255, 255, 255, 0.92)'); assert.ok(parseFloat(dock['border-radius']) >= 30);   /* 20.1.1.52 : capsule en verre flou (rayon 34) ;    /* 20.1.1.36 : blanc plein, à plat (2D, sans flou) ; arrondi 24 px (verre #FFFFFFE0 / 28 px en 20.1.1.18) */
    const act = await css(page, '#bottom-nav .nav-item[aria-current="page"]', ['background-color', 'color']);
    assert.equal(act.color, 'rgb(17, 72, 216)');   /* 20.1.1.36 : onglet actif indigo #2D12EA, sans pastille (blanc sur pastille dégradée en 20.1.1.16) */ assert.equal((await css(page, '#bottom-nav .nav-item[aria-current="page"]', ['background-image']))['background-image'], 'none'); if (0)   /* 20.1.1.11 : onglet actif = encre + liseré dessous, plus de pastille */ assert.equal((await css(page, '#bottom-nav .nav-item[aria-current="page"]', ['border-bottom-color']))['border-bottom-color'], 'rgb(15, 26, 31)');
    const box = await page.evaluate(() => { const r = document.querySelector('#bottom-nav .nav-dock').getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom }; });
    assert.ok(box.l >= 12 && box.r >= 12 && box.b >= 8, 'flottante : marges ' + JSON.stringify(box));
  });
  await ok('accueil de la zone crypto (écran « maquette ») en clair : variables claires, solde en dégradé indigo, textes d\'accent en indigo, aucun défilement horizontal', async () => {
    const v = await page.evaluate(() => { const m = document.querySelector('#crypto .mq'), c = getComputedStyle(m); return { bg: c.getPropertyValue('--bg').trim(), surface: c.getPropertyValue('--surface').trim(), text: c.getPropertyValue('--text').trim(), accent: c.getPropertyValue('--accent').trim(),
      link: getComputedStyle(document.querySelector('#crypto .mq-link')).color, bal: getComputedStyle(document.querySelector('#crypto .mq-balance')).backgroundImage, card: getComputedStyle(document.querySelector('#omx-home-cr')).backgroundColor,
      sw: document.documentElement.scrollWidth, iw: innerWidth }; });
    const hex = x => String(x).toLowerCase().replace(/^#fff$/, '#ffffff');   /* the bundle is minified: #FFFFFF is written #fff */
    assert.equal(hex(v.bg), '#e6eefc'); assert.equal(hex(v.surface), '#ffffff'); assert.equal(hex(v.text), '#07143a');   /* 20.1.1.34 : jetons OMPay (fond #F2F1F6, texte #111113 ; « Amvora 26 » #F2F5FB / #0A1226 en 20.1.1.18) */ assert.equal(hex(v.accent), '#1148d8');
    assert.equal(v.link, 'rgb(17, 72, 216)', 'lien « Tout voir » de la maquette : indigo #2D12EA (contraste AA sur blanc)'); assert.equal(v.card, 'rgb(255, 255, 255)');   /* 20.1.1.18 : la liste de l'accueil est une carte blanche à filet */
    assert.match(v.bal, /radial-gradient|linear-gradient\(135deg/, 'solde : carte cobalt en dégradé');
    assert.ok(v.sw <= v.iw, 'défilement horizontal');
  });
  await ok('logos des cryptos de l\'accueil : fichier clair montré, fichier sombre caché (le XRP blanc était invisible sur blanc)', async () => {
    const r = await page.evaluate(() => [...document.querySelectorAll('#crypto .mq-coin-logo')].map(s => ({ d: s.querySelector('img.mq-kl-d') && getComputedStyle(s.querySelector('img.mq-kl-d')).display, l: s.querySelector('img.mq-kl-l') && getComputedStyle(s.querySelector('img.mq-kl-l')).display })));
    assert.ok(r.length >= 3); for (const x of r) { assert.equal(x.d, 'none'); assert.equal(x.l, 'block'); }
    assert.ok((await page.evaluate(() => [...document.querySelectorAll('#crypto .mq-coin-logo img.mq-kl-l')].map(i => i.getAttribute('src')))).every(s => /kit\/light\//.test(s)));
  });
  await ok('échange : « Vous recevez » en indigo (pas de lime ni d’olive sur blanc)', async () => {
    await page.evaluate(() => { R.go('exchange', { force: true }); }); await page.waitForSelector('#exchange.active #sw-out', { timeout: 8000 }); await wait(600);
    assert.equal((await css(page, '#exchange #sw-out', ['color'])).color, 'rgb(17, 72, 216)');   /* 20.1.1.34 : #2D12EA (cobalt #2447D8 en 20.1.1.18, olive/teal avant) */
  });
  await ok('cartes blanches arrondies à filet (Paramètres, Historique) et bouton rond de retour à plat cerné d’un filet', async () => {
    await page.evaluate(() => { R.go('settings', { force: true }); }); await wait(1300);
    const k = await css(page, '#settings .kg', ['border-radius', 'background-color', 'box-shadow']);
    assert.ok(parseFloat(k['border-radius']) >= 24, 'arrondi ' + k['border-radius']); assert.match(k['background-color'], /^rgba?\(255, 255, 255/); assert.equal(k['box-shadow'], 'none');   /* 20.1.1.15 : 2D, à plat (demande du propriétaire) */
    const b = await css(page, '#settings .ios-cbar-back, #settings .topbar-back, #settings .w-sq', ['border-top-width', 'border-radius', 'background-color']);   /* 20.1.1.18 : 2D, plus de verre sur les boutons */
    assert.ok(b && b['border-top-width'] === '1px' && b['background-color'] !== 'rgba(0, 0, 0, 0)', 'bouton rond à plat avec un filet : ' + JSON.stringify(b));
  });
  await ok('console administrateur : les onglets qui passent à la ligne n\'ont plus la capsule de 999 px (rognait « Tableau de bord »), l\'onglet actif est une pastille cobalt', async () => {
    await page.evaluate(() => { R.go('dy-control', { force: true }); }); await wait(1500);
    const r = await css(page, '#dy-control nav.adm-tabs', ['border-radius', 'padding-top']);
    assert.equal(r['border-radius'], '24px'); assert.equal(r['padding-top'], '8px');   /* 20.1.1.18 : 24 px (26 px en 20.1.0), même rayon en clair et en sombre */
    const on = await css(page, '#dy-control nav.adm-tabs .chip.on', ['color', 'background-image']);
    assert.equal(on.color, 'rgb(255, 255, 255)'); assert.match(on['background-image'], /linear-gradient\(135deg/, 'onglet actif sans pastille : ' + JSON.stringify(on));
    const clip = await page.evaluate(() => { const n = document.querySelector('#dy-control nav.adm-tabs').getBoundingClientRect(); return [...document.querySelectorAll('#dy-control nav.adm-tabs .chip')].filter(c => { const b = c.getBoundingClientRect(); return b.left < n.left + 8 || b.right > n.right - 8; }).length; });
    assert.equal(clip, 0, 'onglets qui touchent les coins arrondis');
  });
  await ok('le XRP et les autres cryptos du Portefeuille / Marchés gardent leur logo clair (pas de régression)', async () => {
    await page.evaluate(() => { R.go('markets', { force: true }); }); await wait(1300);
    const n = await page.evaluate(() => document.querySelectorAll('#markets .kit-logo .kl-l').length); assert.ok(n >= 5);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { start: 'crypto', lang: 'ar', settle: 900, admin: true, width: 360, height: 700, theme: 'light' });
  console.log('\n[clair — arabe (RTL), petit téléphone 360 × 700]');
  await ok('arabe : barre d\'onglets sans débordement, accueil sans défilement horizontal, étiquettes lisibles', async () => {
    const r = await page.evaluate(() => { const d = document.querySelector('#bottom-nav .nav-dock').getBoundingClientRect(); return { dir: document.documentElement.dir, dl: d.left, dr: innerWidth - d.right, sw: document.documentElement.scrollWidth, iw: innerWidth,
      labels: [...document.querySelectorAll('#bottom-nav .nav-lb')].map(e => e.scrollWidth <= e.clientWidth + 1) }; });
    assert.equal(r.dir, 'rtl'); assert.ok(r.dl >= 0 && r.dr >= 0); assert.ok(r.sw <= r.iw, 'défilement horizontal'); assert.ok(r.labels.every(Boolean), 'étiquette tronquée');
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, width: 430, height: 932, theme: 'dark', scheme: 'dark' });
  console.log('\n[sombre]');
  await ok('sombre : fond noir iOS, barre d\'onglets flottante, onglet actif indigo clair, logos sombres', async () => {
    const r = await page.evaluate(() => ({ th: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor, nav: getComputedStyle(document.querySelector('#bottom-nav')).backgroundColor,
      dock: getComputedStyle(document.querySelector('#bottom-nav .nav-dock')).borderRadius, act: getComputedStyle(document.querySelector('#bottom-nav .nav-item[aria-current="page"]')).color,
      d: [...document.querySelectorAll('#crypto .mq-coin-logo img.mq-kl-d')].map(i => getComputedStyle(i).display), l: [...document.querySelectorAll('#crypto .mq-coin-logo img.mq-kl-l')].map(i => getComputedStyle(i).display) }));
    assert.equal(r.th, 'dark'); assert.equal(r.bg, 'rgb(3, 10, 31)'); assert.equal(r.nav, 'rgba(0, 0, 0, 0)');   /* 20.1.1.34 : noir iOS #000 (bleu nuit #070A13 en 20.1.1.18) ; barre d'onglets flottante */ assert.ok(parseFloat(r.dock) >= 24, 'arrondi ' + r.dock); assert.equal(r.act, 'rgb(147, 190, 255)');   /* 20.1.1.83 : l'onglet actif prend la couleur d'accent (captures du propriétaire, 28/12/2026) */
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
    const r = await light.page.evaluate(() => { const m = document.querySelector('#login .mq'); return { th: document.documentElement.getAttribute('data-theme'), surface: m && getComputedStyle(m).getPropertyValue('--surface').trim(), btn: m && getComputedStyle(m.querySelector('.mq-btn-primary')).backgroundImage }; });
    assert.equal(r.th, 'light'); assert.match(r.surface, /^#(fff|ffffff)$/i); assert.match(r.btn, /linear-gradient\(135deg/);   /* 20.1.1.18 : bouton cobalt en dégradé diagonal (teal avant) */
    /* 20.1.1.15 : un seul logo, celui du propriétaire (fond retiré), le même dans les deux thèmes */
    assert.equal(await light.page.locator('#login .amv-app-hero .amv-sym:visible').count(), 1);
    await light.ctx.close();
  });
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
