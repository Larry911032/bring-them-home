# 重訓轉正分類器：考題用的 130 隻貓（含示範的貓）整隻拿掉，這樣貓的成績才算「沒看過」
import json,numpy as np,sys;sys.path.insert(0,'rot')
from curve import fit,ev
z=np.load('rot/f.npz');M=np.load('rot/more.npy');v={'c'+k for k in json.load(open('w/vc.json'))};keep=np.array([g not in v for g in z['G']]);print('拿掉的貓照片',(~keep).sum(),'隻',len({g for g in z['G'] if g in v}))
X=np.concatenate([z['X'][keep],M]);G=np.concatenate([z['G'][keep],np.array([f'd+{i}' for i in range(len(M))])]);n=len(X);print('全部',n,'狗',sum(g[0]=='d' for g in G),'貓照片',sum(g[0]=='c' for g in G),'貓',len({g for g in G if g[0]=='c'}))
u=np.unique(G);rs=np.random.default_rng(0);rs.shuffle(u);fo={g:i%4 for i,g in enumerate(u)};f=np.array([fo[g] for g in G]);Y=np.tile(np.arange(4),(n,1));c=np.array([g[0]=='c' for g in G]);best=None
def prob(W,A):s=np.concatenate([A,np.ones((*A.shape[:-1],1),'float32')],-1)@W.T;s=np.exp(s-s.max(-1,keepdims=True));return s/s.sum(-1,keepdims=True)
for wd in(1e-5,3e-6,1e-6):
    P=np.zeros((n,4,4))
    for k in range(4):P[f==k]=prob(fit(X[f!=k].reshape(-1,896),Y[f!=k].reshape(-1),wd),X[f==k])
    a=(P.argmax(2)==Y);print('wd',wd,'交叉驗證 貓 %.3f 狗 %.3f'%(a[c].mean(),a[~c].mean()),flush=True);s=a[c].mean()+a[~c].mean();best=max(best or (0,0),(s,wd))
W=fit(X.reshape(-1,896),Y.reshape(-1),best[1]);print('選',best,'示範照片',ev(W));print('現在的',ev(np.fromfile('model/turn.bin','<f4').reshape(4,897)));W.astype('<f4').tofile('/tmp/turn3.bin')
