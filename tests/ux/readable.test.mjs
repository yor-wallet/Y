/* 20.9.14 — lisibilité : sur les écrans du verre (matière par défaut, thème sombre) et sur la page de présentation, aucun texte visible
   n'a un contraste inférieur à 4,5:1 (3:1 pour le gros texte), norme WCAG AA. Un texte au rapport 1 (posé sur une image ou
   transparent, donc non mesurable) n'est pas compté. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 6).join(' | ')); });
const MEASURE = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] == null ? 1 : p[3] }; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const over = (f, bg) => ({ r: f.r * f.a + bg.r * (1 - f.a), g: f.g * f.a + bg.g * (1 - f.a), b: f.b * f.a + bg.b * (1 - f.a), a: 1 });
  const bgOf = el => { let stack = []; for (let e = el; e; e = e.parentElement){ const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0){ stack.push(c); if (c.a === 1) break; } } let base = { r: 12, g: 12, b: 14, a: 1 }; if (!stack.length || stack[stack.length - 1].a < 1){ const hb = parse(getComputedStyle(document.body).backgroundColor); if (hb && hb.a === 1) base = hb; else { const th = document.documentElement.getAttribute('data-theme'); base = th === 'light' ? { r: 245, g: 245, b: 247, a: 1 } : base; } } let c = base; for (let i = stack.length - 1; i >= 0; i--) c = over(stack[i], c); return c; };
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());){
    const txt = n.nodeValue.trim(); if (!txt) continue; const el = n.parentElement; if (!el) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
    let op = 1; for (let e = el; e; e = e.parentElement){ op *= Number(getComputedStyle(e).opacity); }
    const fg = parse(cs.color); if (!fg) continue; fg.a *= op; const bg = bgOf(el); const f = over(fg, bg);
    const l1 = lum(f), l2 = lum(bg); const ratio = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
    const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
    if (ratio < (big ? 3 : 4.5)) out.push({ t: txt.slice(0, 28), r: +ratio.toFixed(2), cls: (el.className && el.className.toString().slice(0, 30)) || el.tagName, c: cs.color });
  }
  return out;
};
const real = a => a.filter(x => x.r > 1.01);
{
  const { ctx, page } = await openApp(b, url, { lang: 'fr', settle: 900, admin: true, theme: 'dark', mat: 'glass' });
  for (const scr of ['home', 'history', 'wallet', 'exchange', 'account', 'settings', 'notifications'])
    await ok('verre sombre · ' + scr + ' : tous les textes se lisent', async () => {
      await page.evaluate(s => R.go(s, { force: true }), scr); await page.waitForTimeout(900);
      const bad = real(await page.evaluate(MEASURE)); assert.deepEqual(bad, []);
    });
  await ctx.close();
}
for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]){
  const ctx = await b.newContext({ viewport: vp }); const page = await ctx.newPage();
  await page.goto(url + '/welcome/index.html', { waitUntil: 'load' }); await page.waitForTimeout(1500);
  await ok('page de présentation ' + vp.width + ' px : tous les textes se lisent', async () => {
    const H = await page.evaluate(() => document.documentElement.scrollHeight); const bad = [];
    for (let y = 0; y < Math.min(H, 6000); y += 600){ await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(250); bad.push(...real(await page.evaluate(MEASURE))); }
    assert.deepEqual(bad, []);
  });
  await ctx.close();
}
await b.close(); srv.close();
console.log(failed ? failed + ' FAILED' : 'all passed'); process.exit(failed ? 1 : 0);
