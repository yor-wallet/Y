/* Icône d'application = l'icône DYT du kit (30/11/2026 : couronne, DYT, orbite) : manifeste (192 et 512 « any », 512 maskable, start_url / scope / id inchangés), vrais fichiers PNG aux bonnes tailles,
   octet pour octet ceux du kit (brand/dyt-kit), balises des pages, précache du service worker, Android. L'ancienne icône « Orbite Y » reste dans les e-mails. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import child_process from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = (() => { try { return require('sharp'); } catch (e) { return null; } })();
let failed = 0; const ok = (n, f) => { try { f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
ok('identifiants PWA conservés (id, start_url, scope)', () => { assert.equal(m.id, './'); assert.equal(m.start_url, './'); assert.equal(m.scope, './'); });
const sha = f => createRequire(import.meta.url)('node:crypto').createHash('sha1').update(fs.readFileSync(f)).digest('hex');
ok('« any » et « maskable » déclarés séparément, jamais « any maskable » (kit : 192 et 512 any, 512 maskable)', () => {
  assert.ok(m.icons.every(i => !/any maskable|maskable any/.test(i.purpose || '')));
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.find(i => i.sizes === s && i.purpose === 'any'), 'any ' + s);
  assert.ok(m.icons.find(i => i.sizes === '512x512' && i.purpose === 'maskable'), 'maskable 512');
  assert.ok(!m.icons.some(i => i.type === 'image/svg+xml'), 'plus d’icône SVG dans le manifeste');
  assert.deepEqual(m.icons.map(i => i.src), ['assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png']);
  assert.equal(m.background_color, '#090B09'); assert.equal(m.theme_color, '#090B09');
});
ok('tous les fichiers du manifeste existent et les PNG ont la taille annoncée', () => {
  for (const i of m.icons) { assert.ok(fs.existsSync(i.src), i.src); if (i.type === 'image/png') { const b = fs.readFileSync(i.src); assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes, i.src); } }
  for (const [f, s] of [['favicon-16.png', 16], ['favicon-32.png', 32], ['favicon-48.png', 48], ['apple-touch-icon-180.png', 180]]) { const b = fs.readFileSync('assets/icons/' + f); assert.equal(b.readUInt32BE(16), s, f); assert.equal(b.readUInt32BE(20), s, f); }
  const b = fs.readFileSync('apple-touch-icon.png'); assert.equal(b.readUInt32BE(16), 180); assert.equal(b.readUInt32BE(20), 180);
});
ok('icône Amvora (07/12/2026 : le logo du propriétaire, brand/make_amvora_logo.py) : plus rien de l’ancien kit DYT ni de l’orbite verte', () => {
  const K = 'brand/dyt-kit/logo/png/';
  for (const [a, b] of [['assets/icons/icon-192.png', 'web/icon-192.png'], ['assets/icons/icon-512.png', 'web/icon-512.png'], ['assets/icons/maskable-512.png', 'web/maskable-512.png'], ['apple-touch-icon.png', 'web/apple-touch-icon-180.png'], ['favicon.ico', 'web/favicon.ico'], ['brand/play-store-icon-512.png', 'android/playstore-512.png']]) assert.notEqual(sha(a), sha(K + b), a + ' est encore celle de DYT');
  const py = "from PIL import Image\nimport sys\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert('RGB'); px=list(im.getdata()); n=len(px)\n  lime=sum(1 for r,g,b in px if g>190 and r>110 and b<90 and g>r); red=sum(1 for r,g,b in px if r>170 and g<90 and b<90); blue=sum(1 for r,g,b in px if b>180 and r<90 and b-r>110)\n  print(f, lime, red, blue*1000//n)";
  const out = child_process.execFileSync('python3', ['-I', '-c', py, 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'apple-touch-icon.png', 'assets/brand/om-logo-horizontal-white.png'].filter(f => !f.endsWith('white.png')), { encoding: 'utf8' }).trim().split('\n');
  for (const l of out) { const [f, lime, red, blue] = l.split(' '); assert.equal(Number(lime), 0, f + ' : encore le vert de l’ancienne orbite'); assert.ok(Number(blue) >= 5, f + ' : pas l’orbite bleue du logo'); assert.ok(Number(red) < 40, f + ' : du rouge (' + red + ' pixels)'); }
});
ok('raccourcis du manifeste : icône de l’application', () => { for (const s of m.shortcuts) assert.match(s.icons[0].src, /assets\/icons\/icon-192\.png/); });
ok('pages : favicon (ico, 32, 16) et apple-touch 180 px sur l’accueil, la vitrine, 404, hors-ligne et l’action administrateur', () => {
  for (const f of ['index.src.html', 'welcome/index.html', '404.html', 'offline.html', 'admin-action.html']) {
    const h = fs.readFileSync(f, 'utf8'); assert.match(h, /apple-touch-icon" sizes="180x180"[^>]*apple-touch-icon-180\.png/, f); assert.match(h, /favicon\.ico" sizes="any"/, f); assert.doesNotMatch(h, /dyt-app-|rel="icon" type="image\/svg\+xml"/, f);
  }
  for (const f of ['index.src.html', 'welcome/index.html', 'admin-action.html']) assert.match(fs.readFileSync(f, 'utf8'), /sizes="32x32"[^>]*favicon-32\.png/, f);
  assert.match(fs.readFileSync('index.src.html', 'utf8'), /name="theme-color" content="#090B09"/);
});
ok('service worker : fichiers de l’icône précachés, version de cache changée', () => { const s = fs.readFileSync('sw.js', 'utf8'); for (const f of ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon-180.png', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png']) assert.ok(s.includes('assets/icons/' + f), f); assert.doesNotMatch(s, /dyt-app-/); });
ok('Android : couches adaptatives du kit, icône thématique = premier plan, écran de démarrage = premier plan', () => {
  const R = 'android/app/src/main/res/', x = fs.readFileSync(R + 'mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  assert.match(x, /<background android:drawable="@drawable\/ic_launcher_background"/); assert.match(x, /<foreground android:drawable="@drawable\/ic_launcher_foreground"/); assert.match(x, /<monochrome android:drawable="@drawable\/ic_launcher_foreground"/);
  assert.ok(!fs.existsSync(R + 'drawable/ic_launcher_background.xml'), 'une seule ressource ic_launcher_background (le PNG)'); assert.ok(!fs.existsSync(R + 'drawable-nodpi/ic_launcher_monochrome.png'));
  assert.equal(sha(R + 'drawable-nodpi/ic_splash.png'), sha(R + 'drawable-nodpi/ic_launcher_foreground.png'));
});
ok('écrans de démarrage iPhone : 24 images aux bonnes tailles, l’icône au centre', () => {
  const l = fs.readdirSync('assets/splash').filter(f => /^ios-\d+x\d+-(dark|light)\.jpg$/.test(f)); assert.equal(l.length, 24);
  for (const f of l) { const [w, h] = f.match(/ios-(\d+)x(\d+)/).slice(1).map(Number), b = fs.readFileSync('assets/splash/' + f); let o = 2, W = 0, H = 0; while (o < b.length) { if (b[o] !== 0xFF) break; const m2 = b[o + 1], len = b.readUInt16BE(o + 2); if (m2 >= 0xC0 && m2 <= 0xC2) { H = b.readUInt16BE(o + 5); W = b.readUInt16BE(o + 7); break; } o += 2 + len; } assert.deepEqual([W, H], [w, h], f); }
});
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
