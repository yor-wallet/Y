#!/usr/bin/env python3
"""Catalogue des pays, banques et services de transfert (19.4.0) + logos officiels.
   Source des noms (ar / fr / en) et des logos : Wikidata (propriété « logo image » P154) et Wikimedia Commons. Rien n'est dessiné ici.
   Un service sans logo trouvé reste sans fichier : l'application affiche alors une pastille à son nom, jamais un faux logo.
   Sorties : assets/logos/<id>.png (256 px, fond transparent), assets/logos/SOURCES.md, js/data/transfer-catalog.js
   Usage (racine du dépôt) :  python3 -I tools/build-transfer-catalog.py        (réseau nécessaire ; relançable, les logos déjà là sont gardés)
   Besoin : Pillow."""
import json, os, re, sys, time, urllib.parse, urllib.request, io
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.chdir(ROOT)
UA = {'User-Agent': 'DYT-catalog/1.0 (brand logos for a wallet app; Wikidata + Commons)'}
LOGO_DIR = 'assets/logos'; os.makedirs(LOGO_DIR, exist_ok=True)

COUNTRIES = [
  ('OM', '968', 'OMR', '🇴🇲', 'Oman', 'Oman', 'عُمان'),
  ('AE', '971', 'AED', '🇦🇪', 'United Arab Emirates', 'Émirats arabes unis', 'الإمارات'),
  ('SA', '966', 'SAR', '🇸🇦', 'Saudi Arabia', 'Arabie saoudite', 'السعودية'),
  ('QA', '974', 'QAR', '🇶🇦', 'Qatar', 'Qatar', 'قطر'),
  ('KW', '965', 'KWD', '🇰🇼', 'Kuwait', 'Koweït', 'الكويت'),
  ('BH', '973', 'BHD', '🇧🇭', 'Bahrain', 'Bahreïn', 'البحرين'),
  ('ML', '223', 'XOF', '🇲🇱', 'Mali', 'Mali', 'مالي'),
  ('CI', '225', 'XOF', '🇨🇮', 'Côte d’Ivoire', 'Côte d’Ivoire', 'ساحل العاج'),
  ('SN', '221', 'XOF', '🇸🇳', 'Senegal', 'Sénégal', 'السنغال'),
  ('MA', '212', 'MAD', '🇲🇦', 'Morocco', 'Maroc', 'المغرب'),
  ('EG', '20', 'EGP', '🇪🇬', 'Egypt', 'Égypte', 'مصر'),
  ('IN', '91', 'INR', '🇮🇳', 'India', 'Inde', 'الهند'),
  ('PK', '92', 'PKR', '🇵🇰', 'Pakistan', 'Pakistan', 'باكستان'),
  ('BD', '880', 'BDT', '🇧🇩', 'Bangladesh', 'Bangladesh', 'بنغلاديش'),
  # 21/12/2026 : pays du kit de logos du propriétaire (Afrique, Europe, États-Unis)
  ('NG', '234', 'NGN', '🇳🇬', 'Nigeria', 'Nigeria', 'نيجيريا'),
  ('ZA', '27', 'ZAR', '🇿🇦', 'South Africa', 'Afrique du Sud', 'جنوب أفريقيا'),
  ('DZ', '213', 'DZD', '🇩🇿', 'Algeria', 'Algérie', 'الجزائر'),
  ('KE', '254', 'KES', '🇰🇪', 'Kenya', 'Kenya', 'كينيا'),
  ('ZW', '263', 'ZWG', '🇿🇼', 'Zimbabwe', 'Zimbabwe', 'زيمبابوي'),
  ('TZ', '255', 'TZS', '🇹🇿', 'Tanzania', 'Tanzanie', 'تنزانيا'),
  ('FR', '33', 'EUR', '🇫🇷', 'France', 'France', 'فرنسا'),
  ('DE', '49', 'EUR', '🇩🇪', 'Germany', 'Allemagne', 'ألمانيا'),
  ('GB', '44', 'GBP', '🇬🇧', 'United Kingdom', 'Royaume-Uni', 'المملكة المتحدة'),
  ('ES', '34', 'EUR', '🇪🇸', 'Spain', 'Espagne', 'إسبانيا'),
  ('IT', '39', 'EUR', '🇮🇹', 'Italy', 'Italie', 'إيطاليا'),
  ('NL', '31', 'EUR', '🇳🇱', 'Netherlands', 'Pays-Bas', 'هولندا'),
  ('BE', '32', 'EUR', '🇧🇪', 'Belgium', 'Belgique', 'بلجيكا'),
  ('US', '1', 'USD', '🇺🇸', 'United States', 'États-Unis', 'الولايات المتحدة'),
]
# (pays, genre, identifiant, recherche Wikidata)   genre : bank | wallet
SERVICES = [
 ('OM','bank','om-bank-muscat','Bank Muscat'),('OM','bank','om-bank-dhofar','Bank Dhofar'),('OM','bank','om-nbo','National Bank of Oman'),
 ('OM','bank','om-sohar','Sohar International'),('OM','bank','om-ahli','Ahli Bank Oman'),('OM','bank','om-hsbc','HSBC Oman'),
 ('OM','bank','om-oab','Oman Arab Bank'),('OM','bank','om-nizwa','Bank Nizwa'),('OM','bank','om-alizz','Alizz Islamic Bank'),
 ('AE','bank','ae-enbd','Emirates NBD'),('AE','bank','ae-fab','First Abu Dhabi Bank'),('AE','bank','ae-adcb','Abu Dhabi Commercial Bank'),
 ('AE','bank','ae-dib','Dubai Islamic Bank'),('AE','bank','ae-mashreq','Mashreq Bank'),('AE','bank','ae-rakbank','RAKBANK'),('AE','bank','ae-cbd','Commercial Bank of Dubai'),
 ('SA','bank','sa-rajhi','Al Rajhi Bank'),('SA','bank','sa-snb','Saudi National Bank'),('SA','bank','sa-riyad','Riyad Bank'),
 ('SA','bank','sa-bsf','Banque Saudi Fransi'),('SA','bank','sa-alinma','Alinma Bank'),('SA','bank','sa-sab','Saudi Awwal Bank'),
 ('QA','bank','qa-qnb','Qatar National Bank'),('QA','bank','qa-cbq','Commercial Bank of Qatar'),('QA','bank','qa-doha','Doha Bank'),
 ('QA','bank','qa-dukhan','Dukhan Bank'),('QA','bank','qa-rayan','Masraf Al Rayan'),
 ('KW','bank','kw-nbk','National Bank of Kuwait'),('KW','bank','kw-kfh','Kuwait Finance House'),('KW','bank','kw-gulf','Gulf Bank'),
 ('KW','bank','kw-burgan','Burgan Bank'),('KW','bank','kw-boubyan','Boubyan Bank'),
 ('BH','bank','bh-nbb','National Bank of Bahrain'),('BH','bank','bh-bbk','Bank of Bahrain and Kuwait'),('BH','bank','bh-bisb','Bahrain Islamic Bank'),
 ('ML','wallet','ml-orange','Orange Money'),('ML','wallet','ml-moov','Moov Money'),('ML','wallet','ml-wave','Wave (mobile money)'),
 ('ML','bank','ml-boa','Bank of Africa Mali'),('ML','bank','ml-ecobank','Ecobank'),('ML','bank','ml-bdm','Banque de développement du Mali'),
 ('CI','wallet','ci-orange','Orange Money'),('CI','wallet','ci-mtn','MTN Mobile Money'),('CI','wallet','ci-moov','Moov Money'),('CI','wallet','ci-wave','Wave (mobile money)'),
 ('CI','bank','ci-sgci','Société Générale Côte d\'Ivoire'),('CI','bank','ci-nsia','NSIA Banque'),('CI','bank','ci-boa','Bank of Africa'),
 ('CI','bank','ci-ecobank','Ecobank'),('CI','bank','ci-sib','Société ivoirienne de banque'),('CI','bank','ci-coris','Coris Bank International'),
 ('SN','wallet','sn-orange','Orange Money'),('SN','wallet','sn-wave','Wave (mobile money)'),('SN','wallet','sn-free','Free Money'),
 ('SN','bank','sn-cbao','CBAO Groupe Attijariwafa Bank'),('SN','bank','sn-ecobank','Ecobank'),('SN','bank','sn-sgs','Société Générale Sénégal'),
 ('MA','bank','ma-attijari','Attijariwafa bank'),('MA','bank','ma-bcp','Banque Populaire (Maroc)'),('MA','bank','ma-boa','Bank of Africa (Maroc)'),
 ('MA','bank','ma-cih','CIH Bank'),('MA','bank','ma-cam','Crédit Agricole du Maroc'),
 ('EG','bank','eg-nbe','National Bank of Egypt'),('EG','bank','eg-misr','Banque Misr'),('EG','bank','eg-cib','Commercial International Bank'),
 ('IN','bank','in-sbi','State Bank of India'),('IN','bank','in-hdfc','HDFC Bank'),('IN','bank','in-icici','ICICI Bank'),
 ('IN','bank','in-axis','Axis Bank'),('IN','bank','in-pnb','Punjab National Bank'),
 ('PK','bank','pk-hbl','Habib Bank Limited'),('PK','bank','pk-ubl','United Bank Limited'),('PK','bank','pk-mcb','MCB Bank Limited'),
 ('PK','bank','pk-meezan','Meezan Bank'),('PK','wallet','pk-jazzcash','JazzCash'),('PK','wallet','pk-easypaisa','Easypaisa'),
 ('BD','wallet','bd-bkash','bKash'),('BD','wallet','bd-nagad','Nagad'),('BD','bank','bd-dbbl','Dutch-Bangla Bank'),
 ('BD','bank','bd-ibbl','Islami Bank Bangladesh'),('BD','bank','bd-sonali','Sonali Bank'),
 # 21/12/2026 — services du kit du propriétaire qui manquaient (logo : tuile du kit en dernier recours, voir tools/add-kit-logos.py)
 ('AE','wallet','ae-du','du e& wallet'),('AE','wallet','ae-careem','Careem Pay'),('SA','wallet','sa-stcpay','stc pay'),('SA','wallet','sa-mada','mada'),
 ('BH','wallet','bh-benefit','BenefitPay'),('KW','wallet','kw-knet','KNET'),('EG','wallet','eg-fawry','Fawry'),('EG','wallet','eg-vodafone','Vodafone Cash'),
 ('NG','bank','ng-gtbank','Guaranty Trust Bank'),('NG','bank','ng-uba','United Bank for Africa'),('NG','bank','ng-zenith','Zenith Bank'),
 ('ZA','bank','za-absa','Absa Group'),('ZA','bank','za-standard','Standard Bank'),('DZ','bank','dz-bna','Banque nationale d\'Algérie'),
 ('KE','wallet','ke-mpesa','M-Pesa'),('KE','wallet','ke-airtel','Airtel Money'),('ZW','wallet','zw-ecocash','EcoCash'),
 ('TZ','wallet','tz-tigo','Tigo Pesa'),('TZ','wallet','tz-yas','Yas'),
 ('FR','bank','fr-bnp','BNP Paribas'),('FR','bank','fr-sg','Société Générale'),('FR','bank','fr-cm','Crédit Mutuel'),('FR','bank','fr-ca','Crédit Agricole'),
 ('FR','bank','fr-bpce','Groupe BPCE'),('FR','wallet','fr-lydia','Lydia'),
 ('DE','bank','de-deutsche','Deutsche Bank'),('DE','bank','de-n26','N26'),('DE','wallet','de-giropay','Giropay'),
 ('GB','bank','gb-hsbc','HSBC UK'),('GB','bank','gb-barclays','Barclays'),('GB','bank','gb-lloyds','Lloyds Bank'),
 ('GB','wallet','gb-revolut','Revolut'),('GB','wallet','gb-wise','Wise'),('GB','wallet','gb-skrill','Skrill'),('GB','wallet','gb-neteller','Neteller'),
 ('ES','bank','es-santander','Banco Santander'),('IT','bank','it-unicredit','UniCredit'),('NL','bank','nl-ing','ING Group'),('NL','wallet','nl-ideal','iDEAL'),
 ('BE','wallet','be-bancontact','Bancontact'),('US','wallet','us-paypal','PayPal'),
]

