# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Contexte

DYT / OM Wallet : PWA statique (HTML/CSS/JS sans framework ni dépendance d'exécution) + application Android native (`android/`, Gradle multi-modules) + Supabase (projet `gebjmguoauvutiqvoswl`) + Vercel (production : https://yor-wallet.vercel.app). Le propriétaire écrit en français : répondre en français, de façon courte.

Lire d'abord `.claude/skills/om-wallet/SKILL.md` (règles non négociables du propriétaire : jamais de suppression de données, jamais de fausse adresse / fausse confirmation / bouton factice, seul l'administrateur confirme les transactions, les utilisateurs ne voient que « En cours »). `PASSATION.md`, `architecture.md` et `changelog.md` sont de l'historique daté : utiles, mais parfois en retard sur le code (l'ordre des feuilles de style et des scripts vit dans `index.src.html`).

## Commandes

```bash
node tools/build.mjs                    # index.src.html -> index.html + js/app.js + css/app.css (minifiés). À relancer après toute modif JS/CSS/HTML
node tests/ux/<nom>.test.mjs            # une suite (Chromium + Playwright, serveur statique local, faux Supabase) ; à lancer depuis la racine du dépôt
ls tests/ux/*.test.mjs | xargs -P 4 -I{} node {}   # toutes les suites (28), 4 en parallèle
python3 -I brand/make_app_icon.py       # icônes de l'application (mascotte) ; Pillow + numpy
```

Pas de linter ni de `package.json` à la racine (`tools/package.json` : esbuild + lightningcss pour le build seulement). `tests/ux/*.mjs` sans `.test.` (perf, audit, shot…) sont des outils de mesure, pas des suites.

Livraison : `index.html`, `js/app.js`, `css/app.css` **sont versionnés** et servis tels quels (aucune étape de build chez Vercel). Une version = `APP.version` dans `js/data/reference-data.js` + `CACHE` (`fp-shell-vX`) dans `sw.js` + entrée en tête de `changelog.md`. Déploiement : `mcp__Vercel__create_deployment` (`gitSource` github `yor-wallet/Y`, branche de dév, `target: production`), puis `curl -s https://yor-wallet.vercel.app/sw.js | grep fp-shell` jusqu'à la nouvelle version.

## Architecture

