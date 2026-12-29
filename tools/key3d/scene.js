/* 16.0.0 — la clé USB Amvora et le bas du téléphone, en 3D (three.js, rendu hors ligne : le téléphone ne lit que des images et des vidéos).
   Unités : 1 = 1 cm. Dessin original : corps en aluminium anodisé brossé, vitre noire, symbole Amvora en métal poli, filet de lumière, prise USB-C. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };
const rounded = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
const slab = (w, h, r, d, b) => { const g = new THREE.ExtrudeGeometry(rounded(w - 2 * b, h - 2 * b, Math.max(.001, r - b)), { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 10, curveSegments: 40 }); g.translate(0, 0, -(d - 2 * b) / 2); return g; };
const on = m => { m.castShadow = m.receiveShadow = true; return m; };

/* studio de prise de vue : dôme dégradé, grande boîte à lumière dégradée face à l'objet, réglettes latérales qui dessinent les arêtes */
export function studio(r, o = {}){
  const e = new THREE.Scene(), t = o.turn || 0;
  const soft = (w, h, x, y, z, c, i, k = 1.6) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c).multiplyScalar(i) }, k: { value: k } },
      vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float k; void main(){ vec2 a = smoothstep(vec2(1.), vec2(1. - .55 * k * .5), abs(u)); gl_FragColor = vec4(c * a.x * a.y, 1.); }' })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.add(new THREE.Mesh(new THREE.SphereGeometry(30, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(o.top || '#6f74d8').multiplyScalar(.9) }, b: { value: new THREE.Color(o.low || '#120f33') } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 a, b; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-.5, .9, d.y)), 1.); }' })));
  soft(15, 9, -5 + Math.sin(t) * 6, 7, 12, '#ffffff', 2.6); soft(7, 13, 12, 2 + Math.cos(t) * 2, 7, '#dfe4ff', 3.4); soft(3, 14, -13, 1, 3, '#b3a4ff', 6); soft(16, 2.2, 0, 13, -1, '#ffffff', 9); soft(14, 3, 2, -11, 6, '#6f7cff', 2.2); soft(1.2, 9, 6 + Math.sin(t) * 7, 0, 14, '#ffffff', 5); soft(9, 9, -12 + Math.sin(t) * 5, -4.2, 6.4, '#f1ecff', 2.3, 3.2); soft(8, 12, 11, -2.2, -7.7, '#ccd2ff', 1.5, 2.6);
  const p = new THREE.PMREMGenerator(r); const x = p.fromScene(e, .012, .1, 100).texture; p.dispose(); return x;
}
/* métal brossé : fines stries dans la rugosité, calculées ici (aucune image) */
function brushed(){ const n = 512, c = document.createElement('canvas'); c.width = n; c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++){ let v = 128 + (rnd() - .5) * 90; for (let i = 0; i < n; i++){ if (rnd() < .012) v = 128 + (rnd() - .5) * 90; const k = (j * n + i) * 4, u = Math.max(0, Math.min(255, v + (rnd() - .5) * 18)); d.data[k] = d.data[k + 1] = d.data[k + 2] = u; d.data[k + 3] = 255; } }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.35, 1.1); t.anisotropy = 8; return t; }

/* une surface « plate » d'un vrai objet est très légèrement bombée : c'est ce qui fait glisser la lumière dessus */
function convex(w, h, kx, ky){ const n = 64, d = new Uint16Array(n * n * 4), H = THREE.DataUtils.toHalfFloat; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){ const k = (j * n + i) * 4, x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1; d[k] = H(.5 + x * kx / 2); d[k + 1] = H(.5 + y * ky / 2); d[k + 2] = H(1); d[k + 3] = H(1); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / w, 1 / h); t.offset.set(.5, .5); t.needsUpdate = true; return t; }
export function makeKey(symbol, o = {}){
  const g = new THREE.Group(), br = brushed();
  const alu = new THREE.MeshPhysicalMaterial({ color: o.body || '#6c64ea', metalness: 1, roughness: .46, roughnessMap: br, normalMap: convex(5, 1.9, .34, .2), clearcoat: .5, clearcoatRoughness: .22, envMapIntensity: 1 });
  const steel = new THREE.MeshPhysicalMaterial({ color: '#d9dcea', metalness: 1, roughness: .2, envMapIntensity: 1.2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#07061a', metalness: 0, roughness: .12, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .8, reflectivity: .5, clearcoatNormalMap: convex(3.3, 1.2, .3, .16) });
  const light = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8f7bff').multiplyScalar(o.glow ?? 2.4) });
  /* corps : 5,0 × 1,9 × 0,82 */
  const body = on(new THREE.Mesh(slab(5, 1.9, .62, .82, .13), alu)); body.position.x = 3.3; g.add(body);
  /* filet de lumière tout autour, dans une gorge */
  const ring = new THREE.Mesh(slab(5.015, 1.915, .62, .05, .012), light); ring.position.x = 3.3; g.add(ring);
  const lip = on(new THREE.Mesh(slab(5.01, 1.91, .62, .09, .02), new THREE.MeshPhysicalMaterial({ color: '#0b0b20', metalness: .6, roughness: .5 }))); lip.position.x = 3.3; g.add(lip);
  /* vitre et symbole, sur les deux faces */
  for (const s of [1, -1]){
    const f = new THREE.Group(); f.position.set(2.98, 0, 0); if (s < 0) f.rotation.y = Math.PI;
    const rim = on(new THREE.Mesh(slab(3.36, 1.3, .42, .05, .02), steel)); rim.position.z = .405; f.add(rim);
    const w = on(new THREE.Mesh(slab(3.26, 1.2, .38, .06, .02), glass)); w.position.z = .412; f.add(w);
    if (symbol){ const h = .8, m = new THREE.Mesh(new THREE.PlaneGeometry(h * 556 / 720, h, 1, 1), new THREE.MeshPhysicalMaterial({ color: '#f4f5ff', metalness: 1, roughness: .2, alphaMap: symbol, transparent: true, alphaTest: .35, envMapIntensity: 1.6, emissive: '#8f7bff', emissiveIntensity: .3 })); m.position.z = .446; m.rotation.z = -Math.PI / 2 * s; m.position.x = -.95 * s; f.add(m); }
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.045, 32), light); dot.position.set(1.3 * s, 0, .445); f.add(dot);
    g.add(f);
  }
  /* anneau d'attache au bout */
  const hole = on(new THREE.Mesh(new THREE.TorusGeometry(.2, .045, 20, 60), steel)); hole.position.set(5.24, 0, 0); for (const z of [.41, -.41]){ const h = hole.clone(); h.position.z = z; g.add(h); const d = new THREE.Mesh(new THREE.CircleGeometry(.18, 40), new THREE.MeshBasicMaterial({ color: '#020207', side: THREE.DoubleSide })); d.position.set(5.24, 0, z * 1.004); g.add(d); }
  /* prise USB-C : col, coque creuse, langue */
  const neck = on(new THREE.Mesh(slab(1.02, .42, .2, .2, .04), steel)); neck.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ'); neck.position.x = .76; g.add(neck);
  const outer = rounded(.84, .26, .13), inner = rounded(.76, .18, .09); outer.holes.push(inner);
  const shell = on(new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: .72, bevelEnabled: true, bevelThickness: .012, bevelSize: .008, bevelSegments: 3, curveSegments: 24 }), steel)); shell.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ'); shell.position.x = .04; g.add(shell);
  const back = new THREE.Mesh(new THREE.BoxGeometry(.05, .74, .16), new THREE.MeshBasicMaterial({ color: '#030308' })); back.position.x = .6; g.add(back);
  const tongue = on(new THREE.Mesh(new RoundedBoxGeometry(.5, .6, .06, 3, .02), new THREE.MeshPhysicalMaterial({ color: '#14141c', metalness: .1, roughness: .6 }))); tongue.position.x = .36; g.add(tongue);
  for (let i = 0; i < 6; i++) for (const z of [.033, -.033]){ const c = new THREE.Mesh(new THREE.BoxGeometry(.3, .035, .006), new THREE.MeshPhysicalMaterial({ color: '#e9c46a', metalness: 1, roughness: .25 })); c.position.set(.3, -.25 + i * .1, z); g.add(c); }
  return g;
}

