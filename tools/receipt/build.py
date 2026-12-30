#!/usr/bin/env python3
"""Reçu PDF : du fichier exporté par Adobe Express au modèle servi par l'application.
   python3 -I tools/receipt/build.py       (fonttools, brotli, uharfbuzz, pikepdf)
   entrée  brand/receipt/amvora-recu-adobe.pdf   dessin seul (tools/receipt/adobe-art.py -> Adobe Express -> PDF)
   sorties assets/receipt/amvora-recu.pdf        le même dessin, allégé, avec les polices intégrées
           assets/receipt/amvora-recu.json       numéros d'objets, largeurs et formes des lettres, lus par js/receipt-pdf.js
           tests/ux/receipt-shaping.json         mots mis en forme par HarfBuzz, comparés au même travail fait en JavaScript"""
import io, json, os, re
import pikepdf, uharfbuzz as hb
from pikepdf import Name, Dictionary, Array, Operator
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC, OUT = f'{ROOT}/brand/receipt/amvora-recu-adobe.pdf', f'{ROOT}/assets/receipt'
FONTS = {'R': ('inter-latin-var.woff2', 420), 'B': ('inter-latin-var.woff2', 600), 'r': ('readex-pro-arabic-var.woff2', 360), 'b': ('readex-pro-arabic-var.woff2', 540)}
W, H = 390, 1200                             # la planche d'Adobe Express ; un reçu n'en garde que la hauteur de son contenu
WORDS = '''إيصال معاملة رقم الإيصال التاريخ والوقت تاريخ التأكيد المستلم المرسل البنك مرجع البنك المستفيد الشبكة الرسوم إجمالي الخصم السعر المشغل الرقم الاسم الخدمة البطاقة الحساب المبلغ تدفع تستلم
 عنوان الوجهة معرف العملية محفظة تحويل أموال رصيد سحب بنكي عملة رقمية دفع فاتورة بطاقة هدية إرسال إلى مستخدم مجاني فقط لا غير هذا وليس ضريبية امسح الرمز لفتح في صدر إلكترونيا بتوقيت مسقط
 قد يتأخر إيداع تحقق من حسابك باستخدام واحد اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة أحد عشر اثنا عشرون ثلاثون أربعون خمسون ستون سبعون ثمانون تسعون مائة مائتان مائتا ثلاثمائة أربعمائة خمسمائة
 ستمائة سبعمائة ثمانمائة تسعمائة ألف ألفان ألفا آلاف مليون مليونان مليونا ملايين ريال ريالان ريالات ريالا عماني عمانية عمانيا عمانيان بيسة بيستان بيسات إحدى اثنتان اثنتا وواحد وثلاثة محمد أحمد عبدالله من إلى العملات المدفوع المستلمة نفسه افتح تحقق عبر الإنترنت الوجهة المزود الفاتورة البنكي
 خالد حميد سعيد يوسف إبراهيم البلوشي الحارثي المعمري الهنائي بيت الأصالة ظفار نزوى صحار الأهلي الوطني مؤسسة شركة آمنة رؤى هيثم ليلى لؤي شؤون مسؤول قارئ زايد وزير خيري سير تيسير نتيجة ببيت ستين يثبت'''.split()

# ---------------------------------------------------------------- le dessin : un seul flux au lieu de 330 groupes
def flatten(pdf):
    page = pdf.pages[0]; res = page.Resources; xo = res.get('/XObject', Dictionary()); gs = {}
    num = lambda v: float(v) if v is not None else 1.0
    def alpha(d, name):
        g = d['/ExtGState'][name]; key = (round(num(g.get('/CA')), 3), round(num(g.get('/ca')), 3)); gs.setdefault(key, f'/G{len(gs)}'); return key
    def walk(stream, resources, out):
        cur, stack = (1.0, 1.0), []
        for ins in pikepdf.parse_content_stream(stream):
            op, args = str(ins.operator), ins.operands
            if op == 'q': stack.append(cur)
            elif op == 'Q': cur = stack.pop()
            elif op == 'gs': cur = alpha(resources, str(args[0])); out.append(([Name(gs[cur])], Operator('gs'))); continue
            elif op in ('f', 'f*', 'F') and cur[1] == 0: out.append(([], Operator('n'))); continue        # peint à opacité nulle : rien
            elif op == 'S' and cur[0] == 0: out.append(([], Operator('n'))); continue
            elif op == 'TL': continue
            elif op == 'Do':
                o = xo[str(args[0])]
                if o.Subtype == '/Form':
                    out.append(([], Operator('q'))); walk(o, o.Resources, out); out.append(([], Operator('Q'))); continue
            out.append((args, ins.operator))
    out = [([], Operator('q'))]; walk(page, res, out); out.append(([], Operator('Q')))      # l'état graphique du dessin ne déborde pas sur les textes
    data = pikepdf.unparse_content_stream(out)
    data = re.sub(rb'(?<![\d.])-?\d*\.\d{3,}', lambda m: (b'%.2f' % float(m.group())).rstrip(b'0').rstrip(b'.') or b'0', data)
    images = {k: v for k, v in xo.items() if v.Subtype == '/Image'}
    return data, images, gs, res

