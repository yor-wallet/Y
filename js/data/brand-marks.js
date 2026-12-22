'use strict';
/* 20.1.1.66 — logos des services et des opérateurs en SVG, posés sur une plaque à la couleur dominante de la marque (jamais de fond blanc).
   Fichiers : assets/logos/svc/<f>.svg, produits par tools/make-brand-marks.py à partir des fichiers officiels (brand/services/SOURCES.md).
   c = couleur de la plaque ; w = logo large ; full = le fichier porte déjà son propre cadre.
   Likecard : aucun fichier officiel -> pas d'entrée ici, pastille au nom (jamais un logo inventé). */
const BrandMarks = (() => {
  const M = {
    OOREDOO: { f: 'ooredoo', c: '#ED1C24', w: 1 }, OMANTEL: { f: 'omantel', c: '#283D90', w: 1 }, VODAFONE: { f: 'vodafone', c: '#E60000', w: 1 }, AWASR: { f: 'awasr', c: '#8A2A8C', w: 1 },
    ORANGE_MONEY: { f: 'orange', c: '#FF7900', full: 1 }, WAVE: { f: 'wave', c: '#1DC4FF', full: 1 },
    OPAY: { f: 'opay', c: '#12B886', w: 1 }, PALMPAY: { f: 'palmpay', c: '#8F00FF' }, PAGA: { f: 'paga', c: '#F36C37' }, MONIEPOINT: { f: 'moniepoint', c: '#0357EE' },
    KUDA: { f: 'kuda', c: '#40196D', w: 1 }, MTN_MOMO: { f: 'mtn-momo', c: '#004F72', full: 1 }, AIRTEL_MONEY: { f: 'airtel', c: '#E40000' },
    ZELLE: { f: 'zelle', c: '#664B9F' }, MONEYGRAM: { f: 'moneygram', c: '#ED0000' }
  };
  const has = id => Object.prototype.hasOwnProperty.call(M, id);
  const src = id => has(id) ? 'assets/logos/svc/' + M[id].f + '.svg' : '';
  const cls = id => 'bm' + (M[id].w ? ' bm-w' : '') + (M[id].full ? ' bm-f' : '');
  const plate = (id, extra) => has(id) ? '<span class="' + (extra ? extra + ' ' : '') + cls(id) + '" style="--bm:' + M[id].c + '" aria-hidden="true"><img src="' + src(id) + '" alt="" decoding="async"></span>' : '';
  return { M, has, src, plate };
})();
