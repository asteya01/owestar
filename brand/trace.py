import cv2, numpy as np, potrace
im=cv2.imread('src.png')
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
S=4
def trace(mask, x0,y0,x1,y1, pad=6, turd=30, alpha=1.0, opt=0.4):
    x0-=pad;y0-=pad;x1+=pad;y1+=pad
    crop=g[y0:y1,x0:x1]
    up=cv2.resize(crop,None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)
    up=cv2.GaussianBlur(up,(0,0),1.6)
    bm=up>70
    if mask is not None:
        mk=cv2.resize(mask[y0:y1,x0:x1].astype(np.uint8),None,fx=S,fy=S,interpolation=cv2.INTER_NEAREST)>0
        mk=cv2.dilate(mk.astype(np.uint8),np.ones((9,9),np.uint8))>0
        bm=bm&mk
    bmp=potrace.Bitmap(~bm)
    pl=bmp.trace(turdsize=turd,alphamax=alpha,opticurve=True,opttolerance=opt)
    d=[]
    f=lambda p:f"{p.x/S+x0:.2f} {p.y/S+y0:.2f}"
    for c in pl:
        d.append("M"+f(c.start_point))
        for s in c.segments:
            if s.is_corner: d.append("L"+f(s.c)+" L"+f(s.end_point))
            else: d.append("C"+f(s.c1)+" "+f(s.c2)+" "+f(s.end_point))
        d.append("Z")
    return "".join(d)
m=(g>40).astype(np.uint8)
n,lab,st,_=cv2.connectedComponentsWithStats(m[:580],8)
paths={}
for i,name in [(1,'star'),(2,'ring')]:
    x,y,w,h,_=st[i]
    paths[name]=trace((lab==i),x,y,x+w,y+h,alpha=0.9)
n,lab,st,_=cv2.connectedComponentsWithStats((g[580:]>40).astype(np.uint8),8)
wm=[]
for i in range(1,n):
    x,y,w,h,_=st[i]; y+=580
    sub=np.zeros_like(g,dtype=bool)
    wm.append(trace(None,x,y,x+w,y+h,pad=4,alpha=0.8))
# word: trace whole region as one
paths['word']=trace(None,304,594,1240,755,pad=4,alpha=0.8)
import json;json.dump(paths,open('paths.json','w'))
print({k:len(v) for k,v in paths.items()})
