/* 20.1.1.76 — « intègre ça avec un effet de mouvement en continu, tu peux choisir où mettre » (propriétaire, 23/12/2026) : les fonds « rubans »
   (dessin original : tools/make-ribbons.py), en bleu, bleu nuit et blanc bleuté.
   Ce que ce test garde : la bonne couleur à chaque place ; un mouvement continu, lent, sans fin et sans raccord visible ; aucun calcul du
   processeur (transform et opacity seulement, plus de boucle JavaScript) ; pas de saut quand l'écran se redessine ; les textes restent lisibles
   à tout moment du mouvement ; tout s'arrête en mode économie et en mouvement réduit. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, openApp } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { srv, url } = await serve(); const browser = await launch(); let failed = 0;
const ok = (n, f) => f().then(() => console.log('  ok  ', n), e => { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 6).join(' | ')); });
/* fin de la transition d'entrée : pendant le glissement l'écran est plein, et décalé */
const still = pg => pg.waitForFunction(() => !document.querySelector('.ios-entering,.ios-leaving'), null, { timeout: 8000 });
const wait = ms => new Promise(r => setTimeout(r, ms));

/* [compte, écran, hôte, ton en clair, ton en sombre] */
const PLACES = [
  ['any', '', '#aurora', 'snow', 'black'],                              /* fond de toutes les pages */
  ['user', 'home', '#home .om-hero', 'blue', 'blue'],                   /* accueil : solde en rials */
  ['user', 'home', '#home .om-pr.t-indigo', 'blue', 'blue'],
  ['user', 'home', '#home .om-pr.t-ink', 'black', 'black'],
  ['user', 'home', '#home .om-pr.t-wine', 'black', 'black'],
  ['admin', 'home', '#home .ah-bal', 'blue', 'blue'],                   /* accueil de l'administrateur */
  ['user', 'crypto', '#crypto .am-bal', 'black', 'black'],              /* zone crypto : la carte noire */
  ['user', 'wallet', '#wallet .lt-wbal', 'black', 'black'],
  ['lock', '', '.yl-lock', 'blue', 'black'],                            /* verrou : comme un fond d'écran de téléphone */
];

/* ce que montre un hôte : calque, images, animations, vitesse */
const read = sel => {
  const h = document.querySelector(sel); if (!h) return null;
  const box = h.querySelector(':scope > .rb'), l = box && box.querySelector(':scope > i'); if (!l) return { none: true };
  const url = s => (s.match(/url\("?([^")]+)"?\)/) || ['', ''])[1].split('/').slice(-2).join('/');
  /* longueur du trajet : lue à la fin de l'animation, puis on la remet où elle était */
  let travel = 0; const go = l.getAnimations().find(x => /^rbRun/.test(x.animationName));
  if (go) { const t = go.currentTime; const tm = go.effect.getTiming(); go.pause(); go.currentTime = tm.delay + tm.duration * .999999; travel = -new DOMMatrix(getComputedStyle(l).transform).m42; go.currentTime = t; go.play(); }
  const l2 = l.nextElementSibling, a = getComputedStyle(l), b = l2 ? getComputedStyle(l2) : null, r = l.getBoundingClientRect(), hr = h.getBoundingClientRect(), br = box.getBoundingClientRect();
  const an = [l, l2].filter(Boolean).flatMap(e => e.getAnimations()).map(x => { const t = x.effect.getTiming(), k = x.effect.getKeyframes();
    return { name: x.animationName, it: t.iterations === Infinity ? 'inf' : t.iterations, dur: t.duration, state: x.playState, ease: k[0].easing,
      props: [...new Set(k.flatMap(f => Object.keys(f)))].filter(p => !['offset', 'easing', 'composite', 'computedOffset'].includes(p)) }; });
  return { travel, a: url(a.backgroundImage), b: b ? url(b.backgroundImage) : '', an, h: r.height, w: r.width,
    cover: Math.max(Math.abs(br.left - hr.left), Math.abs(br.top - hr.top), Math.abs(br.right - hr.right), Math.abs(br.bottom - hr.bottom)), hostH: br.height,
    hidden: box.getAttribute('aria-hidden') === 'true' || !!box.closest('[aria-hidden="true"]'), pe: getComputedStyle(box).pointerEvents };
};
/* met tous les rubans à une étape du mouvement : p = part du trajet (0 à 1), g = lumière (0 : image a, 1 : image b) */
const pose = ([p, g]) => { document.getAnimations().filter(a => /^rb/.test(a.animationName || '')).forEach(a => { const { duration: d, delay } = a.effect.getTiming(); a.pause(); a.currentTime = delay + (/^rbRun/.test(a.animationName) ? p : g) * d; }); };
const freeRun = () => document.getAnimations().filter(a => /^rb/.test(a.animationName || '')).forEach(a => a.play());

