# Dessine les fonds « rubans lumineux » d'AMVORA (original, calculé) -> assets/ribbons. python3 tools/make-ribbons.py
# « a » et « b » : deux états de la lumière ; « black » : le bleu nuit, tiré du bleu par sa luminosité.
import numpy as np
from PIL import Image
import os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','ribbons');W,H=1290,2700
X,Y=np.meshgrid(np.arange(W)/W,np.arange(H)/W)
L=[(.02,.30,.62,.17,1),(.36,-.26,.40,.15,-1),(.66,.22,.55,.20,1),(1.02,-.30,.46,.17,-1),(1.34,.24,.60,.16,1),(1.66,-.22,.38,.18,-1),(1.94,.18,.56,.2,1)]
def art(pal,boost,name):
    deep,mid,glow,line,omb=[np.array(c,float) for c in pal]
    t=(Y/(H/W))[...,None];img=deep*(1-.35*t)+mid*.35*t
    for i,(y0,a,xc,w,s) in enumerate(L):
        u=(X-xc)/w;f=y0+a*np.tanh(u);df=a/w/np.cosh(u)**2;d=(Y-f)/np.sqrt(1+df*df)
        side=.5+.5*np.sin((X*1.1+i*.37)*np.pi);k=boost[i%2]
        up=np.clip(-d,0,None)[...,None];q=.42*np.exp(-up/.06)*(d<0)[...,None];img=img*(1-q)+omb*q          # ombre portée au-dessus de l'arête
        g=np.exp(-np.clip(d,0,None)/(.07+.13*side))*(.45+.55*side)*k
        body=deep*(1-.62*side[...,None])+mid*.62*side[...,None];lay=body+(glow-body)*np.clip(g,0,1)[...,None]
        m=np.clip(d*W+.5,0,1)[...,None];img=img*(1-m)+lay*m
        e=np.exp(-(d*W/1.8)**2)*(.4+.6*side)*k+.24*np.exp(-(d*W/9)**2)*k;e=np.clip(e,0,1)[...,None];img=img*(1-e)+line*e
    img+=np.random.default_rng(7).normal(0,.8,(H,W,1))
    Image.fromarray(np.clip(img,0,255).astype('uint8')).save(f'{D}/{name}.webp',quality=86,method=6)
B=((4,34,140),(8,92,232),(58,156,255),(206,238,255),(2,18,92));S=((214,227,250),(236,243,255),(255,255,255),(255,255,255),(186,206,244))
art(B,(1,.55),'blue-a');art(B,(.5,1.05),'blue-b');art(S,(1,.6),'snow-a');art(S,(.55,1),'snow-b')
for k in 'ab':
    A=np.asarray(Image.open(f'{D}/blue-{k}.webp').convert('RGB')).astype(float)@[.25,.55,.2];lo,hi=np.percentile(A,1),np.percentile(A,99.9);A=np.clip((A-lo)/(hi-lo),0,1)
    N=np.array([[2,7,24],[6,20,58],[14,42,116],[84,146,246]],float)
    Image.fromarray(np.stack([np.interp(A,[0,.3,.6,1],N[:,i]) for i in range(3)],-1).astype('uint8')).save(f'{D}/black-{k}.webp',quality=86,method=6)
