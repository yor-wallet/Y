/* Outil de mesure (pas une suite) : capture le reçu et l'écran des factures (logos opérateurs),
   en sombre et en clair. Usage : node tests/ux/shot-recu.mjs */
import { serve, launch, openApp } from './harness.mjs';
import fs from 'node:fs';

const OUT = process.env.OUT || '/tmp/claude-0/-home-user/adbc06a5-414d-5137-898e-94d55a6bbe4c/scratchpad/recu';
fs.mkdirSync(OUT, { recursive: true });
const { url } = await serve();
const browser = await launch();

for (const theme of ['dark', 'light']) {
  const { page } = await openApp(browser, url, { theme, lang: 'fr', settle: 2000 });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [id, nom] of [['history', 'historique'], ['receipt', 'recu'], ['topup', 'credit']]) {
    const ok = await page.evaluate(i => { try { R.go(i); return true; } catch (e) { return false; } }, id);
    if (!ok) { console.log('écran absent :', id); continue; }
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${OUT}/${nom}-${theme}.png`, scale: 'css', fullPage: true });
  }
  await page.close();
}
await browser.close();
console.log('captures dans', OUT);
process.exit(0);
