# 沒練過的街狗：Sibetan（印尼峇里島，自動相機，CC BY 4.0）。輕量版模型
import json,numpy as np,collections,re
m=json.load(open('sib.json'));E=np.load('/tmp/sibE.npy');C=[re.match(r'Indonesia_(C\d+)',x[2].split('/')[-1])[1] for x in m]
if __name__=='__main__':print(collections.Counter(C))
g=collections.defaultdict(lambda:collections.defaultdict(list));cam={}
for i,x in enumerate(m):g[x[0]][x[1]].append(i);cam[(x[0],x[1])]=C[i]
A=list(g)
def run(ok,pool,name,nrep=3,reps=200):
    R=np.random.default_rng(1);D=[d for d in A if any(ok(cam[(d,a)],cam[(d,b)]) for a in g[d] for b in g[d] if a!=b)];per=collections.defaultdict(list)
    for _ in range(reps):
        rep={d:list(R.permutation(g[d][R.choice(list(g[d]))])[:nrep]) for d in A}
        for d in D:
            P=[(a,b) for a in g[d] for b in g[d] if a!=b and ok(cam[(d,a)],cam[(d,b)])];a,b=P[R.integers(len(P))];q=R.choice(g[d][a]);me=R.permutation(g[d][b])[:nrep];s0=(E[me]@E[q]).max();o=list(R.permutation([x for x in A if x!=d])[:pool-1]);per[d].append(sum((E[rep[x]]@E[q]).max()>s0 for x in o))
    M=np.array([[np.mean(np.array(per[d])<a) for a in(1,5,10)] for d in D]);B=np.array([M[R.integers(0,len(D),len(D))].mean(0) for _ in range(3000)]);print(name,len(D),'隻｜',pool,'隻裡找','第1名 %.0f%% 前5名 %.0f%% 前10名 %.0f%%'%tuple(100*M.mean(0)),'前5區間',np.quantile(B[:,1],[.025,.975]).round(2),'前10區間',np.quantile(B[:,2],[.025,.975]).round(2),flush=True)
if __name__=='__main__':
    for pool in(30,59):run(lambda a,b:True,pool,'不同時間拍到');run(lambda a,b:a!=b,pool,'不同相機')
    run(lambda a,b:True,30,'不同時間、通報只有1張',1)