# Noms affichés (écrits ici, pas repris de Wikidata) : id -> (anglais, français, arabe). Wikidata ne sert qu'à trouver le LOGO.
NAMES = {
 'om-bank-muscat':('Bank Muscat','Bank Muscat','بنك مسقط'),'om-bank-dhofar':('Bank Dhofar','Bank Dhofar','بنك ظفار'),'om-nbo':('National Bank of Oman','National Bank of Oman','البنك الوطني العماني'),
 'om-sohar':('Sohar International','Sohar International','بنك صحار الدولي'),'om-ahli':('Ahli Bank','Ahli Bank','البنك الأهلي'),'om-hsbc':('HSBC Oman','HSBC Oman','إتش إس بي سي عُمان'),
 'om-oab':('Oman Arab Bank','Oman Arab Bank','البنك العربي العماني'),'om-nizwa':('Bank Nizwa','Bank Nizwa','بنك نزوى'),'om-alizz':('Alizz Islamic Bank','Alizz Islamic Bank','بنك العز الإسلامي'),
 'ae-enbd':('Emirates NBD','Emirates NBD','بنك الإمارات دبي الوطني'),'ae-fab':('First Abu Dhabi Bank','First Abu Dhabi Bank','بنك أبوظبي الأول'),'ae-adcb':('ADCB','ADCB','بنك أبوظبي التجاري'),
 'ae-dib':('Dubai Islamic Bank','Dubai Islamic Bank','بنك دبي الإسلامي'),'ae-mashreq':('Mashreq Bank','Mashreq Bank','بنك المشرق'),'ae-rakbank':('RAKBANK','RAKBANK','بنك رأس الخيمة الوطني'),'ae-cbd':('Commercial Bank of Dubai','Commercial Bank of Dubai','بنك دبي التجاري'),
 'sa-rajhi':('Al Rajhi Bank','Al Rajhi Bank','مصرف الراجحي'),'sa-snb':('Saudi National Bank','Saudi National Bank','البنك الأهلي السعودي'),'sa-riyad':('Riyad Bank','Riyad Bank','بنك الرياض'),
 'sa-bsf':('Banque Saudi Fransi','Banque Saudi Fransi','البنك السعودي الفرنسي'),'sa-alinma':('Alinma Bank','Alinma Bank','مصرف الإنماء'),'sa-sab':('Saudi Awwal Bank','Saudi Awwal Bank','البنك السعودي الأول'),
 'qa-qnb':('QNB','QNB','بنك قطر الوطني'),'qa-cbq':('Commercial Bank','Commercial Bank','البنك التجاري'),'qa-doha':('Doha Bank','Doha Bank','بنك الدوحة'),'qa-dukhan':('Dukhan Bank','Dukhan Bank','بنك دخان'),'qa-rayan':('Masraf Al Rayan','Masraf Al Rayan','مصرف الريان'),
 'kw-nbk':('National Bank of Kuwait','National Bank of Kuwait','بنك الكويت الوطني'),'kw-kfh':('Kuwait Finance House','Kuwait Finance House','بيت التمويل الكويتي'),'kw-gulf':('Gulf Bank','Gulf Bank','بنك الخليج'),
 'kw-burgan':('Burgan Bank','Burgan Bank','بنك برقان'),'kw-boubyan':('Boubyan Bank','Boubyan Bank','بنك بوبيان'),
 'bh-nbb':('National Bank of Bahrain','National Bank of Bahrain','بنك البحرين الوطني'),'bh-bbk':('BBK','BBK','بنك البحرين والكويت'),'bh-bisb':('Bahrain Islamic Bank','Bahrain Islamic Bank','بنك البحرين الإسلامي'),
 'ml-orange':('Orange Money','Orange Money','أورانج موني'),'ml-moov':('Moov Money','Moov Money','موف موني'),'ml-wave':('Wave','Wave','واف'),'ml-boa':('Bank of Africa','Bank of Africa','بنك أفريقيا'),'ml-ecobank':('Ecobank','Ecobank','إيكوبانك'),'ml-bdm':('BDM-SA','BDM-SA','بنك التنمية في مالي'),
 'ci-orange':('Orange Money','Orange Money','أورانج موني'),'ci-mtn':('MTN Mobile Money','MTN Mobile Money','إم تي إن موبايل موني'),'ci-moov':('Moov Money','Moov Money','موف موني'),'ci-wave':('Wave','Wave','واف'),
 'ci-sgci':('Société Générale','Société Générale','سوسيتيه جنرال'),'ci-nsia':('NSIA Banque','NSIA Banque','إن إس آي إيه بنك'),'ci-boa':('Bank of Africa','Bank of Africa','بنك أفريقيا'),'ci-ecobank':('Ecobank','Ecobank','إيكوبانك'),'ci-sib':('SIB','SIB','البنك الإيفواري'),'ci-coris':('Coris Bank','Coris Bank','كوريس بنك'),
 'sn-orange':('Orange Money','Orange Money','أورانج موني'),'sn-wave':('Wave','Wave','واف'),'sn-free':('Free Money','Free Money','فري موني'),'sn-cbao':('CBAO','CBAO','سي بي إيه أو'),'sn-ecobank':('Ecobank','Ecobank','إيكوبانك'),'sn-sgs':('Société Générale','Société Générale','سوسيتيه جنرال'),
 'ma-attijari':('Attijariwafa bank','Attijariwafa bank','التجاري وفا بنك'),'ma-bcp':('Banque Populaire','Banque Populaire','البنك الشعبي'),'ma-boa':('Bank of Africa','Bank of Africa','بنك أفريقيا'),'ma-cih':('CIH Bank','CIH Bank','سي آي إتش بنك'),'ma-cam':('Crédit Agricole du Maroc','Crédit Agricole du Maroc','القرض الفلاحي للمغرب'),
 'eg-nbe':('National Bank of Egypt','National Bank of Egypt','البنك الأهلي المصري'),'eg-misr':('Banque Misr','Banque Misr','بنك مصر'),'eg-cib':('CIB','CIB','البنك التجاري الدولي'),
 'in-sbi':('State Bank of India','State Bank of India','بنك الدولة الهندي'),'in-hdfc':('HDFC Bank','HDFC Bank','إتش دي إف سي بنك'),'in-icici':('ICICI Bank','ICICI Bank','آي سي آي سي آي بنك'),'in-axis':('Axis Bank','Axis Bank','أكسيس بنك'),'in-pnb':('Punjab National Bank','Punjab National Bank','بنك البنجاب الوطني'),
 'pk-hbl':('HBL','HBL','بنك حبيب'),'pk-ubl':('UBL','UBL','البنك المتحد'),'pk-mcb':('MCB Bank','MCB Bank','إم سي بي بنك'),'pk-meezan':('Meezan Bank','Meezan Bank','بنك الميزان'),'pk-jazzcash':('JazzCash','JazzCash','جاز كاش'),'pk-easypaisa':('Easypaisa','Easypaisa','إيزي بيسا'),
 'bd-bkash':('bKash','bKash','بي كاش'),'bd-nagad':('Nagad','Nagad','ناجاد'),'bd-dbbl':('Dutch-Bangla Bank','Dutch-Bangla Bank','بنك دتش بنغلا'),'bd-ibbl':('Islami Bank Bangladesh','Islami Bank Bangladesh','بنك إسلامي بنغلاديش'),'bd-sonali':('Sonali Bank','Sonali Bank','بنك سونالي'),
 # 21/12/2026 — services du kit
 'ae-du':('du / e& wallet','du / e& wallet','دو / إي آند'),'ae-careem':('Careem Pay','Careem Pay','كريم باي'),'sa-stcpay':('stc pay','stc pay','إس تي سي باي'),
 'sa-mada':('mada','mada','مدى'),'bh-benefit':('Benefit','Benefit','بنفت'),'kw-knet':('KNET','KNET','كي نت'),'eg-fawry':('Fawry','Fawry','فوري'),
 'eg-vodafone':('Vodafone Cash','Vodafone Cash','فودافون كاش'),
 'ng-gtbank':('GTBank','GTBank','جي تي بنك'),'ng-uba':('UBA','UBA','يو بي إيه'),'ng-zenith':('Zenith Bank','Zenith Bank','بنك زينيث'),
 'za-absa':('Absa','Absa','أبسا'),'za-standard':('Standard Bank','Standard Bank','ستاندرد بنك'),'dz-bna':('BNA (Algeria)','BNA (Algérie)','البنك الوطني الجزائري'),
 'ke-mpesa':('M-Pesa','M-Pesa','إم بيسا'),'ke-airtel':('Airtel Money','Airtel Money','إيرتل موني'),'zw-ecocash':('EcoCash','EcoCash','إيكوكاش'),
 'tz-tigo':('Tigo Cash / Mixx','Tigo Cash / Mixx','تيغو كاش / ميكس'),'tz-yas':('Yas','Yas','ياس'),
 'fr-bnp':('BNP Paribas','BNP Paribas','بي إن بي باريبا'),'fr-sg':('Société Générale','Société Générale','سوسيتيه جنرال'),'fr-cm':('Crédit Mutuel','Crédit Mutuel','كريدي موتويل'),
 'fr-ca':('Crédit Agricole','Crédit Agricole','كريدي أغريكول'),'fr-bpce':('BPCE','BPCE','بي بي سي إي'),'fr-lydia':('Lydia','Lydia','ليديا'),
 'de-deutsche':('Deutsche Bank','Deutsche Bank','دويتشه بنك'),'de-n26':('N26','N26','إن 26'),'de-giropay':('giropay','giropay','جيروباي'),
 'gb-hsbc':('HSBC','HSBC','إتش إس بي سي'),'gb-barclays':('Barclays','Barclays','باركليز'),'gb-lloyds':('Lloyds Bank','Lloyds Bank','لويدز بنك'),
 'gb-revolut':('Revolut','Revolut','ريفولوت'),'gb-wise':('Wise','Wise','وايز'),'gb-skrill':('Skrill','Skrill','سكريل'),'gb-neteller':('Neteller','Neteller','نيتيلر'),
 'es-santander':('Santander','Santander','سانتاندير'),'it-unicredit':('UniCredit','UniCredit','يونيكريديت'),'nl-ing':('ING','ING','آي إن جي'),'nl-ideal':('iDEAL','iDEAL','آيديل'),
 'be-bancontact':('Bancontact','Bancontact','بانكونتاكت'),'us-paypal':('PayPal','PayPal','باي بال'),
}
KIND_RE = re.compile(r'bank|financ|mobile|money|payment|wallet|company|brand|service|credit|operator|network|lender', re.I)

