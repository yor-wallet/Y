/* La clé USB de l'application Android lit et écrit EXACTEMENT le fichier du site. Ce script tire du code du site (js/features/usb-key.js) :
   - android/core-security/src/main/resources/amvora/usb-key-page.html : la page posée sur la clé, avec des repères @@…@@ à la place des textes et des données
   - android/core-security/src/main/resources/amvora/bip39-english.txt : les 2048 mots
   - android/core-security/src/test/resources/usb-key-site.json : un fichier, des clés et des signatures faits par le site, relus par les essais Android
   Usage : node tools/usb-key-android.mjs            (écrit)      node tools/usb-key-android.mjs --check   (compare la page et les mots, sans écrire) */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), A = path.join(R, 'android/core-security/src');
const ctx = vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, btoa, atob, console, Blob, URL, setTimeout });
for (const f of ['js/data/bip39-english.js', 'js/features/usb-key.js']) vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx);
const K = vm.runInContext('UsbKeys', ctx), WORDS = vm.runInContext('BIP39_EN', ctx);
const T = Object.fromEntries(['lang', 'dir', 'title', 'intro', 'offline', 'pass', 'show', 'bad'].map(k => [k, '@@' + k.toUpperCase() + '@@']));
export const page = K.fileHtml({ label: '@@LABEL@@', pub: '@@PUB@@' }, T).replace('{"label":"@@LABEL@@","pub":"@@PUB@@"}', '@@DATA@@');
export const words = Array.from(WORDS).join('\n') + '\n';
const out = { page: path.join(A, 'main/resources/amvora/usb-key-page.html'), words: path.join(A, 'main/resources/amvora/bip39-english.txt') };
export const same = () => fs.readFileSync(out.page, 'utf8') === page && fs.readFileSync(out.words, 'utf8') === words;
if (process.argv[1] === fileURLToPath(import.meta.url)){
  if (process.argv.includes('--check')){ const ok = same(); console.log(ok ? 'identique au site' : 'DIFFÉRENT du site : relancer node tools/usb-key-android.mjs'); process.exit(ok ? 0 : 1); }
  if (!page.includes('@@DATA@@') || words.split('\n').length !== 2049) throw new Error('page ou mots inattendus');
  for (const f of Object.values(out)) fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(out.page, page); fs.writeFileSync(out.words, words);
  const hex = b => Buffer.from(b).toString('hex'), cases = [];
  for (const e of ['00'.repeat(32), 'ff'.repeat(32), '68a79eaca2324873eacc50cb9c6eca8cc68ea5d936f98787c60c7ebc74e6ce7c']){
    const w = Array.from(await K.wordsFromEntropy(Uint8Array.from(Buffer.from(e, 'hex')))), k = await K.keyFromWords(w);
    const r = { op: 'spend', public_key: k.pub, asset: 'USDT', amount: '12.5', to: 'YOR-ABC123', nonce: 1798000000001, exp: 1798000300 }, uid = '11111111-2222-4333-8444-555555555555', msg = K.message(r, uid);
    cases.push({ entropy: e, words: w.join(' '), pub: k.pub, message: msg, signature: Buffer.from(await globalThis.crypto.subtle.sign({ name: 'Ed25519' }, k.priv, new TextEncoder().encode(msg))).toString('base64') });
  }
  const pass = 'Clé du coffre 2026 مفتاح', label = 'Clé « Séif » & <1>', w = cases[2].words.split(' '), d = await K.seal(w, pass, cases[2].pub, label);
  const texts = { lang: 'fr', dir: 'ltr', title: 'Clé Amvora', intro: 'Ce fichier contient la clé chiffrée.', offline: 'Le mot de passe affiche aussi les 24 mots.', pass: 'Mot de passe de la clé', show: 'Afficher les 24 mots', bad: 'Mot de passe incorrect.' };
  const amounts = Object.fromEntries(['12,50', '0', '0,00000001', '1.123456789', ' 1 000 ', '٣٫٥', '007', 'abc', '', '-1', '1.', '.5', '123456789012', '1234567890123'].map(s => [s, K.amount(s)]));
  fs.mkdirSync(path.join(A, 'test/resources'), { recursive: true });
  fs.writeFileSync(path.join(A, 'test/resources/usb-key-site.json'), JSON.stringify({ cases, pass, label, data: d, texts, html: K.fileHtml(d, texts), fileName: K.fileName(d), amounts, split: K.split('  Abandon,  ABILITY\nable 1. about') }, null, 1) + '\n');
  console.log('page', page.length, 'mots', WORDS.length, 'cas', cases.length, K.fileName(d), hex(new Uint8Array(1)));
}
