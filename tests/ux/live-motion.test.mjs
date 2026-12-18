/* 20.1.1.2 — mouvement en temps réel (demande du propriétaire, 06/12/2026 : « أنيميشن حقيقي ريلي تايم ») :
   - les prix et les valeurs des listes (accueil, marchés) suivent le flux en direct chiffre par chiffre (les chiffres qui changent glissent
     vers le haut quand ça monte, vers le bas quand ça baisse), comme le solde ; le texte réel reste dans l'élément (lecteurs d'écran) ;
   - seulement ce qui se voit : un écran caché ou une ligne hors de l'écran ne joue aucune animation ;
   - « Échanger » : l'anneau des 30 secondes tourne en continu (plus de saut d'une seconde) ; « inverser » croise les deux cartes et tourne l'icône ;
   - réduire les animations : plus aucun mouvement, les valeurs changent simplement. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 6).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));

/* watch the active screen for `ms`: digit-roll overlays (where, how long they live), animations started on hidden screens, values never unreadable */
const watch = (page, ms) => page.evaluate(async ms => {
  const scr = document.querySelector('.screen.active'), born = new Map(), life = [], where = new Set();
  let hidden = 0, bad = 0, maxPer = 0;
  const mo = new MutationObserver(l => { for (const m of l){
    m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('m-odo') && n.parentElement){ born.set(n, performance.now()); const h = n.parentElement; where.add(h.hasAttribute('data-omx-total') ? 'total' : h.hasAttribute('data-omx-v') ? 'v' : h.hasAttribute('data-omx-p') ? 'p' : h.className); } });
    m.removedNodes.forEach(n => { if (born.has(n)){ life.push(performance.now() - born.get(n)); born.delete(n); } });
  } });
  mo.observe(document.body, { subtree: true, childList: true });
  const seen = new WeakSet(document.getAnimations()), t0 = performance.now();
  while (performance.now() - t0 < ms){
    await new Promise(r => requestAnimationFrame(r));
    for (const a of document.getAnimations()){
      if (seen.has(a)) continue; seen.add(a);
      const t = a.effect && a.effect.target, s = t && t.closest && t.closest('.screen');
      if (s && !s.classList.contains('active') && !s.classList.contains('ios-leaving')) hidden++;
    }
    for (const el of scr.querySelectorAll('[data-omx-v],[data-omx-p],[data-omx-total]')){
      maxPer = Math.max(maxPer, el.querySelectorAll(':scope > .m-odo').length);
      const txt = [...el.childNodes].filter(x => !(x.classList && x.classList.contains('m-odo'))).map(x => x.textContent).join('');
      if (!/•/.test(txt) && !/\d/.test(txt)) bad++;
    }
  }
  mo.disconnect();
  return { where: [...where], life: life.map(x => Math.round(x)), open: born.size, hidden, bad, maxPer };
}, ms);

