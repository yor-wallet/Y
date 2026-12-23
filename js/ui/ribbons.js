'use strict';
/* ============================================================
   RUBANS (20.1.1.76) — fonds en mouvement continu, dans les couleurs des images du propriétaire (bleu, noir, bordeaux, blanc bleuté).
   Le dessin (voiles et vagues) est produit par tools/make-ribbons.py ; le mouvement est entièrement dans css/amvora-ribbons.css (transform et
   opacity : la puce graphique fait tout, aucun calcul ici). Ce fichier ne donne que le balisage : Ribbons.html('blue' | 'black' | 'maroon' | 'wall') ;
   deux calques, le dessin et sa lumière. Ribbons.html(ton, true) = le dessin seul, pour les petites cartes (deux fois moins de mémoire).
   Un écran se redessine en entier à chaque mise à jour : le nouveau fond reprend le trajet là où était l'ancien, grâce à un départ calé
   sur l'horloge de la page (délai négatif). 72 s = un trajet ; la lumière (18 s aller-retour) y tombe juste : un seul repère suffit.
   ============================================================ */
const Ribbons = (() => {
  const RUN = 72;
  const html = (tone, plain) => '<span class="rb rb-' + tone + '" style="--rb-d:-' + ((performance.now() / 1000) % RUN).toFixed(3) + 's" aria-hidden="true"><i></i>' + (plain ? '' : '<i></i>') + '</span>';
  /* une bande de cartes : seules celles qui sont à l'écran, ou presque, gardent leur image (mémoire du téléphone) */
  const near = strip => {
    if (!('IntersectionObserver' in window)) return null;
    const io = new IntersectionObserver(es => es.forEach(e => { const r = e.target.querySelector(':scope > .rb'); if (r) r.classList.toggle('rb-off', !e.isIntersecting); }), { root: strip, rootMargin: '0px 80px' });
    strip.querySelectorAll(':scope > *').forEach(c => io.observe(c));
    return io;
  };
  return { html, near };
})();
