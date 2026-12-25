import cv2,numpy as np
c=cv2.VideoCapture('src.mp4'); i=0; prev=None; segs=[]
while True:
    ok,f=c.read()
    if not ok: break
    b=f[452:496,60:300]; g=b.min(2); m=(g>150).astype(np.uint8)
    n=int(m.sum()); st=None
    if n>45:
        if prev is None or np.logical_and(m,prev).sum()/max(1,min(n,prev.sum()))<0.45: segs.append([i,i,b.copy(),n]); 
        else:
            segs[-1][1]=i
            if n>segs[-1][3]: segs[-1][2]=b.copy(); segs[-1][3]=n
        prev=m
    else: prev=None
    i+=1
segs=[s for s in segs if s[1]-s[0]>=2]; print(len(segs))
cells=[]
for a,b,im,_ in segs:
    im=cv2.resize(im,(360,66),interpolation=cv2.INTER_CUBIC); im=cv2.copyMakeBorder(im,20,0,0,0,cv2.BORDER_CONSTANT)
    cv2.putText(im,f'{a/30:.2f}-{b/30:.2f}',(4,15),0,0.5,(0,255,255),1); cells.append(im)
while len(cells)%5: cells.append(np.zeros_like(cells[0]))
R=[np.hstack(cells[k:k+5]) for k in range(0,len(cells),5)]; h=(len(R)+1)//2
cv2.imwrite('c1.png',np.vstack(R[:h])); cv2.imwrite('c2.png',np.vstack(R[h:]))
