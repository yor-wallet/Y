/* Blocs et maillons du réseau Amvora, rendus une fois hors ligne (three.js) puis servis en images : aucun coût 3D sur le téléphone.
   Usage : THREE_DIR=<dossier de three> OUT=<dossier> node tools/net3d/render.mjs   (après tools/net3d/height.py), puis tools/net3d/pack.py */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); const T = process.env.THREE_DIR, OUT = process.env.OUT;
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/t/build/three.module.js","three/addons/":"/t/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const load = u => new Promise((r, j) => new THREE.TextureLoader().load(u, r, 0, j));
window.shot = async o => {
  const S = 1152, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(S, S * (o.ratio || 1), false); r.setClearColor(0, 0);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = o.exp || 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const s = new THREE.Scene();
  /* studio : ciel doux, deux boîtes à lumière, un sol sombre */
  const e = new THREE.Scene(), box = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.background = new THREE.Color(o.sky || '#7f93cc'); box(9, 5, -3, 8, 4, '#ffffff', 5); box(5, 10, 9, 2, 5, '#e6eeff', 2.2); box(9, 9, -5, 1, 9, '#ffffff', 2.4); box(16, 8, 0, -8, 0, '#2a3a70', 1);
  s.environment = new THREE.PMREMGenerator(r).fromScene(e, .03).texture;
  const k = new THREE.DirectionalLight('#ffffff', 2.1); k.position.set(-3.5, 5, 7); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 6; s.add(k);
  const c = new THREE.OrthographicCamera(-o.w, o.w, o.w * (o.ratio || 1), -o.w * (o.ratio || 1), .1, 50); c.position.set(0, 0, 12);
  const g = new THREE.Group(); s.add(g); const metal = (col, x) => new THREE.MeshPhysicalMaterial(Object.assign({ color: col, metalness: .5, roughness: .36, clearcoat: .5, clearcoatRoughness: .28, envMapIntensity: 1.15 }, x));
  const on = m => { m.castShadow = m.receiveShadow = true; return m; };
  if (o.kind === 'block'){
    g.rotation.set(.42, -.62, 0, 'XYZ'); g.add(on(new THREE.Mesh(new RoundedBoxGeometry(2, 2, 2, 10, .17), metal(o.body))));
    const [n, a, h] = await Promise.all(['sym-n', 'sym-a', 'sym-h'].map(x => load('/o/' + x + '.png')));
    /* panneau en creux, symbole en relief, sur les trois faces visibles */
    const face = (rx, ry) => { const f = new THREE.Group(), p = on(new THREE.Mesh(new RoundedBoxGeometry(1.62, 1.62, .05, 6, .025), metal(o.panel, { roughness: .48, metalness: .42 }))); p.position.z = 1.0; f.add(p);
      const y = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5, 256, 256), metal(o.sym, { normalMap: n, normalScale: new THREE.Vector2(1.1, 1.1), alphaMap: a, transparent: true, alphaTest: .4, displacementMap: h, displacementScale: .075, roughness: .3, metalness: .35 })); y.position.z = 1.03; f.add(y); f.rotation.set(rx, ry, 0); g.add(f); };
    face(0, 0); face(0, Math.PI / 2); face(-Math.PI / 2, 0);
  } else {
    /* trois maillons emboîtés, un sur deux tourné d'un quart de tour */
    const link = () => { const q = new THREE.CurvePath(), L = .34, R = .3, pts = []; for (let i = 0; i <= 96; i++){ const u = i / 96 * Math.PI * 2, x = Math.cos(u), y = Math.sin(u); pts.push(new THREE.Vector3(x * R + Math.sign(x) * L * Math.min(1, Math.abs(x) * 6), y * R, 0)); } pts.pop();
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 260, .105, 28, true); };
    for (let i = 0; i < o.n; i++){ const m = on(new THREE.Mesh(link(), metal(o.body, { roughness: .3, metalness: .85 }))); m.position.x = (i - (o.n - 1) / 2) * .86; m.rotation.x = i % 2 ? Math.PI / 2 - .35 : .3; g.add(m); }
    g.rotation.set(.1, 0, 0);
  }
  r.render(s, c); return r.domElement.toDataURL('image/png');
}; window.ready = 1;</script>`;
const srv = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/'){ a.setHeader('content-type', 'text/html'); return a.end(page); }
  const f = u.startsWith('/t/') ? path.join(T, u.slice(3)) : u.startsWith('/o/') ? path.join(OUT, u.slice(3)) : ''; if (!f || !fs.existsSync(f)){ a.statusCode = 404; return a.end(); } a.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'image/png'); fs.createReadStream(f).pipe(a); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const jobs = [['block', { kind: 'block', w: 1.95, body: '#2a56f2', panel: '#2148d8', sym: '#ffffff', exp: .98 }], ['block-now', { kind: 'block', w: 1.95, body: '#f0a90f', panel: '#dd940a', sym: '#fffaf0', exp: .98, sky: '#c2ad86' }], ['link', { kind: 'link', w: 1.64, ratio: .5, n: 3, body: '#cfd9f0', exp: 1 }]];
for (const [n, o] of jobs){ const p = await b.newPage(); p.on('console', m => /error/i.test(m.type()) && console.log(m.text())); p.on('pageerror', e => console.log(e.message)); await p.goto('http://localhost:' + srv.address().port + '/'); await p.waitForFunction(() => window.ready);
  const d = await p.evaluate(x => shot(x), o); fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(d.split(',')[1], 'base64')); await p.close(); }
await b.close(); srv.close();
