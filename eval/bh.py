# 大模型特徵上訓練一層線性頭；設定只看沒進訓練的 dv 狗與貓決定，選好後台灣狗只考一次
import sys; sys.argv=["x","0"]
import ft2 as F,numpy as np,torch
g,sc=F.g,F.sc; I=np.load("B_idx.npy"); p0={int(i):j for j,i in enumerate(I)}; dv=[int(i) for i in I if F.ME[i][0]=="dv"]; p1={i:len(I)+j for j,i in enumerate(dv)}
E=np.concatenate([np.load("B_0.npy"),np.load("B_1dv.npy")]); X=torch.tensor(E).float()
G={s:[(k,[i for i in g[k] if i in p0]) for k in v] for s,v in F.S.items()}; G={s:[(k,v) for k,v in l if len(v)>=2] for s,l in G.items()}
tr=[p0[i] for l in G.values() for _,v in l for i in v]; mu=X[tr].mean(0); sg=(X[tr]-mu).std()*.3; D=X.shape[1]
def head(seed=0,out=768,drop=.3,steps=3000,tau=.06,mix=(110,80,60),lr=3e-4):
    torch.manual_seed(seed); rs=np.random.default_rng(seed); W=torch.nn.Linear(D,out,bias=False); torch.nn.init.orthogonal_(W.weight); op=torch.optim.AdamW(W.parameters(),lr,weight_decay=.1); sh=torch.optim.lr_scheduler.CosineAnnealingLR(op,steps); f=lambda x:torch.nn.functional.normalize(W(x),dim=1)
    for _ in range(steps):
        a=[];b=[]
        for s,c in zip(("dv","yt","cat"),mix):
            for j in rs.choice(len(G[s]),min(c,len(G[s])),replace=False):
                v=G[s][j][1]; x,y=rs.choice(v,2,replace=False)
                if s=="dv":
                    o=[i for i in v if sc[i]!=sc[x]]
                    if o: y=rs.choice(o)
                a.append(p0[x]); b.append(p1[y] if s=="dv" and rs.random()<.5 else p0[y])
        n=len(a); mk=lambda q:torch.nn.functional.dropout(X[q]-mu+sg*torch.randn(n,D),drop); S=f(mk(a))@f(mk(b)).T/tau; t=torch.arange(n); l=(torch.nn.functional.cross_entropy(S,t)+torch.nn.functional.cross_entropy(S.T,t))/2; op.zero_grad(); l.backward(); op.step(); sh.step()
    return W.weight.detach().numpy(),mu.numpy()
ap=lambda E,h:(lambda y:y/np.linalg.norm(y,axis=1,keepdims=True))((E-h[1])@h[0].T)
ed=np.load("E_dog.npy"); ec=np.load("E_cat.npy"); xd=np.array([i for k in F.vd for i in g[k]]); xc=np.array([i for k in F.vc for i in g[k]]); pd={i:j for j,i in enumerate(xd)}; pc={i:j for j,i in enumerate(xc)}
def show(nm,Yd,Yc): print(nm,"| dv",F.score(Yd,pd,F.vd,3,100,scene=True),"| 貓",F.score(Yc,pc,F.vc,3,100),flush=True)
cat=lambda a,b,w:np.concatenate([a,w*b],1)/(1+w*w)**.5
bd,bc=E[[p0[i] for i in xd]],E[[p0[i] for i in xc]]
show("小模型微調",ed,ec); show("大模型沒訓練",bd,bc); H={}
for nm,kw in(("A",{}),("B",dict(drop=.5)),("C",dict(tau=.1)),("D",dict(steps=6000,drop=.5))):
    h=H[nm]=head(**kw); show("大模型＋頭 "+nm,ap(bd,h),ap(bc,h))
    for w in(.7,1,1.4): show(f"  合併 {nm} w={w}",cat(ed,ap(bd,h),w),cat(ec,ap(bc,h),w))
import pickle; pickle.dump(H,open("H.pkl","wb"))
