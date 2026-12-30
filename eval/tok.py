# 快取 DINOv2-small 前 8 層輸出；0＝原圖，1＝模擬收容所：昏暗、偏色、模糊、籠條、牌子遮擋。用法：python tok.py cl 0、python tok.py cl 1
import sys,numpy as np,torch,timm,cv2,time
src,v=sys.argv[1],int(sys.argv[2]); torch.set_num_threads(2); X=np.load("box.npy",mmap_mode="r"); R=np.random.default_rng(100+v)
def aug(a):
    a=a.astype("float32")
    if R.random()<.7: a=255*(a/255)**R.uniform(.6,2.2)*R.uniform(.55,1.1)
    if R.random()<.5: a*=R.uniform(.8,1.2,3)
    if R.random()<.25: a=np.repeat(a.mean(2,keepdims=True),3,2)
    a=np.clip(a,0,255).astype("uint8").copy()
    if R.random()<.35:
        s=int(R.integers(12,34)); c=tuple(int(x) for x in np.repeat(R.integers(40,190),3)); w=int(R.integers(1,4)); o=int(R.integers(0,s))
        for x in range(o,224,s): cv2.line(a,(x,0),(x+int(R.integers(-3,4)),223),c,w)
        if R.random()<.5:
            for y in range(o,224,s*2): cv2.line(a,(0,y),(223,y),c,w)
    if R.random()<.3:
        w,h=R.integers(40,110,2); x,y=R.integers(0,224-w),R.integers(0,224-h); a[y:y+h,x:x+w]=R.integers(60,240)
    if R.random()<.4: k=float(R.uniform(.2,.5)); a=cv2.resize(cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_AREA),(224,224))
    if R.random()<.5: a=a[:,::-1].copy()
    if R.random()<.5:
        s=R.uniform(.65,1); n=int(224*s); x,y=R.integers(0,225-n,2); a=cv2.resize(a[y:y+n,x:x+n],(224,224))
    return a
if v==1 and src: cv2.imwrite("aug.jpg",np.concatenate([np.concatenate([aug(X[i*97+j]) for j in range(8)],1) for i in range(3)])[:,:,::-1])
m=timm.create_model("vit_small_patch14_reg4_dinov2.lvd142m",pretrained=True,num_classes=0,img_size=224).eval(); M=torch.tensor([.485,.456,.406])[:,None,None];D=torch.tensor([.229,.224,.225])[:,None,None]
O=np.lib.format.open_memmap(f"tok_{src}_{v}.npy","w+","float16",(len(X),261,384)); t=time.time()
with torch.inference_mode():
    for i in range(0,len(X),32):
        b=np.stack([aug(a) if v else a for a in X[i:i+32]]); x=(torch.from_numpy(b.copy()).permute(0,3,1,2)/255.-M)/D
        x=m._pos_embed(m.patch_embed(x)); x=m.norm_pre(x)
        for k in m.blocks[:8]: x=k(x)
        O[i:i+32]=x.numpy().astype("float16")
        if i%1600==0: print(i,round(time.time()-t),flush=True)
print("done",round(time.time()-t))
