#!/usr/bin/env python3
"""Logos OFFICIELS des banques et services (20.9.8) : le logo de l'encart (infobox) de l'article Wikipédia en anglais de chaque
   banque / service — le même fichier que Wikipédia montre en tête de l'article (souvent un SVG, rendu en PNG par Wikimedia).
   Complète tools/build-transfer-catalog.py (Wikidata P154, presque vide pour les banques du Golfe) et tools/fetch-site-icons.py
   (icônes de site de 48 px). Rien n'est dessiné ici : un article introuvable, sans logo, ou dont le titre ne correspond pas au
   service ne donne AUCUN fichier — l'application garde alors l'icône du site ou la pastille au nom, jamais un faux logo.
   Sorties : assets/logos/wiki/<id>.png (hauteur ≤ 144 px, largeur ≤ 480 px, fond transparent, marges retirées),
             assets/logos/SOURCES-WIKIPEDIA.md (article, fichier, adresse).
   Usage (racine) : python3 -I tools/fetch-wiki-logos.py [id ...]     Besoin : réseau (en.wikipedia.org, commons.wikimedia.org), Pillow."""
import io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
UA = {'User-Agent': 'AmvoraLogoFetch/1.0 (official bank logos shown in a wallet app; Wikipedia infobox)'}
OUT = 'assets/logos/wiki'; os.makedirs(OUT, exist_ok=True)

# Article Wikipédia (anglais) de chaque service. Une filiale sans article à elle prend l'article du groupe dont elle porte la marque
# (HSBC Oman → HSBC, Société Générale Côte d'Ivoire → Société Générale…) : c'est le logo qu'elle affiche elle-même.
TITLES = {
 'om-bank-muscat':'Bank Muscat', 'om-bank-dhofar':'Bank Dhofar', 'om-nbo':'National Bank of Oman', 'om-sohar':'Sohar International Bank',
 'om-ahli':'Ahli Bank (Oman)', 'om-hsbc':'HSBC', 'om-oab':'Oman Arab Bank', 'om-nizwa':'Bank Nizwa', 'om-alizz':'Alizz Islamic Bank',
 'om-scb':'Standard Chartered', 'om-baroda':'Bank of Baroda', 'om-odb':'Oman Development Bank', 'om-maisarah':'Maisarah Islamic Banking',
 'ae-enbd':'Emirates NBD', 'ae-fab':'First Abu Dhabi Bank', 'ae-adcb':'Abu Dhabi Commercial Bank', 'ae-dib':'Dubai Islamic Bank',
 'ae-mashreq':'Mashreq (bank)', 'ae-rakbank':'RAKBANK', 'ae-cbd':'Commercial Bank of Dubai',
 'sa-rajhi':'Al Rajhi Bank', 'sa-snb':'Saudi National Bank', 'sa-riyad':'Riyad Bank', 'sa-bsf':'Banque Saudi Fransi', 'sa-alinma':'Alinma Bank',
 'sa-sab':'Saudi Awwal Bank',
 'qa-qnb':'QNB Group', 'qa-cbq':'Commercial Bank of Qatar', 'qa-doha':'Doha Bank', 'qa-dukhan':'Dukhan Bank', 'qa-rayan':'Masraf Al Rayan',
 'kw-nbk':'National Bank of Kuwait', 'kw-kfh':'Kuwait Finance House', 'kw-gulf':'Gulf Bank of Kuwait', 'kw-burgan':'Burgan Bank', 'kw-boubyan':'Boubyan Bank',
 'bh-nbb':'National Bank of Bahrain', 'bh-bbk':'Bank of Bahrain and Kuwait', 'bh-bisb':'Bahrain Islamic Bank',
 'ml-orange':'Orange Money', 'ml-moov':'Moov Africa', 'ml-wave':'Wave Mobile Money', 'ml-boa':'Bank of Africa Group', 'ml-ecobank':'Ecobank',
 'ml-bdm':'Banque de Développement du Mali',
 'ci-orange':'Orange Money', 'ci-mtn':'MTN Group', 'ci-moov':'Moov Africa', 'ci-wave':'Wave Mobile Money', 'ci-sgci':'Société Générale',
 'ci-nsia':'NSIA Banque', 'ci-boa':'Bank of Africa Group', 'ci-ecobank':'Ecobank', 'ci-sib':'Société Ivoirienne de Banque', 'ci-coris':'Coris Bank International',
 'sn-orange':'Orange Money', 'sn-wave':'Wave Mobile Money', 'sn-free':'Free Senegal', 'sn-cbao':'CBAO', 'sn-ecobank':'Ecobank', 'sn-sgs':'Société Générale',
 'ma-attijari':'Attijariwafa Bank', 'ma-bcp':'Banque Populaire du Maroc', 'ma-boa':'Bank of Africa (Morocco)', 'ma-cih':'CIH Bank', 'ma-cam':'Crédit Agricole du Maroc',
 'eg-nbe':'National Bank of Egypt', 'eg-misr':'Banque Misr', 'eg-cib':'Commercial International Bank',
 'in-sbi':'State Bank of India', 'in-hdfc':'HDFC Bank', 'in-icici':'ICICI Bank', 'in-axis':'Axis Bank', 'in-pnb':'Punjab National Bank',
 'pk-hbl':'Habib Bank Limited', 'pk-ubl':'United Bank Limited', 'pk-mcb':'MCB Bank Limited', 'pk-meezan':'Meezan Bank', 'pk-jazzcash':'JazzCash',
 'pk-easypaisa':'Easypaisa',
 'bd-bkash':'BKash', 'bd-nagad':'Nagad', 'bd-dbbl':'Dutch-Bangla Bank', 'bd-ibbl':'Islami Bank Bangladesh', 'bd-sonali':'Sonali Bank',
}

