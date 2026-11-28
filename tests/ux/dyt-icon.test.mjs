/* Icône « Orbite Y » (cahier DYT) : manifeste (any et maskable déclarés séparément, start_url / scope / id inchangés), vrais fichiers PNG aux bonnes tailles,
   balises des pages, précache du service worker. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = (() => { try { return require('sharp'); } catch (e) { return null; } })();
let failed = 0; const ok = (n, f) => { try { f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
ok('identifiants PWA conservés (id, start_url, scope)', () => { assert.equal(m.id, './'); assert.equal(m.start_url, './'); assert.equal(m.scope, './'); });
ok('« any » et « maskable » déclarés séparément, jamais « any maskable »', () => {
  assert.ok(m.icons.every(i => !/any maskable|maskable any/.test(i.purpose || '')));
  for (const s of ['192x192', '512x512']) { assert.ok(m.icons.find(i => i.sizes === s && i.purpose === 'any'), 'any ' + s); assert.ok(m.icons.find(i => i.sizes === s && i.purpose === 'maskable'), 'maskable ' + s); }
  assert.ok(m.icons.find(i => i.type === 'image/svg+xml' && /orbite-y/.test(i.src)));
});
ok('tous les fichiers du manifeste existent et les PNG ont la taille annoncée', () => {
  for (const i of m.icons) { assert.ok(fs.existsSync(i.src), i.src); if (i.type === 'image/png') { const b = fs.readFileSync(i.src); assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes, i.src); } }
  for (const [f, s] of [['dyt-icone-32.png', 32], ['dyt-icone-180.png', 180]]) { const b = fs.readFileSync('assets/icons/' + f); assert.equal(b.readUInt32BE(16), s); assert.equal(b.readUInt32BE(20), s); }
});
ok('raccourcis du manifeste : icône DYT', () => { for (const s of m.shortcuts) assert.match(s.icons[0].src, /dyt-icone-192/); });
ok('pages : favicon 32 px, SVG et apple-touch 180 px', () => {
  for (const f of ['index.src.html', 'welcome/index.html']) { const h = fs.readFileSync(f, 'utf8'); assert.match(h, /sizes="32x32"[^>]*dyt-icone-32\.png|dyt-icone-32\.png/); assert.match(h, /apple-touch-icon" sizes="180x180"[^>]*dyt-icone-180\.png/); assert.match(h, /dyt-icone-orbite-y\.svg/); }
});
ok('service worker : fichiers de l’icône précachés, version de cache changée', () => { const s = fs.readFileSync('sw.js', 'utf8'); for (const f of ['dyt-icone-192.png', 'dyt-icone-512.png', 'dyt-icone-maskable-512.png', 'dyt-icone-180.png', 'dyt-icone-orbite-y.svg']) assert.ok(s.includes(f), f); assert.doesNotMatch(s, /fp-shell-v17\.6\.0/); });
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
