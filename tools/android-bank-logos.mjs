/* Logos officiels des banques du retrait → application Android (core-design/res/drawable-nodpi/bank_<code>.webp).
   Mêmes fichiers que le site (js/data/bank-logos.js : files + codes) ; une banque sans fichier garde une pastille à son nom, jamais un faux logo.
   Usage : NODE_PATH=$(npm root -g) node tools/android-bank-logos.mjs */
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = new Function(readFileSync('js/data/bank-logos.js', 'utf8').replace(/^'use strict';/, '') + ';return BankLogos;')();
const OUT = 'android/core-design/src/main/res/drawable-nodpi/', b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 240 }, deviceScaleFactor: 1 }); const dark = new Set(B.dark || []), done = [];
for (const [code, id] of Object.entries(B.codes)) {
  const f = B.files[id]; if (!f) { console.log('sans logo officiel :', code); continue; }
  const mime = f.endsWith('.svg') ? 'image/svg+xml' : 'image/png', url = `data:${mime};base64,` + readFileSync('assets/logos/' + f).toString('base64');
  await p.setContent(`<style>*{margin:0}body{background:transparent;width:340px;height:200px}img{width:340px;height:200px;object-fit:contain;display:block}</style><img src="${url}">`);
  await p.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0);
  const png = '/tmp/bank.png', name = 'bank_' + code.toLowerCase(); await p.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: 340, height: 200 } });
  execFileSync('python3', ['-I', '-c', "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGBA').save(sys.argv[2],'WEBP',quality=92,method=6)", png, OUT + name + '.webp']); done.push([code, name, dark.has(id)]);
}
await b.close();
writeFileSync('android/core-design/src/main/kotlin/com/omwallet/core/design/BankLogos.kt', `package com.omwallet.core.design

/* Written by tools/android-bank-logos.mjs: the official logo of each bank of the withdrawal page (same files as the website). « dark » = drawn for a dark plate. */
internal data class BankMark(val res: Int, val dark: Boolean)
internal val BANK_MARKS: Map<String, BankMark> = mapOf(
${done.map(([c, n, d]) => `    "${c}" to BankMark(R.drawable.${n}, ${d}),`).join('\n')}
)
`);
console.log(done.length, 'logos');
