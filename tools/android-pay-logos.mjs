/* Pays, banques et services du transfert d'argent + opérateurs → application Android : mêmes fichiers et mêmes noms que le site.
   Lit js/data/transfer-catalog.js, js/data/bank-logos.js, js/data/brand-marks.js, assets/flags ; écrit
     android/core-data/…/PayCatalog.kt (pays, services, noms en trois langues), android/core-design/…/PayLogos.kt et les images res/drawable-nodpi (pay_*, flag_*, op_*).
   Un service sans logo officiel n'est pas proposé (comme sur le site), jamais un faux logo.
   Usage : NODE_PATH=$(npm root -g) node tools/android-pay-logos.mjs          (--check : compare seulement les fichiers Kotlin au site, sans rien écrire) */
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const read = (f, name) => new Function(readFileSync(f, 'utf8').replace(/^'use strict';/, '') + `;return ${name};`)();
const CAT = read('js/data/transfer-catalog.js', 'TransferCatalog'), BANK = read('js/data/bank-logos.js', 'BankLogos'), MARK = read('js/data/brand-marks.js', 'BrandMarks');
const RES = 'android/core-design/src/main/res/drawable-nodpi/', K = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$') + '"';
const res = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_'), dark = new Set(BANK.dark || []), owned = Object.fromEntries(Object.entries(BANK.codes).map(([c, id]) => [id, 'bank_' + c.toLowerCase()]));   /* les logos du retrait bancaire sont déjà dans l'application */
const argb = c => '0xFF' + c.replace('#', '').toUpperCase() + (/^#[0-9a-f]{3}$/i.test(c) ? 'XXX' : '');
const services = CAT.services.map(s => ({ ...s, file: BANK.files[s.id] || s.logo })).filter(s => s.file).map(s => { const kit = /^(kit|mark)\//.test(s.file);
  return { ...s, name: owned[s.id] && existsSync(RES + owned[s.id] + '.webp') ? owned[s.id] : 'pay_' + res(s.id), plate: dark.has(s.id) ? '0xFF14213D' : kit && s.color ? argb(s.color) : '0xFFFFFFFF' }; });
const marks = Object.entries(MARK.M).map(([id, m]) => ({ id, name: 'op_' + res(m.f), file: 'svc/' + m.f + '.svg', plate: argb(m.c), wide: !!m.w, full: !!m.full }));

const data = `package com.omwallet.core.data

/* Written by tools/android-pay-logos.mjs from the site's own catalogue (js/data/transfer-catalog.js): change it there, then run the tool again. */
data class PayCountry(val iso: String, val dial: String, val currency: String, private val en: String, private val fr: String, private val ar: String) {
    fun name(lang: String) = when (lang) { "fr" -> fr; "ar" -> ar; else -> en }
}
data class PayService(val country: String, val bank: Boolean, val id: String, private val en: String, private val fr: String, private val ar: String) {
    fun name(lang: String) = when (lang) { "fr" -> fr; "ar" -> ar; else -> en }
}

object PayCatalog {
    val countries = listOf(
${CAT.countries.map(c => `        PayCountry(${[c.iso, c.dial, c.cur, c.n.en, c.n.fr, c.n.ar].map(K).join(', ')}),`).join('\n')}
    )
    val services = listOf(
${services.map(s => `        PayService(${K(s.c)}, ${s.k === 'bank'}, ${[s.id, s.n.en, s.n.fr, s.n.ar].map(K).join(', ')}),`).join('\n')}
    )
    fun country(iso: String) = countries.firstOrNull { it.iso == iso } ?: countries.first()
    /* the mobile wallets first, then the banks */
    fun of(iso: String) = services.filter { it.country == iso }.sortedBy { it.bank }
}
`;
const looks = `package com.omwallet.core.design

/* Written by tools/android-pay-logos.mjs: the official logos of the site (banks and services of a transfer, operators) and the flags. plate = the colour the logo was drawn for. */
internal data class PayMark(val res: Int, val plate: Long)
internal data class OperatorMark(val res: Int, val plate: Long, val wide: Boolean, val full: Boolean)
internal val PAY_MARKS: Map<String, PayMark> = mapOf(
${services.map(s => `    ${K(s.id)} to PayMark(R.drawable.${s.name}, ${s.plate}),`).join('\n')}
)
internal val OPERATOR_MARKS: Map<String, OperatorMark> = mapOf(
${marks.map(m => `    ${K(m.id)} to OperatorMark(R.drawable.${m.name}, ${m.plate}, ${m.wide}, ${m.full}),`).join('\n')}
)
internal val FLAGS: Map<String, Int> = mapOf(
${CAT.countries.map(c => `    ${K(c.iso)} to R.drawable.flag_${c.iso.toLowerCase()},`).join('\n')}
)
`;
const OUT = [['android/core-data/src/main/kotlin/com/omwallet/core/data/PayCatalog.kt', data], ['android/core-design/src/main/kotlin/com/omwallet/core/design/PayLogos.kt', looks]];
if (process.argv.includes('--check')) {
  const late = OUT.filter(([f, t]) => !existsSync(f) || readFileSync(f, 'utf8') !== t).map(([f]) => f), gone = [...services, ...marks].map(x => x.name).concat(CAT.countries.map(c => 'flag_' + c.iso.toLowerCase())).filter(n => !existsSync(RES + n + '.webp'));
  console.log(late.length || gone.length ? 'à refaire : ' + [...late, ...gone].join(', ') : 'identique au site'); process.exit(late.length || gone.length ? 1 : 0);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const tmp = join(tmpdir(), 'amvora-pay-logos'); mkdirSync(tmp, { recursive: true }); const jobs = [];
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 260 }, deviceScaleFactor: 1 });
async function draw(file, name, w, h, pad = 0) {
  const url = `data:${file.endsWith('.svg') ? 'image/svg+xml' : 'image/png'};base64,` + readFileSync('assets/' + file).toString('base64');
  await p.setContent(`<style>*{margin:0;box-sizing:border-box}body{background:transparent}img{width:${w}px;height:${h}px;padding:${pad}px;object-fit:contain;display:block}</style><img src="${url}">`);
  await p.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0);
  const png = join(tmp, name + '.png'); await p.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } }); jobs.push(png, RES + name + '.webp');
}
for (const s of services) if (s.name.startsWith('pay_')) await draw('logos/' + s.file, s.name, 288, 180);
for (const m of marks) await draw('logos/' + m.file, m.name, 288, 180);
for (const c of CAT.countries) await draw('flags/' + c.flag, 'flag_' + c.iso.toLowerCase(), 108, 72);
await b.close();
execFileSync('python3', ['-I', '-c', `import sys
from PIL import Image
a=sys.argv[1:]
for i in range(0,len(a),2): Image.open(a[i]).convert('RGBA').save(a[i+1],'WEBP',quality=90,method=6)`, ...jobs]);
OUT.forEach(([f, t]) => writeFileSync(f, t));
console.log(services.length, 'services,', marks.length, 'opérateurs,', CAT.countries.length, 'pays');
