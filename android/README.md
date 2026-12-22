# OM Wallet — application Android native

Kotlin 2.1 · Jetpack Compose (Material 3, design « Amvora 26 » : bleu, clair et sombre comme le site) · min SDK 26, cible SDK 35 · version 15.8.0 (code 150800).
Même serveur que l'application web (Supabase `gebjmguoauvutiqvoswl`) : le serveur reste la seule autorité pour les soldes, les statuts
et les rôles. L'application n'invente aucune donnée : sans réponse, elle affiche « — » et l'état de la connexion.

## Architecture

```
UI Compose ──► ViewModel (UiState en StateFlow) ──► Repositories ──► SupabaseApi / MarketApi (OkHttp)
                                                         │                 Room (miroir hors ligne) · DataStore (préférences)
                                                         └──────────────── Keystore (session chiffrée AES-GCM)
```

| Module | Rôle |
|---|---|
| `core-design` | Jetons OM Glass (couleurs, rayons 14/20/28/34 dp, espacements base 4 dp), typographie Sora (latin) et Tajawal (arabe) embarquées, ressorts, retours haptiques natifs, cartes verre, boutons, feuilles, clavier PIN, étapes de statut, graphiques, icônes originales, logos web3icons (MIT). |
| `core-ui` | Textes **en / fr / ar** (une seule table, mêmes clés), libellés de statut honnêtes, ligne et fiche de transaction, saisie du code PIN (vérifié par le serveur), onglets. |
| `core-network` | `SupabaseApi` (GoTrue, PostgREST, RPC, rafraîchissement du jeton, codes d'erreur du serveur, échec réseau = « incertain ») et `MarketApi` (Binance : REST + WebSocket mini-ticker). |
| `core-data` | Modèles, règles (adresses par réseau = mêmes formats que le serveur, montants, décimales), dépôts Auth / Wallet / Market / Money / Admin, Room, DataStore, moteur de cache + WorkManager. |
| `core-security` | `KeystoreSecretStore` : session chiffrée par une clé AES-256-GCM de l'Android Keystore. Jamais de mot de passe ni de phrase de récupération. |
| `feature-*` | Accueil, Actifs + détail, Marchés, Activité, Dépôt, Retrait (banque OMR / crypto), Envoi interne par e-mail, Admin Control. |
| `app` | Activité unique (SplashScreen API, edge-to-edge, retour prédictif, langues par application), navigation, connexion, compte. |

## Règles appliquées

- **Pas de transfert ni de CFA dans l'interface.** Les anciennes opérations en XOF restent intactes sur le serveur et apparaissent seulement
  dans « Historique CFA (archivé) », en lecture seule, jamais converties ni comptées dans un solde crypto.
- **Dépôt :** l'adresse vient uniquement du serveur (`get_receive_address`) : l'adresse personnelle du compte pour ce réseau, créée par le
  serveur (une par réseau, chacune avec sa propre clé) à l'inscription ou à la première demande (`address_pending` → fonction
  `wallet-addresses` → relecture). Le QR (ZXing) n'est affiché que pour une adresse dont le format est validé ; sans adresse, l'écran le dit.
  Les dépôts ne sont pas détectés automatiquement : l'administrateur les crédite après vérification sur le réseau.
- **Envoi interne par e-mail :** `find_user_by_email` renvoie seulement un nom masqué ; `transfer_crypto` enregistre l'envoi avec code PIN
  (`verify_pin` → jeton à usage unique) et clé d'idempotence réutilisée en cas d'échec réseau. Seul l'administrateur crédite.
- **Ce que voit l'utilisateur :** uniquement « En cours » (trois points animés, actualisation toutes les 5 s tant qu'une opération est en
  cours), puis « Transfert confirmé » ou « Refusé ». Aucune mention de l'administrateur ni d'une attente de confirmation.
- **Admin Control :** rôle lu sur le serveur (`is_admin()`), un seul bouton Confirmer par transaction (`admin_tx_confirm`, idempotent :
  un second appel répond « already »), un bouton Mettre en pause (`admin_tx_pause` : reste en attente, montant réservé) et Refuser ; la
  ligne traitée reste en place. L'administrateur reçoit aussi un e-mail avec les mêmes trois boutons (liens personnels, 72 h). Retraits crypto : autoriser → saisir le hash → enregistré.
  Retraits bancaires : approuver → marquer payé.
- **Libellés vus par l'utilisateur :** « Soumis → En cours → Confirmé » (envoi interne), « Soumis → En cours → Terminé » (retrait) + lien
  vers l'explorateur public quand un hash est enregistré. L'application n'écrit **pas** « Confirmé blockchain » : le serveur enregistre le
  hash saisi (format vérifié) mais ne vérifie pas encore les confirmations du réseau. Les libellés « Autorisé admin », « Envoyé · hash
  enregistré » restent réservés à l'écran Admin Control.