# ---------------------------------------------------------------- les polices : sous-ensemble intégré + table des lettres
def static(file, w):
    f = instantiateVariableFont(TTFont(f'{ROOT}/assets/fonts/{file}'), {'wght': w}); f.flavor = None; return f
def embed(pdf, tag, file, w):
    f = static(file, w); cmap = f.getBestCmap(); arab = tag in 'rb'
    keep = [c for c in cmap if (0x600 <= c < 0x700 and not 0x64B <= c <= 0x65F and c != 0x670) or c == 0x20] if arab else [c for c in cmap if 0x20 <= c < 0x7F or 0xA0 <= c]
    o = subset.Options(); o.layout_features = ['init', 'medi', 'fina', 'rlig', 'calt'] if arab else []; o.name_IDs = []; o.notdef_outline = True; o.hinting = False; o.glyph_names = True; o.drop_tables += ['GPOS', 'STAT', 'DSIG']
    s = subset.Subsetter(o); s.populate(unicodes=keep); s.subset(f)
    order = f.getGlyphOrder(); gid = {n: i for i, n in enumerate(order)}; cm = f.getBestCmap(); k = 1000 / f['head'].unitsPerEm
    adv = [round(f['hmtx'][n][0] * k) for n in order]; info = {'map': {chr(c): gid[n] for c, n in cm.items()}, 'adv': adv}
    uni = {gid[n]: chr(c) for c, n in cm.items()}
    raw = io.BytesIO(); f.save(raw)
    if arab:
        lk = f['GSUB'].table.LookupList.Lookup; sub = lambda i: [getattr(x, 'ExtSubTable', x) for x in lk[i].SubTable]
        feat = {r.FeatureTag: r.Feature.LookupListIndex for r in f['GSUB'].table.FeatureList.FeatureRecord}
        one = {t: {a: b for i in feat[t] for x in sub(i) for a, b in x.mapping.items()} for t in ('init', 'medi', 'fina')}
        info['forms'] = {chr(c): [gid[n], gid[one['fina'][n]] if n in one['fina'] else 0, gid[one['init'][n]] if n in one['init'] else 0, gid[one['medi'][n]] if n in one['medi'] else 0] for c, n in cm.items() if n in one['fina'] or n in one['init']}
        info['lig'] = [[gid[a], gid[x.Component[0]], gid[x.LigGlyph]] for i in feat['rlig'] for t in sub(i) for a, v in t.ligatures.items() for x in v]
        info['calt'] = []
        for i in feat['calt']:                            # formes « larges » choisies d'après la lettre voisine
            for t in sub(i):
                m = {a: b for r in t.SubstLookupRecord for y in sub(r.LookupListIndex) for a, b in y.mapping.items()}
                ids = lambda cov: sorted(gid[g] for c in cov for g in c.glyphs)
                info['calt'].append([ids(t.BacktrackCoverage), [[gid[a], gid[m[a]]] for a in t.InputCoverage[0].glyphs if a in m], ids(t.LookAheadCoverage), i])
        for c, v in info['forms'].items():
            for g in v[1:]:
                if g: uni[g] = c
        for a, b, g in info['lig']: uni[g] = chr({'آ': 0xFEF5, 'أ': 0xFEF7, 'إ': 0xFEF9, 'ا': 0xFEFB}[uni[b]] + order[g].endswith('.fina'))      # forme de présentation : copiée d'un seul tenant, jamais à l'envers
        for _, pairs, _, _ in info['calt']:
            for a, b in pairs: uni[b] = uni[a]
    h, os2 = f['head'], f['OS/2']; box = [round(v * k) for v in (h.xMin, h.yMin, h.xMax, h.yMax)]; name = 'AMVORA+' + ('ReadexPro' if arab else 'Inter') + ('-Bold' if tag in 'Bb' else '-Regular')
    file2 = pdf.make_stream(raw.getvalue()); file2['/Length1'] = len(raw.getvalue())
    desc = pdf.make_indirect(Dictionary(Type=Name.FontDescriptor, FontName=Name('/' + name), Flags=4, FontBBox=Array(box), ItalicAngle=0, Ascent=round(f['hhea'].ascent * k), Descent=round(f['hhea'].descent * k), CapHeight=round(os2.sCapHeight * k) or 700, StemV=120 if tag in 'Bb' else 80, FontFile2=file2))
    esc = lambda t: ''.join('%04X' % u for u in [int.from_bytes(t.encode('utf-16-be')[j:j + 2], 'big') for j in range(0, len(t.encode('utf-16-be')), 2)])
    rows = ['<%04X> <%s>' % (g, esc(t)) for g, t in sorted(uni.items())]
    cs = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n'
    for j in range(0, len(rows), 100): cs += '%d beginbfchar\n%s\nendbfchar\n' % (len(rows[j:j + 100]), '\n'.join(rows[j:j + 100]))
    cs += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend'
    cid = pdf.make_indirect(Dictionary(Type=Name.Font, Subtype=Name.CIDFontType2, BaseFont=Name('/' + name), CIDSystemInfo=Dictionary(Registry=pikepdf.String('Adobe'), Ordering=pikepdf.String('Identity'), Supplement=0), FontDescriptor=desc, DW=1000, W=Array([0, Array(adv)]), CIDToGIDMap=Name.Identity))
    font = pdf.make_indirect(Dictionary(Type=Name.Font, Subtype=Name.Type0, BaseFont=Name('/' + name), Encoding=Name('/Identity-H'), DescendantFonts=Array([cid]), ToUnicode=pdf.make_stream(cs.encode())))
    return font, info, raw.getvalue()

