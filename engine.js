// 在瀏覽器裡跑兩個模型：find＝從照片找出貓狗，reid＝把貓狗變成 512 個數字
importScripts("ort/ort.wasm.min.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("ort/", self.location.href).href;
let find, reid;
const parts = [["model/find.bin"], ["model/reid-0.bin", "model/reid-1.bin", "model/reid-2.bin"]];
const TOTAL = 59164758;
async function load() {
  let got = 0;
  const grab = async (urls) => {
    const out = [];
    for (const u of urls) {
      const r = await fetch(u);
      if (!r.ok) throw new Error("AI 模型檔沒有載入，請重新整理再試一次。收容所那一頁的示範貓狗不需要模型也能操作。");
      const rd = r.body.getReader();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        out.push(value); got += value.length;
        postMessage({ type: "progress", ratio: Math.min(1, got / TOTAL) });
      }
    }
    return new Uint8Array(await new Blob(out).arrayBuffer());
  };
  const opt = { executionProviders: ["wasm"] };
  find = await ort.InferenceSession.create(await grab(parts[0]), opt);
  reid = await ort.InferenceSession.create(await grab(parts[1]), opt);
}
const MEAN = [.485, .456, .406], STD = [.229, .224, .225];
function tensor(ctx, w, h, norm) {
  const d = ctx.getImageData(0, 0, w, h).data, a = new Float32Array(3 * w * h), n = w * h;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) {
    const v = d[i * 4 + c] / 255;
    a[c * n + i] = norm ? (v - MEAN[c]) / STD[c] : v;
  }
  return new ort.Tensor("float32", a, [1, 3, h, w]);
}
async function locate(bmp) {
  const s = Math.min(288 / Math.min(bmp.width, bmp.height), 384 / Math.max(bmp.width, bmp.height));
  const w = Math.max(32, Math.round(bmp.width * s)), h = Math.max(32, Math.round(bmp.height * s));
  const cv = new OffscreenCanvas(w, h), cx = cv.getContext("2d");
  cx.drawImage(bmp, 0, 0, w, h);
  const o = await find.run({ pixel_values: tensor(cx, w, h, true) });
  const L = o.logits.data, B = o.pred_boxes.data, q = o.logits.dims[1], k = o.logits.dims[2];
  let best = null;
  for (let i = 0; i < q; i++) {
    let sum = 0, m = -1e9;
    for (let j = 0; j < k; j++) m = Math.max(m, L[i * k + j]);
    for (let j = 0; j < k; j++) sum += Math.exp(L[i * k + j] - m);
    for (const [id, kind] of [[18, "狗"], [17, "貓"]]) {
      const p = Math.exp(L[i * k + id] - m) / sum;
      if (p < .3) continue;
      const [x, y, bw, bh] = [0, 1, 2, 3].map(j => B[i * 4 + j]), score = p * bw * bh;
      if (!best || score > best.score) best = { score, p, kind, box: [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2] };
    }
  }
  return best;
}
function light([x0, y0, x1, y1], bmp) {               // 動物那一塊有多亮（0–255）
  const cv = new OffscreenCanvas(64, 64), cx = cv.getContext("2d");
  cx.drawImage(bmp, x0 * bmp.width, y0 * bmp.height, Math.max(1, (x1 - x0) * bmp.width), Math.max(1, (y1 - y0) * bmp.height), 0, 0, 64, 64);
  const d = cx.getImageData(0, 0, 64, 64).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
  return s / 4096;
}
async function embed(bmp, box) {
  const [x0, y0, x1, y1] = box, mx = (x1 - x0) * .05, my = (y1 - y0) * .05;
  const l = Math.max(0, x0 - mx) * bmp.width, t = Math.max(0, y0 - my) * bmp.height;
  const w = Math.min(1, x1 + mx) * bmp.width - l, h = Math.min(1, y1 + my) * bmp.height - t;
  const s = 224 / Math.max(w, h), dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
  const cv = new OffscreenCanvas(224, 224), cx = cv.getContext("2d");
  cx.fillStyle = "rgb(124,124,124)"; cx.fillRect(0, 0, 224, 224);
  cx.imageSmoothingQuality = "high";
  cx.drawImage(bmp, l, t, w, h, (224 - dw) >> 1, (224 - dh) >> 1, dw, dh);
  const o = await reid.run({ image: tensor(cx, 224, 224, false) }, ["emb"]);
  return Float32Array.from(o.emb.data);
}
let ready;
onmessage = async ({ data }) => {
  try {
    ready ||= load();
    try { await ready; } catch (e) { ready = null; throw e; }
    if (data.type === "load") return postMessage({ type: "ready" });
    const bmp = await createImageBitmap(data.blob), t = performance.now();
    const hit = data.whole ? { box: [0, 0, 1, 1], kind: "" } : await locate(bmp);
    const box = hit ? hit.box : [0, 0, 1, 1], seen = box.map(v => Math.min(1, Math.max(0, v)));
    const emb = await embed(bmp, box);
    postMessage({ type: "done", id: data.id, emb, box, kind: hit?.kind || "", found: !!hit, p: hit?.p || 0, area: (seen[2] - seen[0]) * (seen[3] - seen[1]), lum: light(seen, bmp), ms: performance.now() - t });
  } catch (e) {
    postMessage({ type: "error", id: data.id, message: String(e?.message || e) });
  }
};
