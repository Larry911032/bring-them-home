# 只用授權清楚的照片微調 DINOv2-small 最後 4 層。考題：dv 400 隻狗、130 隻貓不進訓練；台灣狗照片也不進訓練
import numpy as np,torch,timm,json,collections,sys,time,copy
torch.set_num_threads(2); torch.manual_seed(0); rs=np.random.default_rng(0)
ME=json.load(open("meta.json")); g=collections.defaultdict(list); sc={}
P=np.load("box.npy",mmap_mode="r"); import cv2; th=[]
for i,(s,k,q,n) in enumerate(ME):
    a=cv2.resize(cv2.cvtColor(P[i],cv2.COLOR_RGB2GRAY),(16,16)).astype(float).ravel(); a-=a.mean(); a/=np.linalg.norm(a)+1e-9; th.append(a); sc[i]=q
    if s=="cat" and q=="0": continue
    if all(a@th[j]<(.98 if s=="yt" else .95) for j in g[(s,k)]): g[(s,k)].append(i)
rt=np.random.default_rng(7); dk=sorted(k for k in g if k[0]=="dv" and len({sc[i] for i in g[k]})>=2 and len(g[k])>=3); ck=sorted(k for k in g if k[0]=="cat" and len(g[k])>=4); rt.shuffle(dk); rt.shuffle(ck); vd=[tuple(k) for k in dk[:400]]; vc=[tuple(k) for k in ck[:130]]; V=set(vd)|set(vc)
S={s:[k for k in g if k[0]==s and k not in V and len(g[k])>=2] for s in("dv","yt","cat")}
if __name__=="__main__": print("訓練",{s:(len(v),sum(len(g[k]) for k in v)) for s,v in S.items()},"考題 狗",len(vd),"貓",len(vc),flush=True)
T=[np.load(f"tok_cl_{i}.npy",mmap_mode="r") for i in(0,1)]
base=timm.create_model("vit_small_patch14_reg4_dinov2.lvd142m",pretrained=True,num_classes=0,img_size=224)
class N(torch.nn.Module):
    def __init__(s): super().__init__(); s.b=copy.deepcopy(base.blocks[8:]); s.n=copy.deepcopy(base.norm); s.h=torch.nn.Linear(768,512,bias=False); torch.nn.init.orthogonal_(s.h.weight)
    def forward(s,x):
        for k in s.b: x=k(x)
        x=s.n(x); F=torch.nn.functional.normalize; return F(s.h(torch.cat([F(x[:,0],dim=1),F(x[:,5:].mean(1),dim=1)],1)),dim=1)
def emb(n,T,idx=None):
    n.eval(); idx=np.arange(len(T)) if idx is None else idx
    with torch.inference_mode(): r=np.concatenate([n(torch.from_numpy(np.asarray(T[idx[i:i+64]]).astype("float32"))).numpy() for i in range(0,len(idx),64)])
    n.train(); return r
def score(E,pos,ks,nq,pool,reps=10,scene=False,Eg=None):
    Eg=E if Eg is None else Eg; R=np.random.default_rng(1); r=[]; pool=min(pool,len(ks))
    for _ in range(reps):
        gx={k:R.choice(g[k]) for k in ks}
        for k in ks:
            q=[pos[i] for i in g[k] if i!=gx[k] and (not scene or sc[i]!=sc[gx[k]])]
            if not q: continue
            q=R.permutation(q)[:nq]; o=[pos[gx[ks[j]]] for j in R.choice(len(ks),pool,replace=False) if ks[j]!=k][:pool-1]; r.append(((E[q]@Eg[o].T).max(0)>(E[q]@Eg[pos[gx[k]]]).max()).sum())
    r=np.array(r); return " ".join(f"前{a}:{(r<a).mean():.1%}" for a in(1,3,5,10))
def val(n):
    out=[]
    for nm,ks,sn in(("狗換場景",vd,True),("貓",vc,False)):
        ix=np.array([i for k in ks for i in g[k]]); pos={i:j for j,i in enumerate(ix)}; E0,E1=emb(n,T[0],ix),emb(n,T[1],ix)
        out.append(f"{nm}|100隻3張 {score(E0,pos,ks,3,100,scene=sn)}|入所照劣化 {score(E0,pos,ks,3,100,scene=sn,Eg=E1)}")
    return "\n     ".join(out)
if __name__=="__main__":
    n=N(); ST=1000; mix={"dv":18,"yt":12,"cat":10}
    hp=list(n.h.parameters()); op=torch.optim.AdamW([{"params":hp,"lr":1e-3},{"params":[p for k,p in n.named_parameters() if not k.startswith("h.")],"lr":3e-5}],weight_decay=.05); sch=torch.optim.lr_scheduler.OneCycleLR(op,[1e-3,3e-5],total_steps=ST,pct_start=.1); t=time.time()
    for s in range(1,ST+1):
        ix=[];vw=[]
        for q,c in mix.items():
            for j in rs.choice(len(S[q]),c,replace=False):
                k=S[q][j]; a=rs.choice(g[k],2,replace=False)
                if q=="dv":
                    o=[i for i in g[k] if sc[i]!=sc[a[0]]]
                    if o: a=[a[0],rs.choice(o)]
                ix+=list(a); vw+=[0 if rs.random()<.6 else 1,1 if rs.random()<.7 else 0]
        x=torch.from_numpy(np.stack([T[w][i] for i,w in zip(ix,vw)]).astype("float32")); z=n(x); B=len(ix); M=z@z.T/.07; M.fill_diagonal_(-1e9); l=torch.nn.functional.cross_entropy(M,torch.arange(B)^1); op.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(n.parameters(),1.); op.step(); sch.step()
        if s%50==0: print(s,round(l.item(),3),round(time.time()-t),flush=True)
        if s%500==0 or s==ST: torch.save(n.state_dict(),"ft2.pt"); print("  驗證",s,val(n),flush=True)
    print("DONE",flush=True)
