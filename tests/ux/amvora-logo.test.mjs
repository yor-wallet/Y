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

await ok('2D propre (09/12) : mêmes contours que le fichier du propriétaire, aplats seulement (peu de couleurs), fond et creux transparents, texte du cartouche opaque', () => {
  assert.ok(fs.existsSync(SRC));
  const py = [
    "from PIL import Image", "import sys",
    "a=Image.open(sys.argv[1]).convert('RGB'); b=Image.open(sys.argv[2]).convert('RGBA'); print(a.size[0],a.size[1],b.size[0],b.size[1])",
    "A=b.getchannel('A'); k=b.size[0]/1536",
    "ao=a.resize(b.size,Image.LANCZOS); wo=[1 if min(p)<235 else 0 for p in ao.getdata()]; ob=[1 if v>128 else 0 for v in A.getdata()]",
    "inter=sum(1 for x,y in zip(wo,ob) if x and y); print(round(inter/max(1,sum(ob)),3))",
    "cols=set(p[:3] for p,v in zip(b.getdata(),A.getdata()) if v==255); print(len(cols))",
    "print(A.getpixel((4,4)), A.getpixel((int(760*k),int(709*k))), max(A.getpixel((int(x*k),int(y*k))) for x in range(560,1170,4) for y in range(870,905,3)), A.getpixel((int(640*k),int(300*k))))"
  ].join('\n');
  const [sz, overlap, ncol, alphas] = child_process.execFileSync('python3', ['-I', '-c', py, SRC, 'assets/brand/amvora-logo.webp'], { encoding: 'utf8' }).trim().split('\n');
  assert.equal(sz, '1536 1024 1536 1024');
  assert.ok(Number(overlap) > .95, 'the flat logo no longer follows the owner’s shapes (' + overlap + ')');
  assert.ok(Number(ncol) <= 12, 'not flat: ' + ncol + ' colours');
  const [corner, counter, pillText, aBody] = alphas.split(' ').map(Number);
  assert.equal(corner, 0, 'white background still there');
  assert.equal(counter, 0, 'the inside of the O of TECHNOLOGIES is still white');
  assert.equal(pillText, 255, 'the white text of the black cartouche must stay');
  assert.equal(aBody, 255, 'the A must stay opaque');
});
await ok('plus aucune trace de l’ancienne marque dans ce qui est servi (pages, styles, scripts, précache)', () => {
  for (const f of ['index.html', 'js/app.js', 'css/app.css', 'sw.js', 'welcome/index.html'])
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /logo-mark(-light)?\.svg|om-logo-horizontal|dyt-logo-full/, f);
});

const LOGO = '.screen.active .amv-logo';
const check = async (page, where) => {
  const r = await page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getBoundingClientRect().width > 0).map(e => {
    const i = e.querySelector('img'), b = e.getBoundingClientRect();
    return { src: i && i.getAttribute('src'), nat: i && i.naturalWidth, ratio: b.width / b.height, w: b.width, anim: e.getAnimations({ subtree: true }).length };
  }), LOGO);
  assert.ok(r.length >= 1, 'no logo on ' + where);
  for (const x of r){
    assert.match(x.src, /amvora-logo(-768)?\.webp$/, where + ' src');
    assert.ok(x.nat >= 768, where + ' image not loaded (' + x.nat + ')');
    assert.ok(Math.abs(x.ratio - 1.5) < 0.03, where + ' proportions changed: ' + x.ratio.toFixed(3));
    assert.ok(x.w >= 60, where + ' too small to read: ' + x.w);
  }
  return r;
};
for (const theme of ['light', 'dark']){
  const { page } = await openApp(browser, url, { theme, lang: 'en' });
  console.log('\n[' + theme + ']');
  await ok('accueil : le logo à la place de l’ancien, entier, mêmes proportions, animé ; il ouvre toujours le compte', async () => {
    const r = await check(page, 'home');
    assert.ok(r[0].anim >= 1, 'the logo is not animated');
    await page.click('#home .am-top .amv-logo'); await wait(900);
    assert.equal(await page.evaluate(() => R.current()), 'account');
  });
  await page.context().close();
}
{
  const { page } = await openApp(browser, url, { lang: 'ar', signedOut: true });
  console.log('\n[connexion, arabe]');
  await ok('connexion : le logo', async () => { await page.evaluate(() => R.go('login', { force: true })); await wait(800); await check(page, 'login'); });
  await page.context().close();
}
{
  const { page } = await openApp(browser, url, { lang: 'en', reduced: true });
  console.log('\n[mouvement réduit]');
  await ok('mouvement réduit : le logo est immobile', async () => {
    const r = await check(page, 'home'); assert.equal(r[0].anim, 0);
  });
  await page.context().close();
}
await ok('icônes de l’application : le logo entier sur son blanc, plus de vert de l’ancienne orbite', () => {
  const py = "from PIL import Image\nimport sys\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert('RGB'); px=list(im.getdata()); n=len(px)\n  lime=sum(1 for r,g,b in px if g>190 and r>110 and b<90 and g>r)\n  blue=sum(1 for r,g,b in px if b>180 and r<90 and b-r>110)\n  white=im.getpixel((2,2))\n  print(f, lime, blue*1000//n, min(white))";
  for (const l of child_process.execFileSync('python3', ['-I', '-c', py, 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'apple-touch-icon.png', 'assets/icons/icon-192.png'], { encoding: 'utf8' }).trim().split('\n')){
    const [f, lime, blue, white] = l.split(' ');
    assert.equal(Number(lime), 0, f + ' still has the green orbit'); assert.ok(Number(blue) >= 5, f + ' has no blue orbit'); assert.ok(Number(white) >= 250, f + ' background is not white');
  }
});
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