{
  console.log('\n[prix en direct, chiffre par chiffre]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'ar', theme: 'dark', settle: 1200, admin: true, ticker: true, tickRate: 500 });
  await page.evaluate(() => { Runtime.hideBalance = false; R.go('crypto', { force: true }); }); await wait(1600);
  await ok('accueil : les valeurs des lignes et les pourcentages roulent chiffre par chiffre (plus seulement le solde)', async () => {
    const r = await watch(page, 3500);
    assert.ok(r.where.includes('v'), 'valeur de ligne : ' + JSON.stringify(r));
    assert.ok(r.where.includes('p'), 'pourcentage : ' + JSON.stringify(r));
    assert.equal(r.bad, 0, 'une valeur est restée sans chiffre');
    assert.ok(r.maxPer <= 1, 'un seul calque à la fois par valeur');
    assert.ok(r.life.length > 0 && Math.max(...r.life) < 900, 'chaque calque disparaît vite : ' + r.life.join(','));
  });
  await ok('accueil : le texte réel reste dans l’élément et le calque est caché aux lecteurs d’écran', async () => {
    const r = await page.evaluate(async () => {
      for (let i = 0; i < 80; i++){ const o = document.querySelector('#crypto [data-omx-v] > .m-odo'); if (o) return { aria: o.getAttribute('aria-hidden'), real: [...o.parentElement.childNodes].filter(x => x !== o).map(x => x.textContent).join('') }; await new Promise(r => setTimeout(r, 50)); }
      return null;
    });
    assert.ok(r, 'aucun calque vu'); assert.equal(r.aria, 'true'); assert.match(r.real, /\$\d/);
  });
  await ok('marchés : les prix visibles roulent ; l’accueil caché ne joue plus aucune animation', async () => {
    await page.evaluate(() => R.go('markets', { force: true })); await wait(1400);
    const r = await watch(page, 3000);
    assert.ok(r.where.includes('v'), JSON.stringify(r));
    assert.equal(r.hidden, 0, 'animations sur un écran caché : ' + r.hidden);
  });
  await ok('marchés : une ligne sous le bas de l’écran change sans animation', async () => {
    const r = await page.evaluate(async () => {
      const vh = innerHeight, rows = [...document.querySelectorAll('#markets [data-omx-v]')].filter(e => e.getBoundingClientRect().top > vh + 20);
      let seen = 0; const t0 = performance.now();
      while (performance.now() - t0 < 2500){ await new Promise(r => requestAnimationFrame(r)); seen += rows.filter(e => e.querySelector('.m-odo') || e.classList.contains('lv-up') || e.classList.contains('lv-dn')).length; }
      return { n: rows.length, seen };
    });
    assert.ok(r.n > 0, 'il faut des lignes hors écran'); assert.equal(r.seen, 0);
  });
  assert.deepEqual(logs.filter(l => /PAGEERROR/.test(l)), []);
  await ctx.close();
}
/* the overlay, once its digits have arrived, must draw exactly the figure underneath (same place, size, colour, order — also in Arabic):
   catch an overlay, stop the live feed, finish the motion, photograph the figure with the overlay, then without it; compare the pixels in the page */
async function sameAsReal(page, sel){
  const got = await page.evaluate(async sel => {
    /* 20.1.1.19 — la rangée Services pousse la liste des actifs vers le bas : une ligne sous le bas de l'écran ne joue (à raison) aucune animation,
       on amène donc d'abord la figure choisie à l'écran, comme le ferait la personne en faisant défiler */
    const first = document.querySelector('.screen.active ' + sel), fr = first && first.getBoundingClientRect();
    if (first && (fr.top <= 0 || fr.bottom >= innerHeight)) first.scrollIntoView({ block: 'center' });
    for (let i = 0; i < 240; i++){
      const o = [...document.querySelectorAll('.screen.active ' + sel + ' > .m-odo')].find(x => { const r = x.parentElement.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
      if (o){
        MOTION.setText = () => false; MOTION.setHTML = () => false; MOTION.patchList = () => true;      /* the feed no longer writes */
        const el = o.parentElement;
        for (const a of document.getAnimations()) try { a.finish(); } catch (e) {}
        el.classList.remove('lv-up', 'lv-dn'); el.setAttribute('data-probe', '1'); clearTimeout(el.__odo && el.__odo.t);
        return true;
      }
      await new Promise(r => setTimeout(r, 25));
    }
    return false;
  }, sel);
  if (!got) return 'aucun calque vu';
  return probeMatches(page);
}
/* the figure marked data-probe, once its motion is over:
   1. geometry, exact: each character of the overlay sits on the same character of the figure. The first character of each piece of the
      overlay (a run of fixed characters, a rolling digit) on the very same layout unit (1/64 px); the next ones of a run within one unit
      (their run starts at a rounded place, the figure's own run does not); same top, same height (size, line);
   2. pixels: photographed with its overlay, then without it, the two pictures match (colour, weight, glyphs, order) — compared after a
      3-pixel horizontal blur, so that a glyph edge drawn 1/64 px apart (anti-aliasing) does not count, while a figure off by half a
      point does */
async function probeMatches(page){
  const geo = await page.evaluate(() => {
    const el = document.querySelector('[data-probe="1"]'), ov = el.querySelector(':scope > .m-odo'), rg = document.createRange();
    const chars = (root, skip) => { const out = [], tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let t = tw.nextNode(); t; t = tw.nextNode()){
        if ((skip && skip.contains(t)) || t.parentElement.closest('.m-od-o')) continue;
        for (let k = 0; k < t.length; k++){ rg.setStart(t, k); rg.setEnd(t, k + 1); const q = rg.getBoundingClientRect(); out.push({ c: t.data[k], x: q.left, y: q.top, h: q.height, first: k === 0 }); }
      }
      return out; };
    const real = chars(el, ov), mine = chars(ov, null);
    if (real.map(x => x.c).join('') !== mine.map(x => x.c).join('')) return 'caractères : « ' + real.map(x => x.c).join('') + ' » / « ' + mine.map(x => x.c).join('') + ' »';
    const bad = [];
    real.forEach((r, i) => { const m = mine[i], dx = Math.abs(m.x - r.x);
      if (dx > (m.first ? 0.002 : 1 / 64 + 0.002) || Math.abs(m.y - r.y) > 1 / 64 + 0.002 || Math.abs(m.h - r.h) > 0.05)
        bad.push(r.c + ' : dx ' + (m.x - r.x).toFixed(4) + ' dy ' + (m.y - r.y).toFixed(4) + ' dh ' + (m.h - r.h).toFixed(3) + (m.first ? ' (début de morceau)' : '')); });
    return bad.length ? 'placement : ' + bad.join(' ; ') : true;
  });
  if (geo !== true) return geo;
  const loc = page.locator('[data-probe="1"]');
  const a = (await loc.screenshot({ animations: 'disabled' })).toString('base64');
  await page.evaluate(() => { const el = document.querySelector('[data-probe="1"]'); el.querySelector(':scope > .m-odo').remove(); el.classList.remove('m-odo-on'); });
  const b = (await loc.screenshot({ animations: 'disabled' })).toString('base64');
  return page.evaluate(async ([a, b]) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [A, B] = await Promise.all([load(a), load(b)]);
    if (A.width !== B.width || A.height !== B.height) return 'tailles ' + A.width + 'x' + A.height + ' / ' + B.width + 'x' + B.height;
    const px = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, im.width, im.height).data, o = new Float32Array(d.length), W = im.width;
      for (let i = 0; i < d.length; i += 4){ const x = (i / 4) % W, l = x > 0 ? i - 4 : i, r = x < W - 1 ? i + 4 : i; for (let c2 = 0; c2 < 3; c2++) o[i + c2] = (d[l + c2] + d[i + c2] + d[r + c2]) / 3; }
      return o; };
    const p = px(A), q = px(B); let off = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 48) off++;
    return off / (p.length / 4) <= 0.01 ? true : 'pixels différents : ' + (100 * off / (p.length / 4)).toFixed(1) + ' %';
  }, [a, b]);
}
/* [data-omx-p="XRP"]: a figure exactly as wide as its box (seen in a full run: its « % » was drawn 1/64 px to the right) */
for (const [lang, id, sel] of [['ar', 'crypto', '[data-omx-v]'], ['ar', 'crypto', '[data-omx-p]'], ['ar', 'crypto', '[data-omx-p="XRP"]'], ['ar', 'home', '[data-omx-total]'],   /* 20.1.1.36 : les lignes des cryptos vivent sur l'accueil de la zone crypto ; l'accueil principal garde le total (carte « Portefeuille crypto ») */ ['ar', 'markets', '[data-omx-v]'], ['fr', 'wallet', '[data-omx-v]'], ['fr', 'home', '[data-omx-total]'], ['en', 'markets', '[data-omx-v]']]){
  const { ctx, page } = await openApp(browser, url, { start: 'crypto', lang, theme: 'dark', settle: 1200, admin: id !== 'home', ticker: true, tickRate: 400, scale: 2 });   /* 20.1.1.41 : l'accueil principal de l'administrateur (maquette) n'a pas la carte « Portefeuille crypto » : son total se mesure chez une personne ordinaire */
  await page.evaluate(i => { Runtime.hideBalance = false; R.go(i, { force: true }); }, id); await wait(1500);
  await ok('le calque des chiffres se pose exactement sur la valeur (' + lang + ', ' + id + ', ' + sel + ')', async () => { assert.equal(await sameAsReal(page, sel), true); });
  await ctx.close();
}
/* each rolling digit is drawn in its own box: the run of fixed characters before it ends on a rounded place (1/64 px), the figure's
   own run does not, so what follows could be drawn 1/64 px aside. Fixed values, on a left-aligned figure (Arabic) and on right-aligned
   ones (French): one moving digit between fixed characters, two apart, all of them (the eye) */
