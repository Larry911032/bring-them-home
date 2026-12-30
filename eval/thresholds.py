import json,base64,numpy as np
P='proto/';dec=lambda b:(lambda a:a/np.linalg.norm(a))(np.frombuffer(base64.b64decode(b),'int8').astype(float))
ref=json.load(open(P+'ref.json'));D=json.load(open(P+'data.json'))
for sp,(a,b),N0 in(('狗',(.678,.618),60),('貓',(.656,.586),30)):
    F=np.stack([dec(e) for e in ref[sp]['emb']]);n=len(F);rep=[np.stack([dec(e) for e in d['emb']]) for d in D if d['sp']==sp and d['kind']=='report']
    S1=np.stack([(r@F.T).max(0) for r in rep]);G=F@F.T;np.fill_diagonal(G,-1);pen=np.maximum(0,.5*(np.sort(G,1)[:,-5:].mean(1)-ref[sp]['mean']));A=np.vstack([S1,G])-pen;R=np.random.default_rng(0);M={}
    for N in(30,60,100,150,200,250):
        if N<A.shape[0]:M[N]=np.concatenate([np.sort(A[R.permutation(A.shape[0])[:N]],0)[-1] for _ in range(300)])
    q=[(M[N0]>=t).mean() for t in(a,b)];L={N:[float(np.quantile(v,1-x)) for x in q] for N,v in M.items()};print(sp,'基準誤標',np.round(q,3),{k:np.round(v,3).tolist() for k,v in L.items()})
    x=np.log([k/N0 for k in L if k>=N0]);print('  斜率',[round(float((x@np.array([L[k][i]-(a,b)[i] for k in L if k>=N0]))/(x@x)),4) for i in(0,1)])
    for N in M:
        if N>N0:print('  ',N,'改前很像誤標 %.1f%%'%(100*(M[N]>=a).mean()),end='')
    print()
