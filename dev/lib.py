# 用 Python 算出和網頁上一樣的結果（同一組模型檔）。要先 pip install onnxruntime pillow numpy
# from lib import boxes, emb, demo, D   →   emb(demo("n0")) @ emb(demo("r56a"))
import os, io, json, base64, glob, numpy as np, onnxruntime as ort
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + "/"; so = ort.SessionOptions(); so.intra_op_num_threads = 2
_f = ort.InferenceSession(R + "model/find.bin", so)
_r = ort.InferenceSession(b"".join(open(R + f"model/reid-{i}.bin", "rb").read() for i in range(3)), so)
M, S = np.array([.485, .456, .406], "float32"), np.array([.229, .224, .225], "float32"); ANIMAL = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 88]
D = json.load(open(R + "data.json")); P = {x["name"]: x for x in json.load(open(R + "photos.json"))}; _s = {}
dec = lambda b: (lambda v: v / np.linalg.norm(v))(np.frombuffer(base64.b64decode(b), "int8").astype("float32"))   # data.json 裡的 emb
def demo(n):                                          # 示範照片：從 photos-*.jpg 大圖切出來
    x = P[n]; _s.setdefault(x["sheet"], Image.open(R + f"photos-{x['sheet']}.jpg").convert("RGB")); return _s[x["sheet"]].crop((x["x"], x["y"], x["x"] + x["w"], x["y"] + x["h"]))
def boxes(im):                                        # 回傳（貓或狗, 把握, [x0,y0,x1,y1]）；找不到貓狗就用「是動物」的位置
    k = min(288 / min(im.size), 384 / max(im.size)); w, h = [max(32, round(v * k)) for v in im.size]
    a = (np.asarray(im.convert("RGB").resize((w, h), Image.BILINEAR), "float32") / 255 - M) / S
    L, B = _f.run(["logits", "pred_boxes"], {_f.get_inputs()[0].name: a.transpose(2, 0, 1)[None].astype("float32")}); L, B = L[0].astype("float32"), B[0]
    p = np.exp(L - L.max(1, keepdims=True)); p /= p.sum(1, keepdims=True); pet = any_ = None
    for i in range(len(L)):
        x, y, bw, bh = [float(v) for v in B[i]]; bx = [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2]
        for c, kd in ((18, "狗"), (17, "貓")):
            if p[i, c] >= .3 and (pet is None or p[i, c] * bw * bh > pet[0]): pet = (p[i, c] * bw * bh, kd, float(p[i, c]), bx)
        q = float(p[i, ANIMAL].sum())
        if q >= .3 and (any_ is None or q * bw * bh > any_[0]): any_ = (q * bw * bh, "", q, bx)
    b = pet or any_; return b[1:] if b else None
def emb(im, box=None):                                # 512 個數字，長度 1；兩張相乘就是像的程度
    im = im.convert("RGB"); b = box or (boxes(im) or (0, 0, [0, 0, 1, 1]))[2]; W, H = im.size; mx, my = (b[2] - b[0]) * .05, (b[3] - b[1]) * .05
    l, t = max(0, b[0] - mx) * W, max(0, b[1] - my) * H; w, h = min(1, b[2] + mx) * W - l, min(1, b[3] + my) * H - t; k = 224 / max(w, h); dw, dh = max(1, round(w * k)), max(1, round(h * k))
    g = Image.new("RGB", (224, 224), (124,) * 3); g.paste(im.resize((dw, dh), Image.BICUBIC, box=(l, t, l + w, t + h)), ((224 - dw) // 2, (224 - dh) // 2))
    e = _r.run(["emb"], {"image": (np.asarray(g, "float32") / 255).transpose(2, 0, 1)[None]})[0][0]; return e / np.linalg.norm(e)
if __name__ == "__main__":
    s = [float(emb(demo(n)) @ dec(e)) for x in D for n, e in list(zip(x["img"], x["emb"]))[:1]]; print("和 data.json 對照", len(s), "張，最低 %.3f 中位數 %.3f" % (min(s), np.median(s)))