- **Portée globale partagée** : les scripts sont chargés avec `defer`, dans l'ordre exact de `index.src.html`, et partagent les mêmes globales (`R` routeur, `TR` traductions, `sb` client Supabase, `t()`/`tf()`, `icon()`, `escapeHtml`…). Pas de modules ES. Ajouter un fichier = l'ajouter dans `index.src.html` (le build le suit), puis rebuild.
- **Écrans** : un fichier de `js/screens/` déclare ses traductions (`Object.assign(TR.en|fr|ar, {...})`, toujours les trois langues, arabe = RTL) et s'enregistre par `R.register({ id: render })` ; `R.on(info => …)` s'exécute après chaque rendu ; `R.go(id, { force })` re-rend. Relations parent/retour et onglet actif dans `js/core/router.js` (cartes `PARENT`/`NAV_KEYS`, `hideNav`).
- **Données** : tout passe par des RPC Supabase `security definer` (`sb.rpc(...)`) ; la logique d'argent et de droits est côté serveur (`is_admin()`, PIN grant, idempotency key). Le client ne décide jamais d'un statut financier.
- **Écrans « maquette »** (accueil, connexion, inscription, portefeuille, échange, reçu) : `css/dyt-mq.css` est **généré** par `tools/maquette/` (`gen.py`, `px.mjs`, `compare.mjs`) — ne pas l'éditer à la main. Le CSS historique a une spécificité très élevée (`!important`, `html:root[...]`) : vérifier visuellement toute surcharge.
- **Tests** : `tests/ux/harness.mjs` (`serve`, `launch`, `openApp(browser, url, opts)`) sert le dépôt et remplace le client Supabase par `tests/ux/mock-supabase.js` ; une fonctionnalité serveur testée côté client = un RPC simulé dans ce fichier + une option `window.__FX` passée par `openApp` (voir `hold`, `kycQueue`). Un toucher pendant un défilement est ignoré par l'app : attendre ~1 s après une erreur de formulaire avant de recliquer.
- **Supabase** (`supabase/`) : migrations datées avec `*_rollback.sql` jumeau ; avant de remplacer une fonction, la sauvegarder dans `public.function_backups`. Pas de `drop` sur des objets portant des données. Fonctions Edge : `send-email` (file `email_logs` → déclencheur → fonction ; gabarits ar/en/fr ; `verify_jwt` **false**, authentifiée par `x-webhook-secret`), `crypto-swap`, `wallet-addresses`, `admin-action`, etc. Déployer une fonction Edge = renvoyer **tous** ses fichiers (`index.ts` + `topup.ts` pour `send-email`) ; ne jamais publier un fichier provisoire.
- **Reçu (19.3)** : le composant du kit (`js/screens/dyt-receipt.js` = copie de `brand/dyt-kit/receipt/` avec quelques écarts documentés en tête de fichier — dont l'absence du bloc « Suivi » (frise Soumis / En cours / Confirmé), retiré à la demande du propriétaire en 19.3.1 : ne pas le remettre ; de même, depuis 19.3.2, plus de pastille d'état, de note sous le ticket, de ligne « Référence » ni de bouton de copie du TID ; depuis 19.3.3, plus de ligne « Sécurité » ni de mention « valide 30 s » sous le prix fixé : ne pas les remettre ; `css/dyt-receipt.css` **hors du paquet**, lu à l'exécution et posé dans un **shadow root** pour échapper au CSS de l'application) ; `js/screens/receipt.js` transforme une opération réelle en données du kit (`rcOperation`), choisit le reçu une fois à l'ouverture (`RCX.sel`) et joue l'animation une seule fois. Entrées : `R.go('receipt')` après un instantané dans `Runtime.receipts`, `ReceiptView.openOperation` (retraits), `ReceiptView.openRef` (lien / QR). Ne jamais ajouter de ligne ou de valeur qui ne vient pas du serveur. `tests/ux/receipt-kit.test.mjs` compare au kit original pixel par pixel : le relancer après toute modif du reçu.
- **Catalogue des transferts (19.4.0)** : `js/data/transfer-catalog.js` est **généré** par `python3 -I tools/build-transfer-catalog.py` (14 pays, 81 services ; noms ar/fr/en écrits dans le script ; `NONET=1` = hors ligne) ; logos dans `assets/logos/` : Wikimedia/Wikidata (`SOURCES.md`) ou icône du site du service (`tools/fetch-site-icons.py`, `SOURCES-SITES.md`) ; un service sans logo a une pastille au nom, **jamais un faux logo ni un logo inventé**. Fond clair : `css/dyt-light.css` ; sélecteur : `css/dyt-transfer-pick.css`.
- **Transfert d'argent par l'administrateur (19.3.4)** : `js/screens/omx-transfer.js` (RPC `admin_transfer_send`, confirmé tout de suite, l'application ne déplace pas l'argent) — ne jamais le brancher sur `bank_send` / `fiat_send_external` / `intl_send`.
- **Anciens circuits de virement (19.3.5)** : `bank_send`, `fiat_send_external`, `intl_send`, `transfer_fiat` ne sont plus appelables (EXECUTE retiré, migration `20261203_retire_old_transfer_rpc.sql`, retour arrière `_rollback.sql`) ; fonctions conservées, ne pas les réouvrir.
- **Transferts d'argent (banque / numéro)** : réservés à l'administrateur côté serveur (`bank_send`, `fiat_send_external`, `intl_send`, `transfer_fiat` ont une garde `is_admin()`, migration `20261201_transfers_admin_only.sql`, sauvegarde `function_backups` tag `19.3.3-before`) ; leurs écrans sont retirés depuis 17.3.0 (`RETIRED_RE` dans `js/core/router.js`). Le transfert de crédit (`admin_topup_send`) écrit une opération « Confirmée » sans mouvement d'argent : ne pas copier ce modèle pour des virements sans paiement réel derrière.
- **Gel des retraits crypto (19.2)** : réglages `app_settings.crypto_hold_*` (interrupteur `crypto_hold_enabled`) ; tables `crypto_withdraw_holds` / `kyc_scheduled` sans policy (invisibles par l'API) ; verdict publié par la tâche `kyc-release` (pg_cron). Écrans : `js/screens/kyc.js` (`verify`), onglet « Vérifications d'identité » dans `js/screens/admin-dy.js`, bucket privé `kyc-docs`.
- **Cloudflare (préparé, pas encore en service)** : `wrangler.jsonc` (assets statiques), `.assetsignore` (dossiers internes non publiés), `_headers` / `_redirects` **générés** depuis `vercel.json` par `node tools/vercel-to-cloudflare.mjs` (à relancer après toute modif de `vercel.json`, qui reste la source).
- **Dossiers non publics** : `vercel.json` redirige vers l'accueil les dossiers internes (outils, migrations, tests, android, notes) ; en ajouter un si un nouveau dossier interne apparaît.

## Consignes permanentes du propriétaire (30/11/2026)

- **Ne jamais attendre une confirmation pour finir** : ce qui est commencé se termine (code, tests, version, déploiement, vérification en ligne) dans le même tour. Pas de « dites-moi lequel » sur un choix que des valeurs par défaut raisonnables règlent : choisir, faire, dire ce qui a été choisi.
- **Chaque capture d'écran envoyée par le propriétaire** : enregistrer tous les numéros et tous les noms qu'on y voit dans les contacts de l'administrateur, comme pour « EDRA » (`MOHA#############EDRA` / 98581978) et `RIYA…ARDI` / 79340117 : table `public.user_items`, `collection = 'contacts'`, `user_id` = le compte administrateur du propriétaire (`d3e6f05d-d5ef-41a0-ba70-cde28806fd72`), une ligne par numéro : `item_id = data.id = 'CT-' || 8 caractères`, `data = {id, name, fullName, digits, number, country:'OM', verified:true, createdAt}` ; `digits` / `number` = les 8 chiffres locaux ; le nom EXACT tel qu'affiché (masqué avec des `#` s'il l'est) ; ne rien inventer : un numéro sans nom visible n'est pas enregistré (le dire). Vérifier d'abord que le numéro n'existe pas déjà (`data->>'digits'`).

## Pièges

- Marque : l'icône de l'application = **celle du kit du propriétaire** (couronne + DYT + orbite, `brand/dyt-kit/`), copiée octet pour octet par `python3 -I brand/make_app_icon.py` ; ne jamais la redessiner. La mascotte n'est plus l'icône (illustration du site et de l'accueil seulement). `brand/make_assets.py` (ancien logo OM) est obsolète : le lancer écraserait la nouvelle icône.
- Secrets : des clés API ont déjà été collées dans le chat ; ne jamais les écrire dans le dépôt, ne pas les utiliser, rappeler de les révoquer.
- Branche de développement : `claude/blissful-goldberg-426zi7` ; ne pas créer de PR sans demande.