def get(url, binary=False, tries=6):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                d = r.read(); return d if binary else json.loads(d.decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504): time.sleep(2 + 3 * n); continue
            if e.code == 404: return None
            raise
        except Exception: time.sleep(2 + n)
    return None
def wd(**p):
    p['format'] = 'json'; return get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode(p))

def pick(query):
    r = wd(action='wbsearchentities', search=query, language='en', limit=6, type='item')
    c = (r or {}).get('search', [])
    q = query.lower()
    for x in c:
        if x.get('label', '').lower() == q and KIND_RE.search(x.get('description', '') or ''): return x
    for x in c:
        if q.split(' (')[0] in x.get('label', '').lower() and KIND_RE.search(x.get('description', '') or ''): return x
    return c[0] if c else None

def logo_file(qid):
    for prop in ('P154', 'P8972', 'P2910'):
        r = wd(action='wbgetclaims', entity=qid, property=prop)
        cl = ((r or {}).get('claims') or {}).get(prop) or []
        for c in cl:
            v = (((c.get('mainsnak') or {}).get('datavalue') or {}).get('value'))
            if isinstance(v, str): return v
    return None

def labels(qid):
    r = wd(action='wbgetentities', ids=qid, props='labels', languages='ar|fr|en')
    l = (((r or {}).get('entities') or {}).get(qid) or {}).get('labels') or {}
    return {k: (l.get(k) or {}).get('value') for k in ('en', 'fr', 'ar')}

