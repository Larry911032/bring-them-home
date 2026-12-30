# 「有沒有人在找牠」這個判斷：現在的門檻漏掉多少，有沒有更好的算法。N=30 份通報
import json,base64,numpy as np,collections,sys
D=json.load(open('/home/claude/p3/proto/data.json'));RF=json.load(open('/home/claude/p3/proto/ref.json'));dec=lambda b:(lambda v:v/np.linalg.norm(v))(np.frombuffer(base64.b64decode(b),'int8').astype(float))
sets={}
dogs={x['id']:np.stack([dec(e) for e in x['emb']]) for x in D if x['sp']=='狗' and x['kind']=='report'};sets['狗 示範60隻']=(dogs,'狗')
cd={x['id']:np.stack([dec(e) for e in x['emb']]) for x in D if x['sp']=='貓' and x['kind']=='report'};sets['貓 示範30隻']=(cd,'貓')
from catlight import ME,g as cg,vc,ix,pos,El,Er
sets['貓 考題130隻']=({k:El[[pos[i] for i in cg[k]]] for k in vc},'貓')
import sibtest as S
sets['街狗39隻']=({d:S.E[[v[0] for v in S.g[d].values()]] for d in S.A if len(S.g[d])>=2},'狗')
ref={sp:np.stack([dec(e) for e in RF[sp]['emb']]) for sp in RF};mean={sp:RF[sp]['mean'] for sp in RF}
extra={'狗':[r[None] for r in ref['狗']],'貓':[]}
def trials(I,sp,n=30,nrep=1,T=40,seed=0):
    R=np.random.default_rng(seed);K=list(I);out=[]
    for _ in range(T):
        for k in K:
            v=I[k];p=R.permutation(len(v));q=v[p[0]];me=v[p[1:1+nrep]];ot=[x for x in K if x!=k];ot=[ot[i] for i in R.permutation(len(ot))[:n]];S0=[float((I[x][R.permutation(len(I[x]))[:nrep]]@q).max()) for x in ot]
            while len(S0)<n:S0.append(float((extra[sp][R.integers(len(extra[sp]))]@q).max())) if extra[sp] else S0.append(R.choice(S0))
            t=float((me@q).max());pen=max(0,.5*(np.sort(ref[sp]@q)[::-1][:5].mean()-mean[sp]))
            for has in(0,1):
                s=np.array(([t] if has else [])+S0[:n-has]);o=np.sort(s)[::-1];rk=int((s>t).sum()) if has else -1;c=np.sort(ref[sp]@q)[::-1]
                out.append((k,has,rk,o[0]-pen,o[0],o[0]-o[1],o[0]-o[1:5].mean(),(o[0]-s.mean())/s.std(),o[0]-c[:5].mean(),t-pen if has else -1))
    return out
LINE={'狗':(.678,.618),'貓':(.656,.586)};UP={'狗':(.70,.635),'貓':(.656,.586)}
def auc(p,n):
    a=np.concatenate([p,n]);r=a.argsort().argsort()+1;return (r[:len(p)].sum()-len(p)*(len(p)+1)/2)/len(p)/len(n)
if __name__=='__main__':
    for nm,(I,sp) in sets.items():
        for nrep in(1,3):
            if min(len(v) for v in I.values())<=nrep and nm!='街狗39隻':continue
            O=trials(I,sp,nrep=nrep);A=np.array([[o[3]]+list(o[4:9]) for o in O]);h=np.array([o[1] for o in O]);rk=np.array([o[2] for o in O]);tl=np.array([o[9] for o in O])
            print(nm,'通報',nrep,'張｜前5有牠 %.1f%%'%(100*(rk[h==1]<5).mean()))
            for ln,(a,b) in(('示範門檻',LINE[sp]),('上傳門檻',UP[sp])):print('   ',ln,'有人在找：最高標很像 %.0f%% 有點像 %.0f%% 不太像 %.0f%%'%tuple(100*np.mean(z) for z in((A[h==1,0]>=a),(A[h==1,0]<a)&(A[h==1,0]>=b),(A[h==1,0]<b))),'｜沒人在找：很像 %.0f%% 有點像以上 %.0f%%'%(100*(A[h==0,0]>=a).mean(),100*(A[h==0,0]>=b).mean()))
            print('    分辨力 AUC',{n:round(auc(A[h==1,i],A[h==0,i]),3) for i,n in enumerate(('現在的','不扣分','贏第2名多少','贏2到5名','標準分數','減參考群'))})
