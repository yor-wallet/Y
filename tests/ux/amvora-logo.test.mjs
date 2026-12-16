/* 20.1.1.15 — le logo envoyé par le propriétaire (07/12/2026) remplace l'ancienne marque « A + orbite verte », SANS RIEN Y CHANGER
   (« لا تغير شيء منه », « نفس ما عطيتك ادمجها »), puis « enlève l'arrière-plan blanc, plus proprement, et anime-le » :
   l'image entière, ses proportions (3:2), mêmes pixels une fois reposée sur blanc, fond transparent (creux des lettres compris,
   texte blanc du cartouche gardé), animée, jamais redessinée. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import child_process from 'node:child_process';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const SRC = 'brand/originals/amvora-logo-owner-20261207.png';

await ok('logo 2D style Solo Leveling (08–09/12) : même composition que le fichier du propriétaire, fond transparent, A et cartouche présents', () => {
  /* 20.1.1.18 — le propriétaire a autorisé à redessiner les formes (« tu peux redessiner les formes si c'est pour un meilleur résultat ») et choisi le style
     Solo Leveling : lettres en cristal lumineux, orbite et étoile. Les contours ne sont donc plus identiques à son fichier (ancienne exigence : 95 %), mais la
     COMPOSITION reste la sienne (A + orbite au-dessus, AMVORA, TECHNOLOGIES, devise, cartouche « AMT ») et le fond reste transparent. */
  assert.ok(fs.existsSync(SRC));
  const py = [
    "from PIL import Image", "import sys",
    "a=Image.open(sys.argv[1]).convert('RGB'); b=Image.open(sys.argv[2]).convert('RGBA'); print(a.size[0],a.size[1],b.size[0],b.size[1])",
    "A=b.getchannel('A'); k=b.size[0]/1536",
    "ao=a.resize(b.size,Image.LANCZOS); wo=[1 if min(p)<235 else 0 for p in ao.getdata()]; ob=[1 if v>128 else 0 for v in A.getdata()]",
    "inter=sum(1 for x,y in zip(wo,ob) if x and y); print(round(inter/max(1,sum(ob)),3))",
    "box=A.crop((int(520*k),int(60*k),int(1016*k),int(640*k))); px=list(box.getdata()); print(round(sum(1 for v in px if v>=200)/len(px),3))",
    "print(A.getpixel((4,4)), max(A.getpixel((int(x*k),int(y*k))) for x in range(560,1170,4) for y in range(870,905,3)))"
  ].join('\n');
  const [sz, overlap, aShare, alphas] = child_process.execFileSync('python3', ['-I', '-c', py, SRC, 'assets/brand/amvora-logo.webp'], { encoding: 'utf8' }).trim().split('\n');
  assert.equal(sz, '1536 1024 1536 1024');
  assert.ok(Number(overlap) > .40, 'the redrawn logo no longer follows the owner’s composition (' + overlap + ')');
  assert.ok(Number(aShare) > .2, 'the letter A is not solid enough (' + aShare + ')');
  const [corner, pillText] = alphas.split(' ').map(Number);
  assert.equal(corner, 0, 'white background still there');
  assert.equal(pillText, 255, 'the text of the AMT cartouche must stay opaque');
});
await ok('plus aucune trace de l’ancienne marque dans ce qui est servi (pages, styles, scripts, précache)', () => {
  for (const f of ['index.html', 'js/app.js', 'css/app.css', 'sw.js', 'welcome/index.html'])
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /logo-mark(-light)?\.svg|om-logo-horizontal|dyt-logo-full/, f);
});