const bench = await (await browser.newContext()).newPage();              /* page à part pour lire les pixels */
const shot = async (page, sel) => { const e = page.locator(sel).first(); const b = await e.boundingBox(); const v = page.viewportSize();
  const clip = { x: Math.max(0, b.x), y: Math.max(0, b.y) }; clip.width = Math.min(v.width, b.x + b.width) - clip.x; clip.height = Math.min(v.height, b.y + b.height) - clip.y;
  return { png: (await page.screenshot({ clip, animations: 'allow' })).toString('base64'), clip }; };
const diff = (a, b) => bench.evaluate(async ([a, b]) => {
  const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const A = await px(a), B = await px(b); let s = 0, n = 0; const h = new Uint32Array(256);
  for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); s += d; n++; h[d]++; }
  let c = 0, p = 255; for (; p > 0; p--) { c += h[p]; if (c > n * .002) break; } return { mean: s / n, p998: p };
}, [a, b]);

/* textes d'un hôte : rectangle, couleur, taille */
/* un texte passé sous la barre du bas n'est pas lu à cet endroit : on fait défiler */
const texts = sel => { const nav = document.querySelector('#bottom-nav'), nb = nav && nav.getBoundingClientRect(), under = r => !!nb && nb.height > 0 && sel !== '#bottom-nav' && r.bottom > nb.top && r.top < nb.bottom; const h = document.querySelector(sel), out = []; const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.nodeValue.trim()) continue; const e = n.parentElement, c = getComputedStyle(e); if (c.visibility === 'hidden' || c.display === 'none' || e.closest('[aria-hidden="true"],svg')) continue;
    /* un texte posé sur sa propre surface pleine (bouton blanc, champ) n'est pas concerné */
    let own = false; for (let q = e; q && q !== h; q = q.parentElement) { const bg = getComputedStyle(q); const al = (bg.backgroundColor.match(/[\d.]+/g) || []); if ((al.length === 3 || +al[3] > .9) || /gradient/.test(bg.backgroundImage)) { own = true; break; } } if (own) continue;
    let op = 1; for (let q = e; q && q !== h; q = q.parentElement) op *= +getComputedStyle(q).opacity;
    const rg = document.createRange(); rg.selectNodeContents(n); for (const r of rg.getClientRects()) if (r.width > 3 && r.height > 3 && !under(r)) out.push({ t: n.nodeValue.trim().slice(0, 22), x: r.left, y: r.top, w: r.width, h: r.height, col: c.color, op, size: parseFloat(c.fontSize), bold: +c.fontWeight >= 700 }); }
  return out; };
const contrast = (s, list) => bench.evaluate(async ([s, clip, list]) => {
  const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, L = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  return list.map(t => { const x = Math.max(0, Math.round(t.x - clip.x)), y = Math.max(0, Math.round(t.y - clip.y)), w = Math.min(c.width - x, Math.round(t.w)), h = Math.min(c.height - y, Math.round(t.h)); if (w < 3 || h < 3) return null;
    const m = t.col.match(/[\d.]+/g).map(Number), al = (m.length > 3 ? m[3] : 1) * t.op, d = g.getImageData(x, y, w, h).data, r = [];
    for (let k = 0; k < d.length; k += 4) { const f = [0, 1, 2].map(j => m[j] * al + d[k + j] * (1 - al)), a = L(...f), b = L(d[k], d[k + 1], d[k + 2]); r.push((Math.max(a, b) + .05) / (Math.min(a, b) + .05)); }
    r.sort((p, q) => p - q); return { t: t.t, col: t.col, need: t.size >= 24 || (t.bold && t.size >= 18.6) ? 3 : 4.5, p3: r[Math.floor(r.length * .03)], min: r[0] }; }).filter(Boolean);
}, [s.png, s.clip, list]);

