# 最終考試：沒看過的 dv 狗（換場景）＋沒看過的台北貓
import sys,os,numpy as np,torch; sys.argv=["x","0"]
import ft2 as F; n=F.N(); n.load_state_dict(torch.load("ft2.pt")); g=F.g
base=F.base.eval(); f=torch.nn.functional.normalize
def raw(T,idx):
    o=[]
    with torch.inference_mode():
        for i in range(0,len(idx),64):
            x=torch.from_numpy(np.asarray(T[idx[i:i+64]]).astype("float32"))
            for b in base.blocks[8:]: x=b(x)
            x=base.norm(x); o.append(f(torch.cat([f(x[:,0],dim=1),f(x[:,5:].mean(1),dim=1)],1),dim=1).numpy())
    return np.concatenate(o)
def hard(E,Er,pos,ks,pool):   # 入所照＝和其他照片最不像的一張，飼主照＝和它最不像的一張（用沒訓練的模型判斷像不像）
    R=np.random.default_rng(2); r=[]; ga={};qa={}
    for k in ks:
        p=np.array([pos[i] for i in g[k]]); s=Er[p]@Er[p].T; a,b=np.unravel_index(s.argmin(),s.shape); ga[k]=p[a]; qa[k]=p[b]
    for _ in range(20):
        for k in ks:
            o=[ga[ks[j]] for j in R.choice(len(ks),min(pool,len(ks)),replace=False) if ks[j]!=k][:pool-1]; r.append((E[o]@E[qa[k]]>E[ga[k]]@E[qa[k]]).sum())
    r=np.array(r); return " ".join(f"前{a}:{(r<a).mean():.0%}" for a in(1,3,5,10))
for nm,ks,sn in(("dv狗換場景",F.vd,True),("台北貓",F.vc,False)):
    ix=np.array([i for k in ks for i in g[k]]); pos={i:j for j,i in enumerate(ix)}; Er=raw(F.T[0],ix); E=F.emb(n,F.T[0],ix); np.save(f"E_{'dog' if sn else 'cat'}.npy",E)
    for m,X in(("沒訓練",Er),("新模型",E)):
        print(nm,len(ks),m,"|",*[f"{p}隻{q}張 {F.score(X,pos,ks,q,p,scene=sn)} |" for p in(30,100) for q in(1,3)],"最不像 30隻",hard(X,Er,pos,ks,30),"100隻",hard(X,Er,pos,ks,100),flush=True)
