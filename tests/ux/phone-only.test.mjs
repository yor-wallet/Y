/* 20.1.1.101 — « interdiction aux autres machines de se connecter si ce n'est pas un smartphone » (propriétaire, 30/12/2026 ; pour Amvora).
   Un compte s'ouvre sur un téléphone, nulle part ailleurs : application, site, Tartaros. Sur une autre machine les pages publiques restent lisibles, une page de compte
   montre un code à scanner qui ouvre la même page sur le téléphone, et une session restée ouverte est fermée, au serveur aussi. ONLY=<mot> : un seul essai. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { serve, launch, openApp } from './harness.mjs';
import * as site from './exchange-bench.mjs';
import { openTartaros } from './tartaros-fake.mjs';
import { MACHINE, UA } from './device.mjs';
const { srv, url } = await serve(), web = await site.serve(), browser = await launch(), ONLY = process.env.ONLY || '';
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
let failed = 0; const queue = [], ok = (n, f) => { if (!ONLY || n.includes(ONLY)) queue.push([n, f]); }, WAIT = 9000;
/* chaque page ouverte par un essai attend au plus WAIT */
const quick = s => { s.page.setDefaultTimeout(WAIT); s.page.setDefaultNavigationTimeout(WAIT); return s; };
/* le code dessiné à l'écran contient exactement cette adresse */
const QR = (() => { const c = vm.createContext({}); vm.runInContext(read('js/crypto/qr-encoder.js') + ';this.svg = t => OMXQR.svg(t);', c); return t => /<path d="([^"]+)"/.exec(c.svg(t))[1]; })();
const shown = p => p.locator('#view .acard .qr svg path').getAttribute('d');
const pc = async (to, o) => quick(await site.openSite(browser, web.url, '/exchange/' + to, { lang: 'fr', wait: 0, machine: MACHINE.pc, ...o }));
const card = async (p, h1) => { await p.waitForSelector('#view .acard .qr svg'); assert.equal((await p.innerText('#view .acard h1')).trim(), h1); assert.equal(await p.locator('#view input, #view form').count(), 0, 'aucun champ à remplir'); };
const at = p => p.evaluate(() => location.pathname + location.search + location.hash);
const MARK = 'amvora-phone';

/* ---------- la règle ---------- */
ok('la règle : un téléphone oui, tout le reste non', async () => {
  const src = read('js/core/phone.js'), says = (ua, w, h, o = {}) => vm.runInNewContext(src + ';AmvPhone', { navigator: { userAgent: ua, maxTouchPoints: o.touch || 0, platform: o.platform || '', userAgentData: o.mobile == null ? undefined : { mobile: o.mobile } }, window: { screen: { width: w, height: h } } });
  const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', YES = [
    ['iPhone, Safari', UA.iphone, 393, 852, { touch: 5, platform: 'iPhone' }], ['iPhone, icône installée', UA.iphone.replace(' Version/18.7.9', '').replace(' Safari/604.1', ''), 402, 874, { touch: 5, platform: 'iPhone' }],
    ['iPhone, Chrome', UA.iphone.replace('Version/18.7.9', 'CriOS/143.0.0.0'), 430, 932, { touch: 5, platform: 'iPhone' }], ['iPhone, version pour ordinateur', UA.mac, 393, 852, { touch: 5, platform: 'MacIntel' }],
    ['iPhone, version pour ordinateur, couché', UA.mac, 852, 393, { touch: 5, platform: 'MacIntel' }], ['Android, Chrome', UA.android, 412, 915, { touch: 5, mobile: true, platform: 'Linux armv81' }],
    ['Android, page dans une application', UA.android.replace('K)', 'Pixel 8; wv)'), 412, 915, { touch: 5, platform: 'Linux armv81' }], ['Android, Firefox', 'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', 412, 915, { touch: 5, platform: 'Linux aarch64' }],
    ['Android, version pour ordinateur', LINUX, 412, 915, { touch: 5, mobile: false, platform: 'Linux armv81' }], ['téléphone pliant', UA.android, 748, 720, { touch: 5, mobile: true, platform: 'Linux armv81' }]
  ], NO = [
    ['Windows', UA.pc, 1920, 1080, { mobile: false, platform: 'Win32' }], ['Windows, écran tactile', UA.pc, 1368, 912, { touch: 10, mobile: false, platform: 'Win32' }], ['Windows, petite fenêtre tactile', UA.pc, 480, 800, { touch: 10, mobile: false, platform: 'Win32' }],
    ['Mac', UA.mac, 1512, 982, { platform: 'MacIntel' }], ['Linux', LINUX, 1920, 1080, { mobile: false, platform: 'Linux x86_64' }], ['Linux, petit écran sans toucher', LINUX, 480, 320, { mobile: false, platform: 'Linux armv7l' }],
    ['Chromebook tactile', 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 1366, 768, { touch: 10, mobile: false, platform: 'Linux x86_64' }],
    ['iPad', UA.mac, 820, 1180, { touch: 5, platform: 'MacIntel' }], ['iPad mini', UA.mac, 744, 1133, { touch: 5, platform: 'MacIntel' }], ['iPad, version mobile', UA.iphone.replace('iPhone; CPU iPhone OS', 'iPad; CPU OS'), 820, 1180, { touch: 5, platform: 'iPad' }],
    ['tablette Android', UA.android.replace(' Mobile', ''), 800, 1280, { touch: 5, mobile: false, platform: 'Linux armv81' }], ['tablette Android, Firefox', 'Mozilla/5.0 (Android 15; Tablet; rv:146.0) Gecko/146.0 Firefox/146.0', 800, 1280, { touch: 5, platform: 'Linux aarch64' }],
    ['télévision', 'Mozilla/5.0 (Linux; Android 12; BRAVIA 4K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 960, 540, { platform: 'Linux armv7l' }], ['robot', '', 0, 0, {}]
  ];
  for (const [n, ua, w, h, o] of YES){ const r = says(ua, w, h, o); assert.equal(r.ok, true, n + ' doit entrer'); assert.ok(r.headers['X-Client-Info'].split(' ').includes(MARK), n + ' : la marque attendue par le serveur'); }
  for (const [n, ua, w, h, o] of NO){ const r = says(ua, w, h, o); assert.equal(r.ok, false, n + ' ne doit pas entrer'); assert.ok(!r.headers['X-Client-Info'].includes(MARK), n + ' : sans la marque'); }
});
ok('le serveur attend la même marque que les pages', async () => { const f = fs.readdirSync(new URL('../../supabase/migrations/', import.meta.url)).filter(x => /_phone_only\.sql$/.test(x)); assert.equal(f.length, 1); assert.ok(read('supabase/migrations/' + f[0]).includes(MARK)); });

