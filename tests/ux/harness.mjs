/* Banc d'essai UX : sert l'application depuis le dossier du dépôt, remplace le client Supabase du CDN par un faux client,
   ouvre l'accueil (code saisi au clavier) et fournit des captures. Aucun réseau externe n'est contacté. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { context } from './device.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ROOT_APP = ROOT;
const MOCK = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'mock-supabase.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.txt': 'text/plain' };

/* The production Content-Security-Policy (vercel.json) is applied to every page the tests open: a script, style or request it would refuse shows up as a console error. */
/* Binance public market data, answered locally with fixed, recognisable test values (the tests never reach the internet). opts.market: 'ok' (default) | 'down' */
const MK = { BTCUSDT: [97000, 95000], ETHUSDT: [3500, 3600], USDCUSDT: [1.0002, 1.0001], BNBUSDT: [690, 680], SOLUSDT: [210, 200], TRXUSDT: [0.25, 0.24], XRPUSDT: [2.4, 2.5],
  LTCUSDT: [110, 105], DOGEUSDT: [0.38, 0.4], ADAUSDT: [1.05, 1], AVAXUSDT: [42, 40], POLUSDT: [0.55, 0.5] };
const kStep = iv => ({ '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': 864e5, '1w': 6048e5 })[iv] || 36e5, kLast = st => Math.floor((Date.UTC(2026, 10, 20) + 63 * 36e5) / st) * st;
function binance(u){
  const q = new URL(u);
  if (/\/ticker\/24hr/.test(q.pathname)){
    const syms = JSON.parse(q.searchParams.get('symbols') || '[]');
    return syms.filter(s => MK[s]).map(s => ({ symbol: s, lastPrice: String(MK[s][0]), openPrice: String(MK[s][1]), highPrice: String(MK[s][0] * 1.02), lowPrice: String(MK[s][1] * 0.98), volume: '1000', quoteVolume: String(MK[s][0] * 1000) }));
  }
  if (/\/klines/.test(q.pathname)){
    /* 20.1.1.67 : bougies complètes (ouverture = clôture d'avant, mèches, volume), pas de l'intervalle demandé, et pages plus anciennes par « endTime » */
    const s = q.searchParams.get('symbol'), n = Number(q.searchParams.get('limit') || 24), m = MK[s] || [1, 1], st = kStep(q.searchParams.get('interval')), last = kLast(st);
    const to = Math.min(last, Math.floor((Number(q.searchParams.get('endTime')) || last) / st) * st), old = to < last;
    if (last - to > 2400 * st) return [];
    const at = i => old ? m[1] * (1 + Math.sin((last - to) / st / 90 + (n - i) / 60) * 0.01) + Math.sin(i / 3) * m[0] * 0.004 : m[1] + (m[0] - m[1]) * (i / Math.max(1, n - 1)) + Math.sin(i / 3) * m[0] * 0.004;
    return Array.from({ length: n }, (_, i) => { const c = at(i), o = i ? at(i - 1) : c, h = Math.max(o, c) + m[0] * 0.0006 * (1 + Math.sin(i * 1.7)), l = Math.min(o, c) - m[0] * 0.0006 * (1 + Math.cos(i * 1.3));
      return [to - (n - 1 - i) * st, String(o), String(h), String(l), String(c), String(5 + 3 * Math.abs(Math.sin(i / 4)) + 2 * Math.abs(Math.cos(i / 7)))]; });
  }
  if (/\/depth/.test(q.pathname)){
    const m = MK[q.searchParams.get('symbol')] || [1, 1], p = m[0], st = p * 0.0001;
    return { lastUpdateId: 1, bids: Array.from({ length: 10 }, (_, i) => [String(p - st * (i + 1)), String(0.1 + (i % 4) * 0.25)]), asks: Array.from({ length: 10 }, (_, i) => [String(p + st * (i + 1)), String(0.15 + (i % 3) * 0.3)]) };
  }
  if (/\/trades/.test(q.pathname)){
    const m = MK[q.searchParams.get('symbol')] || [1, 1], n = Number(q.searchParams.get('limit') || 16), t0 = Date.UTC(2026, 10, 23, 12);
    return Array.from({ length: n }, (_, i) => ({ id: i, price: String(m[0] * (1 + Math.sin(i) * 0.0002)), qty: String(0.01 * (1 + i % 5)), time: t0 + i * 1500, isBuyerMaker: i % 3 === 0 }));
  }
  return [];
}
const CSP = (() => { try { const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers[0].headers.find(x => x.key === 'Content-Security-Policy'); return h ? h.value : ''; } catch (e) { return ''; } })();
export function serve(port = 0, root = ROOT_APP, index){
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = index ? '/' + index : (process.env.FP_DEV ? '/index.src.html' : '/index.html');
    let f = path.join(root, p);
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');            /* /welcome/ → welcome/index.html, like the host */
    else if (!path.extname(f) && fs.existsSync(f + '/index.html')) f = path.join(f, 'index.html');    /* /welcome (clean URL) */
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); res.end('nf'); return; }
    const hdr = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' };
    if (CSP && path.extname(f) === '.html') hdr['content-security-policy'] = CSP;
    res.writeHead(200, hdr);
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ srv, url: 'http://127.0.0.1:' + srv.address().port + '/' })));
}

