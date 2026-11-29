import cairosvg, os
G={c:open(f'src/glyph_{c}.txt').read() for c in 'DYT'}
W={'D':761,'Y':682,'T':622}; L={'D':77,'Y':10,'T':20}
LIME='#D0F51D'; LIME2='#E7FF76'; BG0='#1C211D'; BG1='#090B09'

def crown(cx,cy,w,fill):
    # crown width w, top at cy
    h=w*0.62; x0=cx-w/2; s=w/100
    pts=[(0,62),(4,14),(27,40),(50,0),(73,40),(96,14),(100,62)]
    d='M'+' L'.join(f'{x0+x*s:.1f},{cy+y*s:.1f}' for x,y in pts)+' Z'
    tips=[(4,14),(50,0),(96,14)]
    c=''.join(f'<circle cx="{x0+x*s:.1f}" cy="{cy+y*s-5*s:.1f}" r="{6.5*s:.1f}" fill="{fill}"/>' for x,y in tips)
    band=f'<rect x="{x0:.1f}" y="{cy+70*s:.1f}" width="{w:.1f}" height="{11*s:.1f}" rx="{5.5*s:.1f}" fill="{fill}"/>'
    return f'<path d="{d}" fill="{fill}" stroke="{fill}" stroke-width="{3*s:.1f}" stroke-linejoin="round"/>'+c+band

def word(cx,base,s,colors,letters='DYT',track=-30):
    widths=[ (W[c]-L[c]-(W[c]-L[c]-0)*0) for c in letters]
    # use glyph ink widths approx
    ink={'D':648,'Y':662,'T':582}
    total=sum(ink[c] for c in letters)+track*(len(letters)-1)
    x=cx-total*s/2; out=''
    for c in letters:
        out+=f'<path transform="translate({x-L[c]*s:.1f},{base}) scale({s},{-s})" d="{G[c]}" fill="{colors[c]}"/>'
        x+=(ink[c]+track)*s
    return out

def orbit(cx,cy,rx,ry,rot,sw,grad,part):
    # part 'back' or 'front'
    clip='orbFront' if part=='front' else 'orbBack'
    return f'<g transform="translate({cx},{cy}) rotate({rot})"><ellipse cx="0" cy="0" rx="{rx}" ry="{ry}" fill="none" stroke="url(#{grad})" stroke-width="{sw}" clip-path="url(#{clip})" stroke-linecap="round"/></g>'

def defs(rx,ry,variant):
    st = LIME if variant!='lime' else '#111507'
    return f'''<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BG0}"/><stop offset="1" stop-color="{BG1}"/></linearGradient>
<radialGradient id="glow" cx=".5" cy=".62" r=".55"><stop offset="0" stop-color="{LIME}" stop-opacity=".30"/><stop offset=".55" stop-color="{LIME}" stop-opacity=".07"/><stop offset="1" stop-color="{LIME}" stop-opacity="0"/></radialGradient>
<linearGradient id="lbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIME2}"/><stop offset="1" stop-color="#B9E010"/></linearGradient>
<linearGradient id="og" x1="-{rx}" y1="0" x2="{rx}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{st}" stop-opacity=".15"/><stop offset=".45" stop-color="{st}" stop-opacity="1"/><stop offset="1" stop-color="{st}" stop-opacity=".35"/></linearGradient>
<clipPath id="orbFront"><rect x="-{rx+60}" y="0" width="{2*rx+120}" height="{ry+60}"/></clipPath>
<clipPath id="orbBack"><rect x="-{rx+60}" y="-{ry+60}" width="{2*rx+120}" height="{ry+60}"/></clipPath>
</defs>'''

def icon(variant='dark', rounded=False, small=False):
    S=1024
    if variant=='lime':
        bg='<rect width="1024" height="1024" fill="url(#lbg)"/>'
        cols={'D':'#111507','Y':'#111507','T':'#111507'}; cr='#111507'
    else:
        bg='<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>'
        cols={'D':'#F5F7F1','Y':LIME,'T':'#F5F7F1'}; cr=LIME
    if variant=='mono':
        bg='<rect width="1024" height="1024" fill="#000"/>'; cols={c:'#fff' for c in 'DYT'}; cr='#fff'
    if small:
        rx,ry,rot=330,96,-14
        body=(orbit(512,640,rx,ry,rot,30,'og','back')+crown(512,170,210,cr)
              +f'<g transform="skewX(-8) translate(62,0)">'+word(512,830,0.56,cols,'Y')+'</g>'
              +orbit(512,640,rx,ry,rot,30,'og','front'))
    else:
        rx,ry,rot=420,112,-13
        body=(orbit(512,612,rx,ry,rot,20,'og','back')+crown(512,236,176,cr)
              +f'<g transform="skewX(-9) translate(92,0)">'+word(512,702,0.355,cols)+'</g>'
              +orbit(512,612,rx,ry,rot,20,'og','front'))
        if variant=='dark':
            body+=f'<path d="M820 214c3 15 12 23 27 25-15 3-24 11-27 27-3-16-12-24-27-27 15-2 24-10 27-25z" fill="{LIME2}"/>'
    inner=bg+body
    if rounded:
        inner=f'<clipPath id="rr"><rect width="1024" height="1024" rx="230"/></clipPath><g clip-path="url(#rr)">{inner}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{defs(rx,ry,variant)}{inner}</svg>'

