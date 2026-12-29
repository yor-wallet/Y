/* Images fixes de la clé et du téléphone, même caméra, fond transparent. Usage : THREE_DIR=… OUT=… node tools/key3d/still.mjs [largeur] */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..'), T = process.env.THREE_DIR, OUT = process.env.OUT, W = Number(process.argv[2] || 1600);
export const page = body => `<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/t/build/three.module.js","three/addons/":"/t/examples/jsm/"}}</script><script type="module">${body}</script>`;
export const serve = html => new Promise(r => { const s = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/'){ a.setHeader('content-type', 'text/html'); return a.end(html); }
  const f = u.startsWith('/t/') ? path.join(T, u.slice(3)) : u.startsWith('/s/') ? path.join(HERE, u.slice(3)) : u.startsWith('/a/') ? path.join(ROOT, 'assets', u.slice(3)) : ''; if (!f || !fs.existsSync(f)){ a.statusCode = 404; return a.end(); }
  a.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream'); a.end(fs.readFileSync(f)); }).listen(0, () => r(s)); });
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (process.argv[1] === fileURLToPath(import.meta.url)){
  const html = page(`import { THREE, studio, makeKey, makePhone } from '/s/scene.js';
  const sym = await new Promise(r => new THREE.TextureLoader().load('/a/brand/amvora-symbol.webp', r)), c0 = document.createElement('canvas'); c0.width = 556; c0.height = 720; const x = c0.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 556, 720); x.drawImage(sym.image, 0, 0); const mask = new THREE.CanvasTexture(c0); mask.anisotropy = 16;
  window.shot = (what, W) => { const R = 940 / 1600, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, Math.round(W * R), false); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = new THREE.Scene(); s.environment = studio(r); const k = new THREE.DirectionalLight('#ffffff', 1.1); k.position.set(-3, 7, 8); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.bias = -.0006; Object.assign(k.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6 }); s.add(k);
    const H = 5, c = new THREE.OrthographicCamera(-H, H, H * R, -H * R, .1, 60); c.position.set(0, 0, 25); const w = new THREE.Group(); w.rotation.set(.36, -.52, 0, 'XYZ'); w.position.set(-1.9, 0, 0); s.add(w);
    w.add(what === 'key' ? makeKey(mask) : makePhone()); r.render(s, c);
    const u = new THREE.Vector3(1, 0, 0).applyEuler(w.rotation); return { png: r.domElement.toDataURL('image/png'), ux: u.x, uy: -u.y, x0: (-1.9 + H) / (2 * H), pxPerCm: W / (2 * H) }; }; window.ready = 1;`);
  const s = await serve(html), b = await launch(), p = await b.newPage(); p.on('console', m => /error/i.test(m.type()) && console.log(m.text())); p.on('pageerror', e => console.log(e.message)); await p.goto('http://localhost:' + s.address().port + '/'); await p.waitForFunction('window.ready');
  for (const k of ['key', 'phone']){ const t = Date.now(), d = await p.evaluate(([k, W]) => shot(k, W), [k, W]); fs.writeFileSync(path.join(OUT, k + '.png'), Buffer.from(d.png.split(',')[1], 'base64')); delete d.png; console.log(k, Date.now() - t, 'ms', JSON.stringify(d)); }
  await b.close(); s.close();
}