/* opts: { theme, lang, emptyTx, signedOut, width, height, reduced, scale, pin } */
export async function openApp(browser, base, opts = {}){
  const ctx = await context(browser, {
    viewport: { width: opts.width || 390, height: opts.height || 844 }, deviceScaleFactor: opts.scale || 1,
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference', colorScheme: opts.scheme || 'light', locale: opts.lang === 'fr' ? 'fr-FR' : opts.lang === 'ar' ? 'ar-OM' : 'en-US',
    serviceWorkers: 'block', ...(opts.ua ? { userAgent: opts.ua } : {}), hasTouch: !!opts.touch, isMobile: !!opts.touch
  }, opts.machine);      /* 20.1.1.101 — un téléphone, sauf si l'essai demande une autre machine (device.mjs) */
  const page = await ctx.newPage();
  const logs = []; page.on('pageerror', e => logs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') logs.push('console.error ' + m.text()); });
  /* 20.1.1.76 — nombre de cœurs annoncé par l'appareil : la machine d'essai en a souvent 4, ce qui mettait toute l'application en mode économie
     (html.w-lite) dans chaque essai. opts.cores (ou UX_CORES pour une série entière) simule le téléphone. */
  const cores = Number(opts.cores || process.env.UX_CORES || 0);
  if (cores) await page.addInitScript(n => { Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n, configurable: true }); }, cores);
  await page.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => console.error('CSP violation: ' + e.violatedDirective + ' ' + e.blockedURI)); });
  await page.route('**/*', route => {
    let u = route.request().url();
    /* feature switches are patched into reference-data.js, which only exists as a separate file in the readable page: use that page for this context */
    if (opts.features && (u === base || u === base + 'index.html')){
      return route.fulfill({ status: 200, contentType: 'text/html', headers: CSP ? { 'content-security-policy': CSP } : {}, body: fs.readFileSync(path.join(ROOT, 'index.src.html'), 'utf8') });
    }
    if (opts.features && /\/js\/data\/reference-data\.js$/.test(u)){
      let body = fs.readFileSync(path.join(ROOT, 'js/data/reference-data.js'), 'utf8');
      for (const k of Object.keys(opts.features)) body = body.replace(new RegExp(k + '\\s*:\\s*(true|false)'), k + ': ' + opts.features[k]);
      return route.fulfill({ status: 200, contentType: 'text/javascript', body });
    }
    if (/\/js\/vendor\/supabase-[\d.]+\/supabase\.js/.test(u)) u = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/supabase.js';   /* 19.1.1: self-hosted client → the same mock */
    if (u.startsWith(base)) return route.continue();
    if (/^https:\/\/data-api\.binance\.vision\//.test(u)){
      if (opts.market === 'down') return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(binance(u)) });
    }
    if (/cdn\.jsdelivr\.net.*supabase/.test(u)){
      const fx = JSON.stringify({ ...(opts.fx || {}), theme: opts.theme, lang: opts.lang, emptyTx: !!opts.emptyTx, signedOut: !!opts.signedOut, admin: !!opts.admin, dy: !!opts.dy, dyName: opts.dyName || '', dyFlipOnPin: !!opts.dyFlipOnPin, swapOff: !!opts.swapOff, quoteTtl: opts.quoteTtl || 30, topup: opts.topup || '', hold: opts.hold || '', kycQueue: !!opts.kycQueue, accountStatus: opts.accountStatus || '', svcDisabled: !!opts.svcDisabled, usdtBal: opts.usdtBal || 0, usdtEth: opts.usdtEth || 0, c2oFail: opts.c2oFail || '', c2oNeedPin: !!opts.c2oNeedPin });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.__FX=' + fx + ';' + MOCK });
    }
    return route.abort();
  });
  /* default: the live stream is refused (the app falls back to polling). opts.ws === 'live': a local stand-in of the Binance stream sends
     trades, a depth snapshot and the current candle a few times a second, so real-time painting can be checked (still no internet).
     opts.wsRate (ms between ticks, default 350): a small value imitates a very busy market (BTC can send dozens of trades a second). */
  const sent = {};      /* candles sent to this page, per duration: a stream that is opened again goes on from where the market was */
  try { await page.routeWebSocket(/binance\.vision/, ws => {
    const u = ws.url();
    /* 20.1.1.2 — opts.ticker: the prices of the lists (home, markets, assets) follow the live « miniTicker » stream, as in production:
       every pair of the socket gets a new last price every opts.tickRate ms (default 700), a small sine around the test value. */
    if (opts.ticker && /@miniTicker/.test(u)){
      const pairs = [...u.matchAll(/([a-z0-9]+)@miniTicker/g)].map(x => x[1].toUpperCase()).filter(p => MK[p]);
      let k = 0;
      const tick = setInterval(() => {
        k++;
        for (const p of pairs){ const m = MK[p], c = m[0] * (1 + Math.sin(k / 1.7 + p.length) * 0.0012);
          try { ws.send(JSON.stringify({ stream: p.toLowerCase() + '@miniTicker', data: { e: '24hrMiniTicker', s: p, c: String(c), o: String(m[1]), h: String(m[0] * 1.02), l: String(m[1] * 0.98), v: '1000', q: String(m[0] * 1000) } })); } catch (e) { clearInterval(tick); } }
      }, Math.max(50, Number(opts.tickRate) || 700));
      if (tick.unref) tick.unref();
      ws.onClose(() => clearInterval(tick)); page.once('close', () => clearInterval(tick));
      return;
    }
    if (opts.ws !== 'live'){ ws.close(); return; }
    const pair = ((u.match(/streams=([a-z]+)@/) || [])[1] || 'btcusdt').toUpperCase(), m = MK[pair] || [1, 1];
    let i = 0;
    const tick = setInterval(() => {
      i++; const p = m[0] * (1 + Math.sin(i / 2) * 0.0008), st = m[0] * 0.0001, now = Date.now();
      try {
        if (/@aggTrade/.test(u)) ws.send(JSON.stringify({ stream: pair.toLowerCase() + '@aggTrade', data: { e: 'aggTrade', s: pair, p: String(p), q: String(0.002 * (1 + i % 4)), T: now, m: i % 2 === 0 } }));
        if (/@depth/.test(u)) ws.send(JSON.stringify({ stream: pair.toLowerCase() + '@depth10@1000ms', data: { bids: Array.from({ length: 10 }, (_, k) => [String(p - st * (k + 1)), String(0.1 + ((k + i) % 4) * 0.2)]), asks: Array.from({ length: 10 }, (_, k) => [String(p + st * (k + 1)), String(0.12 + ((k + i) % 3) * 0.25)]) } }));
        if (/@kline/.test(u)){ const iv = u.match(/@kline_(\w+)/)[1], st = kStep(iv); sent[iv] = (sent[iv] || 0) + 1;           /* opts.wsBar : une bougie de plus tous les N messages */
          ws.send(JSON.stringify({ stream: pair.toLowerCase() + '@kline_' + iv, data: { e: 'kline', k: { t: kLast(st) + (opts.wsBar ? Math.floor(sent[iv] / opts.wsBar) * st : 0), o: String(m[0]), h: String(p * 1.001), l: String(m[0] * 0.999), c: String(p), v: String(4 + i % 5), x: false } } })); }
      } catch (e) { clearInterval(tick); }
    }, Math.max(4, Number(opts.wsRate) || 350));
    if (tick.unref) tick.unref();          /* never keeps the test process alive */
    ws.onClose(() => clearInterval(tick)); page.once('close', () => clearInterval(tick));
  }); } catch (e) {}
  await page.addInitScript((o) => { window.__FP_SPLASH_MIN = 50; try { if (o.lang) { localStorage.setItem('fp_lang_test', o.lang); if (!localStorage.getItem('yor_device_lang')) localStorage.setItem('yor_device_lang', o.lang); } if (o.theme) localStorage.setItem('fp_theme', o.theme);
    /* 17.4.0: a first visit is sent to the showcase site; tests start as a returning visitor unless opts.firstRun */
    if (!o.firstRun) localStorage.setItem('yor_onboarded', '1'); } catch (e) {} }, opts);
  if (opts.net){ const c = await ctx.newCDPSession(page); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', opts.net); }
  await page.goto(base + (opts.hash || (opts.firstRun ? '' : '#/login')), { waitUntil: 'load' });      /* 20.1.1.99 : l'adresse nue ouvre le site ; l'application s'ouvre par un lien d'écran (« #/login » = accueil si la personne est connectée) */      /* opts.hash: open the app on an address such as #/receipt/<ref> (a QR, an e-mail button) */
  /* 17.4.0: signed out, the app now goes straight to sign-in (no presentation waiting for a tap): wait for it, so a test's own R.go() is not overridden */
  if (opts.signedOut && !opts.firstRun){ await page.waitForFunction(() => typeof R !== 'undefined' && R.current() === 'login', null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300); }
  if (!opts.signedOut && opts.unlock !== false){
    await page.waitForSelector('.yl', { timeout: 15000 });
    /* 20.1.1.49 : l'ouverture demande le mot de passe du compte (avant : code à 6 chiffres) */
    if (await page.$('.yl #yl-pw')) { await page.fill('#yl-pw', opts.password || 'Bon-Mot-2026'); await page.keyboard.press('Enter'); }
    else for (const k of (opts.pin || '482913')) await page.keyboard.press(k);
    await page.waitForSelector(opts.hash ? '.screen.active' : (opts.fx && opts.fx.kycNew ? '#verify.active' : '#home.active'), { timeout: 15000 });      /* a deep link opens its own screen after the home screen */
    await page.waitForTimeout(opts.settle || 1600);
    /* 20.1.1.36 : opts.start = écran de départ (ex. « crypto », l'accueil de la zone crypto, ancien accueil) ouvert comme au lancement */
    if (opts.start){ await page.evaluate(id => R.go(id, { force: true, reset: true }), opts.start); await page.waitForSelector('#' + opts.start + '.active', { timeout: 15000 }); await page.waitForTimeout(900); }
  }
  return { ctx, page, logs };
}
/* extra : ex. '--window-size=500,1000' — la fenêtre par défaut fait 600 px de haut : un défilement au doigt simulé plus bas est ignoré */
export async function launch(...extra){ return chromium.launch({ args: ['--no-sandbox', ...extra] }); }