# Services dont l'encart Wikipédia n'a pas de logo : le fichier trouvé sur Wikimedia Commons (recherche « <nom> logo »), retenu
# seulement après contrôle à l'œil le 06/12/2026 (planche de contrôle) — ex. Bank Dhofar : même figure verte que l'icône de son site.
# Écartés : homonymes (« ABK » = Al Ahli Bank of Kuwait, pas Ahli Bank Oman ; « BDM » = B Medical ; « NBK » japonais), photos de siège.
COMMONS = {
 'om-oab': 'Oman Arab Bank Logo.jpg', 'ae-rakbank': 'RAKBANK.gif', 'kw-nbk': 'NBK.svg',
 'kw-burgan': 'Burgan Bank logo.svg', 'ml-orange': 'Logo Orange Money.svg', 'ci-orange': 'Logo Orange Money.svg', 'sn-orange': 'Logo Orange Money.svg',
 'ml-moov': 'Moov Money Flooz.png', 'ci-moov': 'Moov Money Flooz.png', 'ci-coris': 'Logo Coris Bank.svg',
 'sn-cbao': 'Logo CBAO groupe Attijari Wafa Bank.jpg', 'ma-cam': 'CAM Logo 2023-VF.jpg',
}

# Logo publié par la banque elle-même sur son site (SVG officiel, gardé tel quel, vectoriel) : assets/logos/site/<id>.svg.
# Prioritaire sur Wikipédia / Commons. Adresses relevées le 06/12/2026 dans l'en-tête de chaque site (balise <img> du logo).
# Ahli Bank (page anti-robots), Oman Development Bank (site injoignable) et Maisarah (aucune page) n'en donnent pas : pastille.
SITE_SVG = {
 'om-bank-dhofar': 'https://www.bankdhofar.com/media/pe4cbqe2/bd-logo.svg',
 'om-nizwa': 'https://www.banknizwa.om/assets/icons/logo.svg',
 'om-sohar': 'https://res.cloudinary.com/dtqjagydd/image/upload/v1721631135/sohardevelopment/Logo_245331cf55.svg',  # www.sib.om
}
# Logo dessiné pour un fond sombre (texte blanc, seule version publiée) : plaque sombre au lieu de la plaque blanche.
DARK = {'om-sohar'}

def fetch_site_svgs(ids=None):
    """Télécharge les SVG officiels ; refuse tout fichier qui n'est pas un SVG simple (script, gestionnaire d'événement, lien javascript)."""
    os.makedirs('assets/logos/site', exist_ok=True)
    rows = []
    for sid, url in SITE_SVG.items():
        if ids and sid not in ids: continue
        raw = get(url)
        txt = (raw or b'').decode('utf-8', 'replace')
        if not raw or '<svg' not in txt[:400] or re.search(r'<script|\son[a-z]+\s*=|javascript:|<foreignObject', txt, re.I):
            print(f'{sid:16} {url}: REFUSÉ (pas un SVG simple)', flush=True); continue
        open(f'assets/logos/site/{sid}.svg', 'wb').write(raw)
        print(f'{sid:16} {url}  {len(raw)} o', flush=True)
    for sid, url in SITE_SVG.items():
        if os.path.exists(f'assets/logos/site/{sid}.svg'): rows.append(f'| {sid} | {url} |' + (' fond sombre |' if sid in DARK else ' |'))
    open('assets/logos/site/SOURCES.md', 'w', encoding='utf-8').write(
        '# Logos pris sur le site de chaque banque\n\nLe fichier SVG que la banque affiche elle-même en tête de son site, gardé tel quel. '
        'Les marques et logos appartiennent à leurs propriétaires. Généré par `tools/fetch-wiki-logos.py --sites`.\n\n'
        '| id | adresse | note |\n|---|---|---|\n' + '\n'.join(rows) + '\n')
    write_map()

