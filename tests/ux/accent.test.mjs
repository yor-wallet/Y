/* 20.1.1.18 — un seul accent (le bleu du logo) dans les deux thèmes, contrastes AA des boutons pleins et des liens,
   lisibilité des cartes sur le fond d'image du mode sombre (sonde en pixels : texte masqué, pire fond mesuré).
   Décision du propriétaire (09/12/2026) : « tu as le droit de changer les couleurs du thème pour un meilleur résultat ».
   Exceptions voulues : la mascotte (.px-ava) et les drapeaux des pays (SVG 30×20). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split("\n").slice(0, 80).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, scr) => { await page.evaluate(i => R.go(i, { force: true }), scr); await wait(700); };

/* ---- fonctions exécutées dans la page ---- */
const LIB = `(() => {
  const rgb = c => { const m = String(c).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0;
    if (d){ s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, s, l]; };
  const stops = e => { const cs = getComputedStyle(e); const g = (cs.backgroundImage.match(/rgba?\\([^)]+\\)/g) || []).map(rgb).filter(c => c && c[3] > .9); if (g.length) return g; const b = rgb(cs.backgroundColor); return b && b[3] > .9 ? [b] : []; };
  window.__A = { rgb, lum, cr, hsl, stops };
})()`;

/* 1. aucune couleur lime / teal parasite à l'écran */
const SCREENS = ['home', 'markets', 'exchange', 'wallet', 'account', 'profile', 'services', 'withdraw', 'deposit', 'asset', 'verify', 'spot', 'history', 'settings', 'networks', 'send-internal', 'notifications', 'withdraw-bank', 'withdraw-crypto', 'topup', 'transfers', 'help', 'about', 'devices', 'sessions', 'privacy', 'receive', 'profile-edit', 'banks', 'amvora-net', 'ext-wallets', 'ext-wallet-add', 'owner-rules'];
for (const theme of ['dark', 'light']){
  const { page } = await openApp(browser, url, { theme, lang: 'fr' });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(LIB);
  console.log('\n[' + theme + ']');
  await ok('aucune couleur hors palette sur ' + SCREENS.length + ' écrans', async () => {
    const bad = [];
    for (const scr of SCREENS){
      try { await go(page, scr); } catch (e) { continue; }
      const found = await page.evaluate(() => {
        const { rgb, hsl } = window.__A;
        /* palette Amvora 26 (20.1.1.34 : indigo électrique d’OMPay, demande du propriétaire du 15/12/2026) : gris neutres,
           violet-bleu de la nouvelle interface (20.1.1.40, zip du 18/12/2026 : #7B61FF → #4F6BFF → #2F7BFF, 215–262°), menthe des gains (150–170°), rose des pertes (340–8°), ambre (30–52°) — le reste est un résidu de l'ancien thème */
        const kind = c => { const v = rgb(c); if (!v || v[3] < .15) return null; const [h, s, l] = hsl(v[0], v[1], v[2]); if (s < .2 || l < .08 || l > .95) return null;
          if ((h >= 215 && h <= 262) || (h >= 150 && h <= 170) || h >= 340 || h <= 8 || (h >= 30 && h <= 52)) return null; return 'hors palette ' + Math.round(h) + '°'; };
        const out = [], root = document.querySelector('.screen.active') || document.body;
        for (const e of [...root.querySelectorAll('*'), document.getElementById('bottom-nav')].filter(Boolean)){
          const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
          if (e.closest('.px-ava')) continue;
          { const m = getComputedStyle(e).webkitMaskImage || getComputedStyle(e).maskImage || ''; if (/amvora-sym/.test(m) || e.closest('.amv-sym,.amv-app-name')) continue; }   /* 20.1.1.27 : le symbole du logo officiel garde ses couleurs (violet → turquoise) */
          if (e.matches('.bm') || e.closest('.wa-ring,.wa-leg')) continue;   /* 20.1.1.66 : plaques à la couleur de la marque, couleurs des actifs dans la répartition */
          const sv = e.closest('svg'); if (sv && sv.getAttribute('viewBox') === '0 0 30 20') continue;   /* drapeaux nationaux : leurs couleurs sont celles du pays */
          const cs = getComputedStyle(e);
          const props = { bg: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, fill: cs.fill, stroke: cs.stroke, bgimg: cs.backgroundImage };
          for (const [k, v] of Object.entries(props)){
            if (!v || v === 'none') continue;
            if (k === 'border' && cs.borderTopWidth === '0px') continue;
            if (k === 'color' && !(e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))) continue;
            if ((k === 'fill' || k === 'stroke') && !(e instanceof SVGElement)) continue;
            for (const c of (k === 'bgimg' ? (v.match(/rgba?\([^)]+\)/g) || []) : [v])){ const kd = kind(c); if (kd) out.push(kd + ' ' + k + ' ' + c + ' ← ' + e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).split(' ')[0] : '')); }
          }
        }
        return [...new Set(out)];
      });
      for (const f of found) bad.push(scr + ' : ' + f);
    }
    assert.equal(bad.length, 0, bad.length + ' restes\n' + bad.slice(0, 70).join('\n'));
  });

  /* 2. contrastes AA : étiquette / fond plein (chaque couleur du dégradé) */
  const FILLED = [
    ['exchange', '#sw-go', null, 'bouton « Vérifier l’échange »'],
    ['wallet', '.lt-two .btn-primary', null, 'boutons Envoyer / Recevoir'],
    ['asset', '.omx-act.p', null, 'bouton principal de l’actif'],
    ['markets', '.chips .chip-pill', '.chips .chip[aria-pressed="true"]', 'puce active « Tous »'],
  ];
  for (const [scr, fillSel, labelSel, name] of FILLED) await ok('contraste AA (≥ 4,5) : ' + name, async () => {
    await go(page, scr);
    const r = await page.evaluate(([f, l]) => {
      const { stops, rgb, cr } = window.__A; const fe = document.querySelector('.screen.active ' + f) || document.querySelector(f); if (!fe) return { missing: true };
      const le = l ? (document.querySelector('.screen.active ' + l) || document.querySelector(l)) : fe; const label = rgb(getComputedStyle(le).color);
      const st = stops(fe); if (!st.length) return { nofill: getComputedStyle(fe).backgroundImage + ' / ' + getComputedStyle(fe).backgroundColor };
      return { worst: Math.min(...st.map(c => cr(c, label))), label: getComputedStyle(le).color, stops: st.map(c => 'rgb(' + c.slice(0, 3) + ')').join(' ') };
    }, [fillSel, labelSel]);
    assert.ok(!r.missing, 'élément introuvable : ' + fillSel); assert.ok(!r.nofill, 'pas de fond plein : ' + r.nofill);
    assert.ok(r.worst >= 4.5, 'contraste ' + r.worst.toFixed(2) + ' (texte ' + r.label + ' sur ' + r.stops + ')');
  });

  /* 3. liens et chiffres en couleur d'accent : lisibles sur le fond du thème */
  const TXT = [['home', '#bottom-nav .nav-item[aria-current="page"] .nav-lb', 'onglet actif de la barre (20.1.1.36 : texte indigo sur la barre blanche, sans pastille)'], ['exchange', '.mq-top .mq-link', 'lien « Max »'], ['exchange', '#sw-out', 'montant reçu'], ['wallet', '.omx-sh button', 'lien « Voir tout »'], ['profile', '.px-chip.id .ltr', 'identifiant Amvora']];
  for (const [scr, sel, name] of TXT) await ok('texte d’accent lisible (≥ 4,5) : ' + name, async () => {
    await go(page, scr);
    const r = await page.evaluate(([s, dark]) => { const { rgb, cr } = window.__A; const e = document.querySelector('.screen.active ' + s) || document.querySelector(s); if (!e) return { missing: true };
      const c = rgb(getComputedStyle(e).color); const bgs = dark ? [[30, 36, 50]] : [[255, 255, 255], [238, 243, 255]]; return { worst: Math.min(...bgs.map(b => cr(c, b))), c: getComputedStyle(e).color }; }, [sel, theme === 'dark']);
    assert.ok(!r.missing, 'introuvable : ' + sel); assert.ok(r.worst >= 4.5, 'contraste ' + r.worst.toFixed(2) + ' (' + r.c + ')');
  });
  await page.context().close();
}