/* ---------- l'application ---------- */
const go = async (p, to) => { await p.goto('about:blank'); await p.goto(url + to).catch(e => { if (!/interrupted|aborted/i.test(e.message)) throw e; }); };
const app = async (o = {}) => quick(await openApp(browser, url, { lang: 'fr', signedOut: true, settle: 0, ...o })), desk = () => app({ machine: MACHINE.pc, firstRun: true });
ok('application, ordinateur : aucun écran, aucun appel au serveur, la page de connexion du site à la place', async () => {
  const c = await desk(), q = c.page;
  await go(q, '#/login'); await q.waitForURL(/\/exchange\/login\//); await card(q, 'Connectez-vous depuis votre téléphone'); assert.equal(await shown(q), QR(url + '#/login'));
  await q.goto('about:blank'); await q.route(/\/exchange\/login\//, r => r.fulfill({ status: 204 }));      /* réponse vide : le navigateur reste sur la page de départ */
  await q.goto(url + '#/login').catch(() => {}); await q.waitForTimeout(900);
  assert.deepEqual(await q.evaluate(() => [location.pathname, [...document.querySelectorAll('*')].filter(e => getComputedStyle(e).visibility !== 'hidden').length, typeof sb === 'undefined' ? null : sb]), ['/', 0, null]); await c.ctx.close();
});
ok('application, ordinateur : le code ouvre sur le téléphone l’écran demandé ; un lien reçu par e-mail n’ouvre rien et perd ses jetons', async () => {
  const c = await desk(), p = c.page, out = []; await p.route(/\/auth\/v1\/logout/, r => { out.push(r.request().headers().authorization); r.fulfill({ status: 204 }); });
  await go(p, '#/receipt/FRD-TX100003'); await p.waitForURL(/\/exchange\/login\//); await card(p, 'Connectez-vous depuis votre téléphone'); assert.equal(await shown(p), QR(url + '#/receipt/FRD-TX100003'));
  await go(p, '#access_token=JETON-LIEN&refresh_token=r&type=recovery'); await p.waitForURL(/\/exchange\/reset\//); await card(p, 'Changez votre mot de passe depuis votre téléphone'); assert.equal(await at(p), '/exchange/reset/'); assert.deepEqual(out, ['Bearer JETON-LIEN']); await c.ctx.close();
});
ok('application, ordinateur : une inscription mène à la carte de l’inscription', async () => { const c = await desk(), p = c.page; await go(p, '#/signup'); await p.waitForURL(/\/exchange\/register\/$/); await card(p, 'Ouvrez votre compte depuis votre téléphone'); assert.equal(await shown(p), QR(url + 'exchange/register/')); await c.ctx.close(); });
ok('application installée sur un ordinateur : pareil', async () => {
  const c = await desk(), p = c.page; await p.addInitScript(() => { const m = window.matchMedia; window.matchMedia = q => /standalone/.test(q) ? { matches: true, addEventListener(){}, addListener(){} } : m.call(window, q); });
  await go(p, ''); await p.waitForURL(/\/exchange\/login\//); await card(p, 'Connectez-vous depuis votre téléphone'); await c.ctx.close();
});
for (const [n, m] of [['iPhone', MACHINE.iphone], ['iPhone, version pour ordinateur', MACHINE.wide]]) ok('application, ' + n + ' : elle s’ouvre et chaque demande porte la marque', async () => {
  const s = await app({ machine: m }), p = s.page; await p.waitForFunction(() => typeof R !== 'undefined' && R.current() === 'login'); assert.equal(await p.evaluate(() => location.pathname), '/');
  assert.ok((await p.evaluate(() => window.__opts.global.headers['X-Client-Info'])).split(' ').includes(MARK)); await s.ctx.close();
});

/* ---------- le site ---------- */
ok('site, ordinateur : connexion, inscription et mot de passe montrent le code, dans les trois langues', async () => {
  const T = { fr: ['Connectez-vous depuis votre téléphone', 'Ouvrez votre compte depuis votre téléphone', 'Changez votre mot de passe depuis votre téléphone'], en: ['Log in from your phone', 'Open your account from your phone', 'Change your password from your phone'], ar: ['سجّل الدخول من هاتفك', 'افتح حسابك من هاتفك', 'غيّر كلمة المرور من هاتفك'] };
  for (const lang of ['fr', 'en', 'ar']) for (const [i, to] of ['login/', 'register/', 'reset/'].entries()){ const s = await pc(to, { lang }); await card(s.page, T[lang][i]); assert.equal(await shown(s.page), QR(web.url + '/exchange/' + to)); assert.deepEqual(s.errors, []); await s.close(); }
});
ok('site, ordinateur : une page de compte mène au code, qui y ramène sur le téléphone', async () => {
  const s = await pc('my/withdraw/?coin=BTC'), p = s.page; await p.waitForURL(/\/login\//); await card(p, 'Connectez-vous depuis votre téléphone'); assert.equal(await shown(p), QR(web.url + '/exchange/login/?next=' + encodeURIComponent('/exchange/my/withdraw/?coin=BTC')));
  await p.click('#view .alk a >> nth=0'); await p.waitForURL(/\/exchange\/markets\/$/); await p.click('#hd a[href*="/login/"]'); await card(p, 'Connectez-vous depuis votre téléphone'); assert.deepEqual(s.errors, []); await s.close();
});
ok('site, ordinateur : la session restée ouverte est fermée, sur la machine et au serveur', async () => {
  const c = await browser.newContext(MACHINE.pc.ctx), { page: p } = quick({ page: await c.newPage() }), out = []; await p.route(/^https:/, r => { if (/\/auth\/v1\/logout/.test(r.request().url())) out.push([new URL(r.request().url()).search, r.request().headers().authorization]); r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); });
  await p.goto(web.url + '/exchange/fees/'); await p.evaluate(async () => { localStorage.setItem('sb-gebjmguoauvutiqvoswl-auth-token', '{"access_token":"JETON-APP"}'); localStorage.setItem('yor_onboarded', '1'); sessionStorage.setItem('amvora-exchange', '{"access_token":"JETON-SITE"}'); sessionStorage.setItem('amvora-explorer', '{"access_token":"JETON-TARTAROS"}'); await navigator.serviceWorker.register('/sw.js'); });
  await p.goto(web.url + '/exchange/my/dashboard/'); await p.waitForURL(/\/login\//); await p.waitForSelector('#view .acard .qr svg');
  assert.deepEqual(await p.evaluate(() => [Object.keys(localStorage).filter(k => /auth-token|amvora-exchange/.test(k)), Object.keys(sessionStorage).filter(k => /amvora-e/.test(k)), localStorage.getItem('yor_onboarded')]), [[], [], '1'], 'les sessions partent, rien d’autre');
  assert.deepEqual(out.map(x => x[1]).sort(), ['Bearer JETON-APP', 'Bearer JETON-SITE', 'Bearer JETON-TARTAROS']); assert.ok(out.every(x => x[0] === '?scope=local'), 'le téléphone reste connecté');
  await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).length === 0); await c.close();
});
ok('site, ordinateur : un lien de confirmation confirme l’adresse sans ouvrir le compte ; un lien expiré le dit', async () => {
  const s = await pc('login/#access_token=JETON-LIEN&refresh_token=r&type=signup', { wait: 200 }), p = s.page; await card(p, 'Connectez-vous depuis votre téléphone'); assert.match(await p.innerText('#view .acard'), /Votre adresse e-mail est confirmée\./); assert.equal(await at(p), '/exchange/login/'); assert.equal(await shown(p), QR(web.url + '/exchange/login/')); await s.close();
  const e = await pc('login/#error=access_denied&error_code=otp_expired'); await card(e.page, 'Connectez-vous depuis votre téléphone'); assert.match(await e.page.innerText('#view .acard'), /Ce lien a expiré/); assert.ok(!/confirmée/.test(await e.page.innerText('#view .acard'))); await e.close();
});
ok('site, ordinateur : cours, Spot et aide restent ouverts', async () => { for (const to of ['', 'markets/', 'trade/BTC_USDT/', 'support/']){ const s = await pc(to); await s.page.waitForSelector('#view h1'); assert.equal(await s.page.locator('#view .acard').count(), 0, to); assert.equal(await at(s.page), '/exchange/' + to); await s.close(); } });
ok('site, ordinateur : l’accueil ne demande pas d’adresse e-mail, il mène à la carte de l’inscription', async () => { const s = await pc(''), p = s.page; await p.waitForSelector('.hero h1'); assert.equal(await p.locator('.hero input').count(), 0); await p.click('.hero .hform.me-n a'); await p.waitForURL(/\/register\/$/); await card(p, 'Ouvrez votre compte depuis votre téléphone'); await s.close(); });
ok('site : l’accueil montre l’application sur un téléphone, un écran par onglet', async () => {
  const s = await pc(''), p = s.page, seen = []; await p.waitForSelector('.shots'); await p.locator('.onth').scrollIntoViewIfNeeded(); const n = await p.locator('button[data-sh]').count(); assert.equal(n, 4);
  for (let i = 0; i < n; i++){ await p.locator('button[data-sh]').nth(i).click(); await p.waitForFunction(() => { const l = [...document.querySelectorAll('.shots>.on img')]; return l.length === 1 && l[0].complete && l[0].naturalWidth > 300; }); seen.push(await p.locator('.shots>.on img').evaluate(e => [e.naturalHeight > e.naturalWidth * 1.8, e.getAttribute('src')])); }
  assert.ok(seen.every(x => x[0]), 'des écrans de téléphone'); assert.equal(new Set(seen.map(x => x[1])).size, 4); await s.close();
});
/* tout ce qui parle d'un ordinateur : ces phrases-là, et aucune autre (une promesse ajoutée plus tard se verrait ici) */
const PC = /ordinateur|computer|desktop|حاسوب|كمبيوتر|\bipad\b|آيباد/i, FINE = {
  fr: ['Depuis un ordinateur', 'Puis-je me connecter depuis un ordinateur ?', 'Non. Les comptes Amvora s’ouvrent uniquement sur smartphone. Sur un ordinateur, vous pouvez suivre les marchés et lire l’aide ; pour vous connecter, scannez avec votre téléphone le code affiché à l’écran.', 'La connexion est réservée aux téléphones. Sur un ordinateur, les marchés, les cours et l’aide restent ouverts.'],
  en: ['From a computer', 'Can I log in from a computer?', 'No. Amvora accounts open on smartphones only. On a computer you can follow the markets and read the help; to log in, scan the code on the screen with your phone.', 'Logging in is reserved for phones. On a computer, the markets, the prices and the help stay open.'],
  ar: ['من الحاسوب', 'هل يمكنني تسجيل الدخول من الحاسوب؟', 'لا. تُفتح حسابات Amvora على الهواتف الذكية فقط. على الحاسوب يمكنك متابعة الأسواق وقراءة المساعدة؛ وللدخول امسح بهاتفك الرمز الظاهر على الشاشة.', 'تسجيل الدخول متاح من الهاتف فقط. وعلى الحاسوب تبقى الأسواق والأسعار والمساعدة مفتوحة.']
};
for (const lang of ['fr', 'en', 'ar']) ok('site, ' + lang + ' : aucun texte ne promet un compte sur un ordinateur', async () => {
  const s = await pc('', { lang }), p = s.page, seen = new Set();
  for (const to of ['', 'download/', 'about/', 'support/', 'news/']){ await p.goto(web.url + '/exchange/' + to); await p.waitForSelector('#view h1'); (await p.evaluate(() => { const o = [], w = document.createTreeWalker(document.body, 4); for (let n; (n = w.nextNode());) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) o.push(n.data.trim()); for (const e of document.body.querySelectorAll('[alt],[title],[aria-label],[placeholder]')) for (const a of ['alt', 'title', 'aria-label', 'placeholder']) if (e.getAttribute(a)) o.push(e.getAttribute(a)); return o; })).filter(x => PC.test(x)).forEach(x => seen.add(x)); }
  assert.deepEqual([...seen].sort(), [...FINE[lang]].sort()); await s.close();
});
ok('présentation, aide et application : aucun texte ne promet un compte sur un ordinateur', async () => {
  /* seule phrase restante : la commande qui compare la signature du fichier Android, à taper sur un ordinateur */
  const KEEP = /SDK Android|Android SDK/, bad = [];
  for (const f of ['welcome/index.html', 'welcome/site.js', 'welcome/aide/index.html', 'exchange/download/index.html', 'exchange/index.html', 'manifest.webmanifest', ...fs.readdirSync(new URL('../../js/screens/', import.meta.url)).map(x => 'js/screens/' + x)]) for (const t of read(f).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').split(/'[,:]|[<>\n]/)) if (PC.test(t) && !KEEP.test(t) && !/isDesktop|desktopMode|\/iPhone\||\/iPad\|/i.test(t)) bad.push(f + ' : ' + t.trim().slice(0, 120));
  assert.deepEqual(bad, []);
});
ok('site, tablette : le code aussi', async () => { const s = await pc('login/', { machine: MACHINE.tablet }); await card(s.page, 'Connectez-vous depuis votre téléphone'); await s.close(); });
for (const [n, m] of [['iPhone', MACHINE.iphone], ['iPhone, version pour ordinateur', MACHINE.wide]]) ok('site, ' + n + ' : on se connecte, et chaque demande porte la marque', async () => {
  const s = await pc('login/', { machine: m }), p = s.page; await p.fill('#email', 'amira@gmail.com'); await p.keyboard.press('Enter'); await p.fill('#pass', 'Correct-1'); await p.keyboard.press('Enter'); await p.waitForURL(/\/my\/dashboard\/$/); await p.waitForSelector('#view h1');
  assert.ok((await p.evaluate(() => window.__opts.global.headers['X-Client-Info'])).split(' ').includes(MARK)); await s.close();
});

/* ---------- Tartaros ---------- */
ok('Tartaros, ordinateur : la preuve publique reste, la connexion montre le code, une session ouverte est fermée', async () => {
  const s = quick(await openTartaros(browser, url, { machine: MACHINE.pc, signed: true, hash: '#/account' })), p = s.page; await p.waitForSelector('#view .x-qr svg'); assert.equal((await p.innerText('#view h1')).trim(), 'Connectez-vous depuis votre téléphone'); assert.equal(await p.locator('#view input').count(), 0);
  assert.equal(await p.locator('#view .x-qr svg path').getAttribute('d'), await p.evaluate(a => { const q = window.qrcode(0, 'M'); q.addData(a); q.make(); return /<path d="([^"]+)"/.exec(q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }))[1]; }, url + 'tartaros/#/account'));
  assert.deepEqual(await p.evaluate(() => [window.__signOut, sessionStorage.getItem('mock-session')]), [{ scope: 'local' }, null]);
  await p.goto(url + 'tartaros/?lang=fr#/'); await p.waitForSelector('.x-hero input'); assert.deepEqual(s.logs, []); await s.ctx.close();
});
ok('Tartaros, téléphone : on se connecte comme avant, avec la marque', async () => { const s = quick(await openTartaros(browser, url, { machine: MACHINE.iphone, hash: '#/account' })), p = s.page; await p.waitForSelector('#login input[name=email]'); assert.equal(await p.locator('#view .x-qr').count(), 0); assert.ok((await p.evaluate(() => window.__opts.global.headers['X-Client-Info'])).split(' ').includes(MARK)); await s.ctx.close(); });

/* trois essais à la fois */
await Promise.all([1, 2, 3].map(async () => { for (let x; (x = queue.shift());) await x[1]().then(() => console.log('  ok  ', x[0]), e => { failed++; console.log('  FAIL', x[0], '\n      ', String(e.stack).split('\n').slice(0, 6).join(' | ').slice(0, 700)); }); }));
await browser.close(); srv.close(); web.srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
