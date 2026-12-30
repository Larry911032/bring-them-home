# DINOv2-base 固定不動，只抽特徵；之後只訓練一層線性頭
import numpy as np,torch,timm,json,time,sys,collections
torch.set_num_threads(2); M=json.load(open("meta.json")); B=np.load("box.npy",mmap_mode="r"); src=open("/home/claude/tw/tok.py").read(); a=src[src.index("def aug(a):"):src.index("if v==1 and src")]; import cv2; R=np.random.default_rng(55); exec(a)
m=timm.create_model("vit_base_patch14_reg4_dinov2.lvd142m",pretrained=True,num_classes=0,img_size=224).eval(); mu=torch.tensor([.485,.456,.406])[:,None,None];sd=torch.tensor([.229,.224,.225])[:,None,None]; f=torch.nn.functional.normalize
def run(get,n,name):
    o=[];t=time.time()
    with torch.inference_mode():
        for i in range(0,n,16):
            x=(torch.from_numpy(np.stack([get(j) for j in range(i,min(n,i+16))]).copy()).permute(0,3,1,2)/255.-mu)/sd; h=m.forward_features(x); o.append(f(torch.cat([f(h[:,0],dim=1),f(h[:,5:].mean(1),dim=1)],1),dim=1).numpy())
            if i%1600==0: print(name,i,n,round(time.time()-t),flush=True)
    np.save(name+".npy",np.concatenate(o))
W=np.load("/home/claude/tw/box_tw.npy",mmap_mode="r"); run(lambda j:W[j],len(W),"B_tw")
c=collections.Counter(); I=[]
for i,x in enumerate(M):
    if x[0]=="yt":
        c[x[1]]+=1
        if c[x[1]]>2: continue
    I.append(i)
np.save("B_idx.npy",I); dv=[i for i in I if M[i][0]=="dv"]
run(lambda j:B[I[j]],len(I),"B_0"); run(lambda j:aug(B[dv[j]]),len(dv),"B_1dv"); print("DONE",flush=True)