def fg_only():
    # Android adaptive foreground: transparent, content within 66% safe zone
    rx,ry,rot=420,112,-13
    cols={'D':'#F5F7F1','Y':LIME,'T':'#F5F7F1'}
    body=(orbit(512,612,rx,ry,rot,20,'og','back')+crown(512,236,176,LIME)
          +'<g transform="skewX(-9) translate(92,0)">'+word(512,702,0.355,cols)+'</g>'+orbit(512,612,rx,ry,rot,20,'og','front'))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{defs(rx,ry,"dark")}<g transform="translate(512 512) scale(.68) translate(-512 -512)">{body}</g></svg>'

files={
 'dyt-icon-dark.svg':icon('dark'),
 'dyt-icon-dark-rounded.svg':icon('dark',True),
 'dyt-icon-lime.svg':icon('lime'),
 'dyt-icon-lime-rounded.svg':icon('lime',True),
 'dyt-icon-mono.svg':icon('mono'),
 'dyt-icon-small.svg':icon('dark',False,True),
 'dyt-icon-small-rounded.svg':icon('dark',True,True),
 'android-foreground.svg':fg_only(),
 'android-background.svg':'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C211D"/><stop offset="1" stop-color="#090B09"/></linearGradient><radialGradient id="glow" cx=".5" cy=".62" r=".55"><stop offset="0" stop-color="#D0F51D" stop-opacity=".30"/><stop offset=".55" stop-color="#D0F51D" stop-opacity=".07"/><stop offset="1" stop-color="#D0F51D" stop-opacity="0"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/></svg>',
}
for n,s in files.items(): open('svg/'+n,'w').write(s)
def png(src,out,size): cairosvg.svg2png(url='svg/'+src,write_to='png/'+out,output_width=size,output_height=size)
png('dyt-icon-dark-rounded.svg','preview-dark-1024.png',1024)
png('dyt-icon-lime-rounded.svg','preview-lime-1024.png',1024)
png('dyt-icon-small-rounded.svg','preview-small-512.png',512)

# ---- exports
os.makedirs('png/ios',exist_ok=True); os.makedirs('png/android',exist_ok=True); os.makedirs('png/web',exist_ok=True)
for s in [1024,180,167,152,120,87,80,76,60,58,40,29,20]: png('dyt-icon-dark.svg',f'ios/AppIcon-{s}.png',s)
for d,s in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]: png('dyt-icon-dark-rounded.svg',f'android/ic_launcher-{d}-{s}.png',s)
png('android-foreground.svg','android/ic_launcher_foreground-432.png',432)
png('android-background.svg','android/ic_launcher_background-432.png',432)
png('dyt-icon-dark.svg','android/playstore-512.png',512)
for s in [512,192]: png('dyt-icon-dark.svg',f'web/icon-{s}.png',s)
png('android-foreground.svg','web/maskable-512.png',512)
cairosvg.svg2png(url='svg/android-background.svg',write_to='/tmp/bgm.png',output_width=512,output_height=512)
from PIL import Image
b=Image.open('/tmp/bgm.png').convert('RGBA'); f=Image.open('png/web/maskable-512.png').convert('RGBA'); b.alpha_composite(f); b.save('png/web/maskable-512.png')
png('dyt-icon-dark.svg','web/apple-touch-icon-180.png',180)
for s in [48,32,16]: png('dyt-icon-small-rounded.svg',f'web/favicon-{s}.png',s)
Image.open('png/web/favicon-48.png').save('png/web/favicon.ico',sizes=[(16,16),(32,32),(48,48)])
for v in ['dark','lime']: png(f'dyt-icon-{v}-rounded.svg',f'dyt-icon-{v}-1024.png',1024)
png('dyt-icon-mono.svg','dyt-icon-mono-1024.png',1024)
png('dyt-icon-small-rounded.svg','dyt-icon-small-1024.png',1024)
