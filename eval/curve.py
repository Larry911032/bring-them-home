import numpy as np,torch,sys
z=np.load('rot/f.npz');X=z['X'];G=z['G'];t=np.load('/tmp/rotX.npz');TX,TY=t['X'],t['Y'];c=np.array([g[0]=='c' for g in G]);rs=np.random.default_rng(0);di=rs.permutation(np.where(~c)[0]);ci=rs.permutation(np.where(c)[0])
def fit(A,y,wd=1e-5,sw=None):
    A=torch.tensor(np.concatenate([A,np.ones((len(A),1),'float32')],1));y=torch.tensor(y);sw=torch.ones(len(y)) if sw is None else torch.tensor(sw,dtype=torch.float32);W=torch.zeros(4,A.shape[1],requires_grad=True);o=torch.optim.LBFGS([W],max_iter=300,line_search_fn='strong_wolfe')
    def cl():o.zero_grad();l=(torch.nn.functional.cross_entropy(A@W.T,y,reduction='none')*sw).sum()/sw.sum()+wd*(W[:,:-1]**2).sum();l.backward();return l
    o.step(cl);return W.detach().numpy()
def ev(W,t0=.5):
    s=np.concatenate([TX,np.ones((*TX.shape[:-1],1),'float32')],-1)@W.T;s=np.exp(s-s.max(-1,keepdims=True));Q=s/s.sum(-1,keepdims=True);o=[]
    for sp in('狗','貓'):
        q=Q[TY==sp];n=len(q);r=[]
        for j in range(4):k=q[:,j].argmax(1);p=q[np.arange(n),j,k];b=q[np.arange(n),(j-k)%4,0];r.append((np.where((k>0)&(p>=t0)&(b>=t0),k,0)==j).mean())
        o.append('%s 正%.0f 橫%.0f 倒%.0f 單看%.1f'%(sp,100*r[0],50*(r[1]+r[3]),100*r[2],100*(q.argmax(2)==np.arange(4)).mean()))
    return '｜'.join(o)
if __name__=='__main__':
    for nd,nc in((225,1100),(450,1100),(900,1100),(900,450),(900,0)):
        i=np.concatenate([di[:nd],ci[:nc]]);print(nd,nc,ev(fit(X[i].reshape(-1,896),np.tile(np.arange(4),len(i)))),flush=True)
    for wd in(1e-4,3e-5,3e-6):print('wd',wd,ev(fit(X.reshape(-1,896),np.tile(np.arange(4),len(X)),wd)),flush=True)
