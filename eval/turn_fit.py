# 用 turn_features.py 的特徵訓練四類的線性分類器（0/90/180/270 度），依個體分開訓練與考試
import numpy as np,torch,sys
z=np.load('rot/f.npz');X=z['X'];G=z['G'];n=len(X);print(X.shape,sum(g[0]=='c' for g in G),sum(g[0]=='d' for g in G))
u=np.unique(G);rs=np.random.default_rng(0);rs.shuffle(u);fold={g:i%5 for i,g in enumerate(u)};f=np.array([fold[g] for g in G])
def fit(A,y,wd=1e-3,w0=1.):
    A=torch.tensor(np.concatenate([A,np.ones((len(A),1),'float32')],1));y=torch.tensor(y);W=torch.zeros(4,A.shape[1],requires_grad=True);o=torch.optim.LBFGS([W],max_iter=300,line_search_fn='strong_wolfe')
    def c():o.zero_grad();l=torch.nn.functional.cross_entropy(A@W.T*1.,y)+wd*(W[:,:-1]**2).sum();l.backward();return l
    o.step(c);return W.detach().numpy()
def prob(W,A):
    s=np.concatenate([A,np.ones((len(A),1),'float32')],1)@W.T;s=np.exp(s-s.max(1,keepdims=True));return s/s.sum(1,keepdims=True)
Y=np.tile(np.arange(4),(n,1))
def rule(P,t1,t2):                                    # 兩段式：先猜轉了幾度，轉正之後再看一次，兩次都同意才轉
    o=np.zeros((len(P),4),int)
    for j in range(4):
        k=P[:,j].argmax(1);p=P[np.arange(len(P)),j,k];q=P[np.arange(len(P)),(j-k)%4,0];o[:,j]=np.where((k>0)&(p>=t1)&(q>=t2),k,0)
    return o
if len(sys.argv)<2:
    for wd in(1e-4,3e-5,1e-5,3e-6):
        P=np.zeros((n,4,4))
        for k in range(5):
            a,b=f!=k,f==k;W=fit(X[a].reshape(-1,896),Y[a].reshape(-1),wd);P[b]=prob(W,X[b].reshape(-1,896)).reshape(-1,4,4)
        c=np.array([g[0]=='c' for g in G]);print(wd,'正確率 %.3f 貓 %.3f 狗 %.3f'%((P.argmax(2)==Y).mean(),(P.argmax(2)==Y)[c].mean(),(P.argmax(2)==Y)[~c].mean() if (~c).any() else 0))
        for t in((.5,.5),(.6,.6),(.7,.7),(.8,.8),(.6,.8)):
            o=rule(P,*t);print('   ',t,'正的誤轉 %.2f%%'%(100*(o[:,0]>0).mean()),'橫的轉對 %.1f%%'%(100*(o[:,[1,3]]==[1,3]).mean()),'橫的轉錯 %.1f%%'%(100*((o[:,[1,3]]!=[1,3])&(o[:,[1,3]]>0)).mean()),'倒的轉對 %.1f%%'%(100*(o[:,2]==2).mean()))
else:
    W=fit(X.reshape(-1,896),Y.reshape(-1),float(sys.argv[1]));W.astype('<f4').tofile('model/turn.bin');print('存',W.shape)
