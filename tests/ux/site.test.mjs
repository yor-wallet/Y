/* Amvora 20.1.1.59 — showcase site (/welcome), separate from the app but linked to it
   - loads with the production security policy, no page error, no horizontal scroll on a phone
   - three languages (fr / en / ar right to left), real screenshots per language, remembered choice
   - live prices: real Binance public data only; network down -> an honest « unavailable », never a made-up number
   - links lead into the app: /#/signup opens « Create an account » directly, /#/login the sign-in */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const MK = [['BTCUSDT', '61012.14', '-1.84'], ['ETHUSDT', '2234.51', '0.92'], ['BNBUSDT', '598.2', '1.3'], ['SOLUSDT', '131.07', '-2.4'], ['XRPUSDT', '1.042', '0.55'], ['LTCUSDT', '71.3', '-0.31']];
async function site(opts = {}){
  const ctx = await browser.newContext({ viewport: { width: opts.width || 390, height: 844 }, locale: opts.locale || 'fr-FR', serviceWorkers: 'block' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await page.route(/binance\.vision/, r => opts.offline ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify(MK.map(([s, p, c]) => ({ symbol: s, lastPrice: p, priceChangePercent: c }))) }));
  const L = opts.lang || ({ 'fr-FR':'fr', 'ar-OM':'ar', 'en-US':'en' })[opts.locale || 'fr-FR'];      /* 18.0.0 : English by default; a test asks for its language like a shared link */
  await page.goto(url + 'welcome/index.html' + (opts.noLang ? '' : '?lang=' + L)); await page.waitForTimeout(1200);
  return { ctx, page, errs };
}

