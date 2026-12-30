# 重建當初的貓考題（130 隻）：用示範的 48 隻當核對
import numpy as np,json,base64,collections,onnxruntime as ort,cv2,os,time
P=np.load('cat.npy',mmap_mode='r');ME=json.load(open('cat.json'));t=time.time()
if not os.path.exists('/tmp/catE.npy'):
    so=ort.SessionOptions();so.intra_op_num_threads=2;s=ort.InferenceSession('/home/claude/p3/model/reid_h.onnx',so)
    np.save('/tmp/catE.npy',np.concatenate([s.run(['emb'],{'image':(np.asarray(P[i:i+16]).transpose(0,3,1,2)/255.).astype('float32')})[0] for i in range(0,len(P),16)]));print('算完',round(time.time()-t),flush=True)
E=np.load('/tmp/catE.npy');g=collections.defaultdict(list);th=[]
for i,(s,k,n,q) in enumerate(ME):
    a=cv2.resize(cv2.cvtColor(np.asarray(P[i]),cv2.COLOR_RGB2GRAY),(16,16)).astype(float).ravel();a-=a.mean();a/=np.linalg.norm(a)+1e-9;th.append(a)
    if not q:continue
    if all(a@th[j]<.95 for j in g[k]):g[k].append(i)
ck=sorted(k for k in g if len(g[k])>=4);print('貓',len(g),'至少4張',len(ck))
D=json.load(open('/home/claude/p3/proto/data.json'));dec=lambda b:(lambda v:v/np.linalg.norm(v))(np.frombuffer(base64.b64decode(b),'int8').astype(float))
NEW=[47,121,129,35,87];REP=[47,121,129,35,74,29,1,44,56,89,14,38,30,72,57,41,49,24,71,110,127,94,67,61,82,105,112,62,75,97];STAY=[69,42,83,93,96,108,111,114,115,53,100,124];SAM=124
want={}
for x in D:
    if x['sp']!='貓':continue
    i=x['id'];c=NEW[int(i[1:])-10] if i[0]=='n' else REP[int(i[1:])-60] if i[0]=='r' else STAY[int(i[1:])-24] if i[0]=='h' else SAM
    for e in x['emb']:
        s=E@dec(e);j=int(s.argmax());want.setdefault(c,[]).append((ME[j][1],round(float(s[j]),3)))
bad=[(c,v) for c,v in want.items() if len({a for a,_ in v})>1 or min(b for _,b in v)<.98];print('示範貓',len(want),'對不準的',bad[:6])
W={c:v[0][0] for c,v in want.items() if c not in dict(bad)}
best=[]
for L in range(400,1700):
    r=np.random.default_rng(7);d=list(range(L));r.shuffle(d);c=[k for k in ck];r.shuffle(c);v=c[:130];best.append((sum(v[i]==k for i,k in W.items()),L,sum(k in v for k in W.values())))
best.sort(reverse=True);print(best[:5],'共',len(W))