def fetch_logo(fn, out):
    d = get('https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(fn.replace(' ', '_')) + '?width=256', binary=True)
    if not d: return False
    try:
        im = Image.open(io.BytesIO(d)).convert('RGBA')
    except Exception: return False
    im.thumbnail((256, 256))
    im.save(out, 'PNG', optimize=True); return True

def dominant(path):
    im = Image.open(path).convert('RGBA'); px = [p for p in im.resize((48, 48)).getdata() if p[3] > 200 and not (p[0] > 235 and p[1] > 235 and p[2] > 235)]
    if not px: return None
    r = sum(p[0] for p in px) // len(px); g = sum(p[1] for p in px) // len(px); b = sum(p[2] for p in px) // len(px)
    return '#%02X%02X%02X' % (r, g, b)

def kit_color(path):
    """Couleur EXACTE d'une tuile du kit : le pixel du bord gauche, au milieu (hors texte, hors coins arrondis). La plaque de l'application la prend en entier."""
    im = Image.open(path).convert('RGBA'); r, g, b, a = im.getpixel((6, im.height // 2))
    return '#%02X%02X%02X' % (r, g, b)

def write_outputs():
    countries = [{'iso': c[0], 'dial': c[1], 'cur': c[2], 'flag': c[0].lower() + '.png', 'n': {'en': c[4], 'fr': c[5], 'ar': c[6]}} for c in COUNTRIES]
    js = "'use strict';\n/* Généré par tools/build-transfer-catalog.py (19.4.0) — noms et logos : Wikidata / Wikimedia Commons (voir assets/logos/SOURCES.md). Ne pas éditer à la main. */\nconst TransferCatalog = Object.freeze(" + json.dumps({'countries': countries, 'services': out_services}, ensure_ascii=False, indent=1) + ");\n"
    open('js/data/transfer-catalog.js', 'w', encoding='utf-8').write(js)
    open(f'{LOGO_DIR}/SOURCES.md', 'w', encoding='utf-8').write("# Logos des banques et services de transfert\n\nNoms et logos : Wikidata (propriété logo image) et Wikimedia Commons. Les marques et logos appartiennent à leurs propriétaires ; ils ne servent qu'à reconnaître le service choisi.\nUn service sans logo trouvé n'a pas de fichier : l'application affiche une pastille à son nom.\n\n| id | recherche | Wikidata | entité retenue | fichier Commons |\n|---|---|---|---|---|\n" + "\n".join(sources) + "\n")

cache_path = 'tools/.catalog-cache.json'
cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}
out_services, sources = [], []
for iso, kind, sid, q in SERVICES:
    key = q
    if key not in cache and not os.environ.get('NONET'):
        hit = pick(q); time.sleep(0.4)
        info = {'qid': hit['id'], 'label': hit.get('label'), 'desc': hit.get('description')} if hit else {}
        if hit:
            info['logo'] = logo_file(hit['id']); time.sleep(0.4)
            info['names'] = labels(hit['id']); time.sleep(0.4)
        if info: cache[key] = info; json.dump(cache, open(cache_path, 'w'), ensure_ascii=False, indent=1)
    info = cache.get(key) or {}
    path = f'{LOGO_DIR}/{sid}.png'; has = os.path.exists(path)
    logo_name = sid + '.png'
    if info.get('logo') and not has and not os.environ.get('NONET'):
        has = fetch_logo(info['logo'], path); time.sleep(0.5)
    kit = f'{LOGO_DIR}/kit/{sid}.png'                                   # tuile SIMPLIFIÉE du kit du propriétaire : dernier recours, jamais devant un logo officiel
    if not has and os.path.exists(kit): path, has, logo_name = kit, True, 'kit/' + sid + '.png'
    mark = f'{LOGO_DIR}/mark/{sid}.svg'                                 # marque vectorielle (tools/brand-marks.py) : devant la tuile du kit, jamais devant un logo officiel
    if logo_name.startswith('kit/') and os.path.exists(mark): logo_name = 'mark/' + sid + '.svg'
    en, fr, ar = NAMES[sid]; nm = {'en': en, 'fr': fr, 'ar': ar}
    out_services.append({'c': iso, 'k': kind, 'id': sid, 'n': nm, 'logo': logo_name if has else None, 'color': (kit_color(path) if logo_name.startswith(('kit/', 'mark/')) else dominant(path)) if has else None})
    sources.append(f"| {sid} | {q} | {info.get('qid','—')} | {(info.get('label') or '—')} — {(info.get('desc') or '')} | {info.get('logo') or ('(icône publiée par le site du service : voir SOURCES-SITES.md)' if has else '(aucun logo trouvé)')} |")
    print(sid, '→', info.get('label'), '|', 'logo' if has else 'SANS LOGO', flush=True)
    if len(out_services) % 4 == 0: write_outputs()

write_outputs()
print('services', len(out_services), 'avec logo', sum(1 for s in out_services if s['logo']))
