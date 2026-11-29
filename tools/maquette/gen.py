# Builds css/dyt-mq.css from the owner's board stylesheet (dyt-maquette/index.html): same values, classes prefixed « mq- »,
# every declaration !important behind a high-specificity scope so the app's older layers cannot change a single value.
import re, sys
SRC = sys.argv[1]; OUT = sys.argv[2]
s = open(SRC, encoding='utf8').read()
css = re.search(r'<style>(.*?)</style>', s, re.S).group(1)
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
SCOPE = 'html:root:root:root:root:root:root:root:root body :is(#login,#signup,#home,#exchange,#receipt,#mq-site) .mq'
KEEP = {'up', 'down', 'on', 'focus', 'empty', 'ltr', 'flip'}           # state classes toggled by the app's own code
SKIP = re.compile(r'board|figure|figcaption|\.switch|\.status|\.island|\.sig\b|home-ind|\.type\b|\.type |sample-ar|\.sw\b|\.sw |\.specimen|^html$')
def pref_classes(sel):
    return re.sub(r'\.([a-zA-Z][\w-]*)', lambda m: '.' + (m.group(1) if m.group(1) in KEEP else 'mq-' + m.group(1)), sel)
def map_sel(sel):
    sel = sel.strip()
    if SKIP.search(sel): return None
    d = ''
    m = re.match(r'\[dir=(rtl|ltr)\]\s*(.*)$', sel)
    if m: d, sel = m.group(1), m.group(2)
    if d == 'ltr': d = ''      # the board's <html> is always dir="ltr": its « [dir=ltr] X » rules apply in Arabic too (the image shows it)
    if sel in (':root', '', 'body', '.phone'): core = ''
    elif sel.startswith('.phone::before'): core = '::before'
    elif sel.startswith('.phone '): core = ' ' + pref_classes(sel[len('.phone '):])
    else: core = ' ' + pref_classes(sel)
    pre = ('html[dir="%s"] ' % d + SCOPE[len('html'):]) if d else SCOPE
    if d: pre = 'html:root:root:root:root:root:root:root:root[dir="%s"] body :is(#login,#signup,#home,#exchange,#receipt,#mq-site) .mq' % d
    return (pre + core).replace('.mq ::before', '.mq::before') if core == '::before' else pre + core
out = []
for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', css):
    sels, body = m.group(1).strip(), m.group(2).strip()
    if sels.startswith('@'): continue
    if sels.strip() in ('body', '[dir=rtl] body') or (sels.strip() == '.phone' and 'width:360px' in body): continue      # the board page and the phone frame itself
    if sels.strip() == '*':
        out.append(SCOPE + ',' + SCOPE + ' *{box-sizing:border-box!important;margin:0!important;padding:0!important}'); continue
    mapped = [x for x in (map_sel(x) for x in sels.split(',')) if x]
    if not mapped: continue
    decls = [d.strip() for d in body.split(';') if d.strip()]
    decls = [d if d.endswith('!important') else d + '!important' for d in decls]
    out.append(',\n'.join(mapped) + '{' + ';'.join(decls) + '}')
head = '''/* ==========================================================================================================================
   19.1.0 — DYT board, pixel for pixel (owner, 29/11: « copie exactement l'image … au pixel près »).
   GENERATED from the board's own stylesheet (dyt-maquette/index.html): the values are the board's, untouched; classes are prefixed « mq- »
   and every declaration is !important behind a scope stronger than the app's older layers, so none of them can change a single value.
   Screens drawn with this markup: login, signup, home, exchange, receipt. Only exception (owner): the cryptos keep their official logos.
   Regenerate rather than edit: python3 tools/maquette/gen.py tools/maquette/board/index.html css/dyt-mq.css (board rules, then tools/maquette/hand.css + nav.css).
   ========================================================================================================================== */
'''
import os
hand = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hand.css'), encoding='utf8').read()
RTLP = 'html:root:root:root:root:root:root:root:root[dir="rtl"] body :is(#login,#signup,#home,#exchange,#receipt,#mq-site) .mq'
def bang(block):
    def fix(m):
        sel, body = m.group(1), m.group(2)
        decls = [d.strip() for d in body.split(';') if d.strip()]
        return sel + '{' + ';'.join(d if d.endswith('!important') else d + '!important' for d in decls) + '}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', fix, block)
hand = bang(hand.replace('RTL P', RTLP).replace('P::', SCOPE + '::').replace('P{', SCOPE + '{').replace('P.', SCOPE + '.').replace('P ', SCOPE + ' '))
NAVP = 'html:root:root:root:root:root:root:root:root body #bottom-nav'
RTLNAVP = 'html:root:root:root:root:root:root:root:root[dir="rtl"] body #bottom-nav'
nav = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nav.css'), encoding='utf8').read()
nav = bang(nav.replace('\nN[', '\n' + NAVP + '[').replace('RTLN ', RTLNAVP + ' ').replace('N{', NAVP + '{').replace('N .', NAVP + ' .').replace(',N ', ',' + NAVP + ' '))
open(OUT, 'w', encoding='utf8').write(head + '\n'.join(out) + '\n' + hand + nav)
print(len(out), 'rules')
