/* Outil de mesure (pas une suite) : captures de l'application réelle avec l'arrière-plan 20.8.0,
   en sombre et en clair, sur un écran de téléphone. Usage : node tests/ux/shot-amv.mjs */
import { serve, launch, openApp } from './harness.mjs';
import fs from 'node:fs';

const OUT = process.env.OUT || '/tmp/claude-0/-home-user/adbc06a5-414d-5137-898e-94d55a6bbe4c/scratchpad/amv';
fs.mkdirSync(OUT, { recursive: true });
const { url } = await serve();
const browser = await launch();

for (const theme of ['dark', 'light']) {
  const { page } = await openApp(browser, url, { theme, lang: 'fr', amv: true, settle: 2200 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/app-accueil-${theme}.png`, scale: 'css' });

  for (const [id, nom] of [['wallet', 'portefeuille'], ['markets', 'marches'], ['settings', 'reglages']]) {
    const gone = await page.evaluate(i => { try { R.go(i); return true; } catch (e) { return false; } }, id);
    if (!gone) continue;
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/app-${nom}-${theme}.png`, scale: 'css' });
  }
  await page.close();
}
await browser.close();
console.log('captures dans', OUT);
process.exit(0);
