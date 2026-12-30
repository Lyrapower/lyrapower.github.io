# Draws the front and back of the RELAE skin as two pale figures to mark with a pen.
# Usage: python3 scripts/body-sheet.py path/to/bodymap/app/public/model public/pain-diary/body.png
import json,struct,sys
import numpy as np,cv2
R=sys.argv[1].rstrip('/')+'/'
b=open(R+'body.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0)
    k={'VEC3':3,'SCALAR':1}[a['type']]; t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
    return np.frombuffer(B,t,a['count']*k,o).reshape(-1,k)
P=[];N=[];I=[];c=0
for x in j['nodes']:
    if x.get('name')!='Skin' or 'mesh' not in x: continue
    for p in j['meshes'][x['mesh']]['primitives']:
        q=acc(p['attributes']['POSITION']);P.append(q);N.append(acc(p['attributes']['NORMAL']));I.append(acc(p['indices']).reshape(-1,3).astype(int)+c);c+=len(q)
P,N,I=np.concatenate(P),np.concatenate(N),np.concatenate(I)
lo,hi=P.min(0),P.max(0);print(len(I),lo,hi)
S=1050;W,H=int((hi[0]-lo[0])*S)+60,int((hi[1]-lo[1])*S)+60
def view(back):
    s=-1 if back else 1
    x=(P[:,0]*s-min(lo[0]*s,hi[0]*s))*S+30;y=(hi[1]-P[:,1])*S+30;z=P[:,2]*s
    xy=np.stack([x,y],1);depth=z[I].mean(1);nz=N[I].mean(1);nz/=np.linalg.norm(nz,axis=1)[:,None]+1e-9
    sh=np.full((H,W),255,np.uint8);dm=np.full((H,W),-9,np.float32)
    for t in np.argsort(depth):
        q=np.round(xy[I[t]]*16).astype(np.int32)
        f=nz[t,2]*s
        if f<=0: continue
        cv2.fillConvexPoly(sh,q,int(212+36*min(1,f)),cv2.LINE_8,4);cv2.fillConvexPoly(dm,q,float(depth[t]),cv2.LINE_8,4)
    sh=cv2.bilateralFilter(sh,9,14,7)
    g=np.maximum(np.abs(cv2.Sobel(dm,cv2.CV_32F,1,0)),np.abs(cv2.Sobel(dm,cv2.CV_32F,0,1)))
    line=cv2.GaussianBlur(((g>.10)*255).astype(np.uint8),(0,0),1.2)/255.
    return np.clip(sh*(1-line*.62),0,255).astype(np.uint8)
a,b2=view(0),view(1);gap=np.full((H,120),255,np.uint8)
cv2.imwrite(sys.argv[2],np.hstack([a,gap,b2]),[cv2.IMWRITE_PNG_COMPRESSION,9])
