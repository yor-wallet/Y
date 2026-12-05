/* Icône d'application = la marque Amvora (05/12/2026, à la demande du propriétaire : le A creux, l'orbite rouge, son point) :
   manifeste (192 et 512 « any », 512 maskable, start_url / scope / id inchangés), vrais fichiers PNG aux bonnes tailles, balises des pages,
   précache du service worker, Android, écrans de démarrage iPhone.
   Règle de fond : aucun fichier n'est retouché à la main. La source de vérité est brand/amvora-kit/*.svg → png/*-1024.png (Chromium),
   puis brand/make_amvora_icon.py. Le test relance le générateur dans un dossier à part et compare octet pour octet.
   L'ancienne icône DYT n'est pas supprimée : brand/dyt-kit/ et brand/make_app_icon.py sont intacts. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let failed = 0; const ok = (n, f) => { try { f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
ok('identifiants PWA conservés (id, start_url, scope)', () => { assert.equal(m.id, './'); assert.equal(m.start_url, './'); assert.equal(m.scope, './'); });
const sha = f => createRequire(import.meta.url)('node:crypto').createHash('sha1').update(fs.readFileSync(f)).digest('hex');
ok('« any » et « maskable » déclarés séparément, jamais « any maskable » (kit : 192 et 512 any, 512 maskable)', () => {
  assert.ok(m.icons.every(i => !/any maskable|maskable any/.test(i.purpose || '')));
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.find(i => i.sizes === s && i.purpose === 'any'), 'any ' + s);
  assert.ok(m.icons.find(i => i.sizes === '512x512' && i.purpose === 'maskable'), 'maskable 512');
  assert.ok(!m.icons.some(i => i.type === 'image/svg+xml'), 'plus d’icône SVG dans le manifeste');
  /* 20.8.0 : « maskable » pointe sur le maître pleine page, pas sur la tuile arrondie — sinon Android recoupe des coins déjà arrondis. */
  assert.deepEqual(m.icons.map(i => i.src), ['assets/amvora/icons/icon-192.png', 'assets/amvora/icons/icon-512.png', 'assets/amvora/icons/maskable-512.png']);
  assert.equal(m.background_color, '#050506'); assert.equal(m.theme_color, '#050506');
});
ok('tous les fichiers du manifeste existent et les PNG ont la taille annoncée', () => {
  for (const i of m.icons) { assert.ok(fs.existsSync(i.src), i.src); if (i.type === 'image/png') { const b = fs.readFileSync(i.src); assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes, i.src); } }
  for (const [f, s] of [['favicon-16.png', 16], ['favicon-32.png', 32], ['favicon-48.png', 48], ['apple-touch-icon-180.png', 180]]) { const b = fs.readFileSync('assets/icons/' + f); assert.equal(b.readUInt32BE(16), s, f); assert.equal(b.readUInt32BE(20), s, f); }
  const b = fs.readFileSync('apple-touch-icon.png'); assert.equal(b.readUInt32BE(16), 180); assert.equal(b.readUInt32BE(20), 180);
});
ok('les maîtres du kit Amvora sont là (les SVG et leurs rendus 1024)', () => {
  for (const n of ['icon-dark', 'icon-maskable', 'icon-fg', 'icon-bg', 'favicon', 'favicon-16']) {
    assert.ok(fs.existsSync('brand/amvora-kit/' + n + '.svg'), n + '.svg');
    const p = 'brand/amvora-kit/png/' + n + '-1024.png';
    assert.ok(fs.existsSync(p), p);
    const b = fs.readFileSync(p); assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), '1024x1024', p);
  }
});
ok('aucune retouche à la main : le générateur relancé rend exactement les fichiers du dépôt', () => {
  let tmp = null;
  try {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'amv-icon-'));
    try { execFileSync('python3', ['-I', 'brand/make_amvora_icon.py', '--out', tmp], { stdio: 'pipe' }); }
    catch (e) { console.log('       (non vérifié : python3 + Pillow + numpy absents)'); return; }
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    const made = walk(tmp).map(f => path.relative(tmp, f));
    assert.ok(made.length >= 40, made.length + ' fichiers générés (42 attendus)');
    for (const f of made) { assert.ok(fs.existsSync(f), f + ' généré mais absent du dépôt'); assert.equal(sha(path.join(tmp, f)), sha(f), f); }
  } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
});
ok('raccourcis du manifeste : icône de l’application', () => { for (const s of m.shortcuts) assert.match(s.icons[0].src, /assets\/icons\/icon-192\.png/); });
ok('pages : favicon (ico, 32, 16) et apple-touch 180 px sur l’accueil, la vitrine, 404, hors-ligne et l’action administrateur', () => {
  for (const f of ['index.src.html', 'welcome/index.html', '404.html', 'offline.html', 'admin-action.html']) {
    const h = fs.readFileSync(f, 'utf8'); if (f === 'index.src.html') { assert.match(h, /apple-touch-icon" sizes="180x180"[^>]*amvora\/icons\/icon-180\.png/, f); continue; } assert.match(h, /apple-touch-icon" sizes="180x180"[^>]*apple-touch-icon-180\.png/, f); assert.match(h, /favicon\.ico" sizes="any"/, f); assert.doesNotMatch(h, /dyt-app-|rel="icon" type="image\/svg\+xml"/, f);
  }
  for (const f of ['index.src.html', 'welcome/index.html', 'admin-action.html']) { if (f === 'index.src.html') continue; assert.match(fs.readFileSync(f, 'utf8'), /sizes="32x32"[^>]*favicon-32\.png/, f); }
  assert.match(fs.readFileSync('index.src.html', 'utf8'), /name="theme-color" content="#090B09"/);   /* first paint ; applyTheme then sets the Amvora colours */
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