/* 4. sombre : sonde en pixels — le texte reste lisible sur le pire fond de la carte (image du propriétaire dessous) */
{
  const { page } = await openApp(browser, url, { theme: 'dark', lang: 'fr' });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(LIB);
  const decoder = await page.context().newPage();
  /* texte, icônes et bordures des descendants masqués EN LIGNE (l'inline !important gagne sur toute la pile CSS), puis capture du pire fond (95e centile) */
  const worstBackdrop = async (sel) => {
    const box = await page.evaluate(s => { const e = document.querySelector('.screen.active ' + s); if (!e) return null; e.scrollIntoView({ block: 'center' });
      for (const n of e.querySelectorAll('*')){ n.style.setProperty('color', 'transparent', 'important'); n.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); n.style.setProperty('border-color', 'transparent', 'important'); n.style.setProperty('text-shadow', 'none', 'important');
        if (n instanceof SVGElement || n.tagName === 'IMG') n.style.setProperty('visibility', 'hidden', 'important'); }
      const r = e.getBoundingClientRect(); return { x: Math.max(0, r.x) + 14, y: Math.max(0, r.y) + 8, width: r.width - 28, height: r.height - 16 }; }, sel);
    assert.ok(box && box.width > 20, 'introuvable : ' + sel);
    await wait(150);
    const png = (await page.screenshot({ clip: box })).toString('base64');
    return decoder.evaluate(async b64 => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
      const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
      const L = []; for (let i = 0; i < d.length; i += 4) L.push(.2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]));
      L.sort((a, b) => a - b); return L[Math.floor(L.length * .95)];
    }, png);
  };
  const textOf = (sel) => page.evaluate(s => { const { rgb } = window.__A; const e = document.querySelector('.screen.active ' + s); return e ? rgb(getComputedStyle(e).color) : null; }, sel);
  const ROWS = [['crypto', '.mq-asset', '.mq-n b', '.mq-n span', 'actif de l’accueil crypto (20.1.1.36 : zone crypto à part)'], ['wallet', '.omx-row', '.omx-rn b', '.omx-rn small', 'ligne du portefeuille'], ['markets', '.omx-row', '.omx-rn b', '.omx-rn small', 'ligne des marchés']];
  console.log('\n[sombre : lisibilité sur l’image]');
  for (const [scr, rowSel, t1, t2, name] of ROWS) await ok('texte lisible sur le pire fond : ' + name, async () => {
    await go(page, scr);
    const [c1, c2] = [await textOf(rowSel + ' ' + t1), await textOf(rowSel + ' ' + t2)];
    const back = await worstBackdrop(rowSel);
    const lumOf = c => { const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; const m = c[3] === undefined ? 1 : c[3]; const bl = back; const l = .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]); return l * m + bl * (1 - m); };
    const cr = c => (Math.max(lumOf(c), back) + .05) / (Math.min(lumOf(c), back) + .05);
    assert.ok(cr(c1) >= 4.5, 'titre ' + cr(c1).toFixed(2) + ' (pire fond L=' + back.toFixed(3) + ')');
    assert.ok(cr(c2) >= 4.5, 'sous-titre ' + cr(c2).toFixed(2) + ' (pire fond L=' + back.toFixed(3) + ')');
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
