/* Amvora — assemble le site complet publié sur /exchange/ (hors du paquet de l'application, sans bibliothèque d'exécution).
   usage : node tools/build-exchange.mjs
   - règle « smartphone seulement » + générateur de QR + moteur de graphiques de l'application + exchange/src/*.js, dans l'ordre ci-dessous → exchange/app.js (une seule portée)
   - exchange/src/site.css → exchange/app.css
   - une page HTML par adresse : même cadre, avec son titre, sa description et son adresse ; le contenu est dessiné par app.js
   Valeurs posées ici : SB_URL / SB_KEY (adresse et clé PUBLIQUES, lues dans js/core/supabase-client.js), BANKS (code de banque → logo). */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), esbuild = require('esbuild'), { transform } = require('lightningcss');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'exchange'), ORIGIN = 'https://y.amvora.workers.dev';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);

/* valeurs tirées de l'application : une seule source */
const cl = read('js/core/supabase-client.js'), pick = n => { const m = cl.match(new RegExp('const ' + n + '\\s*=\\s*"([^"]+)"')); if (!m) throw new Error(n + ' introuvable'); return m[1]; };
const BL = new Function(read('js/data/bank-logos.js') + '\n;return BankLogos;')(), BANKS = {}, DARK = [];
for (const [code, id] of Object.entries(BL.codes)){ const f = BL.files[id]; if (!f || !fs.existsSync(path.join(ROOT, 'assets/logos', f))) continue; BANKS[code] = f; if (BL.dark.includes(id)) DARK.push(code); }
const consts = 'const SB_URL=' + JSON.stringify(pick('SUPABASE_URL')) + ',SB_KEY=' + JSON.stringify(pick('SUPABASE_ANON_KEY')) + ',BANKS=' + JSON.stringify(BANKS) + ',BANKS_DARK=' + JSON.stringify(DARK) + ',DRAWV=' + JSON.stringify(hash(read('tartaros/draw.js'))) + ',PDFV=' + JSON.stringify(hash(read('js/receipt-pdf.js') + read('js/receipt-flow.js'))) + ';';

