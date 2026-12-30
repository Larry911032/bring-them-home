# 轉向判斷用的特徵：每張正的照片轉成 0/90/180/270 度，跑網頁上同一個模型
import zipfile,io,collections,numpy as np,onnxruntime as ort,time,random,sys
from PIL import Image,ImageOps
random.seed(0);so=ort.SessionOptions();so.intra_op_num_threads=2
r=ort.InferenceSession('model/reid_h.onnx',so)
def sq(im):
    k=224/max(im.size);im=im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.BICUBIC);q=Image.new('RGB',(224,224),(124,)*3);q.paste(im,((224-im.width)//2,(224-im.height)//2));return np.asarray(q)
def F(X):
    e,p=r.run(['emb','patch'],{'image':(X/255.).astype('float32').transpose(0,3,1,2)});m=p.mean(1);return np.concatenate([e,m/np.linalg.norm(m,axis=1,keepdims=True)],1).astype('float32')
if __name__=='__main__':
    NC,ND=int(sys.argv[1]),int(sys.argv[2]);items=[]
    z=zipfile.ZipFile('dl/cat.zip');g=collections.defaultdict(list)
    for n in z.namelist():
        if n.lower().endswith('jpg'):g[n.split('/')[-2]].append(n)
    ks=sorted(g);random.shuffle(ks);pick=[(k,n) for j in range(6) for k in ks for n in random.sample(g[k],1)][:NC]
    z2=zipfile.ZipFile('dl/x/YT-BB-dog/YT-BB-Dog.zip');h=collections.defaultdict(list)
    for n in z2.namelist():
        if n.endswith('.jpg'):h[n.rsplit('/',1)[0]].append(n)
    kd=sorted(h);random.shuffle(kd);pd=[(k,random.choice(h[k])) for k in kd][:ND]
    X=[];Y=[];G=[];t=time.time()
    for i,(k,n,zz,w) in enumerate([(k,n,z,'c') for k,n in pick]+[(k,n,z2,'d') for k,n in pd]):
        try:im=ImageOps.exif_transpose(Image.open(io.BytesIO(zz.read(n))));im.draft('RGB',(500,500));im=im.convert('RGB')
        except Exception:continue
        a=sq(im);X.append(F(np.stack([np.rot90(a,-j) for j in range(4)])));G.append(w+k)   # j＝照片被順時針轉了 j*90 度
        if i%100==0:print(i,round(time.time()-t),flush=True)
        if i%400==399:np.savez('rot/f.npz',X=np.stack(X),G=np.array(G))
    np.savez('rot/f.npz',X=np.stack(X),G=np.array(G));print('完成',len(X),round(time.time()-t))
