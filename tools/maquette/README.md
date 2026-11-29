# Maquette DYT — reproduction au pixel près (19.1.0)

- `board/` : la maquette du propriétaire, telle que reçue (« DYT — Maquette de l'application mobile », six écrans, fr / en / ar).
- `gen.py` : génère `css/dyt-mq.css` à partir de la feuille de style de la maquette (classes préfixées `mq-`, valeurs inchangées, `!important` derrière une portée forte), puis ajoute `hand.css` (états de l'app : champs, chargement, appui) et `nav.css` (la barre d'onglets = `.tabbar` de l'écran 04).
  `python3 tools/maquette/gen.py tools/maquette/board/index.html css/dyt-mq.css && node tools/build.mjs`
- `compare.mjs <1-6> <fr|en|ar>` : compare élément par élément (position, taille, styles calculés) la maquette et l'écran de l'app (1 = site sur téléphone).
- `px.mjs <1-6> <fr|en|ar>` : compare pixel par pixel l'écran complet (360 × 716, zone du bas simulée à 26 px) ; image côte à côte + différences dans le dossier temporaire.
- Seule exception voulue par le propriétaire : les cryptos gardent leur logo officiel. Les données (montants, noms) sont celles du compte ; les scripts mettent celles de la maquette pour comparer.
