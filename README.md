# DYT — portefeuille numérique

© 2026 DYT — **tous droits réservés** : copie, reproduction et réutilisation interdites sans autorisation écrite (voir `LICENSE`).

PWA statique (HTML / CSS / JS, sans framework) + application Android native + Supabase + Vercel.
Production : https://yor-wallet.vercel.app · site vitrine : `/welcome` · pages légales : `/privacy.html`, `/terms.html`.

## Démarrer

```bash
node tools/build.mjs                              # index.src.html -> index.html + js/app.js + css/app.css
node tests/ux/<nom>.test.mjs                      # une suite (Chromium + Playwright, faux Supabase)
ls tests/ux/*.test.mjs | xargs -P 4 -I{} node {}  # toutes les suites, 4 en parallèle
```

## Où est quoi

| Dossier | Contenu |
|---|---|
| `js/`, `css/`, `index.src.html` | application web (un fichier par écran dans `js/screens/`) |
| `welcome/` | site vitrine FR / EN / AR |
| `supabase/` | migrations (avec retour arrière), fonctions Edge |
| `android/` | application Android (Gradle multi-modules) |
| `brand/` | marque : kit du propriétaire (`brand/dyt-kit/`), scripts d'icônes |
| `assets/icons`, `assets/splash` | icônes web / PWA / iPhone, écrans de démarrage |
| `tests/ux/` | suites de tests |

Règles du projet, architecture et pièges : `CLAUDE.md`. Historique des versions : `changelog.md`.
Fichiers publics : `manifest.webmanifest`, `sw.js`, `robots.txt`, `sitemap.xml`, `.well-known/security.txt`.

Ne jamais écrire de clé d'API dans le dépôt (Supabase Vault et secrets des fonctions Edge).
