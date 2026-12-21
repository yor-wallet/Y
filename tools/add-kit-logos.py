#!/usr/bin/env python3
"""Kit de logos fourni par le propriétaire (21/12/2026 : « utilise le kit, prends tout ce qui manque ») → assets/logos/kit/<id>.png.
   Le kit (portefeuilles et banques d'Afrique, du Golfe et d'Europe) contient des tuiles SIMPLIFIÉES : le nom du service sur sa couleur de marque,
   512 × 512, fond plein. Ce ne sont PAS les logos officiels (le LISEZMOI du kit le dit). Elles ne servent donc que lorsqu'un service n'a
   aucun logo officiel (assets/logos/wiki, site, Wikidata) : tools/build-transfer-catalog.py prend `kit/<id>.png` en dernier recours, et
   l'application garde toujours le logo officiel quand il existe. Rien n'est dessiné ici : les tuiles sont réduites, pas retouchées.
   Sorties : assets/logos/kit/<id>.png (192 px, 256 couleurs), assets/logos/SOURCES-KIT.md.
   Usage (racine) :  python3 -I tools/add-kit-logos.py <dossier du kit décompressé>        Besoin : Pillow."""
import os, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
OUT = 'assets/logos/kit'; os.makedirs(OUT, exist_ok=True)

# identifiant du catalogue -> (dossier du kit, fichier du kit)
KIT = {
 # Golfe et Égypte
 'ae-du': ('golfe', 'du_e_wallet'), 'ae-careem': ('golfe', 'careem_pay'), 'sa-stcpay': ('golfe', 'stc_pay'), 'sa-mada': ('golfe', 'mada'),
 'bh-benefit': ('golfe', 'benefit_bahrein'), 'kw-knet': ('golfe', 'knet'), 'eg-fawry': ('golfe', 'fawry'),
 'eg-vodafone': ('afrique_portefeuilles', 'vodafone_cash'),
 # Afrique
 'ng-gtbank': ('afrique_banques', 'gtbank'), 'ng-uba': ('afrique_banques', 'uba'), 'ng-zenith': ('afrique_banques', 'zenith_bank'),
 'za-absa': ('afrique_banques', 'absa'), 'za-standard': ('afrique_banques', 'standard_bank'), 'dz-bna': ('afrique_banques', 'bna_algerie'),
 'ke-mpesa': ('afrique_portefeuilles', 'm_pesa_safaricom'), 'ke-airtel': ('afrique_portefeuilles', 'airtel_money'),
 'zw-ecocash': ('afrique_portefeuilles', 'ecocash'), 'tz-tigo': ('afrique_portefeuilles', 'tigo_cash_mixx'), 'tz-yas': ('afrique_portefeuilles', 'yas'),
 # Europe
 'fr-bnp': ('europe_banques', 'bnp_paribas'), 'fr-sg': ('europe_banques', 'societe_generale'), 'fr-cm': ('europe_banques', 'credit_mutuel'),
 'fr-ca': ('europe_banques', 'credit_agricole'), 'fr-bpce': ('europe_banques', 'bpce'), 'fr-lydia': ('europe_portefeuilles', 'lydia'),
 'de-deutsche': ('europe_banques', 'deutsche_bank'), 'de-n26': ('europe_portefeuilles', 'n26'), 'de-giropay': ('europe_portefeuilles', 'giropay'),
 'gb-hsbc': ('europe_banques', 'hsbc'), 'gb-barclays': ('europe_banques', 'barclays'), 'gb-lloyds': ('europe_banques', 'lloyds_bank'),
 'gb-revolut': ('europe_portefeuilles', 'revolut'), 'gb-wise': ('europe_portefeuilles', 'wise'), 'gb-skrill': ('europe_portefeuilles', 'skrill'),
 'gb-neteller': ('europe_portefeuilles', 'neteller'), 'es-santander': ('europe_banques', 'santander'), 'it-unicredit': ('europe_banques', 'unicredit'),
 'nl-ing': ('europe_banques', 'ing'), 'nl-ideal': ('europe_portefeuilles', 'ideal'), 'be-bancontact': ('europe_portefeuilles', 'bancontact'),
 'us-paypal': ('europe_portefeuilles', 'paypal'),
}
# Dans le kit mais volontairement absents du catalogue : pas de compte destinataire (moyens de paiement, schémas, paiement différé, plateforme).
SKIPPED = {'apple_pay': 'moyen de paiement', 'google_pay': 'moyen de paiement', 'sepa': 'schéma de virement, pas un compte', 'klarna': 'paiement différé',
           'onafriq': 'plateforme d’interconnexion, pas un portefeuille'}
# Déjà au catalogue avec un logo officiel : le logo officiel est gardé.
OFFICIAL = {'emirates_nbd', 'fab_eau', 'al_rajhi_bank', 'alahli_snb', 'qnb', 'attijariwafa_bank', 'bank_of_africa', 'banque_misr', 'ecobank', 'mtn_momo', 'orange_money', 'wave'}

if len(sys.argv) < 2: sys.exit(__doc__)
src = sys.argv[1]; rows = []
for sid, (d, stem) in sorted(KIT.items()):
    im = Image.open(os.path.join(src, d, stem + '.png')).convert('RGBA'); im = im.resize((192, 192), Image.LANCZOS)
    im.convert('P', palette=Image.ADAPTIVE, colors=256).save(f'{OUT}/{sid}.png', optimize=True)
    rows.append(f'| {sid} | {d}/{stem}.png |')
    print(sid, os.path.getsize(f'{OUT}/{sid}.png'), 'octets')
open('assets/logos/SOURCES-KIT.md', 'w', encoding='utf-8').write(
    '# Kit de logos du propriétaire (21/12/2026)\n\nTuiles **simplifiées** (nom du service sur sa couleur de marque), fournies par le propriétaire : ce ne sont pas les logos officiels. '
    'Réduites à 192 px par `tools/add-kit-logos.py`, sans retouche. Utilisées uniquement pour un service sans logo officiel ; un logo officiel (wiki/, site/) passe toujours devant.\n\n'
    '| service du catalogue | fichier du kit |\n|---|---|\n' + '\n'.join(rows) + '\n\n'
    'Déjà au catalogue avec un logo officiel (tuile du kit non utilisée) : ' + ', '.join(sorted(OFFICIAL)) + '.\n\n'
    'Non ajoutés (pas de compte qui reçoit un transfert) : ' + '; '.join(f'{k} ({v})' for k, v in SKIPPED.items()) + '.\n')
print(len(rows), 'tuiles')
