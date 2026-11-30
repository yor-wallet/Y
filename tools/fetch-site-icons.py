#!/usr/bin/env python3
"""Icônes OFFICIELLES des banques et services (19.4.0) : l'icône que chaque service publie lui-même sur son site (apple-touch-icon, sinon icône du site).
   Sert quand Wikimedia n'a pas de logo (tools/build-transfer-catalog.py). Rien n'est dessiné ici. Un site injoignable ou sans icône exploitable : pas de fichier, l'application affiche une pastille au nom.
   Sorties : assets/logos/<id>.png (si absent), assets/logos/SOURCES-SITES.md.   Usage (racine) : python3 -I tools/fetch-site-icons.py   Besoin : Pillow."""
import io, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
UA = {'User-Agent': 'Mozilla/5.0 (compatible; DYT-logo-fetch/1.0)'}
SITES = {
 'om-bank-muscat':'bankmuscat.com','om-bank-dhofar':'bankdhofar.com','om-nbo':'nbo.om','om-sohar':'soharinternational.com','om-ahli':'ahlibank.om','om-hsbc':'hsbc.om','om-oab':'omanarabbank.com','om-nizwa':'banknizwa.om','om-alizz':'alizzislamic.com',
 'ae-enbd':'emiratesnbd.com','ae-fab':'bankfab.com','ae-adcb':'adcb.com','ae-dib':'dib.ae','ae-mashreq':'mashreq.com','ae-rakbank':'rakbank.ae','ae-cbd':'cbd.ae',
 'sa-rajhi':'alrajhibank.com.sa','sa-snb':'alahli.com','sa-riyad':'riyadbank.com','sa-bsf':'alfransi.com.sa','sa-alinma':'alinma.com','sa-sab':'sab.com',
 'qa-qnb':'qnb.com','qa-cbq':'cbq.qa','qa-doha':'dohabank.qa','qa-dukhan':'dukhanbank.com','qa-rayan':'alrayan.com',
 'kw-nbk':'nbk.com','kw-kfh':'kfh.com','kw-gulf':'e-gulfbank.com','kw-burgan':'burgan.com','kw-boubyan':'bankboubyan.com',
 'bh-nbb':'nbbonline.com','bh-bbk':'bbkonline.com','bh-bisb':'bisb.com',
 'ml-orange':'orange.com','ml-moov':'moov-africa.com','ml-wave':'wave.com','ml-boa':'boaholding.com','ml-ecobank':'ecobank.com','ml-bdm':'bdm-sa.com',
 'ci-orange':'orange.com','ci-mtn':'mtn.ci','ci-moov':'moov-africa.com','ci-wave':'wave.com','ci-sgci':'societegenerale.ci','ci-nsia':'nsiabanque.ci','ci-boa':'boaholding.com','ci-ecobank':'ecobank.com','ci-sib':'sib.ci','ci-coris':'corisbank.com',
 'sn-orange':'orange.com','sn-wave':'wave.com','sn-free':'free.sn','sn-cbao':'cbao.sn','sn-ecobank':'ecobank.com','sn-sgs':'societegenerale.sn',
 'ma-attijari':'attijariwafabank.com','ma-bcp':'groupebcp.com','ma-boa':'bankofafrica.ma','ma-cih':'cihbank.ma','ma-cam':'creditagricole.ma',
 'eg-nbe':'nbe.com.eg','eg-misr':'banquemisr.com','eg-cib':'cibeg.com',
 'in-sbi':'sbi.co.in','in-hdfc':'hdfcbank.com','in-icici':'icicibank.com','in-axis':'axisbank.com','in-pnb':'pnbindia.in',
 'pk-hbl':'hbl.com','pk-ubl':'ubldigital.com','pk-mcb':'mcb.com.pk','pk-meezan':'meezanbank.com','pk-jazzcash':'jazzcash.com.pk','pk-easypaisa':'easypaisa.com.pk',
 'bd-bkash':'bkash.com','bd-nagad':'nagad.com.bd','bd-dbbl':'dutchbanglabank.com','bd-ibbl':'islamibankbd.com','bd-sonali':'sonalibank.com.bd',
}
def get(url, tries=2):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=18) as r:
                return r.read(), r.geturl()
        except Exception: time.sleep(1 + n)
    return None, None
def candidates(html, base):
    out = []
    for m in re.finditer(r'<link\b[^>]*>', html, re.I):
        tag = m.group(0); rel = re.search(r'rel\s*=\s*["\']([^"\']+)["\']', tag, re.I); href = re.search(r'href\s*=\s*["\']([^"\']+)["\']', tag, re.I)
        if not rel or not href or 'icon' not in rel.group(1).lower(): continue
        sz = re.search(r'sizes\s*=\s*["\'](\d+)x\d+', tag, re.I); size = int(sz.group(1)) if sz else 0
        u = urllib.parse.urljoin(base, href.group(1).strip())
        if u.lower().split('?')[0].endswith('.svg'): continue
        out.append(((1000 if 'apple-touch' in rel.group(1).lower() else 0) + (size or 32), u))
    out.sort(reverse=True)
    return [u for _, u in out] + [urllib.parse.urljoin(base, '/apple-touch-icon.png'), urllib.parse.urljoin(base, '/favicon.ico')]
from concurrent.futures import ThreadPoolExecutor
def work(item):
    sid, dom = item; out = f'assets/logos/{sid}.png'
    if os.path.exists(out): return None
    data, base = get(f'https://{dom}/')
    if not data: return (sid, None, 'site injoignable')
    html = data.decode('utf-8', 'ignore')
    for u in candidates(html, base)[:5]:
        d, _ = get(u, tries=1)
        if not d: continue
        try:
            im = Image.open(io.BytesIO(d)); im.load(); im = im.convert('RGBA')
        except Exception: continue
        if im.width < 48 or im.height < 48: continue
        im.thumbnail((256, 256)); im.save(out, 'PNG', optimize=True)
        return (sid, f'| {sid} | {dom} | {u} | {im.width}x{im.height} |', 'icône ' + str(im.size))
    return (sid, None, 'aucune icône exploitable')
rows = []
with ThreadPoolExecutor(max_workers=10) as ex:
    for r in ex.map(work, SITES.items()):
        if not r: continue
        print(r[0], r[2], flush=True)
        if r[1]: rows.append(r[1])
if rows:
    open('assets/logos/SOURCES-SITES.md', 'a', encoding='utf-8').write("\n".join(rows) + "\n")
print('icônes ajoutées :', len(rows))