- **Marchés :** cours réels Binance (USDT ≈ USD ; USDT calculé via USDC/USDT), état visible (direct / actualisé toutes les 20 s / hors
  ligne avec l'heure). Chaque ligne ne se recompose que si son propre cours change ; signe toujours affiché (+ / −).
- **Cache :** seul le contenu recréable est purgé (fichiers http / graphiques / images par durée de vie, cours de plus de 7 jours).
  Jamais les données financières, jamais le serveur.
- **Arabe :** mise en page de droite à gauche ; montants, signes et prix restent de gauche à droite (isolats Unicode), icônes
  directionnelles en miroir.

## 15.8.0 — retrait bancaire sous 24 à 48 heures

- **Retrait** (`WithdrawScreen.kt`) : une personne ordinaire voit « Validation sous 24 à 48 heures » (formulaire, récapitulatif, demande enregistrée) ; rien pour l'administrateur.
- **Envoi interne** : confirmé tout de suite par le serveur ; l'écran de résultat dit « Transfert confirmé » et l'activité aussi (`Tx.adminConfirm` reconnaît `meta.confirm = AUTO`).

## 15.7.0 — menus, palette bleue, historique rapide

- **Menu** (`Navigation.kt`, `tabOf`) : Accueil · Marchés · Swap · Portefeuille · Plus ; toute page allume un onglet (Activité → Plus, Spot → Marchés). Toucher « Plus » ramène toujours à sa liste.
- **Plus** (`AccountScreen.kt`) : quatre raccourcis (Déposer, Retirer, Envoyer, Activité), puis Gestion (administrateur), Marchés, Préférences, Sécurité, À propos. Apparence automatique / claire / sombre (`AppPrefs.theme`).
- **Palette** (`Theme.kt`) : les jetons bleus d'`amvora-26.css`.
- **Activité** : tri et regroupement faits une fois par changement de liste ; une ligne = un élément de `LazyColumn` (`cardSlice` dessine la carte autour).

## 15.6.0 — le mouvement et les graphismes

Le mouvement répond à un geste ou dit l'état réel d'une opération ; au repos, rien ne dessine en continu. Tout est dessiné dans la phase de dessin (`graphicsLayer`, `drawBehind`) et
rien ne bouge sous « Supprimer les animations ».

- **Résultats** (`Outcome.kt`, `StatusSteps`) : une grande marque qui dit vrai — orbite tant que l'opération est en cours (jamais de coche), coche écrite seulement quand le serveur a
  confirmé, croix en cas de refus, aucune marque si la connexion est perdue (l'issue est inconnue). La frise des étapes est reliée par un trait qui se dessine jusqu'à l'étape en cours ;
  les lignes du résultat sortent en cascade (`cascade`) avec 12 dp entre elles (`GlassCard(spacing)`).
- **Accueil** (`Backdrop.kt`, `ActionTile`, `Sparkline`) : les anneaux de la carte du solde sortent du coin (un de plus quand le total change, au plus un toutes les 2,5 s) ; sous le doigt, un
  disque et deux anneaux suivent le doigt sans rien lui voler ; chaque icône d'action penche dans sa direction (`TileMotion`) ; chaque courbe de 24 h s'écrit de gauche à droite une seule fois.
- **Navigation** : entre deux onglets, la page glisse d'un dixième dans le sens où la barre a bougé ; une page ouverte par-dessus entre par la fin pendant que celle du dessous recule
  d'un quart ; l'écran de démarrage s'efface en douceur.
- **Chiffre en direct sur une surface sombre en thème clair** (carte du solde) : le clignotement prend le vert / rouge pâles de la pastille de la carte (plus de 3 : 1) au lieu du vert /
  rouge sombres de la palette claire (1,7 : 1).
- `MotionPackTest` : 25 tests lus sur les pixels réellement dessinés, horloge de test arrêtée. Non vérifié : le ressenti sur un téléphone (ressorts, vibrations, 60 Hz).

## 15.5.0 — le même aspect que le site

L'application suit le site (`css/amvora-26.css`) : mêmes jetons de couleur, sombre ou clair selon le réglage du téléphone, dégradé violet-bleu `#6C5CFF → #3F5BFF` pour les boutons et l'onglet actif,
cartes plates de 22 dp avec un filet de 1 dp, aucune ombre.

- **Barre du bas** : la capsule flottante du site (verre dépoli, pastille qui glisse sous l'onglet actif, icône qui se soulève d'un point).
- **Accueil** : en-tête (symbole au centre, rond du compte et rond de l'activité), carte du solde en dégradé avec anneaux, quatre actions rondes (Déposer, Retirer, Envoyer, Échanger), « Mes actifs ».
- **Profil** : grand titre, carte du profil (initiales, e-mail, Amvora ID avec bouton Copier), groupes Préférences / Sécurité / À propos.
- **Ouverture, connexion, inscription** : le symbole Amvora en dégradé à la place des anciens visuels ; la carte sombre aux deux anneaux (le symbole, trois pièces sur l'anneau, le cadenas).
- **Retrait vers Binance** : un simple bouton « Binance » à côté de « Autre portefeuille » ; la vérification porte « Destination : Binance ». Ni guide ni avertissement.
- Plus aucune flèche ni symbole en texte (↗ ↘ → ⇅ ✓ +) : des icônes. Les textes d'explication ajoutés en 15.4.0 sont retirés (invite de notifications, position, règle d'envoi, taille du cache).
- Retirés du dépôt : les images de l'ancienne identité (`om_hero*`, `om_mark`, `om_logo_lockup`, `om_empty`, `promo_*_nj`, `om_logo_horizontal_white`).

## 15.4.0 — l'application autonome sur le téléphone

Même serveur, mêmes règles ; ce qui s'ajoute sur l'appareil :

- **Qui voit quoi.** Un utilisateur ordinaire ne voit que le portefeuille crypto, les Marchés, le Spot, l'échange, le dépôt / retrait / envoi crypto et son activité.
  Le **transfert de crédit Oman** n'existe que dans l'écran administrateur (onglet « Crédit »), lui-même absent pour tout compte que le serveur ne confirme pas
  administrateur (`is_admin()`), et le serveur refuse `admin_topup_send` à tout autre compte. Aucune confirmation n'est affichée sans réponse du serveur ; la clé
  d'idempotence est conservée quand la réponse est perdue : un second appui ne peut pas envoyer deux fois.
- **Connexion Google** (Credential Manager). L'application donne un jeton Google au serveur (Supabase `grant_type=id_token`), qui seul ouvre le compte.
  Le bouton n'apparaît que si l'identifiant client OAuth « Application Web » est fourni au build (`-PgoogleWebClientId=…` ou la variable `GOOGLE_WEB_CLIENT_ID`)
  **et** si le fournisseur Google est activé dans Supabase (Authentication → Providers → Google, même identifiant). Sans cela : pas de bouton, pas de faux bouton.
- **Notifications de résultat** (Android 13+ : permission demandée une seule fois, en contexte, après la première connexion). Un contrôle périodique (WorkManager,
  ~15 min, réseau requis) compare les transactions de la personne avec le dernier état vu et annonce « confirmée » / « refusée ». **Ce n'est pas une notification
  push** (il faudrait un projet Firebase) : le résultat peut arriver jusqu'à ~15 min plus tard, et aussitôt quand l'application est ouverte. Les montants sont masqués sur l'écran verrouillé.
- **Localisation approximative** : demandée seulement quand la personne touche « Utiliser ma position » à l'inscription ; sert à choisir le pays sur ce téléphone ; jamais envoyée.
- **Verrouillage par empreinte ou visage** (réglage du compte, facultatif) : boîte de dialogue du système (l'application ne voit jamais une empreinte ni un visage) ; se referme après 30 s en arrière-plan.
- Nouveau en base locale : dernier état vu par transaction (préférences de l'appareil), jamais envoyé.

## Construire

Prérequis : JDK 17+ et Android SDK 35 (`local.properties` : `sdk.dir=…`).

```
./gradlew testDebugUnitTest        # 38 tests (règles, contrat serveur, écrans sur Android 12 et 13 via Robolectric)
./gradlew :app:assembleDebug       # APK de debug / QA (signé avec la clé de debug)
./gradlew :app:bundleRelease       # AAB release (R8 + réduction des ressources)
```

Signature release : définir `OM_KEYSTORE`, `OM_KEYSTORE_PASSWORD`, `OM_KEY_ALIAS`, `OM_KEY_PASSWORD` avant `bundleRelease`.
Sans ces variables, l'AAB est produit **non signé** (à signer avant tout envoi sur Play Console). Aucune clé n'est dans le dépôt.

Les tests d'écran enregistrent leurs rendus dans `app/build/screenshots/api31-fr`, `api33-fr`, `api31-ar`, `api33-ar`.

## Ce qui est vérifié — et ce qui ne l'est pas

Vérifié ici (15.8.0) : APK release signé avec R8 et sans (`-PomShrink=false`, celui de `downloads/`), 139 tests verts ; APK debug et AAB non reconstruits cette fois. Les tests d'écran tournent sur
les frameworks Android 12 (API 31) et 13 (API 33) **dans la JVM (Robolectric)** avec un faux serveur local — ce n'est ni un émulateur
ni un téléphone.

Pas encore fait :
- essais sur appareil physique ou émulateur (aucun disponible dans cet environnement), donc ni mesure de fluidité réelle (JankStats est
  intégré mais n'a tourné sur aucun appareil), ni Macrobenchmark, ni profil de démarrage généré : `baseline-prof.txt` est écrit à la main ;
- signature de l'AAB release (clé à fournir) ;
- notification poussée (FCM) à l'administrateur : non réalisée (il faut un projet Firebase) ; l'administrateur est prévenu par e-mail et par la
  notification dans l'application (actualisation périodique de l'écran Admin Control) ;
- Trust Wallet / WalletConnect v2 : non connecté (écran d'information sans bouton) ; il faut un identifiant de projet WalletConnect et
  un parcours de signature vérifié ;
- vérification on-chain des retraits (TRON « solidified », événements TRC20) : à faire côté serveur ;
- création / changement du code PIN et KYC : restent sur le site web ;
- moteur d'archives distant (métadonnées cloud) : non réalisé.
