# 兩個補考：(1) 沒再訓練的 DINOv2-small 對照；(2) 入所照模擬昏暗、偏色、模糊、籠條、遮擋
import sys,json,numpy as np,torch,timm,collections,cv2,time,onnxruntime as ort
sys.path.insert(0,'/home/claude/p3');src=open('tok.py').read();R=np.random.default_rng(55);exec(src[src.index('def aug(a):'):src.index('if v==1 and src')])
def bars(a):                                          # 只加籠條，不調暗
    a=a.copy();s=int(R.integers(14,30));c=tuple(int(x) for x in np.repeat(R.integers(40,190),3));w=int(R.integers(2,5));o=int(R.integers(0,s))
    for x in range(o,224,s):cv2.line(a,(x,0),(x+int(R.integers(-3,4)),223),c,w)
    for y in range(o,224,s*3):cv2.line(a,(0,y),(223,y),c,w)
    return a
so=ort.SessionOptions();so.intra_op_num_threads=2;L=ort.InferenceSession('/home/claude/p3/model/reid_h.onnx',so)
light=lambda X:np.concatenate([L.run(['emb'],{'image':(np.stack(X[i:i+16]).transpose(0,3,1,2)/255.).astype('float32')})[0] for i in range(0,len(X),16)])
torch.set_num_threads(2);m=timm.create_model('vit_small_patch14_reg4_dinov2.lvd142m',pretrained=True,num_classes=0,img_size=224).eval();mu=torch.tensor([.485,.456,.406])[:,None,None];sd=torch.tensor([.229,.224,.225])[:,None,None];F=torch.nn.functional.normalize
def raw(X):
    o=[]
    with torch.inference_mode():
        for i in range(0,len(X),16):h=m.forward_features((torch.from_numpy(np.stack(X[i:i+16]).copy()).permute(0,3,1,2)/255.-mu)/sd);o.append(F(torch.cat([F(h[:,0],dim=1),F(h[:,5:].mean(1),dim=1)],1),dim=1).numpy())
    return np.concatenate(o)
t=time.time()
# 街狗
import sibtest as S
P=np.load('sib.npy',mmap_mode='r');E0=S.E;S.E=raw([np.asarray(p) for p in P]);print('街狗 沒再訓練',flush=True)
for p in(30,59):S.run(lambda a,b:True,p,'  ',reps=100)
S.E=light([aug(np.asarray(p)) for p in P]);SA=S.E;print('秒',round(time.time()-t),flush=True)
# 街狗：考題照片劣化、通報照片原樣
def srun(Q,G,pool,reps=100):
    g,A=S.g,S.A;r=np.random.default_rng(1);D=[d for d in A if len(g[d])>1];per=collections.defaultdict(list)
    for _ in range(reps):
        rep={d:list(r.permutation(g[d][r.choice(list(g[d]))])[:3]) for d in A}
        for d in D:a,b=r.permutation(list(g[d]))[:2];q=r.choice(g[d][a]);s0=(G[r.permutation(g[d][b])[:3]]@Q[q]).max();o=r.permutation([x for x in A if x!=d])[:pool-1];per[d].append(sum((G[rep[x]]@Q[q]).max()>s0 for x in o))
    return ['%.0f%%'%(100*np.mean([np.mean(np.array(per[d])<a) for d in D])) for a in(1,5,10)]
for p in(30,59):print('街狗',p,'原樣',srun(E0,E0,p),'入所照劣化',srun(SA,E0,p),flush=True)
# 貓 130 隻，最不像的兩張
import catlight as C
X=[np.asarray(C.P[i]) for i in C.ix];Ea=light([aug(x) for x in X]);Eb=light([bars(x) for x in X])
def hard2(Q,G,pool,reps=20):
    r=np.random.default_rng(2);o=[];ga={};qa={}
    for k in C.vc:p=np.array([C.pos[i] for i in C.g[k]]);s=C.Er[p]@C.Er[p].T;a,b=np.unravel_index(s.argmin(),s.shape);ga[k]=p[a];qa[k]=p[b]
    for _ in range(reps):
        for k in C.vc:z=[ga[C.vc[j]] for j in r.choice(130,pool,replace=False) if C.vc[j]!=k][:pool-1];o.append((G[z]@Q[qa[k]]>G[ga[k]]@Q[qa[k]]).sum())
    o=np.array(o);return ['%.0f%%'%(100*(o<a).mean()) for a in(1,5,10)]
for p in(30,100):print('貓',p,'原樣',hard2(C.El,C.El,p),'昏暗籠條等',hard2(Ea,C.El,p),'只加籠條',hard2(Eb,C.El,p),flush=True)
# 示範狗 60 隻（AI 沒練過），各 3 張
from animal import g as G_,boxes,D as DD,Image
def crop(im):
    b=boxes(im)[0];b=b[3] if b else [0,0,1,1];W,H=im.size;mx,my=(b[2]-b[0])*.05,(b[3]-b[1])*.05;l,tt=max(0,b[0]-mx)*W,max(0,b[1]-my)*H;w,h=min(1,b[2]+mx)*W-l,min(1,b[3]+my)*H-tt;k=224/max(w,h);dw,dh=max(1,round(w*k)),max(1,round(h*k));q=Image.new('RGB',(224,224),(124,)*3);q.paste(im.resize((dw,dh),Image.BICUBIC,box=(l,tt,l+w,tt+h)),((224-dw)//2,(224-dh)//2));return np.asarray(q)
K=[x for x in DD if x['kind']=='report' and x['sp']=='狗'];X=[crop(G_(n)) for x in K for n in x['img']];A,B,Cc,Rw=light(X),light([aug(x) for x in X]),light([bars(x) for x in X]),raw(X)
def dog(Q,G,pool,reps=20):
    r=np.random.default_rng(3);o=[]
    for _ in range(reps):
        for i in range(60):
            for a in range(3):
                me=[3*i+b for b in range(3) if b!=a];s0=(G[me]@Q[3*i+a]).max();z=r.permutation([j for j in range(60) if j!=i])[:pool-1];o.append(sum((G[3*j:3*j+3]@Q[3*i+a]).max()>s0 for j in z))
    o=np.array(o);return ['%.0f%%'%(100*(o<a).mean()) for a in(1,5,10)]
for p in(30,60):print('示範狗',p,'沒再訓練',dog(Rw,Rw,p),'我們的',dog(A,A,p),'昏暗籠條等',dog(B,A,p),'只加籠條',dog(Cc,A,p),flush=True)
print('秒',round(time.time()-t))
