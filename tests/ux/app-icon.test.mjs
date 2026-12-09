/* Icône d'application (20.1.1.19, demande du propriétaire : « j'ai bien dit : rien de l'ancien ») : l'emblème du logo « Solo Leveling » (A en cristal, orbite, étincelle)
   sur le fond nuit de l'application, généré par brand/make_app_icon.py. Vérifie : manifeste (192 et 512 « any », 512 maskable, couleurs #070A13, id / start_url / scope
   inchangés), vrais PNG aux bonnes tailles, favicon.ico à trois tailles, PIXELS (fond nuit, A blanc, cobalt présent ; ni lime, ni rouge, ni fond blanc, ni octet du kit DYT),
   balises des pages, précache du service worker, couches Android, 24 écrans de démarrage iPhone (nuit + halo + logo), icône de la vitrine, ancien nom dyt-icone-192.png
   (gabarit de confirmation Supabase) = même image. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import child_process from 'node:child_process';
import crypto from 'node:crypto';
let failed = 0; const ok = (n, f) => { try { f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sha = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
const py = (code, ...args) => child_process.execFileSync('python3', ['-I', '-W', 'ignore', '-c', code, ...args], { encoding: 'utf8' }).trim().split('\n');
const pngSize = f => { const b = fs.readFileSync(f); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };

ok('identifiants PWA conservés (id, start_url, scope)', () => { assert.equal(m.id, './'); assert.equal(m.start_url, './'); assert.equal(m.scope, './'); });
ok('« any » et « maskable » déclarés séparément, jamais « any maskable » ; couleurs du manifeste = fond nuit #070A13', () => {
  assert.ok(m.icons.every(i => !/any maskable|maskable any/.test(i.purpose || '')));
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.find(i => i.sizes === s && i.purpose === 'any'), 'any ' + s);
  assert.ok(m.icons.find(i => i.sizes === '512x512' && i.purpose === 'maskable'), 'maskable 512');
  assert.ok(!m.icons.some(i => i.type === 'image/svg+xml'), 'plus d’icône SVG dans le manifeste');
  assert.deepEqual(m.icons.map(i => i.src), ['assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png']);
  assert.equal(m.background_color, '#070A13'); assert.equal(m.theme_color, '#070A13');
});
ok('tous les fichiers du manifeste existent et les PNG ont la taille annoncée', () => {
  for (const i of m.icons) { assert.ok(fs.existsSync(i.src), i.src); assert.equal(pngSize(i.src), i.sizes, i.src); }
  for (const [f, s] of [['favicon-16.png', 16], ['favicon-32.png', 32], ['favicon-48.png', 48], ['apple-touch-icon-180.png', 180]]) assert.equal(pngSize('assets/icons/' + f), s + 'x' + s, f);
  assert.equal(pngSize('apple-touch-icon.png'), '180x180');
});
ok('favicon.ico : trois images PNG (16, 32, 48)', () => {
  const b = fs.readFileSync('favicon.ico'); assert.equal(b.readUInt16LE(0), 0); assert.equal(b.readUInt16LE(2), 1); const n = b.readUInt16LE(4); assert.equal(n, 3);
  const sizes = []; for (let k = 0; k < n; k++) sizes.push(b[6 + k * 16] || 256); assert.deepEqual(sizes.sort((a, c) => a - c), [16, 32, 48]);
});
ok('pixels (20.1.1.25, logo officiel du propriétaire) : dégradé violet → turquoise, symbole blanc ; ni lime, ni rouge, ni fond blanc', () => {
  const code = [
    'from PIL import Image', 'import sys',
    'for f in sys.argv[1:]:',
    '  im=Image.open(f).convert("RGBA"); w,h=im.size; px=list(im.getdata()); op=[p for p in px if p[3]>200]; n=len(op) or 1',
    '  lime=sum(1 for r,g,b,a in op if g>190 and r>110 and b<90 and g>r)',
    '  red=sum(1 for r,g,b,a in op if r>170 and g<90 and b<90)',
    '  blue=sum(1 for r,g,b,a in op if b>150 and r>60 and g<130 and b>r+40)',
    '  teal=sum(1 for r,g,b,a in op if g>150 and b>120 and r<100)',
    '  white=sum(1 for r,g,b,a in op if r>225 and g>225 and b>225)',
    '  lum=sum((r+g+b)/3 for r,g,b,a in op)/n',
    '  c=im.getpixel((4,4))',
    '  print(f, lime, red, blue, teal, white, round(lum), c[0], c[1], c[2], c[3])']
  const files = ['assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'apple-touch-icon.png', 'assets/icons/icon-192.png'];
  for (const l of py(code.join('\n'), ...files)) {
    const [f, lime, red, blue, teal, white, lum, r, g, b, a] = l.split(' ');
    assert.equal(Number(lime), 0, f + ' : du lime (ancienne identité)'); assert.ok(Number(red) < 60, f + ' : du rouge (' + red + ' pixels)');
    assert.ok(Number(blue) >= 2000, f + ' : pas de violet (' + blue + ')'); assert.ok(Number(teal) >= 1500, f + ' : pas de turquoise (' + teal + ')'); assert.ok(Number(white) >= 1000, f + ' : pas de symbole blanc (' + white + ')');
    assert.ok(Number(lum) < 170, f + ' : trop clair (luminance ' + lum + ') — fond blanc de la photo ?');
    if (/icon-(192|512)\.png/.test(f)) assert.equal(a, '0', f + ' : coin arrondi transparent');
    else assert.ok(Number(b) > 180 && Number(r) < 110 && Number(a) === 255, f + ' : le coin doit être le violet du dégradé, plein (' + [r, g, b, a] + ')');
  }
});
ok('plus un seul octet de l’ancien kit DYT, ni dans les icônes ni sous les anciens noms', () => {
  const old = new Set(); for (const d of ['brand/dyt-kit/logo/png/web/', 'brand/dyt-kit/logo/png/android/']) if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) old.add(sha(d + f));
  assert.ok(old.size >= 5, 'kit DYT introuvable : le test ne compare plus rien');
  for (const f of fs.readdirSync('assets/icons').filter(x => /\.(png|ico)$/.test(x))) assert.ok(!old.has(sha('assets/icons/' + f)), f + ' est encore une image du kit DYT');
  for (const f of ['apple-touch-icon.png', 'favicon.ico']) assert.ok(!old.has(sha(f)), f);
  assert.ok(!fs.existsSync('assets/icons/dyt-icone-orbite-y.svg'), 'l’ancienne icône « Orbite Y » est retirée');
  assert.equal(sha('assets/icons/dyt-icone-192.png'), sha('assets/icons/icon-192.png'), 'dyt-icone-192.png (gabarit de confirmation Supabase) = la nouvelle icône');
  assert.equal(sha('assets/icons/dyt-icone-512.png'), sha('assets/icons/icon-512.png')); assert.equal(sha('assets/icons/dyt-icone-maskable-512.png'), sha('assets/icons/maskable-512.png'));
});
ok('raccourcis du manifeste : icône de l’application', () => { for (const s of m.shortcuts) assert.match(s.icons[0].src, /assets\/icons\/icon-192\.png/); });
ok('pages : favicon (ico, 32, 16) et apple-touch 180 px sur l’accueil, la vitrine, 404, hors-ligne et l’action administrateur', () => {
  for (const f of ['index.src.html', 'welcome/index.html', '404.html', 'offline.html', 'admin-action.html']) {
    const h = fs.readFileSync(f, 'utf8'); assert.match(h, /apple-touch-icon" sizes="180x180"[^>]*apple-touch-icon-180\.png/, f); assert.match(h, /favicon\.ico" sizes="any"/, f); assert.doesNotMatch(h, /dyt-app-|rel="icon" type="image\/svg\+xml"/, f);
  }
  for (const f of ['index.src.html', 'welcome/index.html', 'admin-action.html']) assert.match(fs.readFileSync(f, 'utf8'), /sizes="32x32"[^>]*favicon-32\.png/, f);
  assert.match(fs.readFileSync('index.src.html', 'utf8'), /name="theme-color" content="#070A13"/);
});
ok('service worker : fichiers de l’icône précachés, plus d’« Orbite Y »', () => {
  const s = fs.readFileSync('sw.js', 'utf8'); for (const f of ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon-180.png', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png']) assert.ok(s.includes('assets/icons/' + f), f);
  assert.doesNotMatch(s, /dyt-app-|orbite-y/);
});
ok('Android : couches adaptatives (premier plan transparent, fond nuit opaque), icône thématique = premier plan, écran de démarrage = premier plan', () => {
  const R = 'android/app/src/main/res/', x = fs.readFileSync(R + 'mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  assert.match(x, /<background android:drawable="@drawable\/ic_launcher_background"/); assert.match(x, /<foreground android:drawable="@drawable\/ic_launcher_foreground"/); assert.match(x, /<monochrome android:drawable="@drawable\/ic_launcher_foreground"/);
  assert.ok(!fs.existsSync(R + 'drawable/ic_launcher_background.xml'), 'une seule ressource ic_launcher_background (le PNG)'); assert.ok(!fs.existsSync(R + 'drawable-nodpi/ic_launcher_monochrome.png'));
  assert.equal(sha(R + 'drawable-nodpi/ic_splash.png'), sha(R + 'drawable-nodpi/ic_launcher_foreground.png'));
  assert.equal(pngSize(R + 'drawable-nodpi/ic_launcher_foreground.png'), '432x432'); assert.equal(pngSize(R + 'drawable-nodpi/ic_launcher_background.png'), '432x432'); assert.equal(pngSize('brand/play-store-icon-512.png'), '512x512');
  const [fg, bg] = py('from PIL import Image\nR="' + R + 'drawable-nodpi/"\nf=Image.open(R+"ic_launcher_foreground.png").convert("RGBA"); b=Image.open(R+"ic_launcher_background.png").convert("RGB")\nprint(f.getpixel((4,4))[3]); print(b.getpixel((4,4)))');
  assert.equal(fg, '0', 'le coin du premier plan doit être transparent'); const c = bg.match(/\d+/g).map(Number); assert.ok(c[2] > 180 && c[0] < 110, 'fond = dégradé du logo : ' + bg);
});
ok('écrans de démarrage iPhone : 24 images aux bonnes tailles, fond nuit, logo blanc au centre (identique en « light » et « dark »)', () => {
  const l = fs.readdirSync('assets/splash').filter(f => /^ios-\d+x\d+-(dark|light)\.jpg$/.test(f)); assert.equal(l.length, 24);
  for (const f of l) { const [w, h] = f.match(/ios-(\d+)x(\d+)/).slice(1).map(Number), b = fs.readFileSync('assets/splash/' + f); let o = 2, W = 0, H = 0; while (o < b.length) { if (b[o] !== 0xFF) break; const m2 = b[o + 1], len = b.readUInt16BE(o + 2); if (m2 >= 0xC0 && m2 <= 0xC2) { H = b.readUInt16BE(o + 5); W = b.readUInt16BE(o + 7); break; } o += 2 + len; } assert.deepEqual([W, H], [w, h], f); }
  const out = py('from PIL import Image\nimport glob\nfor f in sorted(glob.glob("assets/splash/ios-*.jpg")):\n  im=Image.open(f).convert("RGB"); w,h=im.size; c=im.getpixel((6,6)); bot=im.getpixel((w//2,h-8)); mid=im.crop((w//2-w//4,int(h*.40),w//2+w//4,int(h*.48))); wh=sum(1 for p in mid.getdata() if min(p)>220)\n  print(f, c[0], c[1], c[2], bot[2], wh)');
  for (const x of out) { const [f, r, g, b, bot, wh] = x.split(' '); assert.ok(Number(r) < 30 && Number(g) < 30 && Number(b) < 60, f + ' : coin pas bleu nuit (' + r + ',' + g + ',' + b + ')'); assert.ok(Number(wh) > 300, f + ' : pas de logo blanc au centre'); }
});
ok('icône de la vitrine : 288 × 288, coins arrondis transparents', () => {
  const [sz, a] = py('from PIL import Image\nim=Image.open("welcome/img/app-icon.webp").convert("RGBA"); print(im.size); print(im.getpixel((2,2))[3])'); assert.equal(sz, '(288, 288)'); assert.equal(a, '0');
});
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