def get(url, retry=(429, 500, 502, 503, 504)):
    """Téléchargement poli : en cas de 429, on attend ce que Wikimedia demande (Retry-After). 404 → None."""
    for n in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r: return r.read()
        except urllib.error.HTTPError as e:
            err = e
            if e.code == 404: return None
            if e.code not in retry: raise
            time.sleep(min(60, int(e.headers.get('Retry-After') or 0) or 8 * (n + 1)))
        except Exception as e:
            err = e; time.sleep(5 * (n + 1))
    raise err

def wikitext(title):
    """Texte brut de la section d'en-tête (action=raw : pas d'API), redirections suivies."""
    for _ in range(3):
        raw = get('https://en.wikipedia.org/w/index.php?' + urllib.parse.urlencode({'title': title, 'action': 'raw', 'section': '0'}))
        if raw is None: return title, None
        wt = raw.decode('utf-8', 'replace')
        m = re.match(r'\s*#REDIRECT\s*\[\[([^\]|#]+)', wt, re.I)
        if not m: return title, wt
        title = m.group(1).strip(); time.sleep(1.0)
    return title, None

def infobox_logo(title):
    """(titre résolu, nom du fichier logo) — le paramètre « logo » de l'encart, sinon rien."""
    resolved, wt = wikitext(title)
    if not wt: return resolved, None
    wt = re.sub(r'<!--.*?-->', '', wt, flags=re.S)
    for key in ('logo', 'logo_image', 'image'):
        m = re.search(r'^\s*\|\s*' + key + r'\s*=\s*(.+?)\s*$', wt, re.M | re.I)
        if not m: continue
        f = re.search(r'(?:\[\[\s*(?:File|Image)\s*:\s*)?([^\[\]|{}=]+?\.(?:svg|png|jpe?g|gif|webp))', m.group(1), re.I)
        # « image » n'est retenu que si le fichier est un logo (sinon c'est souvent une photo du siège)
        if f and (key != 'image' or re.search(r'logo', f.group(1), re.I)): return resolved, f.group(1).strip()
    return resolved, None

IMG_MAGIC = (b'\x89PNG', b'GIF8', b'\xff\xd8\xff', b'RIFF')

def download(fn):
    """Le fichier par thumb.php des serveurs du wiki — Commons d'abord, puis Wikipédia anglaise (logos non libres) : upload.wikimedia.org
       répond 429 (Retry-After 600) à l'adresse partagée du proxy, thumb.php non. Tailles de vignette standard seulement
       (https://w.wiki/GHai) : 500 px, puis plus petit si l'original l'est. SVG → PNG rendu par Wikimedia."""
    name = fn.replace(' ', '_'); name = name[0].upper() + name[1:]; q = urllib.parse.quote(name)
    for host in ('commons.wikimedia.org', 'en.wikipedia.org'):
        for w in (500, 330, 250, 120):
            try: raw = get(f'https://{host}/w/thumb.php?' + urllib.parse.urlencode({'f': name, 'w': w}), retry=(429, 503))
            except urllib.error.HTTPError: raw = b''  # 400/500 : largeur refusée → la suivante
            time.sleep(1.0)
            if raw is None: break  # 404 : le fichier n'est pas sur ce wiki
            if raw.startswith(IMG_MAGIC): return raw, f'https://{host}/wiki/File:{q}'
    return None, None

def save(raw, out):
    im = Image.open(io.BytesIO(raw)).convert('RGBA')
    a = im.getchannel('A')
    if a.getextrema()[0] == 255:  # aucun pixel transparent : on retire seulement les marges blanches
        box = Image.eval(im.convert('L'), lambda x: 255 if x < 246 else 0).getbbox()
    else:
        box = a.point(lambda x: 255 if x > 8 else 0).getbbox()
    if box: im = im.crop(box)
    w, h = im.size; k = min(144 / h, 480 / w, 1)
    if k < 1: im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    # palette de 256 couleurs (transparence gardée) : environ 4 fois plus léger, identique à l'œil (contrôlé côte à côte) ; le plus petit gagne
    best = None
    for img in (im, im.quantize(256, method=Image.Quantize.FASTOCTREE)):
        b = io.BytesIO(); img.save(b, 'PNG', optimize=True)
        if best is None or len(b.getvalue()) < len(best): best = b.getvalue()
    open(out, 'wb').write(best)
    return im.size

