# Kit maquette DYT — Reçu de transaction et icône de l'application

Version 1.0 · 30 novembre 2026 · conçu pour [yor-wallet.vercel.app](https://yor-wallet.vercel.app)

Ce kit contient le composant reçu (HTML/CSS/JS sans framework), ses animations, la nouvelle icône de l'application dans tous les formats, et les règles pour l'intégrer sans casser l'identité DYT.

---

## 1. Contenu du kit

```
dyt-kit/
├── index.html                  Démo interactive (ouvrir dans un navigateur)
├── GUIDE.md                    Ce document
├── tokens.json                 Couleurs, rayons, durées, courbes
├── receipt/
│   ├── dyt-receipt.css         Styles + toutes les animations
│   ├── dyt-receipt.js          Rendu, textes FR/EN/AR, copie, partage, export PNG
│   └── vendor/qrcode.js        Générateur QR (MIT, Kazuhiko Arase)
├── fonts/                      Satoshi 500/700/900 + IBM Plex Sans Arabic 400–700
└── logo/
    ├── svg/                    Masters vectoriels 1024 × 1024
    │   ├── dyt-icon-dark.svg            Principale (carré plein, pour les stores)
    │   ├── dyt-icon-dark-rounded.svg    Principale avec coins arrondis (aperçus, site)
    │   ├── dyt-icon-lime(-rounded).svg  Variante citron
    │   ├── dyt-icon-mono.svg            Monochrome blanc sur noir
    │   ├── dyt-icon-small(-rounded).svg Simplifiée « Y couronné » (≤ 48 px)
    │   └── android-foreground/background.svg   Icône adaptative
    ├── png/ios/                AppIcon-20 … AppIcon-1024
    ├── png/android/            mipmap mdpi → xxxhdpi, foreground/background 432, Play Store 512
    ├── png/web/                favicon.ico, 16/32/48, apple-touch 180, 192, 512, maskable 512
    ├── config/                 Contents.json (Xcode), ic_launcher.xml, manifest.webmanifest, head-snippet.html
    └── gen.py                  Script qui régénère toutes les tailles depuis les SVG
```

---

## 2. Intégration rapide du reçu

```html
<link rel="stylesheet" href="/receipt/dyt-receipt.css">
<div id="receipt"></div>
<script src="/receipt/vendor/qrcode.js"></script>
<script src="/receipt/dyt-receipt.js"></script>
<script>
  DYTReceipt.mount(document.getElementById('receipt'), operation, {
    lang: 'fr',          // 'fr' | 'en' | 'ar'  (ar passe automatiquement en RTL)
    theme: 'dark',       // 'dark' | 'light'
    entrance: 'rise',    // 'rise' (glissement) | 'print' (impression du ticket)
    animate: true        // false = affichage direct, sans animation
  });
</script>
```

Adaptez les chemins des polices en haut de `dyt-receipt.css` (`../fonts/`) à votre dossier `/assets/fonts/` existant si vous voulez éviter les doublons.

### Quand appeler `mount`

| Moment | `animate` | Pourquoi |
| --- | --- | --- |
| Juste après une confirmation (swap, envoi, retrait) | `true` | C'est le moment de récompense : séquence complète |
| Ouverture depuis l'Historique | `true` | Entrée douce, sans particules si le statut n'est pas « Confirmé » |
| Le statut change en direct (« En cours » → « Confirmé ») | `true` | Remonter le composant avec le nouveau statut rejoue badge + particules |
| Retour arrière, rotation d'écran, re-rendu | `false` | Ne jamais rejouer une célébration que l'utilisateur a déjà vue |

### Format des données

Les champs communs, puis les champs propres à chaque type. Les exemples complets sont dans `DYTReceipt.samples`.

```js
{
  type: 'swap',                 // swap | deposit | send | withdraw_bank | withdraw_crypto
  status: 'confirmed',          // submitted | pending | confirmed | failed  — toujours celui du SERVEUR
  direction: 'in',              // in = montant vert précédé de « + », out = « − »
  amount: 0.02512, asset: 'BTC', decimals: 5,
  fiat: 2384.10,                // contre-valeur en USD
  ref: 'DYT-SW-7F3K-29QX',      // référence unique, encodée dans le QR
  times: [soumis, enCours, confirmé],   // timestamps ms, affichés à l'heure de Mascate
  pin: true,                    // affiche « Code à 6 chiffres vérifié » (> 500 USD ou envoi crypto)

  // swap
  pay: { amount: 2384.10, asset: 'USDT', decimals: 2 }, price: 94908.12, priceAsset: 'USDT', fee: 0,
  // deposit
  network, from, hash, conf: '12 / 12',
  // send
  recipient: { name, id, email },     // e-mail masqué côté serveur : y•••@gmail.com
  // withdraw_bank
  bank, iban /* masqué */, beneficiary, fee, feeAsset: 'OMR',
  // withdraw_crypto
  network, to, hash, fee, feeAsset,
  // failed
  reason: 'Texte optionnel'
}
```

### Règles de format

- **Rial omanais : toujours 3 décimales** (150,000 OMR). BTC 5 à 8, ETH 4, USDT/USDC/XRP 2.
- Chiffres latins aussi en arabe (`ar-OM-u-nu-latn`) pour que montants, adresses et références restent comparables.
- Adresses et hash : tronqués au milieu (`0x8f3C…D2aF`), toujours copiables en entier.
- IBAN : uniquement les 4 premiers et 4 derniers chiffres, masquage fait par le serveur.
- Montants, adresses et références sont isolés avec `<bdi>` : ils ne s'inversent jamais en RTL.

---

## 3. Anatomie du reçu

De haut en bas :

1. **Barre d'écran** — retour (flèche miroir en arabe), titre « Reçu », partage.
2. **Halo de statut** — dégradé radial de la couleur du statut derrière l'en-tête.
3. **Badge** (84 px) — coche (Confirmé), horloge + arc tournant (En cours), flèche montante (Soumis), croix (Échoué).
4. **Titre** — contextualisé par type ET statut (« Dépôt crédité », « Retrait en vérification »…).
5. **Montant** — Satoshi Black 40 px, chiffres tabulaires ; signe « + » vert pour les entrées. Barré et atténué si Échoué.
6. **Contre-valeur** en USD, puis **pastille** de confiance (« Vérifié par le serveur DYT »).
7. **Paire d'échange** (swap uniquement) : Vous payez ⇄ Vous recevez.
8. **Perforation** — deux encoches + pointillés : l'effet ticket détachable.
9. **Suivi** — frise Soumis → En cours → Confirmé avec heures.
10. **Détails** — lignes libellé/valeur, bouton copier sur référence, adresse et hash.
11. **Pied** — QR de vérification (`https://yor-wallet.vercel.app/#/receipt/<ref>`) + sceau « Reçu authentique ».
12. **Mention légale** et **actions** : Partager (feuille de partage native ou copie du résumé) et Télécharger (image PNG 1080 px).

### Les 4 statuts

| Statut | Couleur | Badge | Pastille | Mouvement continu |
| --- | --- | --- | --- | --- |
| Soumis | `#8FB8FF` | Flèche ↑ | Reçu par le serveur | Aucun |
| En cours | `#F5C451` | Horloge + arc qui tourne | Vérification avant crédit | Arc 1,1 s + point qui respire |
| Confirmé | `#D0F51D` | Coche tracée | Vérifié par le serveur DYT | Aucun après 2,5 s |
| Échoué | `#FF6B6B` | Croix | Aucun montant débité / crédité | Aucun |

Fidèle à la promesse de l'app : **on n'affiche jamais « Confirmé » avant le serveur**. Pas de confirmation optimiste côté client.

---

## 4. Animations et effets

Toutes les animations sont en CSS (transform / opacity / clip-path), donc fluides à 60 fps sur téléphone. Elles se déclenchent par l'ajout de la classe `.is-anim`.

### Courbes et durées (tokens)

| Token | Valeur | Usage |
| --- | --- | --- |
| `--rc-ease-out` | `cubic-bezier(.2,.8,.2,1)` | Entrées, apparitions |
| `--rc-ease-spring` | `cubic-bezier(.34,1.56,.64,1)` | Pop du badge, toast (léger dépassement) |
| `--rc-ease-io` | `cubic-bezier(.65,0,.35,1)` | Frise, brillance, impression, secousse |
| `--rc-d-fast` | 160 ms | Pression des boutons |
| `--rc-d-base` | 320 ms | Changements d'état |
| `--rc-d-slow` | 600 ms | Progression de la frise |

### Chorégraphie (reçu confirmé, en ms depuis l'ouverture)

| # | Effet | Début | Durée | Détail |
| --- | --- | --- | --- | --- |
| 1 | Entrée du ticket « Glissement » | 0 | 520 | translateY 28 px → 0, scale .98 → 1, fondu |
| 1b | Entrée « Impression » (option) | 0 | 900 | clip-path du haut vers le bas, comme un ticket qui sort |
| 2 | Pop du badge | 180 | 560 | scale .4 → 1.1 → 1 (ressort) |
| 3 | Tracé de la coche | 520 | 380 | stroke-dashoffset, la coche « s'écrit » |
| 4 | Deux ondes | 620 / 820 | 900 | anneaux qui s'agrandissent ×1.9 en s'effaçant |
| 5 | Particules | 640 | 900 | 14 éclats citron/blanc projetés en cercle |
| 6 | Vibration | 640 | — | `navigator.vibrate([12,40,18])` (Android ; ignoré sur iOS) |
| 7 | Titre → montant → valeur → pastille | 300 → 480 | 420 | cascade de 60 ms, fondu + montée 8 px |
| 8 | Compteur du montant | 380 | 900 | de 0 à la valeur, easing quartique, chiffres tabulaires (pas de saut de largeur) |
| 9 | Lignes de détail | 560 + 45 ms × n | 380 | cascade ligne par ligne |
| 10 | Frise de suivi | 1080 / 1460 | 600 | la barre se remplit étape par étape |
| 11 | Boutons d'action | 1100 | 420 | dernière chose à apparaître |
| 12 | Brillance | 1150 | 1300 | reflet citron qui balaie le ticket une seule fois |

Variantes : **Échoué** remplace ondes + particules + brillance par une secousse horizontale du badge (700 ms, 420 ms) et une vibration `[30,50,30]`. **En cours** et **Soumis** n'ont ni particules ni brillance.

### Micro-interactions

- **Copier** : le bouton passe au citron et l'icône devient une coche pendant 1,4 s ; toast « Copié » qui rebondit depuis le bas (ressort, 320 ms).
- **Boutons** : `scale(.97)` à l'appui (160 ms) ; survol = surface plus claire ; focus clavier = contour citron 2 px.
- **Partager** : feuille native (`navigator.share`) si disponible, sinon copie d'un résumé texte + toast.
- **Télécharger** : image PNG dessinée nativement sur canvas (pas de capture d'écran du DOM), nommée `recu-<référence>.png`.

### Règles

- Une célébration par opération : ne rejouez pas la séquence au retour arrière (`animate:false`).
- Rien ne doit bouger après 2,5 s, sauf l'indicateur « En cours » qui reflète un vrai traitement serveur.
- **Mouvement réduit** : si le téléphone a « Réduire les animations », tout s'affiche directement à l'état final, sans particules ni brillance (géré dans le CSS et le JS).

---

## 5. Couleurs, typographie, formes

| Rôle | Sombre | Clair |
| --- | --- | --- |
| Fond de page | `#090B09` | `#EEF1E8` |
| Surface du ticket | `#151916` | `#FFFFFF` |
| Surface 2 (cases, boutons) | `#1C211D` | `#F4F6EF` |
| Texte | `#F5F7F1` | `#111507` |
| Atténué / discret | `#B7BEB1` / `#7E867A` | `#4A5245` / `#6E7569` |
| Accent (Confirmé, CTA) | `#D0F51D` | `#D0F51D` (texte en `#4D6600` sur fond clair) |
| Texte sur accent | `#111507` | `#111507` |
| Entrant | `#5BE38A` | `#1F9D55` |

- **Latin** : Satoshi 900 (montants), 700 (valeurs, titres), 500 (libellés).
- **Arabe** : IBM Plex Sans Arabic 400–700, sans espacement de lettres ni majuscules.
- **Monospace** (référence, adresses, hash) : `ui-monospace, SF Mono, Menlo`.
- **Rayons** : ticket 24 px, cases 14 px, boutons 16 px, icônes-boutons 14 px, pastilles 999 px.
- **Cibles tactiles** : 42 px minimum (boutons d'en-tête), 52 px pour les actions principales.
- **Contraste** : le citron n'est jamais utilisé comme couleur de texte sur fond clair (utiliser `#4D6600`).

---

## 6. Icône de l'application

### Concept

L'icône reprend les trois éléments du logo horizontal DYT, recomposés pour un carré :

- **La couronne** citron au-dessus — le « roi » de votre logo, signe de confiance.
- **DYT en Satoshi Black italique** (vraies formes de la police de l'app, converties en tracés) : D et T blancs, **Y citron** comme sur le logo.
- **L'orbite** citron qui passe derrière puis devant les lettres, avec une étincelle ✦ (reprise du site).
- **Fond** dégradé `#1C211D → #090B09` avec un halo citron centré, comme le hero du site.

En dessous de 48 px, la version **« Y couronné »** remplace les trois lettres pour rester lisible (favicon, notifications, réglages).

### Où mettre chaque fichier

**iOS (Xcode)** : glisser `png/ios/*.png` et `config/Contents.json` dans `Assets.xcassets/AppIcon.appiconset/`. iOS arrondit lui-même les coins : utilisez bien les fichiers à angles droits (`dyt-icon-dark.svg`). Pas de transparence.

**Android** :
- `png/android/ic_launcher-<densité>.png` → `res/mipmap-<densité>/ic_launcher.png`
- `ic_launcher_foreground-432.png` et `ic_launcher_background-432.png` → `res/mipmap-xxxhdpi/`, plus `config/ic_launcher.xml` dans `res/mipmap-anydpi-v26/`
- Le dessin du premier plan tient dans la zone de sécurité de 66 % : il reste intact quel que soit le masque (rond, squircle, goutte).
- `playstore-512.png` pour la fiche Google Play.

**Web / PWA** (votre site actuel) :
- Copier `png/web/*` dans `/assets/icons/`, remplacer `dyt-app-32.png` et `dyt-app-180.png`.
- Ajouter `config/head-snippet.html` dans le `<head>` et `config/manifest.webmanifest` à la racine (l'icône `maskable` sert à « Ajouter à l'écran d'accueil » sur Android).

### Bonnes pratiques

- Ne pas ajouter de texte, de contour ou d'ombre autour de l'icône : les systèmes s'en chargent.
- Ne pas changer la couleur du Y ni de la couronne : c'est la signature citron de DYT.
- Variante citron : réservée aux réseaux sociaux et campagnes, pas aux stores (moins lisible en mode sombre système).
- Pour retoucher : modifier `logo/gen.py` (positions, tailles) puis `python3 gen.py` régénère toutes les tailles.

---

## 7. Accessibilité et langues

- Le reçu est un `<article>` titré ; le montant a un `aria-label` complet (« −150,000 OMR ») pour que le lecteur d'écran ne lise pas le compteur animé.
- Le toast est en `role="status"` (annoncé sans voler le focus).
- Le QR a un libellé texte avec la référence.
- Arabe : `dir="rtl"` posé automatiquement, flèches inversées, mais montants, adresses et IBAN restent de gauche à droite.
- Heures affichées dans le fuseau d'Oman (`Asia/Muscat`) ; à adapter si vous servez d'autres pays.

---

## 8. Checklist avant mise en production

- [ ] Le statut affiché vient de l'API, jamais d'une supposition côté client.
- [ ] La référence du QR ouvre bien une page de vérification (`/#/receipt/<ref>`) qui interroge le serveur.
- [ ] OMR à 3 décimales, crypto aux décimales de l'actif.
- [ ] IBAN et e-mail du destinataire masqués par le serveur.
- [ ] `animate:false` lors des re-rendus et retours arrière.
- [ ] Testé en FR, EN et AR, en sombre et en clair, avec « Réduire les animations » activé.
- [ ] Icônes remplacées sur iOS, Android, favicon, apple-touch et manifest.
- [ ] L'export PNG est testé sur iPhone (Safari) et Android (Chrome).

---

Crédits : Satoshi (Indian Type Foundry, licence gratuite Fontshare), IBM Plex Sans Arabic (SIL OFL 1.1), qrcode-generator (MIT). Polices et couleurs reprises de [yor-wallet.vercel.app](https://yor-wallet.vercel.app).
