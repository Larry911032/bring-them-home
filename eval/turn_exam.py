# 橫躺照片對比對的影響：示範用的 60 隻狗、30 隻貓（AI 沒練過），各 3 張。輪流拿 1 張當考題，其他 2 張當通報
import sys,json,numpy as np,time;sys.path.insert(0,'/home/claude/w');sys.path.insert(0,'/home/claude/p3/rot');import os;os.chdir('/home/claude/w')
from kh import loc,emb,Image
os.chdir('/home/claude/p3');from feat import F as feat,sq
W=np.fromfile('model/turn.bin','<f4').reshape(4,897)
def tilt(im):f=np.append(feat(sq(im)[None])[0],1);z=W@f;e=np.exp(z-z.max());return e/e.sum()
def lean(im):
    p=tilt(im);k=int(p.argmax())
    if not k or p[k]<.5:return 0
    d=(4-k)*90;return d if tilt(im.rotate(-d,expand=True))[0]>=.5 else 0
P=json.load(open('proto/photos.json'));by={x['name']:x for x in P};S={}
def g(n):x=by[n];S.setdefault(x['sheet'],Image.open(f"proto/photos-{x['sheet']}.jpg").convert('RGB'));return S[x['sheet']].crop((x['x'],x['y'],x['x']+x['w'],x['y']+x['h']))
def one(im):b=loc(im);return emb(im,b[3] if b else [0,0,1,1])
R=[x for x in json.load(open('proto/data.json')) if x['kind']=='report'];E={};t=time.time();turn=[0,0,0]
for x in R:
    for n in x['img']:
        im=g(n);side=im.rotate(90,expand=True);d=lean(side);d0=lean(im);turn[0]+=d==90;turn[1]+=d not in(0,90);turn[2]+=d0>0
        E[n]=[one(im),one(side),one(side.rotate(-d,expand=True) if d else side),one(im.rotate(-d0,expand=True) if d0 else im)]
print('張數',len(E),'橫的轉對',turn[0],'轉錯',turn[1],'正的誤轉',turn[2],round(time.time()-t))
for sp in('狗','貓','全部'):
    Q=[x for x in R if sp in(x['sp'],'全部')];out=[]
    for m in range(4):
        r=[]
        for x in Q:
            G=[y for y in Q if y['sp']==x['sp']]
            for n in x['img']:
                s=[max(float(E[n][m]@E[k][0]) for k in y['img'] if k!=n) for y in G];r.append(sum(v>s[G.index(x)] for v in s))
        r=np.array(r);out.append('第1名 %.0f%% 前5名 %.0f%%'%(100*(r<1).mean(),100*(r<5).mean()))
    print(sp,len(Q)*3,dict(zip(('正的','橫的沒處理','橫的自動轉正','正的也過一次'),out)))