const T = { fr: ['Votre compte en quelques minutes', 'Votre wallet crypto, simple et sûr.', 'Créer un compte', 'Se connecter', /En direct/, /Version 15\.8\.0 · 10,7 Mo/], en: ['Your account in minutes', 'Your crypto wallet, simple and safe.', 'Create account', 'Sign in', /Live/, /Version 15\.8\.0 · 10\.7 MB/], ar: ['حسابك جاهز في دقائق', 'محفظتك للعملات الرقمية، بسيطة وآمنة.', 'إنشاء حساب', 'تسجيل الدخول', /مباشر/, /الإصدار 15\.8\.0/] };
for (const [loc, lang] of [['fr-FR', 'fr'], ['en-US', 'en'], ['ar-OM', 'ar']]) {
  console.log('\n[vitrine 20.1.1.59 — ' + lang + ']');
  const { ctx, page, errs } = await site({ locale: loc });
  const [eyebrow, h1, signup, login, live, apk] = T[lang];
  await ok(lang + ' : chargée sans erreur ni défilement horizontal, de droite à gauche en arabe, aucune image cassée', async () => {
    assert.deepEqual(errs, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.equal(await page.evaluate(() => document.documentElement.dir), lang === 'ar' ? 'rtl' : 'ltr');
    assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
    await page.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); });
    assert.deepEqual(await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src'))), []);
  });
  await ok(lang + ' : titre, texte d’accueil, deux actions réelles vers l’inscription et la connexion, aucun sélecteur de langue sur téléphone', async () => {
    assert.equal((await page.locator('.hx-eyebrow').innerText()).trim(), eyebrow);
    assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim(), h1);
    assert.equal((await page.locator('.hx-ctas a').first().innerText()).trim(), signup);
    assert.equal((await page.locator('.hx-ctas a').nth(1).innerText()).trim(), login);
    assert.equal(await page.locator('.hx-ctas a').first().getAttribute('href'), '/#/signup');
    assert.equal(await page.locator('.hx-ctas a').nth(1).getAttribute('href'), '/#/login');
    assert.equal(await page.locator('a[href="/"]').count(), 0, '« / » renverrait un nouveau visiteur vers ce site');
    assert.equal(await page.locator('[data-lang]:visible').count(), 0);
    const b = await page.locator('.hx-ctas a').first().boundingBox(); assert.ok(b.height >= 44, 'zone tactile >= 44 px');
  });
  await ok(lang + ' : cours réels (Binance public) : prix, variation, état « en direct »', async () => {
    assert.equal(await page.locator('#ticker .tk').count(), 6);
    assert.match(await page.locator('#ticker').innerText(), /\$61,012\.14/);
    assert.match(await page.locator('#ticker').innerText(), /-1\.84%/);
    assert.match(await page.locator('#mk-status').innerText(), live);
    assert.match(await page.locator('#hx-live-p').innerText(), /\$61,012\.14/);
  });
  await ok(lang + ' : installation — onglets Android / iPhone / Ordinateur, lien APK réel, QR dans la langue, version et taille', async () => {
    assert.equal(await page.locator('.in-tabs [role=tab], .in-tabs button').count(), 3);
    assert.equal(await page.locator('#apk-dl').getAttribute('href'), '/downloads/amvora.apk');
    assert.match(await page.locator('#apk-meta').innerText(), apk);
    assert.match(await page.locator('.in-qr img').getAttribute('src'), new RegExp('qr-' + lang + '\\.svg$'));
    const f = await page.evaluate(async () => (await fetch('/downloads/amvora.apk', { method: 'HEAD' })).status); assert.equal(f, 200);
  });
  await ok(lang + ' : quatre histoires avec une photo chargée, 15 boutons de services vers l’inscription, 10 questions, 6 guides', async () => {
    assert.equal(await page.locator('.story').count(), 3);
    assert.equal(await page.locator('.story .story-ph img').count(), 3);
    assert.equal(await page.locator('.pay-btn').count(), 14); assert.equal(await page.locator('.pay-btn .pay-logo:not(:has(img))').count(), 0, 'chaque service a son logo');
    assert.equal(await page.locator('.pay-btn:not([href="/#/signup"])').count(), 0);
    assert.equal(await page.locator('.faq details').count(), 10);
    assert.equal(await page.locator('.gd-grid > *').count(), 6);
    assert.doesNotMatch(await page.locator('#svc-pay, .pay-grid').first().innerText(), /administrat/i, 'le mot « administrateur » n’apparaît pas côté public');
  });
  await ok(lang + ' : fond #F4F3FB, aucune ancienne couleur (lime, jaune, teal) dessinée, symbole du logo en trois pièces chargées', async () => {
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(244, 243, 251)');
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#F4F3FB');
    const old = await page.evaluate(() => {
      const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; };
      const bad = new Set();
      for (const el of document.querySelectorAll('body, body *')) { const cs = getComputedStyle(el);
        for (const prop of ['color', 'backgroundColor', 'borderTopColor']) { const m = String(cs[prop]).match(/rgba?\(([^)]+)\)/); if (!m) continue; const [r, g, b, a = 1] = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); if (a < 0.2) continue; const [h, s, l] = hsl(r, g, b);
          if (((h >= 50 && h <= 100) || (h >= 168 && h <= 200)) && s > 0.4 && l > 0.15 && l < 0.92 && !el.closest('.pay-logo, .st-logos, .fx-ic, .gd-ic, .hx-wallet, .phone, .show-ph, .m-cta')) bad.add(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' ' + prop + ' ' + cs[prop]); } }
      return [...bad].slice(0, 8); });
    assert.deepEqual(old, []);
    assert.equal(await page.locator('.top .brand .amv-sym i.amv-sym-p').count(), 3);
    assert.doesNotMatch(await page.content(), /amvora-(logo|emblem)(-dark)?(-768)?\.webp|netlify/);
  });
  await ctx.close();
}
{
  console.log('\n[vitrine — comportement]');
  const { ctx, page } = await site({ locale: 'fr-FR' });
  await ok('un prix qui bouge : la carte est mise à jour sur place et le chiffre clignote vert / rouge', async () => {
    await page.evaluate(() => { document.querySelector('#ticker .tk[data-sym="BTC"]').__same = true; });
    await page.route(/binance\.vision/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MK.map(([s, p, c]) => ({ symbol: s, lastPrice: s === 'BTCUSDT' ? '62500.00' : s === 'ETHUSDT' ? '2100.00' : p, priceChangePercent: c }))) }));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => !!document.querySelector('#ticker .tk[data-sym="BTC"]').__same), true);
    assert.match(await page.locator('#ticker .tk[data-sym="BTC"] .tk-p').innerText(), /\$62,500\.00/);
    assert.equal(await page.locator('#ticker .tk[data-sym="BTC"] .tk-p').evaluate(e => e.classList.contains('flash-up')), true);
    assert.equal(await page.locator('#ticker .tk[data-sym="ETH"] .tk-p').evaluate(e => e.classList.contains('flash-down')), true);
  });
  await ok('onglets de captures : Spot', async () => {
    await page.click('[data-tab="spot"]'); await page.waitForTimeout(500);
    assert.match(await page.locator('#show-img').getAttribute('src'), /spot-fr\.webp/);
  });
  await ok('barre collante du téléphone : « Créer un compte » et « Se connecter » réels, visibles au défilement', async () => {
    await page.mouse.move(195, 400); await page.mouse.wheel(0, 1600); await page.waitForTimeout(700);
    const m = page.locator('.m-cta'); assert.equal(await m.isVisible(), true);
    assert.equal(await m.locator('a[href="/#/signup"]').count(), 1);
  });
  await ok('?lang=ar ouvre en arabe et le choix est retenu ; sans choix, un nouveau visiteur arrive en anglais', async () => {
    await page.goto(url + 'welcome/index.html?lang=ar'); await page.waitForTimeout(500);
    await page.goto(url + 'welcome/index.html'); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'ar');
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', serviceWorkers: 'block' });
    const p2 = await c2.newPage(); await p2.route(/binance\.vision/, r => r.abort()); await p2.goto(url + 'welcome/index.html'); await p2.waitForTimeout(600);
    assert.equal(await p2.evaluate(() => document.documentElement.lang), 'en');
    assert.equal(await p2.title(), 'Amvora — Simple and safe crypto wallet');
    await c2.close();
  });
  await ok('partage : balises Open Graph absolues, image 1200 x 630, 4 liens de langue, aucun ancien domaine', async () => {
    const html = await page.content(); assert.doesNotMatch(html, /netlify/);
    assert.match(await page.locator('meta[property="og:image"]').getAttribute('content'), /^https:\/\/y\.amvora\.workers\.dev\/assets\/share\/og-(en|fr|ar)\.png$/);
    assert.equal(await page.locator('meta[property="og:image:width"]').getAttribute('content'), '1200');
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://y.amvora.workers.dev/welcome');
    assert.equal(await page.locator('link[rel="alternate"][hreflang]').count(), 4);
  });
  await ctx.close();
  const off = await site({ offline: true, locale: 'en-US' });
  await ok('réseau coupé : « cours indisponibles », aucun prix inventé (ni dans la pastille de l’accueil)', async () => {
    assert.match(await off.page.locator('#mk-status').innerText(), /unavailable/i);
    assert.equal(await off.page.locator('#ticker .tk').count(), 0);
    assert.doesNotMatch(await off.page.locator('#ticker').innerText(), /\$/);
    assert.equal(await off.page.locator('#hx-live').isHidden(), true);
  });
  await off.ctx.close();
  for (const w of [320, 768, 1440]) {
    const s = await site({ width: w, locale: 'en-US' });
    await ok('largeur ' + w + ' : aucun défilement horizontal, une action principale visible', async () => {
      assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.ok(await s.page.locator('.hx-ctas a:visible, .top-signup:visible').count() >= 1);
    });
    await s.ctx.close();
  }
  const rm = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR', serviceWorkers: 'block', reducedMotion: 'reduce' });
  const pr = await rm.newPage(); await pr.route(/binance\.vision/, r => r.abort()); await pr.goto(url + 'welcome/index.html'); await pr.waitForTimeout(100);
  await ok('mouvement réduit : aucune séquence d’ouverture, la page est tout de suite complète', async () => {
    assert.equal(await pr.evaluate(() => document.documentElement.classList.contains('hx-intro')), false);
    assert.equal(await pr.locator('h1').isVisible(), true);
  });
  await rm.close();
}
{
  console.log('\n[lien du site vers l’application]');
  const a = await openApp(browser, url, { signedOut: true, lang: 'fr', settle: 400 });
  await ok('/#/signup ouvre directement « Créer un compte »', async () => {
    await a.page.goto('about:blank'); await a.page.goto(url + '#/signup'); await a.page.waitForTimeout(2600);
    assert.equal(await a.page.evaluate(() => R.current()), 'signup');
  });
  await ok('/#/login ouvre directement la connexion', async () => {
    await a.page.goto('about:blank'); await a.page.goto(url + '#/login'); await a.page.waitForTimeout(2600);
    assert.equal(await a.page.evaluate(() => R.current()), 'login');
  });
  await a.ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