await ok('fichiers : six images nettes (1290 px) et légères (moins de 80 Ko), gardées hors ligne pour le bleu, le noir et le blanc', async () => {
  for (const c of ['blue', 'black', 'snow']) for (const p of 'ab') { const f = path.join(ROOT, 'assets/ribbons', c + '-' + p + '.webp'); assert.ok(fs.existsSync(f), f + ' manque'); assert.ok(fs.statSync(f).size < 80 * 1024, f + ' trop lourd'); }
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const c of ['blue', 'black', 'snow']) for (const p of 'ab') assert.ok(sw.includes('assets/ribbons/' + c + '-' + p + '.webp'), c + '-' + p + ' absent de la copie hors ligne');
});

for (const theme of (process.env.UX_THEME || 'light,dark').split(',')) {
  console.log('\n[' + theme + ']');
  const tone = p => p[theme === 'light' ? 3 : 4];
  const S = {};
  S.user = await openApp(browser, url, { cores: 8, theme, lang: 'fr', width: 390, height: 844 });
  S.admin = await openApp(browser, url, { cores: 8, theme, lang: 'fr', width: 390, height: 844, admin: true });
  S.lock = await openApp(browser, url, { cores: 8, theme, lang: 'fr', width: 390, height: 844, unlock: false });
  await S.lock.page.waitForSelector('.yl-lock.yl-in', { timeout: 15000 }).catch(() => {}); await S.lock.page.waitForTimeout(1500);
  const at = async p => { const s = S[p[0] === 'any' ? 'user' : p[0]]; if (p[1]) { await s.page.evaluate(i => { if (R.current() !== i) R.go(i, { force: true }); }, p[1]); await wait(700);
      await s.page.evaluate(q => { const e = document.querySelector(q); if (!e) return; const st = e.closest('.om-prs'); if (st) st.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); e.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' }); }, p[2]); await wait(700); } return s.page; };

  await ok('chaque place a son ruban, de la bonne couleur, sous le contenu et sans gêner le toucher', async () => {
    const bad = [];
    for (const p of PLACES) { const pg = await at(p); await still(pg); const r = await pg.evaluate(read, p[2]);
      if (!r) { bad.push(p[2] + ' introuvable'); continue; } if (r.none) { bad.push(p[2] + ' : pas de ruban'); continue; }
      if (r.a !== 'ribbons/' + tone(p) + '-a.webp') bad.push(p[2] + ' : ' + r.a);
      if (r.b && r.b !== 'ribbons/' + tone(p) + '-b.webp') bad.push(p[2] + ' : seconde image ' + r.b);
      if (r.cover > 1.5) bad.push(p[2] + ' : ne couvre pas la surface (' + r.cover + ' px)');
      if (r.travel && r.h - r.travel < r.hostH - .5) bad.push(p[2] + ' : calque trop court pour boucler (' + Math.round(r.h) + ' px, trajet ' + Math.round(r.travel) + ', hôte ' + Math.round(r.hostH) + ')');
      if (r.h > 2.5 * Math.max(r.hostH, r.travel)) bad.push(p[2] + ' : calque inutilement grand (' + Math.round(r.h) + ' px)');
      if (!r.hidden || r.pe !== 'none') bad.push(p[2] + ' : lu par les lecteurs d’écran ou touchable'); }
    assert.equal(bad.length, 0, bad.join(' | '));
  });

  await ok('mouvement continu, lent, sans fin, par le compositeur seulement (transform, opacity)', async () => {
    const bad = [];
    for (const p of PLACES) { const pg = await at(p); await still(pg); const r = await pg.evaluate(read, p[2]); if (!r || r.none) { bad.push(p[2] + ' : pas de ruban'); continue; }
      const run = r.an.find(a => /^rbRun/.test(a.name)); if (!run) { bad.push(p[2] + ' : immobile'); continue; }
      const v = r.travel / (run.dur / 1000); if (v < 6 || v > 26) bad.push(p[2] + ' : ' + v.toFixed(1) + ' px/s');
      if (run.ease !== 'linear') bad.push(p[2] + ' : ' + run.ease);
      r.an.forEach(a => { if (a.it !== 'inf' || a.state !== 'running') bad.push(p[2] + ' ' + a.name + ' : ' + a.it + ' ' + a.state); if (a.props.some(k => k !== 'transform' && k !== 'opacity')) bad.push(p[2] + ' : ' + a.props); }); }
    assert.equal(bad.length, 0, bad.join(' | '));
  });

  await ok('on le voit bouger, et la boucle revient au départ sans raccord', async () => {
    for (const p of PLACES.filter(x => ['#aurora', '#home .ah-bal', '.yl-lock'].includes(x[2]))) {
      const page = await at(p); if (p[2] === '#aurora') { await page.evaluate(() => R.go('settings', { force: true })); await wait(700); }
      await page.evaluate(pose, [0, 0]); const a = await shot(page, p[2]);
      await page.evaluate(pose, [.12, 0]); const b = await shot(page, p[2]);
      await page.evaluate(pose, [.999999, 0]); const c = await shot(page, p[2]); await page.evaluate(freeRun);
      const mv = await diff(a.png, b.png), lp = await diff(a.png, c.png);
      assert.ok(mv.mean > (p[2] === '#aurora' ? .4 : 3), p[2] + ' : image presque fixe (' + mv.mean.toFixed(2) + ')');
      assert.ok(lp.mean < .8 && lp.p998 <= 10, p[2] + ' : raccord visible (' + JSON.stringify(lp) + ')');
    }
  });

  await ok('aucun écran ne cache le fond de la page (surface pleine sur plus de 60 % de la hauteur)', async () => {
    const page = S.user.page, bad = [];
    for (const id of ['home', 'crypto', 'wallet', 'markets', 'history', 'svc', 'settings', 'account', 'notifications', 'vault', 'withdraw-bank', 'deposit']) {
      await page.evaluate(i => R.go(i, { force: true }), id); await wait(60); await still(page);
      const r = await page.evaluate(() => { const s = document.querySelector('.screen.active'), out = []; if (!s) return out;
        for (const e of [s, ...s.querySelectorAll('*')]) { const b = e.getBoundingClientRect(); if (b.width < innerWidth * .92 || b.height < innerHeight * .6) continue; const m = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []); if ((m.length === 3 ? 1 : +m[3]) > .6) out.push(String(e.id || e.className).slice(0, 40)); } return out; });
      if (r.length) bad.push(id + ' : ' + r); }
    await page.evaluate(() => R.go('home', { force: true })); await wait(500); assert.equal(bad.length, 0, bad.join(' | '));
  });

  await ok('l’écran se redessine : le fond continue là où il était', async () => {
    const page = S.admin.page; await page.evaluate(() => R.go('home', { force: true })); await wait(700);
    const y = () => page.evaluate(() => { const l = document.querySelector('#home .ah-bal > .rb > i'); return l && { y: new DOMMatrix(getComputedStyle(l).transform).m42, h: l.getBoundingClientRect().width * 900 / 430, d: l.getAnimations()[0].effect.getTiming().duration, t: performance.now() }; });
    const a = await y(); assert.ok(a, 'pas de ruban'); await wait(1200); await page.evaluate(() => R.go('home', { force: true })); await wait(300); const b = await y();
    const want = (b.t - a.t) / a.d * a.h; let got = a.y - b.y; if (got < 0) got += a.h;
    assert.ok(Math.abs(got - want) < 2.5, 'saut de ' + (got - want).toFixed(1) + ' px');
  });

  await ok('les textes restent lisibles pendant tout le trajet (clair de la lumière compris)', async () => {
    const bad = [];
    const pages = [['user', 'home'], ['user', 'settings'], ['user', 'history'], ['user', 'wallet'], ['user', 'svc'], ['admin', 'home'], ['admin', 'transfers']].map(([a, i]) => [a, i, '#' + i + '.screen.active']);
    for (const p of [...PLACES.filter(x => x[0] !== 'any'), ...pages]) { const page = await at(p); const list = await page.evaluate(texts, p[2]); if (!list.length) { bad.push(p[2] + ' : aucun texte lu'); continue; }
      await page.evaluate(q => { const s = document.createElement('style'); s.id = 'rb-test'; s.textContent = q + ' *{color:transparent!important;-webkit-text-fill-color:transparent!important}' + q + ' :is(svg,img){visibility:hidden!important}'; document.head.appendChild(s); }, p[2]);
      const worst = {};
      for (const g of [0, 1]) for (let k = 0; k < 10; k++) { await page.evaluate(pose, [k / 10, g]); const s = await shot(page, p[2]);
        for (const r of await contrast(s, list)) { const w = worst[r.t] || (worst[r.t] = { need: r.need, p3: 99, min: 99, col: r.col }); w.p3 = Math.min(w.p3, r.p3); w.min = Math.min(w.min, r.min); } }
      await page.evaluate(() => { document.getElementById('rb-test').remove(); }); await page.evaluate(freeRun);
      for (const [t, w] of Object.entries(worst)) if (w.p3 < w.need) bad.push(p[2] + ' « ' + t + ' » ' + w.p3.toFixed(2) + ' < ' + w.need + ' ' + w.col); }
    assert.equal(bad.length, 0, bad.length + ' : ' + bad.slice(0, 16).join(' | '));
  });

  await ok('mode économie : tout s’arrête, l’image reste', async () => {
    /* un vrai téléphone faible (4 cœurs) : c'est l'application qui passe en économie */
    const { ctx, page } = await openApp(browser, url, { cores: 4, theme, lang: 'fr', width: 390, height: 844 });
    const r = await page.evaluate(() => ({ lite: document.documentElement.classList.contains('w-lite'), n: document.getAnimations().filter(a => /^rb/.test(a.animationName || '')).length, img: getComputedStyle(document.querySelector('#home .om-hero > .rb > i')).backgroundImage }));
    await ctx.close(); assert.equal(r.lite, true, 'pas en économie'); assert.equal(r.n, 0); assert.match(r.img, /blue-a/);
  });
  for (const k of Object.keys(S)) { const e = S[k].logs.filter(l => /PAGEERROR|CSP/.test(l)); if (e.length) { failed++; console.log('  FAIL erreurs de page (' + k + ')', e[0]); } await S[k].ctx.close(); }
}

await ok('mouvement réduit : aucun ruban ne bouge', async () => {
  const { ctx, page } = await openApp(browser, url, { cores: 8, theme: 'light', lang: 'fr', width: 390, height: 844, reduced: true });
  const n = await page.evaluate(() => [document.querySelectorAll('.rb > i').length, document.getAnimations().filter(a => /^rb/.test(a.animationName || '')).length]);
  await ctx.close(); assert.ok(n[0] >= 2, 'rubans présents : ' + n[0]); assert.equal(n[1], 0);
});

/* « que tout tourne sans fatiguer le processeur » : au repos, un écran ne doit plus rien recalculer. Avant (20.1.1.75), sur un téléphone à 8 cœurs :
   60 recalculs de style par seconde sur chaque écran, 60 à 110 ms de travail par seconde. Seule la puce graphique bouge les fonds. */
await ok('au repos, rien n’est recalculé : ni dessin en JavaScript, ni style, sur aucun écran', async () => {
  const bad = [];
  for (const [name, o] of [['accueil', {}], ['accueil administrateur', { admin: true }], ['crypto', { start: 'crypto' }], ['portefeuille', { start: 'wallet' }], ['verrou', { unlock: false }], ['connexion', { signedOut: true }]]) {
    const { ctx, page } = await openApp(browser, url, { cores: 8, theme: 'dark', lang: 'fr', width: 390, height: 844, ...o });
    if (await page.$$eval('#aurora canvas', l => l.length)) bad.push(name + ' : l’ancien dessin (canvas) est encore là');
    const c = await ctx.newCDPSession(page); await c.send('Performance.enable'); const styles = async () => (await c.send('Performance.getMetrics')).metrics.find(m => m.name === 'RecalcStyleCount').value;
    await wait(6500); await page.evaluate(() => document.dispatchEvent(new Event('pointerdown', { bubbles: true })));   /* les annonces qui avancent (une toutes les 5 s) ne sont pas une boucle : en pause 8 s après un toucher */
    await wait(700); const a = await styles();
    const raf = await page.evaluate(() => new Promise(r => { let n = 0; const f = window.requestAnimationFrame; window.requestAnimationFrame = cb => { n++; return f(cb); }; setTimeout(() => { window.requestAnimationFrame = f; r(n); }, 3000); }));
    const per = (await styles() - a) / 3, who = await page.evaluate(() => [...new Set(document.getAnimations().filter(x => x.playState === 'running' && x.effect.getKeyframes().some(k => Object.keys(k).some(q => !['offset', 'easing', 'composite', 'computedOffset', 'transform', 'opacity', 'translate', 'scale', 'rotate'].includes(q)))).map(x => x.animationName))]);
    if (raf > 6) bad.push(name + ' : ' + raf + ' images demandées en 3 s'); if (per > 4) bad.push(name + ' : ' + per.toFixed(0) + ' recalculs de style par seconde'); if (who.length) bad.push(name + ' : boucle repeinte ' + who);
    await ctx.close(); }
  assert.equal(bad.length, 0, bad.join(' | '));
});

await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
