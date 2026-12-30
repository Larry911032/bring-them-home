# 網頁用的輕量版，考同一套貓考題（130 隻，只給最不像的兩張）
import re
src=open('catsplit.py').read();exec(src[:src.index("D=json.load")])
import torch,timm
r=np.random.default_rng(7);d=list(range(1320));r.shuffle(d);c=list(ck);r.shuffle(c);vc=c[:130];json.dump(vc,open('/home/claude/p3/w/vc.json','w'))
ix=[i for k in vc for i in g[k]];pos={i:j for j,i in enumerate(ix)};print('考題貓',len(vc),'照片',len(ix),flush=True)
f='/tmp/catraw.npy'
if not os.path.exists(f):
    torch.set_num_threads(2);m=timm.create_model('vit_small_patch14_reg4_dinov2.lvd142m',pretrained=True,num_classes=0,img_size=224).eval();mu=torch.tensor([.485,.456,.406])[:,None,None];sd=torch.tensor([.229,.224,.225])[:,None,None];F_=torch.nn.functional.normalize;o=[]
    with torch.inference_mode():
        for a in range(0,len(ix),16):
            x=(torch.from_numpy(np.stack([np.asarray(P[i]) for i in ix[a:a+16]]).copy()).permute(0,3,1,2)/255.-mu)/sd;h=m.forward_features(x);o.append(F_(torch.cat([F_(h[:,0],dim=1),F_(h[:,5:].mean(1),dim=1)],1),dim=1).numpy())
    np.save(f,np.concatenate(o))
Er=np.load(f);El=E[ix]
def hard(E,Er,ks,pool,reps=20):
    R=np.random.default_rng(2);r=[];ga={};qa={};per={}
    for k in ks:
        p=np.array([pos[i] for i in g[k]]);s=Er[p]@Er[p].T;a,b=np.unravel_index(s.argmin(),s.shape);ga[k]=p[a];qa[k]=p[b]
    for _ in range(reps):
        for k in ks:
            o=[ga[ks[j]] for j in R.choice(len(ks),min(pool,len(ks)),replace=False) if ks[j]!=k][:pool-1];v=int((E[o]@E[qa[k]]>E[ga[k]]@E[qa[k]]).sum());r.append(v);per.setdefault(k,[]).append(v)
    r=np.array(r);M=np.array([[np.mean(np.array(per[k])<a) for a in(1,5,10)] for k in ks]);B=np.random.default_rng(5);bs=np.array([M[B.integers(0,len(ks),len(ks))].mean(0) for _ in range(2000)])
    return ' '.join(f'前{a}:{(r<a).mean():.1%}（{np.quantile(bs[:,n],.025):.0%}–{np.quantile(bs[:,n],.975):.0%}）' for n,a in enumerate((1,5,10)))
def score(E,ks,nq,pool,reps=10):
    R=np.random.default_rng(1);r=[]
    for _ in range(reps):
        gx={k:R.choice(g[k]) for k in ks}
        for k in ks:
            q=R.permutation([pos[i] for i in g[k] if i!=gx[k]])[:nq];o=[pos[gx[ks[j]]] for j in R.choice(len(ks),min(pool,len(ks)),replace=False) if ks[j]!=k][:pool-1];r.append(((E[q]@E[o].T).max(0)>(E[q]@E[pos[gx[k]]]).max()).sum())
    r=np.array(r);return ' '.join(f'前{a}:{(r<a).mean():.1%}' for a in(1,5,10))
if __name__=='__main__':
    for nm,X in(('沒訓練',Er),('輕量版',El)):
        for p in(30,100):print(nm,p,'隻｜最不像的兩張',hard(X,Er,vc,p),'｜給3張',score(X,vc,3,p),flush=True)
