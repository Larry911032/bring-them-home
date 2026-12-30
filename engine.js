// 在瀏覽器裡跑兩個模型：find＝從照片找出貓狗，reid＝把貓狗變成 512 個數字
importScripts("ort/ort.wasm.min.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("ort/", self.location.href).href;
let find, reid, side;
const parts = [["model/find.bin"], ["model/reid-0.bin", "model/reid-1.bin", "model/reid-2.bin"]];
const TOTAL = 59179110;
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
  side = await fetch("model/turn.bin").then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Float32Array(b)).catch(() => null);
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
function square(bmp, [x0, y0, x1, y1], m) {          // 裁下來（每邊多留 m），放進 224 的方形，空白補灰
  const mx = (x1 - x0) * m, my = (y1 - y0) * m;
  const l = Math.max(0, x0 - mx) * bmp.width, t = Math.max(0, y0 - my) * bmp.height;
  const w = Math.min(1, x1 + mx) * bmp.width - l, h = Math.min(1, y1 + my) * bmp.height - t;
  const s = 224 / Math.max(w, h), dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
  const cv = new OffscreenCanvas(224, 224), cx = cv.getContext("2d");
  cx.fillStyle = "rgb(124,124,124)"; cx.fillRect(0, 0, 224, 224);
  cx.imageSmoothingQuality = "high";
  cx.drawImage(bmp, l, t, w, h, (224 - dw) >> 1, (224 - dh) >> 1, dw, dh);
  return { image: tensor(cx, 224, 224, false) };
}
async function tilt(bmp) {                            // 照片目前被順時針轉了 0、90、180、270 度的機率
  const o = await reid.run(square(bmp, [0, 0, 1, 1], 0), ["emb", "patch"]), P = o.patch.data, m = new Float32Array(384);
  for (let i = 0; i < P.length; i++) m[i % 384] += P[i];
  const n = Math.hypot(...m), f = [...o.emb.data, ...m.map(v => v / n), 1], k = f.length;
  const z = [0, 1, 2, 3].map(c => f.reduce((s, v, i) => s + v * side[c * k + i], 0)), top = Math.max(...z), e = z.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b);
  return e.map(v => v / sum);
}
const SURE = .5;
async function lean(bmp) {                            // 要順時針轉幾度才會正。先猜，轉正後再看一次，兩次都同意才轉
  if (!side) return 0;
  const p = await tilt(bmp), k = p.indexOf(Math.max(...p)); if (!k || p[k] < SURE) return 0;
  const deg = (4 - k) * 90; return (await tilt(spin(bmp, deg)))[0] >= SURE ? deg : 0;
}
function spin(bmp, deg) {
  const q = deg % 180 !== 0, cv = new OffscreenCanvas(q ? bmp.height : bmp.width, q ? bmp.width : bmp.height), cx = cv.getContext("2d");
  cx.translate(cv.width / 2, cv.height / 2); cx.rotate(deg * Math.PI / 180); cx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  return cv.transferToImageBitmap();
}
const ANIMAL = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 88];   // 狗常被這個模型看成牛、熊、羊、馬，所以「照片裡有沒有動物」看這幾類加起來；比對用的框不受影響
async function locate(bmp) {                          // 照片裡所有像貓狗的地方，最明顯的排第一
  const s = Math.min(288 / Math.min(bmp.width, bmp.height), 384 / Math.max(bmp.width, bmp.height));
  const w = Math.max(32, Math.round(bmp.width * s)), h = Math.max(32, Math.round(bmp.height * s));
  const cv = new OffscreenCanvas(w, h), cx = cv.getContext("2d");
  cx.drawImage(bmp, 0, 0, w, h);
  const o = await find.run({ pixel_values: tensor(cx, w, h, true) });
  const L = o.logits.data, B = o.pred_boxes.data, q = o.logits.dims[1], k = o.logits.dims[2], out = []; let pet = null;
  for (let i = 0; i < q; i++) {
    let sum = 0, m = -1e9;
    for (let j = 0; j < k; j++) m = Math.max(m, L[i * k + j]);
    for (let j = 0; j < k; j++) sum += Math.exp(L[i * k + j] - m);
    const [cx0, cy0, w0, h0] = [0, 1, 2, 3].map(j => B[i * 4 + j]), an = ANIMAL.reduce((t, c) => t + Math.exp(L[i * k + c] - m), 0) / sum;
    if (an >= .3 && (!pet || an * w0 * h0 > pet.score)) pet = { score: an * w0 * h0, p: an, box: [cx0 - w0 / 2, cy0 - h0 / 2, cx0 + w0 / 2, cy0 + h0 / 2] };
    for (const [id, kind] of [[18, "狗"], [17, "貓"]]) {
      const p = Math.exp(L[i * k + id] - m) / sum;
      if (p < .3) continue;
      const [x, y, bw, bh] = [0, 1, 2, 3].map(j => B[i * 4 + j]);
      out.push({ score: p * bw * bh, p, kind, box: [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2] });
    }
  }
  out.sort((a, b) => b.score - a.score); out.pet = pet; return out;
}
const size = ([a, b, c, d]) => Math.max(0, c - a) * Math.max(0, d - b);
const lap = (p, q) => { const i = size([Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.min(p[3], q[3])]); return i / Math.min(size(p), size(q)); };
function others(all) {                                // 海報、拼貼：同一張圖裡的其他幾隻，不重疊才算，最多 3 個
  const out = [all[0]];
  for (const c of all) if (out.length < 4 && c.p >= .6 && size(c.box) >= .015 && out.every(o => lap(o.box, c.box) < .3)) out.push(c);
  return out.slice(1);
}
function light([x0, y0, x1, y1], bmp) {               // 動物那一塊有多亮（0–255）
  const cv = new OffscreenCanvas(64, 64), cx = cv.getContext("2d");
  cx.drawImage(bmp, x0 * bmp.width, y0 * bmp.height, Math.max(1, (x1 - x0) * bmp.width), Math.max(1, (y1 - y0) * bmp.height), 0, 0, 64, 64);
  const d = cx.getImageData(0, 0, 64, 64).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
  return s / 4096;
}
function bright(bmp) {                                 // 整張照片最亮的一成有多亮（0–255）。黑狗站在太陽下，這個數字會高
  const cv = new OffscreenCanvas(64, 64), cx = cv.getContext("2d"); cx.drawImage(bmp, 0, 0, 64, 64);
  const d = cx.getImageData(0, 0, 64, 64).data, v = []; for (let i = 0; i < d.length; i += 4) v.push(.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]);
  return v.sort((a, b) => a - b)[Math.floor(v.length * .9)];
}
const embed = async (bmp, box) => Float32Array.from((await reid.run(square(bmp, box, .05), ["emb"])).emb.data);
let ready;
onmessage = async ({ data }) => {
  try {
    ready ||= load();
    try { await ready; } catch (e) { ready = null; throw e; }
    if (data.type === "load") return postMessage({ type: "ready" });
    let bmp = await createImageBitmap(data.blob); const t = performance.now();
    const turned = data.fixed ? 0 : await lean(bmp); if (turned) bmp = spin(bmp, turned);
    const all = await locate(bmp), hit = all[0], pet = all.pet, box = hit ? hit.box : [0, 0, 1, 1], fit = b => b.map(v => Math.min(1, Math.max(0, v))), seen = fit(box);
    const emb = await embed(bmp, box), more = [];
    if (hit && data.many) for (const c of others(all)) more.push({ box: c.box.map(v => Math.min(1, Math.max(0, v))), emb: await embed(bmp, c.box) });
    postMessage({ type: "done", id: data.id, emb, box: seen, more, turned, kind: hit?.p >= .8 ? hit.kind : "", found: !!(hit || pet), p: Math.max(hit?.p || 0, pet?.p || 0), area: Math.max(size(seen), pet ? size(fit(pet.box)) : 0), dark: light(seen, bmp) < 65 && bright(bmp) < 110, ms: performance.now() - t });
  } catch (e) {
    postMessage({ type: "error", id: data.id, message: String(e?.message || e) });
  }
};
