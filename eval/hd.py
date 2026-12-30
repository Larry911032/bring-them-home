import sys; sys.argv=["x","0"]
import ft2 as F,numpy as np,pickle,torch
src=open("test.py").read(); exec("import torch,numpy as np\nf=torch.nn.functional.normalize\ng=F.g\nbase=F.base.eval()\n"+src[src.index("def raw"):src.index("for nm,ks,sn")])
H=pickle.load(open("H.pkl","rb"))["C"]; I=np.load("B_idx.npy"); p0={int(i):j for j,i in enumerate(I)}; B=np.load("B_0.npy")
for nm,ks,e,sn in(("狗換場景",F.vd,"E_dog.npy",True),("台北貓",F.vc,"E_cat.npy",False)):
    ix=np.array([i for k in ks for i in g[k]]); pos={i:j for j,i in enumerate(ix)}; y=(B[[p0[i] for i in ix]]-H[1])@H[0].T; y/=np.linalg.norm(y,axis=1,keepdims=True); Y=np.concatenate([np.load(e),1.4*y],1)/(1+1.96)**.5
    print(nm,[ (p,q,F.score(Y,pos,ks,q,p,scene=sn)) for p in(30,100) for q in(1,3)]); Er=raw(F.T[0],ix); print("  最不像1張",hard(Y,Er,pos,ks,30),"|100隻",hard(Y,Er,pos,ks,100))
