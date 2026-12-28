/* Génère _headers et _redirects (Cloudflare Workers/Pages, aussi lus par Netlify) à partir de vercel.json, qui reste la source unique.
   Usage (racine du dépôt) : node tools/vercel-to-cloudflare.mjs */
import fs from 'node:fs';
const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));

/* motif Vercel (regex) -> motifs Cloudflare (jokers *) : alternatives (a|b), groupe facultatif (x)?, (.*) */
function expand(src){
  let outs = [src];
  const re = /\(([^()]*)\)(\?)?/;
  for (let guard = 0; guard < 8; guard++){
    const next = [];
    let changed = false;
    for (const s of outs){
      const m = re.exec(s);
      if (!m || m[1] === '.*'){ next.push(s); continue; }
      changed = true;
      const alts = m[1].split('|');
      if (m[2]) alts.push('');
      for (const a of alts) next.push(s.slice(0, m.index) + a + s.slice(m.index + m[0].length));
    }
    outs = next; if (!changed) break;
  }
  return [...new Set(outs.map(s => s.replace(/\(\.\*\)/g, '*').replace(/\\\./g, '.').replace(/\/+$/, '') || '/'))];
}

let headers = '# Généré par tools/vercel-to-cloudflare.mjs depuis vercel.json — ne pas éditer à la main.\n';
for (const h of v.headers){
  for (const p of expand(h.source)){
    headers += '\n' + p + '\n';
    for (const x of h.headers){
      if (x.key.toLowerCase() === 'cache-control') headers += '  ! Cache-Control\n';
      if (x.key === 'Content-Security-Policy' && h.source !== '/(.*)') headers += '  ! Content-Security-Policy\n';   /* remplace la politique générale : deux en-têtes s'additionneraient */   /* la règle la plus précise (placée plus bas) remplace les précédentes */
      headers += '  ' + x.key + ': ' + x.value + '\n';
    }
  }
}
fs.writeFileSync('_headers', headers);

let red = '# Généré par tools/vercel-to-cloudflare.mjs depuis vercel.json — ne pas éditer à la main.\n';
for (const r of v.redirects || []){
  const code = r.permanent ? 301 : 307;
  const alts = r.source.match(/^\/\(([^)]*)\)(.*)$/);
  let list = [];
  if (alts && alts[1].includes('|')) list = alts[1].split('|').map(a => '/' + a + alts[2]);
  else list = [r.source];
  for (const s of list){
    const from = s.replace(/\\\./g, '.').replace(/:path\*/, '*').replace(/\/:file\.md$/, '/*.md');
    if (/\*\.md$/.test(from)){ red += '# fichiers .md : exclus du dépôt publié par .assetsignore\n'; continue; }
    red += from + ' ' + r.destination.replace(/:path\*/, ':splat') + ' ' + code + '\n';
  }
}
fs.writeFileSync('_redirects', red);
console.log('_headers et _redirects écrits');
