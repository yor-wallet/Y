#!/usr/bin/env python3
"""Drapeaux des pays du catalogue des transferts (20.9.8) : les fichiers « Flag of … .svg » de Wikimedia Commons (domaine public),
   rendus en PNG par Wikimedia (250 px de large depuis 20.1.1.13, 4 pixels par point, proportions officielles de chaque drapeau). Remplacent les emojis 🇴🇲… :
   le propriétaire ne veut AUCUN emoji dans l'application.
   Sorties : assets/flags/<iso>.png, assets/flags/SOURCES.md.   Usage (racine) : python3 -I tools/fetch-flags.py
   Besoin : réseau (commons.wikimedia.org, upload.wikimedia.org)."""
import json, os, re, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
UA = {'User-Agent': 'AmvoraFlagFetch/1.0 (country flags shown in a wallet app; Wikimedia Commons)'}
OUT = 'assets/flags'; os.makedirs(OUT, exist_ok=True)
FILES = {
 'OM': 'Flag of Oman.svg', 'AE': 'Flag of the United Arab Emirates.svg', 'SA': 'Flag of Saudi Arabia.svg', 'QA': 'Flag of Qatar.svg',
 'KW': 'Flag of Kuwait.svg', 'BH': 'Flag of Bahrain.svg', 'ML': 'Flag of Mali.svg', 'CI': "Flag of Côte d'Ivoire.svg",
 'SN': 'Flag of Senegal.svg', 'MA': 'Flag of Morocco.svg', 'EG': 'Flag of Egypt.svg', 'IN': 'Flag of India.svg',
 'PK': 'Flag of Pakistan.svg', 'BD': 'Flag of Bangladesh.svg', 'NG': 'Flag of Nigeria.svg', 'US': 'Flag of the United States.svg',
 'ZA': 'Flag of South Africa.svg', 'DZ': 'Flag of Algeria.svg', 'KE': 'Flag of Kenya.svg', 'ZW': 'Flag of Zimbabwe.svg', 'TZ': 'Flag of Tanzania.svg',
 'FR': 'Flag of France.svg', 'DE': 'Flag of Germany.svg', 'GB': 'Flag of the United Kingdom.svg', 'ES': 'Flag of Spain.svg', 'IT': 'Flag of Italy.svg',
 'NL': 'Flag of the Netherlands.svg', 'BE': 'Flag of Belgium.svg',
}

import hashlib

def fetch(url):
    """Téléchargement poli : en cas de 429, on attend ce que Wikimedia demande (Retry-After), sinon de plus en plus longtemps."""
    for n in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r: return r.read()
        except urllib.error.HTTPError as e:
            err = e
            if e.code not in (429, 500, 502, 503, 504): raise
            time.sleep(min(60, int(e.headers.get('Retry-After') or 0) or 8 * (n + 1)))
        except Exception as e:
            err = e; time.sleep(5 * (n + 1))
    raise err

def thumb(fn, width):
    """Adresse de la miniature PNG d'un fichier de Commons, calculée comme MediaWiki (md5 du nom) : aucun appel à l'API."""
    name = fn.replace(' ', '_'); h = hashlib.md5(name.encode('utf-8')).hexdigest()
    q = urllib.parse.quote(name)
    # 20.1.1.13 : upload.wikimedia.org répond 429 au proxy partagé ; thumb.php de commons rend le même PNG
    return f'https://commons.wikimedia.org/w/thumb.php?f={q}&w={width}'

rows = []
for iso, fn in FILES.items():
    out = f'{OUT}/{iso.lower()}.png'
    if os.environ.get('REFRESH') or not os.path.exists(out) or os.path.getsize(out) == 0:
        data = fetch(thumb(fn, 250)); open(out, 'wb').write(data); time.sleep(1.5)
    rows.append(f"| {iso} | {fn} | https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn.replace(' ', '_'))} |")
    print(iso, fn, os.path.getsize(out), 'octets', flush=True)
open(f'{OUT}/SOURCES.md', 'w', encoding='utf-8').write(
    '# Drapeaux\n\nFichiers « Flag of … » de Wikimedia Commons (domaine public), rendus en PNG 250 px par Wikimedia. '
    'Généré par `tools/fetch-flags.py`. Remplacent les emojis de drapeaux (aucun emoji dans l’application).\n\n'
    '| pays | fichier | page |\n|---|---|---|\n' + '\n'.join(rows) + '\n')