/* le bas du téléphone : le bord porte la prise, l'appareil part vers la gauche. L'entrée de la prise est en x = 0. */
export function makePhone(){
  const g = new THREE.Group(), L = 9, W = 7.6, D = .84;
  const frame = new THREE.MeshPhysicalMaterial({ color: '#8287b8', metalness: 1, roughness: .3, clearcoat: .2, envMapIntensity: 1 });
  const dark = new THREE.MeshBasicMaterial({ color: '#04040c' });
  const b = on(new THREE.Mesh(slab(L, W, 1.15, D, .2), frame)); b.position.x = -L / 2; g.add(b);
  const scr = on(new THREE.Mesh(slab(L - .16, W - .16, 1.07, .06, .02), new THREE.MeshPhysicalMaterial({ color: '#05050f', roughness: .08, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .5 }))); scr.position.set(-L / 2, 0, D / 2 - .012); g.add(scr);
  const c = document.createElement('canvas'); c.width = 900; c.height = 760; const x = c.getContext('2d'); x.fillStyle = '#0a0824'; x.fillRect(0, 0, 900, 760);
  for (const [px, py, r, col] of [[820, 380, 420, '#5a46ff'], [560, 90, 420, '#2f6bff'], [420, 660, 460, '#7a3cff'], [900, 760, 300, '#19c3ff']]){ const q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, col + 'cc'); q.addColorStop(1, col + '00'); x.fillStyle = q; x.fillRect(0, 0, 900, 760); }
  const lit = new THREE.CanvasTexture(c); lit.colorSpace = THREE.SRGBColorSpace; const face = new THREE.Mesh(new THREE.ShapeGeometry(rounded(L - .5, W - .5, .92), 40), new THREE.MeshBasicMaterial({ map: lit, transparent: true, opacity: .82 })); const uv = face.geometry.attributes.uv, po = face.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / (L - .5) + .5, po.getY(i) / (W - .5) + .5); face.position.set(-L / 2, 0, D / 2 + .021); g.add(face);
  const port = new THREE.Mesh(new THREE.ShapeGeometry(rounded(.96, .34, .17), 32), dark); port.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ'); port.position.x = .004; g.add(port);
  const lip = new THREE.Shape(rounded(1.04, .42, .21).getPoints(24)); lip.holes.push(rounded(.96, .34, .17)); const l = new THREE.Mesh(new THREE.ShapeGeometry(lip, 32), new THREE.MeshPhysicalMaterial({ color: '#8f93b5', metalness: 1, roughness: .2 })); l.rotation.copy(port.rotation); l.position.x = .003; g.add(l);
  for (const s of [1, -1]){ const sc = new THREE.Mesh(new THREE.CircleGeometry(.07, 24), new THREE.MeshPhysicalMaterial({ color: '#7c80a4', metalness: 1, roughness: .3 })); sc.rotation.y = Math.PI / 2; sc.position.set(.004, s * .78, 0); g.add(sc);
    for (let i = 0; i < 6; i++){ const h = new THREE.Mesh(new THREE.CircleGeometry(.068, 24), dark); h.rotation.y = Math.PI / 2; h.position.set(.004, s * (1.25 + i * .24), 0); g.add(h); } }
  return g;
}
