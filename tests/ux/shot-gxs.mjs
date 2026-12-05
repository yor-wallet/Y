/* Outil de mesure (pas une suite) : capture l'arrière-plan galaxie seul, en sombre et en clair,
   et mesure le coût d'une image. Usage : node tests/ux/shot-gxs.mjs */
import { serve, launch, openApp } from './harness.mjs';
import fs from 'node:fs';

const OUT = process.env.OUT || '/tmp/claude-0/-home-user/adbc06a5-414d-5137-898e-94d55a6bbe4c/scratchpad/gxs';
fs.mkdirSync(OUT, { recursive: true });
const { url } = await serve();
const browser = await launch();

for (const theme of ['dark', 'light']) {
  const { page } = await openApp(browser, url, { theme, lang: 'fr' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#gxs', { timeout: 15000 });
  /* on masque l'interface : seul le fond doit rester */
  await page.addStyleTag({ content: 'body > *:not(#gxs){opacity:0!important}' });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${OUT}/gxs-${theme}-390.png`, scale: 'css' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${OUT}/gxs-${theme}-1280.png`, scale: 'css' });

  const cost = await page.evaluate(() => new Promise(res => {
    const cv = document.getElementById('gxs'); if (!cv) return res(null);
    let n = 0, sum = 0, max = 0;
    const tick = () => {
      const t0 = performance.now();
      requestAnimationFrame(() => {
        const d = performance.now() - t0; sum += d; max = Math.max(max, d); n++;
        if (n < 90) tick(); else res({ frames: n, moy: +(sum / n).toFixed(2), max: +max.toFixed(2), dpr: devicePixelRatio, w: cv.width, h: cv.height });
      });
    };
    tick();
  }));
  console.log(theme, JSON.stringify(cost));
  await page.close();
}
await browser.close();
console.log('captures dans', OUT);
process.exit(0);
