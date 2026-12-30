# 多加沒用過的狗：YT-BB-Dog 剩下的，各取一張
import sys,json,numpy as np,time,random,collections;sys.path.insert(0,'/home/claude/p3/rot')
from feat import F
z=np.load('rot/f.npz');used={g[1:] for g in z['G'] if g[0]=='d'};m=json.load(open('w/yt.json'));P=np.load('w/yt.npy',mmap_mode='r');by=collections.defaultdict(list)
for i,x in enumerate(m):by['/'.join(x[2].split('/')[-3:-1])].append(i)
print(len(by),list(by)[:2],list(used)[:2],flush=True);hit=lambda k:any(u.endswith(k) for u in U)
U=used;tail={'/'.join(u.split('/')[-2:]) for u in used};K=[k for k in by if k not in tail];random.seed(1);random.shuffle(K);print('沒用過',len(K),flush=True)
X=[];t=time.time()
for n,k in enumerate(K):
    a=np.asarray(P[random.choice(by[k])]);X.append(F(np.stack([np.rot90(a,-j) for j in range(4)])))
    if n%200==199:np.save('rot/more.npy',np.stack(X));print(n+1,round(time.time()-t),flush=True)
np.save('rot/more.npy',np.stack(X));print('done',len(X),flush=True)
