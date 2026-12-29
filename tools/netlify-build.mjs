/* Construit dist-netlify/ pour Netlify : les mêmes fichiers publics que sur Cloudflare (tout sauf ce que .assetsignore écarte),
   avec _headers et _redirects mis à la forme de Netlify. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'dist-netlify');
const rules = fs.readFileSync(path.join(ROOT, '.assetsignore'), 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const hidden = (rel, name) => name === 'dist-netlify' || name === '.gitignore' || rules.some(r => r === '*.md' ? name.endsWith('.md') : r.startsWith('/') ? rel === r.slice(1) : r.startsWith('**/') ? name === r.slice(3) : name === r);
fs.rmSync(OUT, { recursive: true, force: true });
(function copy(dir, rel){ fs.mkdirSync(path.join(OUT, rel), { recursive: true }); for (const e of fs.readdirSync(dir, { withFileTypes: true })){ const to = rel ? rel + '/' + e.name : e.name; if (hidden(to, e.name)) continue; if (e.isDirectory()) copy(path.join(dir, e.name), to); else if (e.isFile()) fs.copyFileSync(path.join(dir, e.name), path.join(OUT, to)); } })(ROOT, '');
/* « ! Nom » (retirer un en-tête) n'existe que chez Cloudflare : chez Netlify les politiques d'une page s'ajoutent, elles sont toutes appliquées */
const h = path.join(OUT, '_headers'); fs.writeFileSync(h, fs.readFileSync(h, 'utf8').split('\n').filter(l => !/^\s*! /.test(l)).join('\n'));
fs.appendFileSync(path.join(OUT, '_redirects'), '/exchange/* /exchange/404.html 404\n');
console.log('dist-netlify prêt');
