/* DYT 14.6.0 — showcase site (/welcome), separate from the app but linked to it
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
{
  console.log('\n[site vitrine]');
  const { ctx, page, errs } = await site();
  await ok('chargé sans erreur, sans défilement horizontal sur téléphone', async () => {
    assert.deepEqual(errs, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.match((await page.locator('h1:visible').innerText()).replace(/\s+/g, ' '), /Ton wallet crypto, simple et sûr/);
  });
  await ok('cours réels : six actifs, prix et variation, état « En direct »', async () => {
    assert.equal(await page.locator('#ticker .tk').count(), 6);
    assert.match(await page.locator('#ticker').innerText(), /\$61,012\.14/);
    assert.match(await page.locator('#ticker').innerText(), /-1\.84%/);
    assert.match(await page.locator('#mk-status').innerText(), /En direct/);
  });
  await ok('liens vers l’application : créer un compte et se connecter', async () => {
    assert.ok(await page.locator('a[href="/#/signup"]').count() >= 2);
    assert.ok(await page.locator('a[href="/#/login"]').count() >= 3, 'se connecter : en-tête, accueil, pied de page, fin de page');
    assert.equal(await page.locator('a[href="/"]').count(), 0, '17.4.0: « / » renverrait un nouveau visiteur vers ce site');
    assert.equal(await page.locator('.hero-logo').count(), 0, 'pas de second grand logo avant le titre (le logo est dans l’en-tête)');
    assert.equal(await page.locator('canvas').count(), 0, 'aucun canevas : décor en SVG / CSS statiques');
    assert.equal(await page.locator('.hx-waves').count(), 0, '20.1.1.18 : plus de vagues lime (ancienne identité) ; le décor est le halo et l’orbite cobalt');
  });
  await ok('arabe : de droite à gauche, textes et captures en arabe ; choix retenu', async () => {
    /* 20.1.1.30 : le sélecteur de langue du mobile est retiré (demande du propriétaire) : la langue vient du lien ?lang= ou du système */
    assert.equal(await page.locator('[data-lang]:visible').count(), 0, 'plus de sélecteur de langue visible sur le mobile');
    await page.goto(url + 'welcome/index.html?lang=ar'); await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.match((await page.locator('h1:visible').innerText()).replace(/\s+/g, ' '), /محفظتك للعملات الرقمية، بسيطة وآمنة/);
    assert.match(await page.locator('img[data-shot="home"]').getAttribute('src'), /home-ar\.webp/);
    await page.goto(url + 'welcome/index.html');      /* the saved choice, without a ?lang= link */ await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'ar');
    await page.goto(url + 'welcome/index.html?lang=en'); await page.waitForTimeout(900);
    assert.match((await page.locator('h1:visible').innerText()).replace(/\s+/g, ' '), /Your crypto wallet, simple and safe/);
  });
  await ok('identité « Amvora 26 » (20.1.1.18 : bleu nuit et cobalt ; plus de lime, de jaune ni de teal d’avant) : aucune ancienne couleur dessinée par la feuille de style, fond #F2F5FB, marque « Arche », icône actuelle', async () => {
    const old = await page.evaluate(() => {
      const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, s, l]; };
      const bad = new Set();
      for (const el of document.querySelectorAll('body, body *')) {
        const cs = getComputedStyle(el);
        for (const prop of ['color', 'backgroundColor', 'borderTopColor', 'outlineColor']) {
          const m = String(cs[prop]).match(/rgba?\(([^)]+)\)/); if (!m) continue;
          const [r, g, b, a = 1] = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); if (a < 0.2) continue;
          const [h, s, l] = hsl(r, g, b);
          /* lime et jaune : teinte 50–100° ; teal d’avant : 168–200° (la menthe des gains, 150–165°, reste permise) */
          if (((h >= 50 && h <= 100) || (h >= 168 && h <= 200)) && s > 0.4 && l > 0.15 && l < 0.92) bad.add(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' ' + prop + ' ' + cs[prop]);
        }
        for (const prop of ['backgroundImage', 'boxShadow']) { if (/rgba?\((?:19[0-9]|2[0-2][0-9]),\s*2[3-5][0-9],\s*(?:[0-9]|[1-5][0-9])\b/.test(cs[prop])) bad.add(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' ' + prop); }
      }
      return [...bad].slice(0, 8);
    });
    assert.deepEqual(old, [], 'ancienne couleur restante : ' + old.join(' | '));
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(242, 245, 251)');
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#F2F5FB');
    /* 20.1.1.29 : le NOUVEAU logo (symbole en trois pièces + AMVORA) partout, plus aucune image de l’ancien logo ni de l’emblème « Solo Leveling » */
    const symOk = async (sel, label) => {
      const r = await page.evaluate(async (q) => {
        const el = document.querySelector(q); if (!el) return { err: 'absent' };
        const pieces = [...el.querySelectorAll('.amv-sym > i.amv-sym-p, i.amv-sym-p')].filter(i => el.contains(i));
        const urls = pieces.map(i => (getComputedStyle(i).maskImage || getComputedStyle(i).webkitMaskImage || '').replace(/^url\(["']?|["']?\)$/g, ''));
        const st = await Promise.all(urls.map(u => u && u !== 'none' ? fetch(u).then(async x => { const b = new Uint8Array(await x.arrayBuffer()); const t = String.fromCharCode(...b.slice(0, 4)) + String.fromCharCode(...b.slice(8, 12)); return x.status + ' ' + t; }) : 'aucun masque'));
        return { n: pieces.length, urls, st };
      }, sel);
      assert.equal(r.n, 3, label + ' : trois pièces du symbole');
      assert.ok(r.urls.every((u, i) => new RegExp('amvora-sym-(body|wl|wr)\\.webp$').test(u)), label + ' : masques ' + r.urls.join(' '));
      assert.ok(r.st.every(x => x === '200 RIFFWEBP'), label + ' : fichiers WebP chargés ' + r.st.join(' | '));
    };
    await symOk('.top .brand', 'en-tête');
    assert.equal((await page.locator('.top .brand .vt-name').textContent()).trim(), 'AMVORA');
    await symOk('.final-in', 'appel final');
    await symOk('.hx-art .hx-mascot', 'héros');
    await symOk('#mq-site .mq-art', 'téléphone');
    await symOk('footer', 'pied de page');
    assert.equal(await page.locator('.hx-art .hx-mascot .amv-sym').count(), 1, 'le symbole au premier plan du héros');
    const html0 = await page.content();
    assert.doesNotMatch(html0, /amvora-(logo|emblem)(-dark)?(-768)?\.webp|amvora-mail-logo/, 'aucune trace de l’ancien logo dans la page');
    assert.equal(await page.locator('.top .brand img, .final-in img, .hx-mascot img, .mq-art img').count(), 0, 'plus d’image de logo : le symbole est peint par masque');
    assert.equal(await page.locator('.hx-art .hx-wallet').count(), 1, 'un seul aperçu du wallet');
  });
  await ok('partage : balises Open Graph absolues sur le site en ligne, image 1200 x 630, aucun ancien domaine', async () => {
    const html = await page.content();
    assert.doesNotMatch(html, /netlify/);
    assert.match(await page.locator('meta[property="og:image"]').getAttribute('content'), /^https:\/\/y\.amvora\.workers\.dev\/assets\/share\/og-en\.png$/);
    assert.equal(await page.locator('meta[property="og:image:width"]').getAttribute('content'), '1200');
    assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image');
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://y.amvora.workers.dev/welcome');
    assert.equal(await page.locator('link[rel="alternate"][hreflang]').count(), 4);      /* fr, en, ar + x-default (anglais) */
  });
  await ok('un prix qui bouge : la carte reste (mise à jour sur place) et le chiffre clignote vert / rouge', async () => {
    await page.evaluate(() => { document.querySelector('#ticker .tk[data-sym="BTC"]').__same = true; });
    await page.route(/binance\.vision/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MK.map(([s, p, c]) => ({ symbol: s, lastPrice: s === 'BTCUSDT' ? '62500.00' : s === 'ETHUSDT' ? '2100.00' : p, priceChangePercent: c }))) }));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => !!document.querySelector('#ticker .tk[data-sym="BTC"]').__same), true, 'la carte BTC a été reconstruite');
    assert.match(await page.locator('#ticker .tk[data-sym="BTC"] .tk-p').innerText(), /\$62,500\.00/);
    assert.equal(await page.locator('#ticker .tk[data-sym="BTC"] .tk-p').evaluate(e => e.classList.contains('flash-up')), true);
    assert.equal(await page.locator('#ticker .tk[data-sym="ETH"] .tk-p').evaluate(e => e.classList.contains('flash-down')), true);
  });
  await ok('?lang=ar ouvre le site en arabe (lien partageable) et le choix est retenu', async () => {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', serviceWorkers: 'block' });
    const p2 = await c2.newPage(); await p2.route(/binance\.vision/, r => r.abort());
    await p2.goto(url + 'welcome/index.html?lang=ar'); await p2.waitForTimeout(500);
    assert.equal(await p2.evaluate(() => document.documentElement.dir), 'rtl');
    await p2.goto(url + 'welcome/index.html'); await p2.waitForTimeout(400);
    assert.equal(await p2.evaluate(() => document.documentElement.lang), 'ar');
    await c2.close();
  });
  await ok('onglets de captures : Spot', async () => {
    await page.click('[data-tab="spot"]'); await page.waitForTimeout(500);
    assert.match(await page.locator('#show-img').getAttribute('src'), /spot-en\.webp/);
  });
  await ctx.close();
  const off = await site({ offline: true, locale: 'en-US' });
  await ok('réseau coupé : « cours indisponibles », aucun prix inventé', async () => {
    assert.match(await off.page.locator('#mk-status').innerText(), /unavailable/i);
    assert.equal(await off.page.locator('#ticker .tk').count(), 0);
    assert.doesNotMatch(await off.page.locator('#ticker').innerText(), /\$/);
  });
  await off.ctx.close();
  const wide = await site({ width: 1366 });
  await ok('ordinateur : menu visible, pas de défilement horizontal', async () => {
    assert.equal(await wide.page.locator('.nav a').first().isVisible(), true);
    assert.equal(await wide.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  });
  await wide.ctx.close();
}
{
  console.log('\n[lien du site vers l’application]');
  const a = await openApp(browser, url, { signedOut: true, lang: 'fr', settle: 400 });
  await ok('/#/signup ouvre directement « Créer un compte » (pas la présentation)', async () => {
    await a.page.goto('about:blank'); await a.page.goto(url + '#/signup'); await a.page.waitForTimeout(2600);
    assert.equal(await a.page.evaluate(() => R.current()), 'signup');
  });
  await ok('/#/login ouvre directement la connexion', async () => {
    await a.page.goto('about:blank'); await a.page.goto(url + '#/login'); await a.page.waitForTimeout(2600);
    assert.equal(await a.page.evaluate(() => R.current()), 'login');
  });
  await a.ctx.close();
}
{
  console.log('\n[site vitrine — prestations (16.1.0)]');
  const PAYCAP = { fr: ['Facture', 'Facture', 'Facture', 'Mobile money', 'Mobile money', 'Carte cadeau', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money'], en: ['Bill', 'Bill', 'Bill', 'Mobile money', 'Mobile money', 'Gift card', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money', 'Mobile money'], ar: ['فاتورة', 'فاتورة', 'فاتورة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'بطاقة هدية', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة', 'المحفظة المتنقلة'] };
  for (const [loc, lang, titre, bouton] of [['fr-FR', 'fr', /Toutes les prestations/, /Créer un compte pour les utiliser/], ['en-US', 'en', /Everything Amvora offers/, /Create account to use them/], ['ar-OM', 'ar', /كل ما يقدّمه/, /أنشئ حسابي/]]){
    const { ctx, page, errs } = await site({ locale: loc });
    await ok(lang + ' : catalogue de 8 prestations, index, guide en 3 étapes chacune, sans erreur ni défilement horizontal', async () => {
      assert.deepEqual(errs, []);
      assert.match(await page.locator('#sv-t').innerText(), titre);
      assert.equal(await page.locator('.svc').count(), 8);
      assert.equal(await page.locator('.svc-index a').count(), 8);
      assert.equal(await page.locator('.svc-steps li').count(), 24);
      assert.match(await page.locator('.services .ctas a').innerText(), bouton);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('.svc [data-i]')].filter(e => !e.textContent.trim()).length), 0);
    });
    await ok(lang + ' : six boutons à logos (Ooredoo, Omantel, Awasr, Orange Money, Wave, Likecard) → inscription ; logos officiels chargés et contenus ; Likecard en pastille au nom', async () => {
      await page.locator('#svc-pay').scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
      const b = await page.$$eval('.pay-btn', a => a.map(x => { const im = x.querySelector('img'), p = x.querySelector('.pay-logo').getBoundingClientRect(), r = im ? im.getBoundingClientRect() : null;
        return { id: x.getAttribute('data-pay'), href: x.getAttribute('href'), src: im ? im.getAttribute('src') : null, loaded: im ? im.complete && im.naturalWidth > 0 : null, inside: r ? r.left >= p.left - .5 && r.right <= p.right + .5 && r.top >= p.top - .5 && r.bottom <= p.bottom + .5 : null,
          nm: !!x.querySelector('.pay-nm'), name: x.querySelector(':scope > b').textContent.trim(), cap: x.querySelector('small').textContent.trim() }; }));
      assert.deepEqual(b.map(x => x.id), ['OOREDOO', 'OMANTEL', 'AWASR', 'ORANGE_MONEY', 'WAVE', 'LIKECARD', 'OPAY', 'PALMPAY', 'PAGA', 'MONIEPOINT', 'KUDA', 'MTN_MOMO', 'AIRTEL_MONEY', 'ZELLE', 'MONEYGRAM']);
      assert.deepEqual(b.map(x => x.name), ['Ooredoo', 'Omantel', 'Awasr', 'Orange Money', 'Wave', 'Likecard', 'OPay', 'PalmPay', 'Paga', 'Moniepoint', 'Kuda', 'MTN MoMo', 'Airtel Money', 'Zelle', 'MoneyGram']);
      assert.deepEqual(b.map(x => x.cap), PAYCAP[lang]);
      b.forEach(x => assert.equal(x.href, '/#/signup', x.id + ' : lien réel vers l’inscription'));
      assert.deepEqual(b.slice(0, 5).map(x => x.src), ['/assets/logos/om-ooredoo.svg', '/assets/logos/om-omantel.svg', '/assets/logos/om-awasr.png', '/assets/logos/wiki/ci-orange.png', '/assets/logos/ci-wave.png']);
      b.slice(0, 5).forEach(x => { assert.equal(x.loaded, true, x.id + ' : logo chargé'); assert.equal(x.inside, true, x.id + ' : logo dans sa plaque'); });
      assert.equal(b[5].src, null); assert.equal(b[5].nm, true);
      [6, 7, 8, 9, 10, 11].forEach(i => { assert.equal(b[i].src, null, b[i].id); assert.equal(b[i].nm, true, b[i].id); });
      assert.deepEqual(b.slice(12).map(x => x.src), ['/assets/logos/ng-airtel.svg', '/assets/logos/us-zelle.png', '/assets/logos/mg-moneygram.png']);
      b.slice(12).forEach(x => { assert.equal(x.loaded, true, x.id + ' : logo chargé'); assert.equal(x.inside, true, x.id + ' : logo dans sa plaque'); });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.doesNotMatch(await page.locator('#svc-pay').innerText(), /administrat/i, 'le mot « administrateur » n’apparaît pas côté public');
    });
    await ok(lang + ' : logos matriciels des six boutons : au moins 2 pixels par point réellement dessiné (zone de contenu, object-fit: contain)', async () => {
      /* les <img> des plaques n'ont plus d'attribut width (la taille vient de la feuille de style) : crisp.test.mjs ne les voit donc plus, on les mesure ici */
      const m = await page.$$eval('.pay-logo img', a => a.map(im => {
        const r = im.getBoundingClientRect(), cs = getComputedStyle(im), nw = im.naturalWidth, nh = im.naturalHeight;
        const cw = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ch = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        const drawn = nw && nh ? nw * Math.min(cw / nw, ch / nh) : 0;
        return { src: im.getAttribute('src'), svg: /\.svg(\?|$)/.test(im.getAttribute('src')), nw, drawn: +drawn.toFixed(1), fit: cs.objectFit };
      }));
      assert.equal(m.length, 8); m.forEach(x => assert.equal(x.fit, 'contain', x.src));
      for (const x of m.filter(x => !x.svg)) assert.ok(x.nw >= 2 * x.drawn, x.src + ' : ' + x.nw + ' px pour ' + x.drawn + ' points dessinés');
      assert.equal(m.filter(x => !x.svg).length, 5);
    });
    await ok(lang + ' : FAQ de 10 questions, assistance par e-mail réel, chaque lien d’index mène à une prestation', async () => {
      assert.equal(await page.locator('#faq details').count(), 10);
      assert.equal(await page.locator('#support a[href^="mailto:yordigitalefinance@gmail.com"]').count(), 1);
      for (const h of await page.locator('.svc-index a').evaluateAll(a => a.map(x => x.getAttribute('href')))) assert.equal(await page.locator(h).count(), 1, h);
    });
    await ctx.close();
  }
}
{
  console.log('\n[accueil DYT — cahier des charges : deux actions, mascotte, vagues, ouverture courte]');
  const T3 = { fr: ['Ton compte en quelques minutes', 'Ton wallet crypto, simple et sûr.', 'Dépose, échange et suis tes cryptos au même endroit. Chaque opération est vérifiée avant d’être créditée.', 'Créer un compte', 'Se connecter', 'Découvrir les services', 'Aperçu · Données d’exemple'],
    en: ['Your account in minutes', 'Your crypto wallet, simple and safe.', 'Deposit, swap and track your crypto in one place. Every operation is checked before it is credited.', 'Create account', 'Sign in', 'Explore services', 'Preview · Sample data'],
    ar: ['حسابك جاهز في دقائق', 'محفظتك للعملات الرقمية، بسيطة وآمنة.', 'أودِع عملاتك الرقمية وبادِلها وتابِعها في مكان واحد. نتحقّق من كل عملية قبل إضافتها إلى رصيدك.', 'إنشاء حساب', 'تسجيل الدخول', 'استكشاف الخدمات', 'معاينة · بيانات تجريبية'] };
  for (const [loc, lang] of [['fr-FR', 'fr'], ['en-US', 'en'], ['ar-OM', 'ar']]) {
    const { ctx, page, errs } = await site({ locale: loc, width: 390 });
    await page.goto(url + 'welcome/index.html?intro=0&lang=' + lang); await page.waitForTimeout(700);
    await ok(lang + ' : téléphone (19.1.0, maquette 01) — textes, deux actions visibles sans défiler à 390 × 844, liens /#/signup et /#/login, boutons collants', async () => {
      const [eyebrow, h1, lead, signup, login] = T3[lang];
      const M = '#mq-site .mq-site ';
      assert.equal((await page.locator(M + '.mq-eyebrow').textContent()).trim(), eyebrow);
      assert.equal((await page.locator(M + '.mq-h1').innerText()).replace(/\s+/g, ' ').trim(), h1);
      assert.equal((await page.locator(M + '.mq-lead').innerText()).trim(), lead);
      assert.equal((await page.locator('#mq-cta .mq-btn-primary').innerText()).trim(), signup);
      assert.equal((await page.locator('#mq-cta .mq-btn-ghost').innerText()).trim(), login);
      assert.equal(await page.locator('#mq-cta a[href="/#/signup"]').count(), 1); assert.equal(await page.locator('#mq-cta a[href="/#/login"]').count(), 1);
      assert.equal(await page.locator('#mq-site .mq-btn-primary:visible').count(), 1, 'un seul bouton plein chartreuse à l’écran');
      for (const sel of ['#mq-cta .mq-btn-primary', '#mq-cta .mq-btn-ghost']) { const b = await page.locator(sel).boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= 844, sel + ' visible sans défiler'); assert.ok(b.height >= 44, 'zone tactile >= 44 px'); }
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('body > .top')).display), 'none', 'en-tête d’ordinateur caché sur téléphone');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'pas de défilement horizontal');
      await page.mouse.move(195, 400); await page.mouse.wheel(0, 1400); await page.waitForTimeout(600);
      const fb = await page.locator('#mq-cta-fix .mq-btn-primary').boundingBox();
      assert.ok(fb && fb.y >= 0 && fb.y < 80, 'boutons collants en haut au défilement : ' + JSON.stringify(fb));
      await page.mouse.wheel(0, -4000); await page.waitForTimeout(600);
      assert.equal(await page.locator('#mq-cta-fix').isHidden(), true, 'en haut de page, la copie fixe disparaît');
    });
    await ok(lang + ' : ordinateur — textes du cahier dans l’accueil, « Découvrir les services », aperçu', async () => {
      const [eyebrow, h1, lead, signup, login, more, sample] = T3[lang];
      await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(300);
      assert.equal((await page.locator('.hx-copy .eyebrow').textContent()).trim(), eyebrow);
      assert.equal((await page.locator('.hero h1').innerText()).replace(/\s+/g, ' ').trim(), h1);
      assert.equal((await page.locator('.hx-copy .lead').innerText()).trim(), lead);
      assert.equal((await page.locator('.hx-copy .btn-primary').innerText()).trim(), signup);
      assert.equal((await page.locator('.hx-copy .btn-ghost').innerText()).trim(), login);
      assert.equal((await page.locator('.hx-more').innerText()).trim(), more);
      assert.equal((await page.locator('.hx-wallet figcaption').innerText()).trim(), sample);
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('mq-site')).display), 'none', 'la maquette téléphone est cachée sur ordinateur');
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
    });
    await ok(lang + ' : mascotte jamais retournée en miroir, vagues et halo décoratifs, lang / dir corrects', async () => {
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.hx-mascot .amv-sym')).transform), 'none');
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#mq-site .mq-art .amv-sym')).transform), 'none');
      assert.equal(await page.evaluate(() => document.documentElement.dir), lang === 'ar' ? 'rtl' : 'ltr');
      assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
      assert.equal(await page.locator('.hx-halo[aria-hidden="true"], .hx-orbit[aria-hidden="true"]').count(), 2);
    });
    await ctx.close();
  }
  for (const w of [320, 768, 1440]) {
    const { ctx, page } = await site({ width: w });
    await page.goto(url + 'welcome/index.html?intro=0'); await page.waitForTimeout(500);
    await ok('largeur ' + w + ' : aucun défilement horizontal, deux actions présentes', async () => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.ok(await page.locator('.hx-copy .btn:visible, .top-cta .btn:visible, #mq-cta .mq-btn:visible').count() >= 2);
    });
    await ctx.close();
  }
  { // ouverture courte (ordinateur : sur téléphone, la maquette 01 remplace l’accueil et il n’y a pas d’intro) : une fois par session, non bloquante, « Passer l’intro », focus rendu, mouvement réduit = état final
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR', serviceWorkers: 'block' });
    const page = await ctx.newPage(); await page.route(/binance\.vision/, r => r.abort());
    await page.goto(url + 'welcome/index.html'); await page.waitForTimeout(80);
    await ok('première visite : séquence active, boutons et titre déjà utilisables, « Passer l’intro » disponible', async () => {
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('hx-intro')), true);
      assert.equal(await page.locator('.hx-skip').isVisible(), true);
      assert.equal(await page.locator('.hx-copy .btn-primary').isVisible(), true);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.hero h1')).opacity), '1', 'le titre n’est jamais en fondu');
    });
    await ok('« Passer l’intro » finalise tout de suite et replace le focus sur le bouton principal', async () => {
      await page.locator('.hx-skip').focus(); await page.locator('.hx-skip').click();
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('hx-intro')), false);
      assert.equal(await page.locator('.hx-skip').isHidden(), true);
      assert.equal(await page.evaluate(() => document.activeElement.className.includes('btn-primary')), true);
    });
    await page.reload(); await page.waitForTimeout(80);
    await ok('retour / rechargement dans la session : pas de nouvelle intro', async () => {
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('hx-intro')), false);
    });
    await ctx.close();
    const rm = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR', serviceWorkers: 'block', reducedMotion: 'reduce' });
    const pr = await rm.newPage(); await pr.route(/binance\.vision/, r => r.abort()); await pr.goto(url + 'welcome/index.html'); await pr.waitForTimeout(80);
    await ok('mouvement réduit : visuel final tout de suite, aucune intro, halo et orbite visibles', async () => {
      assert.equal(await pr.evaluate(() => document.documentElement.classList.contains('hx-intro')), false);
      assert.equal(await pr.evaluate(() => getComputedStyle(document.querySelector('.hx-orbit')).opacity), '1');   /* 20.1.1.18 : l’orbite cobalt remplace les vagues */
      assert.equal(await pr.evaluate(() => getComputedStyle(document.querySelector('.hx-art .hx-wallet')).opacity), '1');
      assert.equal(await pr.locator('.hx-skip').isHidden(), true);
    });
    await rm.close();
    const fb = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR', serviceWorkers: 'block' });
    const pf = await fb.newPage(); await pf.route(/binance\.vision/, r => r.abort()); await pf.route(/\.(webp|png|jpe?g)(\?|$)/, r => r.abort());
    await pf.goto(url + 'welcome/index.html?intro=0'); await pf.waitForTimeout(500);
    await ok('images bloquées : titre, boutons et fond uni restent cohérents (plus de vagues)', async () => {
      assert.equal(await pf.locator('.hero h1').isVisible(), true);
      assert.equal(await pf.locator('.hx-copy .btn-primary').isVisible(), true);
      assert.equal(await pf.evaluate(() => getComputedStyle(document.querySelector('.hero')).backgroundColor), 'rgba(0, 0, 0, 0)');
      assert.equal(await pf.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(242, 245, 251)');   /* 20.1.1.18 : fond uni, halos en CSS (pas d’image) */
      assert.equal(await pf.locator('.hx-waves').count(), 0, 'plus de vagues lime (ancienne identité)');
    });
    await fb.close();
    const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', serviceWorkers: 'block' });
    const pp = await ph.newPage(); await pp.route(/binance\.vision/, r => r.abort()); await pp.goto(url + 'welcome/index.html'); await pp.waitForTimeout(80);
    await ok('téléphone : pas d’intro, la maquette 01 est là dès le premier affichage', async () => {
      assert.equal(await pp.evaluate(() => document.documentElement.classList.contains('hx-intro')), false);
      assert.equal(await pp.locator('#mq-cta .mq-btn-primary').isVisible(), true);
    });
    await ph.close();
  }
}
{
  console.log('\n[18.0.0 — langue par défaut]');
  const { ctx, page } = await site({ locale: 'fr-FR', noLang: true });
  await ok('nouveau visiteur (navigateur en français, aucun choix enregistré) : le site s’ouvre en anglais', async () => {
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
    assert.match((await page.locator('h1:visible').innerText()).replace(/\s+/g, ' '), /Your crypto wallet, simple and safe/);
    assert.equal(await page.title(), 'Amvora — Simple and safe crypto wallet');
  });
  await ok('le choix du visiteur est retenu : FR puis rechargement = français, titre avec sa partie en couleur', async () => {
    await page.goto(url + 'welcome/index.html?lang=fr'); await page.waitForTimeout(600); await page.reload(); await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'fr');
    assert.equal(await page.locator('h1:visible em').innerText(), 'simple et sûr.');
  });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
