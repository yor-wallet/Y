#!/usr/bin/env python3
"""Marques vectorielles (pack « hubtoolify-brand-icons » fourni par le propriétaire le 21/12/2026) → assets/logos/mark/<id>.svg.
   Le pack contient le tracé d'une seule couleur de chaque marque (grille 24 × 24). Le tracé est repris TEL QUEL et posé sur la couleur de marque ; il remplace
   la tuile simplifiée du kit (nom écrit sur un aplat) et reste net à toute taille. Un logo officiel complet (wiki/, site/) passe toujours devant.
   Chaque correspondance est contrôlée à l'œil ; pas d'homonyme (ING, UBA, mada… n'existent pas dans le pack : leur tuile du kit est gardée).
   Refus de tout SVG contenant un script, un lien ou un gestionnaire d'événement.
   Usage (racine) :  python3 -I tools/brand-marks.py <dossier svg du pack>   puis  NONET=1 python3 -I tools/build-transfer-catalog.py"""
import os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
OUT = 'assets/logos/mark'
# service -> (fichier du pack, titre attendu, couleur de la plaque, couleur du tracé, part de la plaque occupée)
MARKS = {
 'eg-fawry': ('fawry', 'Fawry', '#0D7DC2', '#FFFFFF', .60), 'eg-vodafone': ('vodafone', 'Vodafone', '#E60000', '#FFFFFF', .62),
 'ke-airtel': ('airtel', 'Airtel', '#E40000', '#FFFFFF', .60), 'fr-lydia': ('lydia', 'Lydia', '#0180FF', '#FFFFFF', .64),
 'de-deutsche': ('deutschebank', 'Deutsche Bank', '#0018A8', '#FFFFFF', .52), 'de-n26': ('n26', 'N26', '#2B6777', '#FFFFFF', .66),
 'gb-hsbc': ('hsbc', 'HSBC', '#DA0010', '#FFFFFF', .70), 'gb-barclays': ('barclays', 'Barclays', '#00ADEE', '#FFFFFF', .62),
 'gb-revolut': ('revolut', 'Revolut', '#181B31', '#FFFFFF', .54), 'gb-wise': ('wise', 'Wise', '#9EE76F', '#163300', .56),
 'us-paypal': ('paypal', 'PayPal', '#003087', '#FFFFFF', .58),
}
BAD = re.compile(r'<script|javascript:|\son[a-z]+\s*=|href\s*=|<foreignObject|<style|url\(', re.I)
if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    os.makedirs(OUT, exist_ok=True); rows = []
    for sid, (f, title, plate, ink, part) in sorted(MARKS.items()):
        t = open(os.path.join(sys.argv[1], f + '.svg'), encoding='utf-8').read()
        if BAD.search(t): sys.exit('SVG refusé : ' + f)
        if 'viewBox="0 0 24 24"' not in t or f'<title>{title}</title>' not in t: sys.exit('forme inattendue : ' + f)
        d = re.findall(r'<path d="([MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+)"\s*/>', t)
        if len(d) != 1: sys.exit('un seul tracé attendu : ' + f)
        k = 48 * part / 24; o = 24 - 12 * k
        open(f'{OUT}/{sid}.svg', 'w', encoding='utf-8').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="{plate}" d="M0 0h48v48H0z"/><path fill="{ink}" transform="translate({o:g} {o:g}) scale({k:g})" d="{d[0]}"/></svg>\n')
        rows.append(f'| {sid} | {f}.svg | {plate} |')
    open('assets/logos/SOURCES-MARK.md', 'w', encoding='utf-8').write('# Marques vectorielles\n\nTracé d’une couleur de la marque (pack « hubtoolify-brand-icons » fourni par le propriétaire), repris tel quel sur la couleur de marque par `tools/brand-marks.py`. '
        'Les marques appartiennent à leurs propriétaires ; elles servent seulement à reconnaître le service choisi.\n\n| service | fichier du pack | plaque |\n|---|---|---|\n' + '\n'.join(rows) + '\n')
    print(len(rows), 'marques')