const LOGO = '.screen.active .amv-logo';
const check = async (page, where) => {
  const r = await page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getBoundingClientRect().width > 0).map(e => {
    const b = e.getBoundingClientRect(), m = [...e.querySelectorAll('.amv-sym > i')].map(i => (getComputedStyle(i).webkitMaskImage || getComputedStyle(i).maskImage).replace(/^.*\/(amvora-[a-z-]+)\.webp.*$/, '$1')).join(' ');
    return { src: m, ratio: b.width / b.height, w: b.width, anim: e.getAnimations({ subtree: true }).length };
  }), LOGO);
  assert.ok(r.length >= 1, 'no logo on ' + where);
  for (const x of r){
    assert.equal(x.src, 'amvora-sym-body amvora-sym-wl amvora-sym-wr amvora-symbol', where + ' : le symbole du logo officiel (20.1.1.27)');
    assert.ok(Math.abs(x.ratio - 1.5) < 0.03, where + ' proportions changed: ' + x.ratio.toFixed(3));
    assert.ok(x.w >= 60, where + ' too small to read: ' + x.w);
  }
  return r;
};
for (const theme of ['light', 'dark']){
  const { page } = await openApp(browser, url, { theme, lang: 'en' });
  console.log('\n[' + theme + ']');
  await ok('accueil : le logo à la place de l’ancien, entier, mêmes proportions, animé ; il ouvre toujours le compte', async () => {
    await page.evaluate(() => R.go('crypto', { force: true })); await wait(900);   /* 20.1.1.36 : l'ancien accueil est l'accueil de la zone crypto */
    const r = await check(page, 'crypto');
    assert.ok(r[0].anim >= 1, 'the logo is not animated');
    await page.click('#crypto .am-top .amv-logo'); await wait(900);
    assert.equal(await page.evaluate(() => R.current()), 'account');
  });
  await page.context().close();
}
{
  const { page } = await openApp(browser, url, { lang: 'ar', signedOut: true });
  console.log('\n[connexion, arabe]');
  await ok('connexion : le symbole du logo (les trois pièces chargées), sans tuile', async () => { await page.evaluate(() => R.go('login', { force: true })); await wait(800);
    const r = await page.evaluate(async () => { const a = document.querySelector('#login .amv-app-hero .amv-sym'); if (!a) return null; const ps = [...a.querySelectorAll('.amv-sym-p')].map(e => (getComputedStyle(e).webkitMaskImage || getComputedStyle(e).maskImage || '').match(/amvora-[a-z-]+/g)); return { n: ps.length, masks: ps.map(m => m && m[0]), tile: !!document.querySelector('#login img[src*="app-tile"]') }; });
    assert.ok(r, 'le symbole est sur la page de connexion'); assert.equal(r.n, 3); assert.deepEqual(r.masks, ['amvora-sym-body', 'amvora-sym-wl', 'amvora-sym-wr']); assert.equal(r.tile, false); });
  await page.context().close();
}
{
  const { page } = await openApp(browser, url, { lang: 'en', reduced: true });
  console.log('\n[mouvement réduit]');
  await ok('mouvement réduit : le logo est immobile', async () => {
    await page.evaluate(() => R.go('crypto', { force: true })); await wait(900);
    const r = await check(page, 'crypto'); assert.equal(r[0].anim, 0);
  });
  await page.context().close();
}
/* 20.1.1.19 — l'icône n'est plus le logo large sur blanc : c'est l'emblème sur le bleu nuit de l'application (#070A13), refait à la demande du propriétaire
   (« rien de l'ancien »). Le détail (zone de sécurité, tailles, favicon, Android, démarrage iPhone) est dans app-icon.test.mjs ; ici : fond nuit,
   cobalt présent, ni vert de l'ancienne orbite ni fond blanc. */
await ok('icônes de l’application : logo officiel du propriétaire (dégradé violet → turquoise), plus de vert de l’ancienne orbite ni de fond blanc', () => {
  const py = "from PIL import Image\nimport sys\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert('RGB'); px=list(im.getdata()); n=len(px)\n  lime=sum(1 for r,g,b in px if g>190 and r>110 and b<90 and g>r)\n  blue=sum(1 for r,g,b in px if b>180 and r<90 and b-r>110)\n  c=im.getpixel((2,2))\n  print(f, lime, blue*1000//n, c[0], c[1], c[2])";
  for (const l of child_process.execFileSync('python3', ['-I', '-c', py, 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'apple-touch-icon.png', 'assets/icons/icon-192.png'], { encoding: 'utf8' }).trim().split('\n')){
    const [f, lime, blue, r, g, b] = l.split(' ');
    assert.equal(Number(lime), 0, f + ' still has the green orbit'); assert.ok(Number(blue) >= 5, f + ' has no cobalt emblem');
    assert.ok(Number(b) > 180 && Number(r) < 110 && Number(g) < 150, f + ' : le fond n’est pas le dégradé du logo officiel (' + r + ',' + g + ',' + b + ')');
  }
});
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
