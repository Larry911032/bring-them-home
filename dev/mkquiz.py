# 小測驗的題目：隨機抽（固定種子，不挑題）。同種類 30 份通報、每份 1 張照片；20 題裡 6 題根本沒有牠
import json,base64,numpy as np
D=json.load(open('data.json'));dec=lambda b:(lambda v:v/np.linalg.norm(v))(np.frombuffer(base64.b64decode(b),'int8').astype(float));R=np.random.default_rng(20261231);Q=[]
for sp,n,miss in(('狗',12,4),('貓',8,2)):
    P=[x for x in D if x['kind']=='report' and x['sp']==sp and len(x['img'])==3];pick=R.permutation(len(P))[:n];no=set(R.permutation(n)[:miss].tolist())
    for t,i in enumerate(pick):
        x=P[i];a,b=R.permutation(3)[:2];q=dec(x['emb'][a]);ot=[P[j] for j in R.permutation(len(P)) if j!=i];pool=[]
        if t not in no:pool.append((x['img'][b],float(q@dec(x['emb'][b])),1))
        for y in ot[:30-len(pool)]:k=R.integers(3);pool.append((y['img'][k],float(q@dec(y['emb'][k])),0))
        pool=[pool[j] for j in R.permutation(len(pool))];s=sorted(pool,key=lambda v:-v[1])
        Q.append(dict(sp=sp,q=x['img'][a],yes=x['img'][b] if t not in no else None,all=[p[0] for p in pool],ai=[p[0] for p in s[:5]]));print(sp,x['name'],len(pool),'有牠' if t not in no else '沒有牠','AI 排第',[p[2] for p in s].index(1)+1 if t not in no else '-')
# 分成兩半，貓狗和「沒有牠」平均分配
A=[];B=[]
for sp in('狗','貓'):
    for f in(True,False):
        g=[q for q in Q if q['sp']==sp and (q['yes'] is None)==f]
        for i,q in enumerate(g):(A if i%2==0 else B).append(q)
A=[A[i] for i in R.permutation(len(A))];B=[B[i] for i in R.permutation(len(B))];print(len(A),len(B),sum(q['yes'] is None for q in A),sum(q['yes'] is None for q in B))
json.dump([A,B],open('quiz.json','w'),ensure_ascii=False)
