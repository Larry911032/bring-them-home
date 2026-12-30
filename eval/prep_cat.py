from lib import *;import zipfile
z=zipfile.ZipFile(P+'dl/cat.zip');g=collections.defaultdict(list)
for n in z.namelist():
    if n.lower().endswith('jpg'):g[n.split('/')[-2]].append(n)
print('貓',len(g),sum(map(len,g.values())),flush=True);X=[];M=[];t=time.time()
for k,Fs in sorted(g.items()):
    Fs=sorted(Fs);Fs=[Fs[i] for i in sorted({round(x) for x in np.linspace(0,len(Fs)-1,8)})]
    for n in Fs:
        im=Image.open(io.BytesIO(z.read(n)));im.draft('RGB',(1200,1200));im=ImageOps.exif_transpose(im).convert('RGB');im.thumbnail((900,900));a=np.asarray(im);b=best(det(a));X.append(crop(a,b));M.append(('cat',k,n,b is not None))
    if len(X)%800<8:print(len(X),round(time.time()-t),flush=True)
np.save('cat.npy',np.stack(X));json.dump(M,open('cat.json','w'));print('done',len(X),flush=True)
