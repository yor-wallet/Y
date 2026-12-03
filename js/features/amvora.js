/* AMVORA 20.3.0 — the owner's « Amvora Pay · Maquette » applied to the app (css/amvora.css).
   Skin = <html data-skin="amvora"> (default) or « dyt » (previous look), kept in localStorage « fp_skin » ; the inline script of index.html sets it before the first paint.
   This file: the animated galaxy behind every screen (canvas #gxs, ported from the maquette's gxDraw), and Settings → Appearance → Style. */
const AMV = (() => {
  const root = document.documentElement;
  const on = () => root.getAttribute('data-skin') === 'amvora';
  const set = v => { try { localStorage.setItem('fp_skin', v); } catch (e) { /* rien */ } root.setAttribute('data-skin', v === 'amvora' ? 'amvora' : 'dyt'); if (typeof applyTheme === 'function') applyTheme(typeof savedThemeMode === 'function' ? savedThemeMode() : 'light'); start(); const n = document.getElementById('bottom-nav'); if (n) n.removeAttribute('data-v12'); if (typeof R !== 'undefined' && R.current && R.current()) R.go(R.current(), { force: true }); };
  const tone = () => root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const rnd = (() => { let s = 20261203; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const STARS = [...Array(150)].map(() => ({ x: rnd(), y: rnd(), r: .3 + rnd() * 1.15, p: rnd() * 6.28, s: .5 + rnd() * 1.8, c: rnd() }));
  const ARMS = [...Array(480)].map((_, i) => { const arm = i % 2, d = Math.pow(rnd(), .72), sp = (1 - d) * .2 + .05; return { d, a: arm * Math.PI + d * 4.8 + (rnd() - .5) * sp * 6, o: (rnd() - .5) * sp * 1.6, r: .4 + rnd() * 1.5 * (1 - d * .5), c: rnd(), p: rnd() * 6.28 }; });
  let cv = null, raf = 0, last = 0, px = 0, py = 0, shoot = null, nextShoot = 2500;
  function draw(t) {
    if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const dark = tone() === 'dark';
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = dark ? '#050506' : '#F5F5F7'; g.fillRect(0, 0, w, h);
    const cx = w * .5 + px * 12, cy = h * .235 + py * 10, R = w * .95;
    const neb = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); };
    const k = t * .00006;
    if (dark) { neb(cx + Math.cos(k) * R * .25, cy + Math.sin(k * 1.3) * R * .1, R * .85, 'rgba(229,20,27,.20)'); neb(cx - R * .55, cy + R * .75, R * .75, 'rgba(130,0,12,.26)'); neb(cx + R * .5, cy + R * 1.2, R * .55, 'rgba(255,255,255,.035)'); }
    else { neb(cx + Math.cos(k) * R * .25, cy, R * .85, 'rgba(229,20,27,.09)'); neb(cx - R * .5, cy + R * .85, R * .6, 'rgba(11,11,13,.045)'); }
    STARS.forEach(s => { const a = .2 + .8 * Math.abs(Math.sin(t * .0011 * s.s + s.p)); g.globalAlpha = a * (dark ? .95 : .45); g.fillStyle = dark ? (s.c > .86 ? '#FFB3B3' : '#FFFFFF') : (s.c > .72 ? '#E5141B' : '#2E2E34'); g.beginPath(); g.arc(s.x * w, s.y * h, s.r * .95, 0, 6.283); g.fill();
      if (s.c > .965 && dark) { g.globalAlpha = a * .5; g.fillRect(s.x * w - 4, s.y * h - .3, 8, .6); g.fillRect(s.x * w - .3, s.y * h - 4, .6, 8); } });
    g.save(); g.translate(cx, cy); g.rotate(-.42); if (dark) g.globalCompositeOperation = 'lighter';
    ARMS.forEach(p => { const a = p.a + t * .000028 / (p.d + .22), rr = p.d * R * (1 + p.o), x = Math.cos(a) * rr, y = Math.sin(a) * rr * .36;
      g.globalAlpha = (1 - p.d * .72) * (.5 + .5 * Math.sin(t * .0021 + p.p)) * (dark ? .85 : .5);
      g.fillStyle = dark ? (p.d < .16 ? '#FFFFFF' : p.c > .55 ? '#FF3B3B' : p.c > .25 ? '#FF8A80' : '#FFFFFF') : (p.d < .14 ? '#E5141B' : p.c > .5 ? '#E5141B' : p.c > .22 ? '#1A1A1F' : '#FF6B6B');
      g.fillRect(x, y, p.r, p.r); });
    g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, R * .26);
    if (dark) { cg.addColorStop(0, 'rgba(255,236,236,.5)'); cg.addColorStop(.22, 'rgba(255,59,59,.24)'); cg.addColorStop(1, 'rgba(229,20,27,0)'); } else { cg.addColorStop(0, 'rgba(255,255,255,.9)'); cg.addColorStop(.3, 'rgba(255,107,107,.18)'); cg.addColorStop(1, 'rgba(229,20,27,0)'); }
    g.fillStyle = cg; g.beginPath(); g.ellipse(cx, cy, R * .26, R * .14, -.42, 0, 6.283); g.fill();
    if (shoot) { const q = (t - shoot.t0) / 950; if (q > 1) shoot = null; else { const x = shoot.x + q * shoot.dx, y = shoot.y + q * shoot.dy, tx = x - shoot.dx * .28, ty = y - shoot.dy * .28, lg = g.createLinearGradient(x, y, tx, ty);
      lg.addColorStop(0, dark ? 'rgba(255,255,255,.95)' : 'rgba(229,20,27,.85)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = lg; g.lineWidth = 1.7; g.lineCap = 'round'; g.globalAlpha = Math.sin(q * Math.PI); g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.globalAlpha = 1; } }
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (document.hidden || t - last < 33) return; last = t;
    if (!shoot && t > nextShoot && !RM && cv) { const w = cv.clientWidth, h = cv.clientHeight, dir = Math.random() > .5 ? 1 : -1; shoot = { t0: t, x: w * (dir > 0 ? .1 + Math.random() * .4 : .5 + Math.random() * .4), y: h * (.04 + Math.random() * .25), dx: dir * w * .5, dy: h * .2 }; nextShoot = t + 3200 + Math.random() * 4800; }
    draw(t);
  }
  function start() {
    if (!on()) { if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; } return; }
    if (!cv) { cv = document.getElementById('gxs') || document.createElement('canvas'); cv.id = 'gxs'; cv.setAttribute('aria-hidden', 'true'); if (!cv.isConnected) document.body.insertBefore(cv, document.body.firstChild); }
    if (RM) { requestAnimationFrame(t => draw(t)); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  document.addEventListener('pointermove', e => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; }, { passive: true });
  addEventListener('resize', () => draw(performance.now()));
  new MutationObserver(() => { if (on() && RM) draw(performance.now()); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  return { on, set, start };
})();