for (const [lang, from, to] of [['ar', '−4.11%', '−4.10%'], ['fr', '−4.11%', '−4.10%'], ['fr', '+7.11%', '+7.10%'], ['fr', '+3.19%', '+8.15%'], ['ar', '+0.00%', '−9.87%']]){
  const { ctx, page } = await openApp(browser, url, { start: 'crypto', lang, theme: 'dark', settle: 1200, admin: true, ticker: true, tickRate: 400, scale: 2 });
  await page.evaluate(() => { Runtime.hideBalance = false; R.go('crypto', { force: true }); }); await wait(1500);
  await ok('chaque morceau du calque se pose sur le même caractère : « ' + from + ' » → « ' + to + ' » (' + lang + ', home, [data-omx-p])', async () => {
    const got = await page.evaluate(async ([from, to]) => {
      const st = MOTION.setText; MOTION.setText = () => false; MOTION.setHTML = () => false; MOTION.patchList = () => true;   /* the feed no longer writes */
      const el = [...document.querySelectorAll('.screen.active [data-omx-p]')].find(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.top > 0 && r.bottom < innerHeight; });
      if (!el) return 'aucun pourcentage visible';
      st(el, from); await new Promise(r => setTimeout(r, 800));                                   /* the first roll is over */
      st(el, to); await new Promise(r => setTimeout(r, 30));                                       /* the change is seen (mutation observer) */
      if (!el.querySelector(':scope > .m-odo')) return 'aucun calque';
      for (const a of document.getAnimations()) try { a.finish(); } catch (e) {}
      el.classList.remove('lv-up', 'lv-dn'); el.setAttribute('data-probe', '1'); clearTimeout(el.__odo && el.__odo.t);
      return true;
    }, [from, to]);
    assert.equal(got, true);
    assert.equal(await probeMatches(page), true);
  });
  await ctx.close();
}
{
  console.log('\n[échanger : anneau continu, inversion animée]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', theme: 'dark', settle: 1000, admin: true });
  await page.evaluate(() => R.go('exchange', { force: true })); await wait(900);
  await ok('l’anneau des 30 secondes tourne en continu (pas par sauts d’une seconde)', async () => {
    const r = await page.evaluate(async () => {
      const c = document.querySelectorAll('#sw-ring circle')[1], a = c.getAnimations();
      const v1 = parseFloat(getComputedStyle(c).strokeDashoffset); await new Promise(r => setTimeout(r, 180)); const v2 = parseFloat(getComputedStyle(c).strokeDashoffset);
      return { n: a.length, dur: a[0] && a[0].effect.getTiming().duration, it: a[0] && a[0].effect.getTiming().iterations, v1, v2 };
    });
    assert.equal(r.n, 1, JSON.stringify(r)); assert.equal(r.dur, 30000); assert.equal(r.it, Infinity);
    assert.ok(r.v2 > r.v1 && r.v2 - r.v1 < 2, 'avance de ' + (r.v2 - r.v1).toFixed(2) + ' en 180 ms');
    assert.match(await page.locator('#sw-ring b').innerText(), /^(30|29|28|27)$/);
  });
  await ok('inverser : les deux lignes de montant se croisent et l’icône tourne, puis les monnaies sont échangées', async () => {
    const before = await page.locator('#exchange .mq-swapbox').first().innerText();
    await page.click('#exchange [data-tr="flip"]');
    const r = await page.evaluate(() => { const run = el => el.getAnimations().filter(a => a.playState === 'running').length; const c = [...document.querySelectorAll('#exchange .mq-swapbox .mq-mid')]; return { a: run(c[0]), b: run(c[1]), ic: run(document.querySelector('#exchange [data-tr="flip"] svg')) }; });
    assert.ok(r.a >= 1 && r.b >= 1 && r.ic >= 1, JSON.stringify(r));
    await wait(700);
    const after = await page.locator('#exchange .mq-swapbox').first().innerText();
    assert.notEqual(after.match(/USDT|BTC|ETH/)[0], before.match(/USDT|BTC|ETH/)[0]);
  });
  assert.deepEqual(logs.filter(l => /PAGEERROR/.test(l)), []);
  await ctx.close();
}
{
  console.log('\n[réduire les animations]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'en', theme: 'dark', settle: 1200, admin: true, ticker: true, tickRate: 500, reduced: true });
  await page.evaluate(() => { Runtime.hideBalance = false; R.go('crypto', { force: true }); }); await wait(1600);
  await ok('aucun chiffre qui roule, les valeurs changent simplement', async () => {
    const before = await page.locator('#crypto [data-omx-v]').first().innerText();
    const r = await watch(page, 3000);
    assert.deepEqual(r.where, []);
    const after = await page.locator('#crypto [data-omx-v]').first().innerText();
    assert.notEqual(after, before, 'la valeur suit quand même le flux');
  });
  await ok('échanger : anneau sans animation (le nombre change chaque seconde), inversion immédiate', async () => {
    await page.evaluate(() => R.go('exchange', { force: true })); await wait(800);
    assert.equal(await page.evaluate(() => document.querySelectorAll('#sw-ring circle')[1].getAnimations().length), 0);
    const n1 = await page.locator('#sw-ring b').innerText(); await wait(1300); const n2 = await page.locator('#sw-ring b').innerText();
    assert.notEqual(n1, n2);
    const before = (await page.locator('#exchange .mq-swapbox').first().innerText()).match(/USDT|BTC|ETH/)[0];
    await page.click('#exchange [data-tr="flip"]'); await wait(120);
    assert.notEqual((await page.locator('#exchange .mq-swapbox').first().innerText()).match(/USDT|BTC|ETH/)[0], before);
  });
  assert.deepEqual(logs.filter(l => /PAGEERROR/.test(l)), []);
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