def reference(data):
    font = hb.Font(hb.Face(data)); out = {}
    for w in WORDS:
        b = hb.Buffer(); b.add_str(w); b.direction, b.script, b.language = 'rtl', 'Arab', 'ar'; hb.shape(font, b, {'kern': False}); out[w] = [i.codepoint for i in b.glyph_infos]
    return out

def main():
    src = pikepdf.open(SRC); data, images, gs, res = flatten(src); pdf = pikepdf.new(); page = pdf.add_blank_page(page_size=(W, H))
    r = Dictionary(ProcSet=Array([Name.PDF, Name.Text, Name.ImageB, Name.ImageC]), Font=Dictionary(), XObject=Dictionary(), ExtGState=Dictionary())
    if '/ColorSpace' in res: r.ColorSpace = pdf.copy_foreign(src.make_indirect(res.ColorSpace))
    for (ca, fa), n in gs.items(): r.ExtGState[n] = Dictionary(Type=Name.ExtGState, CA=ca, ca=fa)
    for k, v in images.items(): r.XObject[k] = pdf.copy_foreign(v)
    meta = {'fonts': {}}; ref = {}
    for tag, (file, w) in FONTS.items():
        font, meta['fonts'][tag], raw = embed(pdf, tag, file, w); r.Font['/F' + ('RBAC'['RBrb'.index(tag)])] = font
        if tag in 'rb': ref[tag] = reference(raw)
    page.obj.Resources = pdf.make_indirect(r); page.obj.Contents = pdf.make_stream(data)
    page.obj.MediaBox = Array([0, 0, W, H])
    pdf.Root.Lang = pikepdf.String('ar'); pdf.Root.ViewerPreferences = Dictionary(DisplayDocTitle=True)
    os.makedirs(OUT, exist_ok=True); path = f'{OUT}/amvora-recu.pdf'
    pdf.save(path, object_stream_mode=pikepdf.ObjectStreamMode.disable, stream_decode_level=pikepdf.StreamDecodeLevel.generalized, compress_streams=True, recompress_flate=True, deterministic_id=True, min_version='1.7')
    raw = open(path, 'rb').read(); p = pikepdf.open(path); pg = p.pages[0].obj
    rd = pg.Resources; ptr = lambda d: ''.join('%s %d 0 R' % (k, v.objgen[0]) if v.is_indirect else k + v.unparse().decode() for k, v in d.items())
    meta.update(rd='/Font<<%s>>/ExtGState<<%s>>%s' % (ptr(rd.Font), ptr(rd.ExtGState), '/ColorSpace ' + ('%d 0 R' % rd.ColorSpace.objgen[0] if rd.ColorSpace.is_indirect else rd.ColorSpace.unparse().decode()) if '/ColorSpace' in rd else ''), xo=ptr(rd.XObject))
    meta.update(w=W, h=H, size=int(p.trailer.Size), root=p.Root.objgen[0], page=pg.objgen[0], pages=pg.Parent.objgen[0], art=pg.Contents.objgen[0],
                xref=int(re.findall(rb'startxref\s+(\d+)\s+%%EOF\s*$', raw)[0]), id=bytes(p.trailer.ID[0]).hex(), gs={n[1:]: list(k) for k, n in gs.items()})
    json.dump(meta, open(f'{OUT}/amvora-recu.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); json.dump(ref, open(f'{ROOT}/tests/ux/receipt-shaping.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('modèle %d Ko, table %d Ko, dessin %d Ko' % (len(raw) // 1024, os.path.getsize(f'{OUT}/amvora-recu.json') // 1024, len(data) // 1024), {k: (len(v['map']), len(v['adv'])) for k, v in meta['fonts'].items()}, 'objets', meta['size'])

if __name__ == '__main__': main()
