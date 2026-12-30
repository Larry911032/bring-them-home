# 三個授權清楚的來源 → 224 方形裁圖：DogReID-1553(CC0)、YT-BB-Dog(CC BY 4.0)、Cat Individual Images(CC BY 4.0)
import numpy as np,json,csv,zipfile,io,collections,glob,os,torch,time
from PIL import Image,ImageOps
D="../dl/"; 
class W(list):
    n=0
    def __init__(s): s.m=np.lib.format.open_memmap("box.npy","w+","uint8",(19674,224,224,3))
    def append(s,a): s.m[s.n]=a; s.n+=1
    def __len__(s): return s.n
O=W();M=[]; t=time.time(); rs=np.random.default_rng(0)
def sq(im,b=None):
    im=im.convert("RGB"); W,H=im.size
    if b is not None:
        dx,dy=(b[2]-b[0])*.05,(b[3]-b[1])*.05; b=(max(0,b[0]-dx),max(0,b[1]-dy),min(W,b[2]+dx),min(H,b[3]+dy)); im=im.crop(tuple(int(v) for v in b))
    r=224/max(im.size); im=im.resize((max(1,round(im.width*r)),max(1,round(im.height*r))),Image.BICUBIC); q=Image.new("RGB",(224,224),(124,)*3); q.paste(im,((224-im.width)//2,(224-im.height)//2)); return np.asarray(q)
rd=lambda f:list(csv.DictReader(open(D+"dv/"+f),delimiter="\t"))
sp={(r["DOG_ID"],r["VIDEO_ID"]):r for r in rd("splits.tab")}; z=zipfile.ZipFile(D+"dv/Images.zip"); names=set(z.namelist())
for r in rd("boxes.tab"):
    d,v=r["DOG_ID"],r["VIDEO_ID"]; n=f"Images/{d}/{d}-{v}.jpg"
    if n not in names: continue
    x,y,w,h=[float(r[k]) for k in("x_top_left","y_top_left","width","height")]
    try: O.append(sq(Image.open(io.BytesIO(z.read(n))),(x,y,x+w,y+h))); M.append(("dv",d,sp[(d,v)]["GROUP"],n))
    except Exception as e: print("壞",n,repr(e)[:80])
print("dv",len(O),round(time.time()-t),flush=True)
g=collections.defaultdict(list)
for f in glob.glob(D+"yt/x/a/YT-BB-Dog/*/*/*.jpg"): g[os.path.dirname(f)].append(f)
for k,F in sorted(g.items()):
    F=sorted(F); F=[F[i] for i in sorted({round(x) for x in np.linspace(0,len(F)-1,3)})]
    if len(F)<2: continue
    for f in F: O.append(sq(Image.open(f))); M.append(("yt",k.split("/")[-2]+k.split("/")[-1],os.path.basename(f),f))
print("yt",len(O),round(time.time()-t),flush=True)
from transformers import AutoImageProcessor,YolosForObjectDetection
torch.set_num_threads(2); p=AutoImageProcessor.from_pretrained("hustvl/yolos-tiny"); m=YolosForObjectDetection.from_pretrained("hustvl/yolos-tiny").eval(); p.size={"shortest_edge":288,"longest_edge":384}; L=m.config.id2label
z=zipfile.ZipFile(D+"cat/cat.zip"); g=collections.defaultdict(list)
for n in z.namelist():
    if n.lower().endswith("jpg"): g[n.split("/")[-2]].append(n)
no=0
for k,F in sorted(g.items()):
    F=sorted(F); F=[F[i] for i in sorted({round(x) for x in np.linspace(0,len(F)-1,8)})]
    for n in F:
        im=Image.open(io.BytesIO(z.read(n))); im.draft("RGB",(1200,1200)); im=ImageOps.exif_transpose(im).convert("RGB"); im.thumbnail((900,900)); s=im.copy(); s.thumbnail((480,480))
        with torch.inference_mode(): o=m(**p(images=s,return_tensors="pt"))
        r=p.post_process_object_detection(o,threshold=.3,target_sizes=[(1,1)])[0]; B=[[float(a)]+[float(v) for v in b] for a,l,b in zip(r["scores"],r["labels"],r["boxes"]) if L[int(l)] in("cat","dog","bear")]
        if B: b=max(B,key=lambda b:b[0]*(b[3]-b[1])*(b[4]-b[2])); O.append(sq(im,(b[1]*im.width,b[2]*im.height,b[3]*im.width,b[4]*im.height)))
        else: no+=1; O.append(sq(im))
        M.append(("cat",k,"1" if B else "0",n))
print("cat",len(O),"沒偵測到",no,round(time.time()-t),flush=True)
O.m.flush(); assert len(O)==19674; json.dump(M,open("meta.json","w")); print("done",flush=True)