/* JS */
const files = ['core', 'live', 'pages', 'trade', 'session', 'figures', 'receipt', 'check', 'account', 'wallet', 'safety', 'assistant'].map(f => 'exchange/src/' + f + '.js');
const src = '(()=>{\n' + [read('js/core/phone.js'), read('js/crypto/qr-encoder.js'), read('js/crypto/pro-chart.js'), read('js/features/live-capture.js'), read('js/features/visit.js'), consts, read('js/receipt-flow.js'), read('js/features/receipt-file.js'), ...files.map(read)].join('\n;\n') + '\n})();';
const js = esbuild.transformSync(src, { loader: 'js', minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8' }).code;
fs.writeFileSync(path.join(OUT, 'app.js'), js);
/* CSS */
const css = transform({ filename: 'site.css', code: Buffer.from(read('exchange/src/site.css')), minify: true, targets: { safari: 15 << 16, ios_saf: 15 << 16, chrome: 100 << 16, firefox: 102 << 16 } }).code.toString();
fs.writeFileSync(path.join(OUT, 'app.css'), css);

/* pages */
const COINS = [['BTC', 'bitcoin', 'Bitcoin'], ['ETH', 'ethereum', 'Ethereum'], ['USDT', 'tether', 'Tether'], ['USDC', 'usd-coin', 'USD Coin'], ['BNB', 'bnb', 'BNB'], ['SOL', 'solana', 'Solana'], ['TRX', 'tron', 'TRON'], ['XRP', 'xrp', 'XRP'], ['LTC', 'litecoin', 'Litecoin'], ['DOGE', 'dogecoin', 'Dogecoin'], ['ADA', 'cardano', 'Cardano'], ['AVAX', 'avalanche', 'Avalanche'], ['POL', 'polygon', 'Polygon']];
const core = read('exchange/src/core.js'); for (const [s, slug] of COINS) if (!new RegExp("s: '" + s + "'[^}]*slug: '" + slug + "'").test(core)) throw new Error('adresse différente dans core.js : ' + s);
const P = [
  ['', 'Amvora: exchange, send and hold crypto', 'Live prices for 13 cryptocurrencies, conversion without a fee, free sends between members, deposits and withdrawals, with one account on the web and in the app.'],
  ['markets', 'Markets: live crypto prices', 'Live price, 24-hour change and volume of 13 cryptocurrencies on Amvora.'],
  ['markets/rankings', 'Rankings: top gainers, losers and volumes', 'The strongest rises, falls and volumes of the last 24 hours.'],
  ['price', 'Crypto prices', 'The live price of every cryptocurrency followed by Amvora, with its chart and history.'],
  ['convert', 'Convert crypto', 'Exchange one crypto for another at a price held for 30 seconds, without a fee.'],
  ['buy', 'Buy crypto', 'Buy a crypto with one you already hold on Amvora.'],
  ['fees', 'Fees', 'What Amvora charges for conversions, sends, deposits and withdrawals.'],
  ['support', 'Support Center', 'Clear answers about your account, deposits, withdrawals and security.'],
  ['news', 'News', 'What has changed on Amvora.'], ['about', 'About Amvora', 'What Amvora is and how it protects your account.'],
  ['download', 'Download Amvora', 'Amvora on Android and iPhone.'], ['terms', 'Terms of use', 'The terms of use of Amvora.'], ['privacy', 'Privacy notice', 'How Amvora uses and protects your data.'],
  ['receipt', 'Check a receipt', '', 1], ['login', 'Log In', '', 1], ['register', 'Sign Up', 'Create your Amvora account.', 1], ['reset', 'Reset my password', '', 1],
  ...['dashboard:Dashboard', 'assets:Assets', 'deposit:Deposit crypto', 'withdraw:Withdraw', 'addresses:Withdrawal addresses', 'orders:Orders', 'history:Transaction History', 'notifications:Notifications', 'settings:Settings', 'identification:Identity', 'security:Security'].map(x => ['my/' + x.split(':')[0], x.split(':')[1], '', 1]),
  ...COINS.map(c => ['price/' + c[1], c[2] + ' price (' + c[0] + '): live chart', 'The live ' + c[2] + ' (' + c[0] + ') price, its chart, 24-hour range, volume and history on Amvora.']),
  ...['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDC'].map(s => ['trade/' + s + '_USDT', s + '/USDT Spot', 'Trade ' + s + '/USDT on Amvora with the chart, the live order book and the last market trades.'])
];
const v = { boot: hash(read('exchange/boot.js')), js: hash(js), css: hash(css) }, h = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const page = ([p, t, d, hidden]) => { const url = ORIGIN + '/exchange/' + (p ? p + '/' : ''), title = p ? t + ' | Amvora' : t; return `<!DOCTYPE html>
<!-- GÉNÉRÉ par tools/build-exchange.mjs : ne pas modifier à la main. -->
<html lang="en" dir="ltr" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${h(title)}</title>
${d ? '<meta name="description" content="' + h(d) + '">\n' : ''}<meta name="theme-color" content="#06102B">
<meta name="color-scheme" content="dark light">
${hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="x-default" href="${url}"><link rel="alternate" hreflang="en" href="${url}?lang=en"><link rel="alternate" hreflang="fr" href="${url}?lang=fr"><link rel="alternate" hreflang="ar" href="${url}?lang=ar">
<meta property="og:type" content="website"><meta property="og:site_name" content="Amvora"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(d)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${ORIGIN}/assets/share/og-en.png"><meta name="twitter:card" content="summary_large_image">`}
<link rel="icon" href="/assets/icons/favicon-32.png" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon-180.png">
<link rel="preload" href="/assets/fonts/manrope-latin-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://data-api.binance.vision" crossorigin>
<script src="/exchange/boot.js?v=${v.boot}"></script>
<link rel="stylesheet" href="/exchange/app.css?v=${v.css}">
<script src="/exchange/app.js?v=${v.js}" defer></script>
</head>
<body>
<a class="skip" href="#view" data-act="skip">Skip to content</a>
<header id="hd"></header>
<main id="view" tabindex="-1"><h1 class="sr">${h(t)}</h1>${d ? '<p class="sr">' + h(d) + '</p>' : ''}<div class="boot wrap" aria-hidden="true"><i></i><i></i><i></i><i></i></div><noscript><div class="wrap none"><p>Amvora needs JavaScript. / Amvora a besoin de JavaScript. / يحتاج Amvora إلى JavaScript.</p></div></noscript></main>
<footer id="ft"></footer>
<a id="chat" href="/exchange/support/" aria-label="Support"><svg class="i" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4.500 14v-2a7.500 7.500 0 0 1 15 0v2"/><rect x="3.500" y="13" width="4" height="6" rx="1.600"/><rect x="16.500" y="13" width="4" height="6" rx="1.600"/><path d="M18.500 19c0 1.400-1.500 2-4 2"/></svg></a>
</body>
</html>
`; };
for (const x of P){ const dir = path.join(OUT, x[0]); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'index.html'), page(x)); }
fs.writeFileSync(path.join(OUT, '404.html'), page(['404', 'Page not found', '', 1]));   /* adresse inconnue sous /exchange/ : Cloudflare sert le 404.html le plus proche */
/* plan du site : les pages publiques, sauf les textes légaux (leur adresse officielle est celle de l'application) */
{ const f = path.join(ROOT, 'sitemap.xml'), old = fs.readFileSync(f, 'utf8').replace(/  <url>\n    <loc>[^<]*\/exchange\/[\s\S]*?<\/url>\n/g, ''), mine = P.filter(x => !x[3] && !['privacy', 'terms'].includes(x[0])).map(x => '  <url>\n    <loc>https://y.amvora.workers.dev/exchange/' + (x[0] ? x[0] + '/' : '') + '</loc>\n    <priority>' + (x[0] ? '0.6' : '0.9') + '</priority>\n  </url>\n').join(''); fs.writeFileSync(f, old.replace('</urlset>', mine + '</urlset>')); }
const kb = n => (n / 1024).toFixed(1) + ' Ko', br = b => kb(zlib.brotliCompressSync(Buffer.from(b)).length);
console.log('js  :', kb(src.length), '->', kb(js.length), '(brotli', br(js) + ')'); console.log('css :', kb(css.length), '(brotli', br(css) + ')'); console.log('pages :', P.length, '| banques :', Object.keys(BANKS).length);