def main(ids):
    rows = []
    src_path = 'assets/logos/SOURCES-WIKIPEDIA.md'
    old = {}
    if os.path.exists(src_path):
        for line in open(src_path, encoding='utf-8'):
            m = re.match(r'\| (\S+) \|', line)
            if m and m.group(1) in TITLES: old[m.group(1)] = line.rstrip('\n')
    for sid in ids:
        title = TITLES[sid]
        try:
            if sid in COMMONS: resolved, fn = 'Wikimedia Commons', COMMONS[sid]
            else: resolved, fn = infobox_logo(title); time.sleep(1.0)
            if not fn:
                print(f'{sid:16} {title!r:40} → {resolved!r}: PAS DE LOGO DANS L’ENCART', flush=True)
                old.pop(sid, None); continue
            raw, desc = download(fn)
            if not raw:
                print(f'{sid:16} {fn}: fichier introuvable', flush=True); old.pop(sid, None); continue
            size = save(raw, f'{OUT}/{sid}.png')
            old[sid] = f'| {sid} | {resolved} | {fn} | {desc} | {size[0]}x{size[1]} |'
            print(f'{sid:16} {resolved!r:40} {fn}  {size[0]}x{size[1]}', flush=True)
        except Exception as e:
            print(f'{sid:16} ERREUR {e}', flush=True)
    head = ('# Logos pris dans l’encart des articles Wikipédia\n\n'
            'Le logo que l’article Wikipédia (anglais) de chaque banque ou service montre dans son encart. Les marques et logos appartiennent '
            'à leurs propriétaires ; ils ne servent qu’à reconnaître le service choisi. Généré par `tools/fetch-wiki-logos.py`.\n\n'
            '| id | article | fichier | page du fichier | taille (px) |\n|---|---|---|---|---|\n')
    open(src_path, 'w', encoding='utf-8').write(head + '\n'.join(old[k] for k in TITLES if k in old) + '\n')
    write_map()

# Codes de la table serveur public.oman_banks (retrait bancaire) → identifiant du logo. « OTHR » (autre banque) n'a pas de logo.
OMAN_CODES = {'BMUS': 'om-bank-muscat', 'NBOB': 'om-nbo', 'BDOF': 'om-bank-dhofar', 'SIBC': 'om-sohar', 'AHLI': 'om-ahli', 'OMAB': 'om-oab',
              'HSBC': 'om-hsbc', 'NIZW': 'om-nizwa', 'ALIZ': 'om-alizz', 'MAIS': 'om-maisarah', 'SCBO': 'om-scb', 'BBRD': 'om-baroda',
              'SBIO': 'in-sbi', 'HBLO': 'pk-hbl', 'NBKO': 'kw-nbk', 'OMDB': 'om-odb'}

def write_map():
    """js/data/bank-logos.js : le meilleur fichier officiel de chaque identifiant — l'encart Wikipédia (wiki/<id>.png),
       sinon l'icône du site ou le logo Wikidata déjà là (<id>.png). Aucun fichier : rien (l'écran met la pastille au nom)."""
    ids = sorted(set(TITLES) | {f[:-4] for f in os.listdir('assets/logos') if f.endswith('.png')})
    files = {}
    for i in ids:
        if os.path.exists(f'assets/logos/site/{i}.svg'): files[i] = f'site/{i}.svg'
        elif os.path.exists(f'{OUT}/{i}.png') and os.path.getsize(f'{OUT}/{i}.png'): files[i] = f'wiki/{i}.png'
        elif os.path.exists(f'assets/logos/{i}.png'): files[i] = f'{i}.png'
    js = ("'use strict';\n/* Généré par tools/fetch-wiki-logos.py (20.9.8) — ne pas éditer à la main.\n"
          "   files : le logo officiel de chaque banque / service dans assets/logos/ — SVG du site de la banque (site/), encart Wikipédia ou Commons (wiki/), sinon icône du site ou Wikidata.\n"
          "   codes : codes de la table serveur public.oman_banks (retrait bancaire) → identifiant. Sans fichier : pastille au nom, jamais un faux logo.\n   dark  : logos dessinés pour un fond sombre (seule version publiée) → plaque sombre. */\n"
          "const BankLogos = Object.freeze({\n files: Object.freeze(" + json.dumps(files, ensure_ascii=False, indent=1).replace('\n', '\n ') + "),\n"
          " codes: Object.freeze(" + json.dumps(OMAN_CODES, ensure_ascii=False) + "),\n"
          " dark: Object.freeze(" + json.dumps(sorted(i for i in DARK if files.get(i, '').startswith('site/'))) + ")\n});\n")
    open('js/data/bank-logos.js', 'w', encoding='utf-8').write(js)
    print('js/data/bank-logos.js :', len(files), 'logos', flush=True)

if __name__ == '__main__':
    if sys.argv[1:] == ['--map']: write_map()
    elif sys.argv[1:2] == ['--sites']: fetch_site_svgs(sys.argv[2:])
    else: main(sys.argv[1:] or list(TITLES))
