{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LINE = { 狗: [.678, .618], 貓: [.656, .586] }, LINE_UP = { 狗: [.70, .635], 貓: [.656, .586] };  // 由「沒人通報」的模擬定出；上傳的狗照片拍法比較雜，用較嚴的一組
const TIGHT = { 狗: [60, .034, .045], 貓: [30, .075, .06] };  // 通報越多越容易撞臉，所以份數超過基準時，標準跟著變嚴
const level = (s, up, sp, n = 0) => { const [n0, a, b] = TIGHT[sp], k = Math.max(0, Math.log((n || 1) / n0)), [l0, l1] = (up ? LINE_UP : LINE)[sp], very = l0 + a * k, some = l1 + b * k; return s >= very ? ["很像", "a"] : s >= some ? ["有點像", "b"] : ["不太像", "c"]; };
const MARK = { y: "像", n: "不像", q: "難說" };
let all = [], notes = [], cur = "n0", pick = null, live = {}, own = [], sample = null, canSee = false;
let S = { done: {}, shot: {}, seen: {}, no: {} };      // done[這隻] = {st, report}；shot＝已換成重拍的照片；seen[這隻+通報]＝特徵看不看得到；no[這隻+通報]＝看過，不是

const dec = b => { const t = atob(b), a = new Float32Array(t.length); let n = 0; for (let i = 0; i < t.length; i++) { const v = t.charCodeAt(i); a[i] = v > 127 ? v - 256 : v; n += a[i] ** 2; } n = Math.sqrt(n); return a.map(v => v / n); };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const sim = (a, b) => Math.max(...a.vec.flatMap(x => b.vec.map(y => dot(x, y))));
const pics = {};                                      // 照片拼在 photos-0.jpg 等大圖裡，位置記在 photos.json
const src = n => pics[n] || (/[:/]/.test(n) ? n : "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7");
let ref = {};                                         // 不相干的狗 200 隻、貓 84 隻，用來看一隻是不是「跟誰都像」
const strict = x => x.pen ??= Math.max(0, .5 * (ref[x.sp].vec.map(v => dot(v, x.vec[0])).sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0) / 5 - ref[x.sp].mean));  // 只會變嚴，不會變鬆
const by = id => all.find(x => x.id === id);
const news = () => all.filter(x => x.kind === "new" || S.again?.[x.id]);   // 今天新進的，加上因為有新通報而要再看的在所動物
const rank = (x, list) => list.map(r => ({ r, s: sim(x, r) })).sort((a, b) => b.s - a.s);
const MORE = 30, many = n => n > MORE ? 10 : 5;       // 候選超過 30 份，列 10 份才夠（見「準不準」）

/* 資料對不對得上：只標示，不改 AI 的排序，也不自動剔除。y 符合、n 不合、q 注意、? 有一邊沒填 */
const TOWN = { 小港: [22.548, 120.353], 鹽埕: [22.624, 120.284], 新興: [22.63, 120.307], 前金: [22.627, 120.294], 前鎮: [22.592, 120.312], 楠梓: [22.721, 120.3], 鳳山: [22.614, 120.355], 大寮: [22.593, 120.411], 大樹: [22.711, 120.425], 大社: [22.74, 120.371], 仁武: [22.701, 120.36], 鳥松: [22.663, 120.373], 岡山: [22.805, 120.298], 橋頭: [22.753, 120.301], 燕巢: [22.788, 120.371], 田寮: [22.864, 120.396], 阿蓮: [22.87, 120.321], 路竹: [22.857, 120.266], 湖內: [22.893, 120.226], 旗山: [22.865, 120.475], 美濃: [22.9, 120.563], 六龜: [23.009, 120.658], 甲仙: [23.117, 120.623], 杉林: [22.997, 120.562], 內門: [22.957, 120.472], 茂林: [22.92, 120.752], 桃源: [23.225, 120.852], 那瑪夏: [23.263, 120.721], 林園: [22.505, 120.398], 茄萣: [22.882, 120.198], 永安: [22.822, 120.226], 彌陀: [22.779, 120.239], 梓官: [22.748, 120.259], 苓雅: [22.623, 120.32], 三民: [22.65, 120.318], 旗津: [22.583, 120.289], 鼓山: [22.648, 120.274], 左營: [22.685, 120.292] };  // 高雄 38 區的中心點，由內政部的鄉鎮市區界線算出
const FAR = 10, OLD = 5, HALF = 180;                  // 這三個門檻是我們自己訂的：10 公里、差 5 歲、走失超過 180 天先不比
const town = p => { const n = Object.keys(TOWN), t = String(p); return n.find(k => t.includes(k + "區")) || n.find(k => t.includes(k)); };
const km = (a, b) => Math.hypot((TOWN[a][0] - TOWN[b][0]) * 111, (TOWN[a][1] - TOWN[b][1]) * 102.7);
const BASE = Date.UTC(2026, 11, 30), now = new Date(), GAP = Math.max(0, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - BASE) / 864e5));   // 示範資料是 2026/12/30 的，整批往後移，「今天」就一直是今天
const iso = t => new Date(t).toISOString().slice(0, 10), TODAY = iso(BASE + GAP * 864e5), md = w => w.slice(5).replace("-", "/");
const slide = x => { x.when = iso(Date.parse("2026-" + x.date.replace("/", "-")) + GAP * 864e5); x.date = md(x.when); if (/^\d\d-\d\d-/.test(x.name)) x.name = x.when.slice(5) + x.name.slice(5); return x; };
const day = x => Date.parse(x.when) / 864e5;
const years = a => a == null ? "不清楚" : a < 1 ? "未滿 1 歲" : `${a} 歲`;
function facts(x, r) {                                // x＝進所的，r＝通報走失的
  const o = [], add = (part, mark, text, short) => o.push({ part, mark, text, short });
  const sure = v => v === "公" || v === "母";
  !sure(x.sex) || !sure(r.sex) ? add("性別", "?") : x.sex === r.sex ? add("性別", "y", `都是${x.sex}的`) : add("性別", "n", `通報是${r.sex}的，進所的是${x.sex}的`, "性別不同");
  const a = r.fix, b = x.fix;
  if (!["已結紮", "沒結紮"].includes(a) || !["已結紮", "沒結紮"].includes(b)) add("結紮", "?");
  else if (a === b) add("結紮", "y", `都${a}`);
  else if (a === "已結紮") add("結紮", "n", `通報寫已結紮，進所的沒結紮。${x.sex === "母" ? "母的不容易看出來，請再檢查一次" : "請再檢查一次"}`, "結紮不符");
  else add("結紮", "q", "通報寫沒結紮，進所的已結紮。可能是走失後才結紮的");
  if (x.age == null || r.age == null) add("年齡", "?");
  else { const t = `通報 ${years(r.age)}，進所估 ${years(x.age)}`, lo = Math.min(x.age, r.age), gap = Math.abs(x.age - r.age); lo < 1 && gap >= 2 ? add("年齡", "n", `${t}，一隻是幼年、一隻是成年`, "年齡差太多") : gap >= OLD ? add("年齡", "q", `${t}，差得有點多`) : add("年齡", "y", t); }
  const n = Math.round(day(x) - day(r)), when = `${r.date} 走失，`;
  n < 0 ? add("日期", "n", `${when}但這隻 ${x.date} 就進所了`, "進所比走失早") : add("日期", "y", when + (n ? `${n} 天後進所` : "當天進所"));
  const p = town(x.place), q = town(r.place);
  if (!p || !q) add("距離", "?");
  else if (p === q) add("距離", "y", `都在${p}區`);
  else { const k = km(p, q); add("距離", k >= FAR ? "q" : "y", `${q}到${p}，直線約 ${Math.round(k)} 公里${k >= FAR ? "，有點遠" : ""}`); }
  return o;
}
const sameSex = (x, r) => x.sex === r.sex || ![x.sex, r.sex].every(v => v === "公" || v === "母");  // 性別不確定就都比
const fresh = (x, r) => day(x) - day(r) <= HALF;
const missing = (x, r) => (r.feat || []).filter((_, i) => S.seen[x.id + r.id]?.[i] === "n").map(t => ({ part: "特徵", mark: "n", text: `飼主說「${t}」，但照片上沒有`, short: "特徵對不上" }));
const clash = (x, r) => [...facts(x, r).filter(f => f.mark === "n"), ...missing(x, r)];
function match(x, P) {                                // 排名，加上像不像、資料有沒有矛盾
  const pen = strict(x);
  return rank(x, P).slice(0, many(P.length)).map(({ r, s }) => { const [w, k] = level(s - pen, x.up || r.up, x.sp, P.length); return { r, w, k, bad: clash(x, r) }; });
}

/* 模型 */
let worker, seq = 0; const wait = {};
function engine(say) {
  if (!worker) {
    worker = new Worker("engine.js");
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") return worker.say(`正在載入 AI，第一次要等一下（共約 59 MB，只要載一次）`, data.ratio);
      if (data.type === "ready") return;
      const w = wait[data.id]; if (!w) return; delete wait[data.id];
      data.type === "done" ? w[0](data) : w[1](new Error(data.message));
    };
    worker.onerror = e => { for (const k in wait) { wait[k][1](new Error(e.message || "AI 沒辦法啟動")); delete wait[k]; } worker = null; };
  }
  worker.say = say;
}
const run = (blob, say, opt = {}) => new Promise((ok, no) => { engine(say); const id = ++seq; wait[id] = [ok, no]; worker.postMessage({ type: "run", id, blob, ...opt }); });
const jpg = c => new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error("這張照片讀不出來")), "image/jpeg", .9));
async function spin(blob, deg) {                      // 把照片順時針轉 deg 度
  const b = await createImageBitmap(blob), q = deg % 180 !== 0, c = document.createElement("canvas"), x = c.getContext("2d"); c.width = q ? b.height : b.width; c.height = q ? b.width : b.height;
  x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(b, -b.width / 2, -b.height / 2); return jpg(c);
}
async function clip(blob, [x0, y0, x1, y1]) {         // 從海報或拼貼裡切出一隻
  const b = await createImageBitmap(blob), c = document.createElement("canvas"), w = (x1 - x0) * b.width, h = (y1 - y0) * b.height, k = Math.min(1, 260 / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext("2d").drawImage(b, x0 * b.width, y0 * b.height, w, h, 0, 0, c.width, c.height); return URL.createObjectURL(await jpg(c));
}
async function shrink(file) {                         // 縮到 1000px，並套用手機照片的方向
  const b = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1000 / Math.max(b.width, b.height));
  const c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
  return jpg(c);
}

/* 每一隻現在該怎麼處理 */
const ST = { sent: "已聯絡，等飼主回覆", home: "飼主確認，回家了", none: "看過了，都不是" };
const reports = x => all.filter(r => r.kind === "report" && r.sp === x.sp && (!$("recent").checked || fresh(x, r)));
const pool = x => reports(x).filter(r => !$("same-sex").checked || sameSex(x, r));
function others(x) {                                  // 性別可能登記錯：性別不同、但看起來像的，另外列出來，不直接拿掉
  const P = reports(x).filter(r => !sameSex(x, r)); return P.length ? match(x, P).filter(t => t.k !== "c").slice(0, 3) : [];
}
const GROUP = { again: "有新的走失通報，再看一次", call: "可能有人在找", look: "要再仔細看", shoot: "先重拍照片", low: "AI 沒把握，也看一下", done: "處理好了" };
const faults = x => (x.check || []).filter(c => !c.ok);
const settled = x => ["sent", "home", "none"].includes(S.done[x.id]?.st);
function recheck(r) {                                 // 有新通報：跟今天新進的、已經在所裡的都比一次，像的重新打開。按過「都不是」的也會
  S.again = {}; for (const x of all) {
    if (!["new", "stay"].includes(x.kind) || x.sp !== r.sp || !x.vec.length || x.busy || ["sent", "home"].includes(S.done[x.id]?.st)) continue;
    const same = sameSex(x, r), t = match(x, reports(x).filter(o => o === r || sameSex(x, o))), i = t.findIndex(o => o.r === r);
    if (i < 0 || (t[i].k === "c" && (i || !same || x.kind === "stay"))) continue;
    delete S.done[x.id]; S.again[x.id] = r.id;
  } return Object.keys(S.again).length;
}
function sortOut(x) {                                 // 這隻該排在哪一組
  const a = !settled(x) && by(S.again?.[x.id]); if (a && !S.no[x.id + a.id]) return ["again", `新通報「${a.name}」可能是牠`];
  if (settled(x)) return ["done", ST[S.done[x.id].st]];
  if (x.busy) return ["look", "AI 正在看照片"]; if (x.fail) return ["shoot", "這張照片沒辦法比對"];
  if (!x.skip && (x.first || faults(x).length)) return ["shoot", x.first ? x.first.why : faults(x)[0].text];
  const top = match(x, reports(x).filter(r => sameSex(x, r))), seen = t => S.no[x.id + t.r.id], like = top.filter(t => t.k !== "c" && !seen(t)), ok = like.find(t => t.k === "a" && !t.bad.length);
  if (ok) return ["call", `很像「${ok.r.name}」`];
  if (like.length) return ["look", like[0].bad.length ? `像「${like[0].r.name}」，但${like[0].bad[0].short}` : `有點像「${like[0].r.name}」`];
  const cross = others(x).find(t => !seen(t)), near = top.find(t => !seen(t));
  return cross ? ["look", `${cross.w}「${cross.r.name}」，但性別不同`] : ["low", near ? `最接近「${near.r.name}」` : "前幾份都看過了"];
}
const NEED = ["again", "call", "look", "shoot", "low"];
const nextOne = () => news().filter(x => x.id !== cur && !x.up).map(x => [NEED.indexOf(sortOut(x)[0]), x]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0]?.[1];

/* 名單 */
function drawList() {
  const g = {}; for (const x of news()) { const [k, t] = sortOut(x); (g[k] ||= []).push([x, t]); }
  $("groups").innerHTML = Object.entries(GROUP).filter(([k]) => g[k]).map(([k, h]) => `<div class="${k}"><h3>${h}，${g[k].length} 隻</h3>${g[k].map(([x, t]) => `<a class="item" href="#shelter/${esc(x.id)}"><img src="${esc(src(x.img[0]))}" alt=""><span><b>${esc(t)}</b><small>${esc(x.name)}　${x.sp}，${x.sex === "不確定" ? "性別不確定" : esc(x.sex)}</small></span><i class="chev"></i></a>`).join("")}</div>`).join("");
  const N = news(), c = k => N.filter(x => S.done[x.id]?.st === k).length;
  $("tally").textContent = `這些都是示範。已聯絡 ${c("sent") + c("home")} 隻，回家 ${c("home")} 隻，看過都不是 ${c("none")} 隻。`;
  $("log").innerHTML = N.map(x => { const d = S.done[x.id], r = d && by(d.report); return `<tr><td>${esc(x.name)}</td><td>${x.sp}</td><td>${esc(x.chip || "沒有紀錄")}</td><td>${r ? esc(r.name) : "無"}</td><td>${esc(ST[d?.st] || "還沒處理")}</td></tr>`; }).join("");
}

/* 第 1 步：挑最像的 */
const sel = (id, name, list, v) => `<label>${name}<select id="${id}">${list.map(o => `<option${o === v ? " selected" : ""}>${o}</option>`).join("")}</select></label>`;
const pic = x => x.img[0] ? `<img src="${esc(src(x.img[0]))}" alt="新進的${x.sp} ${esc(x.name)}">` : `<img src="${src("")}" alt="">`;
function drawOne() {
  const x = by(cur), no = faults(x), d = S.done[cur], sp = x.sp, stop = !x.skip && (x.first || no.length);
  $("me").innerHTML = `${pic(x)}<div class="txt"><b>${esc(x.name)}</b>${x.up ? `<div class="sel">${sel("up-sex", "性別", ["不確定", "母", "公"], x.sex)}${sel("up-fix", "結紮", ["不確定", "已結紮", "沒結紮"], x.fix)}</div>` : `<span>${sp}，${esc(x.sex)}，${esc(x.fix)}，約 ${years(x.age)}</span><span>${esc(x.date)} 在${esc(x.place)}撿到</span><span class="soft">${x.kind === "stay" ? `已經在所裡 ${day({ when: TODAY }) - day(x)} 天` : esc(x.chip)}</span>`}</div>
    ${x.up && !x.busy && !x.fail ? `<details class="full fix"${x.odd ? " open" : ""}><summary>照片有問題？</summary><div>${stop ? "" : `<button class="link" data-shot="again">重拍一張</button>`}<button class="link" data-shot="turn">照片轉 90 度</button><button class="link" data-shot="kind">不是${sp}，改成${sp === "狗" ? "貓" : "狗"}</button></div></details>` : ""}`;
  const V = (h, p = "") => { $("verdict").textContent = h; $("why").textContent = p; };
  $("result").innerHTML = ""; $("picks-box").hidden = !!x.busy || !!x.fail || !!stop || settled(x); $("one-steps").hidden = $("picks-box").hidden;
  if (x.fail) { V("這張照片沒辦法比對", x.fail); $("result").innerHTML = `<div class="row2" style="margin-top:16px"><button class="go" data-shot="again">換一張照片</button><a class="btn" href="#shelter">回名單</a></div>`; return; }
  if (x.busy) { V("AI 正在看照片"); $("result").innerHTML = `<div class="busy" role="status"><p id="busy-p">${esc(x.say || "正在準備")}</p><progress id="busy-bar" max="1"${x.ratio == null ? "" : ` value="${x.ratio}"`}></progress></div>`; return; }
  if (settled(x)) {
    const r = by(d.report), n = nextOne(); V(d.st === "none" ? "記下來了，這幾份都不是牠" : d.st === "sent" ? `已經聯絡「${r.name}」的飼主` : `「${r.name}」的飼主確認是牠`, d.st === "none" ? "有新的走失通報，會自動拿來再比一次。" : d.st === "sent" ? "等對方回覆，再回來記結果。" : "可以回家了，空出一個籠位。");
    $("result").innerHTML = `<div class="row2" style="margin-top:18px">${n ? `<a class="btn go" href="#shelter/${esc(n.id)}">看下一隻</a>` : ""}<a class="btn" href="#shelter">回名單</a></div>${d.st === "sent" ? `<h3 style="margin-top:28px">飼主回覆了嗎？</h3><div class="row2" style="margin-top:8px"><button data-do="home">說是牠</button><button data-do="wrong">說不是</button></div>` : ""}<button class="link" data-do="undo" style="margin-top:10px">按錯了，復原</button>`; return;
  }
  if (stop) {
    V(x.first ? "請先重拍這張" : "這張可能要重拍", x.first ? `${x.first.why}，AI 容易認錯。` : `${no.map(c => c.text).join("；")}。`);
    $("result").innerHTML = `<div class="row2" style="margin-top:16px"><button class="go" data-shot="${x.first ? "demo" : "again"}">${x.first ? "換成重拍的照片" : "重拍一張"}</button><button data-shot="skip">先用這張比</button></div>${x.first ? `<p class="soft sm" style="margin-top:12px">示範用：這張是故意調暗、加上籠條的，提示也是預先寫好的。AI 會檢查太暗、太小、找不到動物，還不會認籠條。</p>` : ""}`; return;
  }
  const P = pool(x), top = match(x, P), like = top.filter(t => t.k !== "c" && !S.no[cur + t.r.id]), cross = $("same-sex").checked ? others(x) : [], again1 = [...top, ...cross].find(t => t.r.id === S.again?.[cur] && !S.no[cur + t.r.id]), lead = again1 || like.find(t => t.k === "a" && !t.bad.length) || like[0], n = top.length + cross.length, word = t => t.k === "a" ? "很像" : "有點像";
  if (again1) V(`新通報「${again1.r.name}」${again1.k === "c" ? "最接近，但 AI 沒把握" : again1.w + (again1.bad.length ? "，但資料有矛盾" : "")}`, again1.bad.length ? `${again1.bad.map(f => f.text).join("；")}。資料也可能填錯，核對後再決定。` : "剛登記的走失通報，先核對這一份。");
  else if (lead) { const alt = lead.bad.length && like.find(t => !t.bad.length); V(`「${lead.r.name}」${word(lead)}${lead.bad.length ? "，但資料有矛盾" : ""}`, lead.bad.length ? `${lead.bad.map(f => f.text).join("；")}。${alt ? `也看看「${alt.r.name}」，${alt.w}，資料沒有矛盾。` : "資料也可能填錯，核對後再決定。"}` : x.first || no.length ? "照片不太清楚，結果只能參考。" : lead.k === "a" ? "先核對這一份。" : "AI 沒有很確定，請仔細核對。"); }
  else if (cross.length) V(`「${cross[0].r.name}」${word(cross[0])}，但性別不同`, "性別可能登記錯了，列在最下面。");
  else V("沒有特別像的", `AI 沒把握，不代表沒有。這 ${n} 份也看一下，都不像再按「都不是」。`);
  if (x.odd) $("why").textContent += x.odd;
  const card = t => { const { r, w, k, bad } = t, out = S.no[cur + r.id]; return `<a class="poster${t === lead ? " lead" : ""}${out ? " no" : ""}" href="#shelter/${esc(cur)}/${esc(r.id)}"><span class="top" aria-hidden="true">尋${sp}</span><img src="${esc(src(r.img[0]))}" alt="走失的 ${esc(r.name)}"><span class="t"><span class="hd"><b>${esc(r.name)}</b><span class="lv ${k}">${out ? "看過，不是" : w}</span></span>${esc(r.sex)}，${esc(r.date)} 走失<br>${esc(r.place)}${bad.length && k !== "c" ? `<span class="bad">${bad.map(f => f.short).join("、")}</span>` : ""}</span><span class="cta"><em>${t === lead ? "核對這一份" : "核對"}</em><i class="chev"></i></span></a>`; };
  $("picks").innerHTML = [...(lead ? [lead] : []), ...top.filter(t => t !== lead)].map(card).join("") + (cross.some(t => t !== lead) ? `<h3 class="full">性別不同，但也像</h3>${cross.filter(t => t !== lead).map(card).join("")}` : "");
  $("none").textContent = `這 ${n} 份都不是`; $("none").className = lead || cross.length ? "" : "go";
  const late = $("recent").checked ? all.filter(r => r.kind === "report" && r.sp === sp && !fresh(x, r) && (!$("same-sex").checked || sameSex(x, r))).length : 0;
  $("count").textContent = `比了 ${P.length} 份走失通報，列出最像的 ${n} 份${P.length > MORE ? `（超過 ${MORE} 份就列 10 份，比較不會漏掉）` : ""}。${late ? `另外 ${late} 份走失超過半年，先沒有比。` : ""}${strict(x) >= .02 ? `這隻的長相很常見，AI 用了比較嚴的標準。` : ""}`;
}

/* 第 2 步：核對 */
let shot = 0;
function drawCheck() {
  const x = by(cur), r = by(pick), F = r.feat || [], mk = S.seen[cur + pick] || {}, off = missing(x, r).length;
  $("check-back").href = `#shelter/${cur}`; $("cmp-h").textContent = `牠是不是「${r.name}」？`; shot = Math.min(shot, r.img.length - 1);
  $("duo").innerHTML = `<figure><figcaption>${x.kind === "stay" ? "所裡這隻" : "新進的這隻"}</figcaption>${pic(x)}</figure><figure><figcaption>飼主的「${esc(r.name)}」</figcaption><img src="${esc(src(r.img[shot]))}" alt="${esc(r.name)} 的照片 ${shot + 1}">${r.img.length > 1 ? `<div class="thumbs">${r.img.map((i, n) => `<button data-t="${n}" aria-pressed="${n === shot}" aria-label="看第 ${n + 1} 張"><img src="${esc(src(i))}" alt=""></button>`).join("")}</div>` : ""}</figure>`;
  $("feats").innerHTML = F.map((t, i) => `<li><span>${esc(t)}</span><span class="tri" role="group" aria-label="${esc(t)}">${[["y", "有"], ["n", "沒有"], ["q", "看不清"]].map(([k, w]) => `<button data-f="${i}" data-k="${k}" aria-pressed="${mk[i] === k}">${w}</button>`).join("")}</span></li>`).join("");
  $("feat-p").textContent = !F.length ? "飼主沒有寫，請直接對照上面的照片。" : off ? `有 ${off} 項對不上。` : F.every((_, i) => mk[i] === "y") ? `${F.length} 項都對得上。` : "看著上面的照片，一項一項按。";
  const f = facts(x, r), g = k => f.filter(o => o.mark === k);
  $("facts").innerHTML = [["n", "不合", g("n").map(o => o.text).join("；")], ["q", "注意", g("q").map(o => o.text).join("；")], ["y", "符合", g("y").map(o => o.text).join("；")], ["q", "沒填", g("?").map(o => o.part === "距離" ? "地點" : o.part).join("、")]].filter(l => l[2]).map(([c, h, t]) => `<li><b class="${c}">${h}</b><span>${esc(t)}</span></li>`).join("");
  const rows = x.first ? [] : live[cur + pick] || notes.filter(n => n.new === cur && n.report === pick), mine = !!live[cur + pick];
  $("rows").innerHTML = rows.map(n => `<li><b class="${MARK[n.mark] ? n.mark : "q"}">${MARK[n.mark] || "難說"}</b><span>${esc(n.part)}：${esc(n.text)}</span></li>`).join("");
  $("note-src").textContent = rows.length ? (mine ? "Claude 剛剛看圖寫的，可能看錯，請以照片為準。" : "Claude 預先看圖寫的，可能看錯，請以照片為準。") : "可以請 Claude 看這兩邊的照片，寫出哪裡像、哪裡不像。";
  $("ask").hidden = !!rows.length || !canSee || !!x.first; $("ask-msg").textContent = ""; $("notes-box").hidden = !rows.length && $("ask").hidden;
  const odd = clash(x, r).length; $("yes").textContent = odd ? "還是覺得像" : "可能是牠"; $("yes").className = odd ? "" : "go";
}

/* 第 3 步：聯絡 */
const tall = () => { const t = $("msg"); t.style.height = "auto"; t.style.height = t.scrollHeight + 4 + "px"; };
function drawContact() {
  const x = by(cur), r = by(pick); $("contact-back").href = `#shelter/${cur}/${pick}`; $("msg-h").textContent = `聯絡「${r.name}」的飼主`; $("copy-msg").textContent = "";
  $("msg").value = S.msg?.[cur + pick] ?? `您好，這裡是示範收容所。\n\n我們在 ${x.date} 收容了一隻${x.sp}，${x.place === "未填" ? "" : `在${x.place}被發現，`}外觀和您通報走失的「${r.name}」相似，想請您確認。\n\n目前還不能確定是牠。方便的話，請帶牠以前的照片或晶片資料到收容所看看，或先回覆這則訊息，我們傳更多照片給您。\n\n收容編號：${x.name}`;
  tall();
  $("secret").open = false; $("secret").innerHTML = `<summary>飼主來領的時候，怎麼確認是真的</summary>${r.secret ? `<p>請對方說出只有飼主知道的特徵，說完再對答案：${esc(r.secret)}</p>` : `<p>這份通報沒有留不公開的特徵。請對方拿出以前的照片、看診紀錄或晶片資料。</p>`}`;
}

/* 上傳新進的貓狗：先跳到那一頁，再開始算 */
const other = (k, want) => k && k !== want ? `AI 覺得牠比較像${k}，也可能是 AI 看錯。` : "";
const inspect = o => [                               // 只抓得到明顯的問題，所以旁邊一直留著「重拍」
  { ok: o.found, text: "沒有找到貓或狗" }, { ok: !o.found || o.p >= .5, text: "看不太清楚是不是貓狗" },
  { ok: !o.found || o.area >= .12, text: "拍得太小，靠近一點" }, { ok: !o.dark, text: "照片太暗" }];
async function addNew(file, old) {                    // old＝重拍時要換掉照片的那一隻
  const x = old || { id: "u" + Date.now(), kind: "new", sp: want, up: true, name: "上傳-" + (news().filter(n => n.up).length + 1), sex: "不確定", fix: "不確定", age: null, when: TODAY, date: md(TODAY), place: "未填", chip: "未掃描", img: [], vec: [] };
  Object.assign(x, { busy: true, fail: "", say: "正在讀照片", ratio: null }); if (!old) all.push(x);
  const show = () => cur === x.id && view === "one" && drawOne(), say = (t, r = null) => { x.say = t; x.ratio = r; if (cur !== x.id || !$("busy-p")) return; $("busy-p").textContent = t; r == null ? $("busy-bar").removeAttribute("value") : $("busy-bar").value = r; };
  if (location.hash === "#shelter/" + x.id) show(); else location.hash = "#shelter/" + x.id;
  try {
    let blob = file.ready || await shrink(file); x.img = [URL.createObjectURL(blob)]; x.blob = blob; show();
    say("正在比對"); const o = await run(blob, say, { fixed: !!file.ready }); if (o.turned) { blob = await spin(blob, o.turned); x.img = [URL.createObjectURL(blob)]; x.blob = blob; }
    Object.assign(x, { vec: [o.emb], check: inspect(o), skip: false, pen: undefined, odd: other(o.kind, x.sp) });
    for (const m of [live, S.seen, S.no]) for (const k in m) if (k.startsWith(x.id)) delete m[k]; delete S.done[x.id];
  } catch (e) { x.fail = e.message; if (!x.vec.length) x.vec = []; }
  x.busy = false; show(); if (view === "shelter") drawList();
}
function reshoot(x) { if (!x?.first) return; Object.assign(x, x.good, { pen: undefined }); delete x.first; S.shot[x.id] = 1; delete S.done[x.id]; }

/* Claude 即時看圖 */
async function ask() {
  const x = by(cur), r = by(pick), key = cur + pick, b = $("ask"), m = $("ask-msg");
  b.disabled = true; m.textContent = "Claude 正在看照片";
  try {
    const images = await Promise.all([x.img[0], ...r.img].map(i => fetch(src(i)).then(a => a.blob())));
    const v = await sample.json(`第 1 張是收容所新進的動物，其餘 ${r.img.length} 張是飼主走失通報的同一隻動物。請比較牠們的外觀，協助人判斷是不是同一隻。只寫照片裡看得到的，看不清楚就寫難說，不要下「是同一隻」的結論，也不要猜健康狀況。用台灣的繁體中文。只回傳 JSON 陣列，3 到 5 項，每項是 {"part":"耳朵、臉、嘴鼻、胸口、腳、毛色、體型其中之一","mark":"y 代表像，n 代表不像，q 代表難說","text":"25 字以內的具體說明"}`, { images });
    if (!Array.isArray(v) || !v.length) throw 0;
    live[key] = v.slice(0, 5).map(n => ({ part: String(n.part).slice(0, 6), mark: String(n.mark)[0], text: String(n.text).slice(0, 60) }));
    if (cur + pick === key && view === "check") drawCheck();
  } catch (e) { m.textContent = e?.code === "rate_limited" ? "Claude 目前太忙，等一下再試。" : e?.code === "not_granted" ? "沒有取得使用 Claude 的同意，請直接看照片。" : "這次沒有成功，請直接看照片，或再試一次。"; }
  b.disabled = false;
}

/* 飼主 */
function drawOwn() { $("slots").innerHTML = own.map((o, i) => `<figure><img src="${esc(o.url)}" alt="你放的照片 ${i + 1}"><button class="link" data-turn="${i}">轉 90 度</button></figure>`).join(""); $("own-next").disabled = !own.length; $("pick").textContent = own.length ? "換照片" : "選照片"; }
const swap = (o, blob) => { o.blob = blob; o.url = URL.createObjectURL(blob); o.fixed = true; };
async function takeOwn(files) {
  if (own.demo) { for (const i of ["own-name", "own-age", "own-place", "own-feat", "own-secret"]) $(i).value = ""; for (const i of ["own-sp", "own-sex", "own-fix"]) $(i).selectedIndex = 0; $("own-date").value = TODAY; }   // 剛才用的是示範，換成自己的照片就把示範資料清掉
  own = []; $("own-msg").textContent = "正在讀照片"; try { for (const f of [...files].slice(0, 3)) { const blob = await shrink(f); own.push({ blob, url: URL.createObjectURL(blob) }); } $("own-msg").textContent = files.length > 3 ? "只取前 3 張。" : ""; } catch (e) { $("own-msg").textContent = "有照片讀不出來，請換一張。"; } drawOwn();
}
const words = t => t.split(/[、，,；;。\n]+/).map(w => w.trim()).filter(Boolean).slice(0, 6);
let me = null, busyOwn = false;
async function report() {
  const kind = $("own-sp").value; busyOwn = true; me = null; location.hash = "#owner/3";
  $("own-h").textContent = "AI 正在比對收容所裡的貓狗"; $("own-p").textContent = $("own-later").textContent = ""; $("hits").innerHTML = $("best").innerHTML = ""; $("cuts").hidden = true; $("own-busy").innerHTML = `<div class="busy" role="status"><p></p><progress max="1"></progress></div>`;
  const say = (t, r = null) => { $("own-busy").querySelector("p").textContent = t; const b = $("own-busy").querySelector("progress"); r == null ? b.removeAttribute("value") : b.value = r; };
  try {
    say("正在準備"); const vec = [], miss = [], lay = [], cuts = []; let odd = "";
    for (const [i, o] of own.entries()) {
      const r = await run(o.blob, say, { many: true, fixed: o.fixed }); odd ||= other(r.kind, kind); vec.push(r.emb); if (!r.found) miss.push(i + 1);
      if (r.turned) { swap(o, await spin(o.blob, r.turned)); lay.push(i + 1); }
      for (const m of r.more) cuts.push({ url: await clip(o.blob, m.box), v: m.emb, n: i + 1 });
      say(`看完第 ${i + 1} 張`);
    }
    const w = $("own-date").value || TODAY;
    me = { id: "o" + Date.now(), kind: "report", sp: kind, name: $("own-name").value.trim() || "未命名", sex: $("own-sex").value, fix: $("own-fix").value, age: $("own-age").value === "" ? null : +$("own-age").value, when: w, date: w.slice(5).replace("-", "/"), place: $("own-place").value.trim() || "未填", feat: words($("own-feat").value), secret: $("own-secret").value.trim(), img: own.map(o => o.url), base: vec, cuts, up: !own.demo };
    me.tip = `${lay.length ? `第 ${lay.join("、")} 張是橫的，已經自動轉正。` : ""}${miss.length ? `第 ${miss.join("、")} 張沒找到${kind}，結果可能不準。` : ""}${odd}`;
    all = all.filter(x => x.id !== report.last); for (const k in S.done) if (S.done[k].report === report.last) delete S.done[k]; report.last = me.id; all.push(me); drawOwn(); $("own-busy").innerHTML = ""; showOwn();
  } catch (e) { $("own-busy").innerHTML = ""; $("own-h").textContent = "沒辦法比對"; $("own-p").textContent = e.message; }
  busyOwn = false;
}
function showOwn() {                                  // 飼主看到的結果；拿掉切錯的那一隻會重排
  me.vec = [...me.base, ...me.cuts.map(c => c.v)]; const kind = me.sp;
  const here = all.filter(x => x.sp === kind && (x.kind === "stay" || (x.kind === "new" && !x.up))), near = l => rank(me, l).slice(0, many(l.length)).map(({ r, s }) => { const [w, k] = level(s - strict(r), me.up, kind, l.length); return { r, w, k, bad: clash(r, me) }; });
  const top = near(here.filter(x => sameSex(x, me))), cross = near(here.filter(x => !sameSex(x, me))).filter(t => t.k !== "c").slice(0, 3), { k, bad } = top[0];
  $("own-h").textContent = k === "c" ? cross.length ? "有一隻像的，但性別不同" : "現在收容所裡沒有特別像的" : `收容所裡有一隻${k === "a" ? "很像" : "有點像"}${bad.length ? "，但資料有矛盾" : ""}`;
  $("own-p").textContent = `${k === "c" ? cross.length ? "性別可能登記錯了，列在最下面。" : `AI 沒把握，不代表沒有。下面 ${top.length} 隻也看一下。` : "看看是不是牠，像的話，帶著照片去收容所確認。"}${me.tip}`;
  $("cuts").hidden = !me.cuts.length; $("cuts").innerHTML = me.cuts.length ? `<p>照片裡不只一隻，可能是海報或拼貼，這幾個也拿來比了。不是牠就拿掉：</p><div class="slots">${me.cuts.map((c, i) => `<figure><img src="${esc(c.url)}" alt="第 ${c.n} 張照片裡的另一隻"><button class="link" data-cut="${i}">不是牠，拿掉</button></figure>`).join("")}</div>` : "";
  const info = ({ r, w, k, bad }) => `<b>${esc(r.name)}</b> <span class="lv ${k}">${w}</span><br><span class="sm">${esc(r.sex)}，${esc(r.fix)}，約 ${years(r.age)}<br>${esc(r.date)} 進所<br>${esc(r.place)}</span>${bad.length && k !== "c" ? `<span class="bad sm">${bad.map(f => f.short).join("、")}</span>` : ""}`, img = r => `<img src="${esc(src(r.img[0]))}" alt="收容中的${kind} ${esc(r.name)}">`, lead = k !== "c";
  $("best").innerHTML = lead ? `<div class="best"><div class="duo"><figure><figcaption>你的「${esc(me.name)}」</figcaption><img src="${esc(me.img[0])}" alt="你放的照片"></figure><figure><figcaption>收容所這隻</figcaption>${img(top[0].r)}</figure></div>${info(top[0])}</div>` : "";
  $("hits").innerHTML = `<h3>${lead ? "其他比較接近的" : "最接近的"}</h3>` + top.slice(lead ? 1 : 0).map(t => `<div>${img(t.r)}${info(t)}</div>`).join("") + (cross.length ? `<h3>性別不同，但也像</h3>${cross.map(t => `<div>${img(t.r)}${info(t)}</div>`).join("")}` : "");
  const n = recheck(me); $("own-later").innerHTML = `${n ? `<span class="again">收容所那邊也自動重新比過了，有 ${n} 隻要再看一次。<a class="btn" href="#shelter">看收容所的名單</a></span>` : ""}這是示範，重新整理後通報就會清空。正式上線後，有新的${kind}進收容所，也會自動再比一次。`;
}
function drawOwner(n) {
  if (n === 3 && !me && !busyOwn) n = own.length ? 2 : 1; if (n === 2 && !own.length) n = 1;
  document.querySelectorAll("[data-step]").forEach(d => d.hidden = +d.dataset.step !== n); [...$("own-steps").children].forEach((l, i) => l.className = i + 1 === n ? "on" : i + 1 < n ? "past" : "");
  $("own-back").href = n === 1 ? "#home" : `#owner/${n - 1}`; $("own-back").textContent = n === 1 ? "回首頁" : "回上一步";
}

/* 換頁：網址後面的 # 決定現在是哪一頁，所以手機的上一頁也能用 */
let view = "home", want = "狗", redo = null, loaded = false;
function route() {
  const [v, a, b, c] = location.hash.slice(1).split("/"); view = "home";
  if (v === "shelter") { const x = by(a), r = by(b); view = "shelter"; if (x?.kind === "new" || S.again?.[a]) { if (cur !== x.id) shot = 0; cur = x.id; view = "one"; if (r?.kind === "report" && !x.busy) { if (pick !== r.id) shot = 0; pick = r.id; view = c === "contact" ? "contact" : "check"; } } }
  else if (["owner", "accuracy", "about"].includes(v)) view = v;
  document.querySelectorAll("[data-view]").forEach(s => s.hidden = s.dataset.view !== view);
  $("foot").hidden = view === "home";
  if (loaded) ({ shelter: drawList, one: drawOne, check: drawCheck, contact: drawContact }[view] || (() => { }))(); if (view === "owner") drawOwner(+a || 1);
  if (route.on) { scrollTo(0, 0); [...document.querySelectorAll(`[data-view="${view}"] [tabindex="-1"]`)].find(h => h.offsetParent)?.focus({ preventScroll: true }); } route.on = true;
}
const to = h => { location.hash = h; };
document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const h = a.getAttribute("href"); location.hash === h ? route() : to(h); });
const again = () => { route.on = false; route(); }; let moved = false;   // again＝重畫這一頁，不捲動
addEventListener("hashchange", () => { moved = true; route(); }); route();

document.querySelectorAll("[data-up]").forEach(b => b.onclick = () => { want = b.dataset.up; redo = null; $("new-file").click(); });
$("new-file").onchange = e => { const f = e.target.files[0]; if (f) loaded ? addNew(f, redo) : $("up-msg").textContent = "示範資料還沒載完，等幾秒再放一次。"; e.target.value = ""; };
for (const i of ["same-sex", "recent"]) $(i).onchange = drawOne;
$("me").onchange = e => { const f = { "up-sex": "sex", "up-fix": "fix" }[e.target.id]; if (f) { by(cur)[f] = e.target.value; drawOne(); } };
const act = e => {
  const x = by(cur), k = e.target.closest("[data-shot]")?.dataset.shot, d = e.target.closest("[data-do]")?.dataset.do;
  if (k === "demo") { reshoot(x); drawOne(); } if (k === "skip") { x.skip = true; drawOne(); } if (k === "again") { redo = x; $("new-file").click(); } if (k === "kind") { x.sp = x.sp === "狗" ? "貓" : "狗"; x.odd = ""; x.pen = undefined; delete S.done[x.id]; drawOne(); } if (k === "turn") spin(x.blob, 90).then(b => addNew({ ready: b }, x));
  if (d === "home") { S.done[cur].st = "home"; drawOne(); } if (d === "undo") { delete S.done[cur]; drawOne(); } if (d === "wrong") { S.no[cur + S.done[cur].report] = 1; delete S.done[cur]; drawOne(); } 
};
$("me").onclick = act; $("result").onclick = act;
$("none").onclick = () => { S.done[cur] = { st: "none" }; drawOne(); scrollTo(0, 0); };
$("duo").onclick = e => { const b = e.target.closest("[data-t]"); if (b) { shot = +b.dataset.t; drawCheck(); $("duo").querySelector(`[data-t="${shot}"]`)?.focus({ preventScroll: true }); } };
$("feats").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; const m = S.seen[cur + pick] ||= {}, { f, k } = b.dataset; m[f] === k ? delete m[f] : m[f] = k; drawCheck(); $("feats").querySelector(`[data-f="${f}"][data-k="${k}"]`)?.focus({ preventScroll: true }); };
$("no").onclick = () => { S.no[cur + pick] = 1; to(`shelter/${cur}`); };
$("yes").onclick = () => {
  const F = by(pick).feat || [], mk = S.seen[cur + pick] || {}, left = F.filter((_, i) => !mk[i]).length;   // 特徵沒看完，不能進到聯絡
  if (left) { $("feat-p").innerHTML = `<b class="n">還有 ${left} 項沒按。看完再決定，看不清楚就按「看不清」。</b>`; $("feat-p").scrollIntoView({ block: "center" }); return; }
  delete S.no[cur + pick]; to(`shelter/${cur}/${pick}/contact`);
};
$("ask").onclick = ask;
$("msg").oninput = e => { (S.msg ||= {})[cur + pick] = e.target.value; tall(); };
$("sent").onclick = () => { S.done[cur] = { st: "sent", report: pick }; to(`shelter/${cur}`); };
$("copy").onclick = () => navigator.clipboard.writeText($("msg").value).then(() => $("copy-msg").textContent = "已複製。", () => { $("msg").select(); $("copy-msg").textContent = "請長按文字，再按複製。"; });
$("pick").onclick = () => $("own-file").click();
$("own-file").onchange = e => { if (e.target.files.length) takeOwn(e.target.files); e.target.value = ""; };
$("slots").onclick = e => { const b = e.target.closest("[data-turn]"); if (b) { const o = own[b.dataset.turn]; spin(o.blob, 90).then(x => { swap(o, x); drawOwn(); }); } };
$("cuts").onclick = e => { const b = e.target.closest("[data-cut]"); if (b) { me.cuts.splice(+b.dataset.cut, 1); showOwn(); } };
$("own-next").onclick = () => to("owner/2");
$("report").onclick = report;
for (const [btn, id] of [["sample", "o0"], ["sample-cat", "o1"]]) $(btn).onclick = async () => {
  const s = by(id); if (!s) return; own = await Promise.all(s.img.map(async i => { const blob = await (await fetch(src(i))).blob(); return { blob, url: URL.createObjectURL(blob) }; })); own.demo = true;
  const v = { "own-sp": s.sp, "own-name": s.name, "own-sex": s.sex, "own-place": s.place, "own-fix": s.fix, "own-age": s.age, "own-date": s.when, "own-feat": (s.feat || []).join("、"), "own-secret": s.secret || "" }; for (const k in v) $(k).value = v[k];
  drawOwn(); to("owner/2");
};

async function cut(p, i) {                            // 把一張大圖切回單張照片
  const b = await createImageBitmap(await fetch(`photos-${i}.jpg`).then(r => r.blob()));
  await Promise.all(p.filter(x => x.sheet === i).map(x => new Promise(ok => {
    const c = document.createElement("canvas"); c.width = x.w; c.height = x.h; c.getContext("2d").drawImage(b, -x.x, -x.y);
    c.toBlob(o => { pics[x.name] = URL.createObjectURL(o); ok(); }, "image/jpeg", .88);
  })));
}
function drawHome() {                                 // 首頁的圖：用示範的狗 12-30-01 和最像的幾份通報
  const x = by("n0"), top = match(x, reports(x).filter(r => sameSex(x, r))), im = (n, a) => `<img src="${esc(src(n))}" alt="${a}">`; $("hero").src = src(by("o0").img[0]);
  $("how1").innerHTML = im(x.img[0], "新進的狗"); $("how2").innerHTML = top.map(t => im(t.r.img[0], "")).join(""); $("how3").innerHTML = im(x.img[0], "新進的狗") + im(top[0].r.img[2], "飼主給的照片");
}
(async () => {
  try {
    const [d, n, p, f] = await Promise.all(["data.json", "notes.json", "photos.json", "ref.json"].map(u => fetch(u).then(r => r.json())));
    ref = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, { mean: v.mean, vec: v.emb.map(dec) }]));
    $("own-date").value = $("own-date").max = TODAY; all = d.map(x => { const o = slide({ ...x, vec: x.emb.map(dec) }); return x.first ? { ...o, good: { img: x.img, vec: o.vec }, img: [x.first.img], vec: [dec(x.first.emb)] } : o; }); notes = n; loaded = true; again();
    const where = i => p.find(x => x.name === i)?.sheet, home = [...new Set([by("o0").img[0], "n0", ...match(by("n0"), reports(by("n0")).filter(r => sameSex(by("n0"), r))).flatMap(t => t.r.img)].map(where))].filter(i => i != null);
    const FORM = ["own-sp", "own-name", "own-sex", "own-fix", "own-age", "own-date", "own-place", "own-feat", "own-secret"], hot = window.claude?.hot, demo = o => Object.fromEntries(Object.entries(o).filter(([k]) => /^n\d+(r\d+)?$/.test(k)));
    hot?.snapshot?.(() => ({ done: demo(S.done), seen: demo(S.seen), no: demo(S.no), shot: S.shot, at: location.hash, form: Object.fromEntries(FORM.map(i => [i, $(i).value])) }));
    const back = s => { if (!s || !Object.keys(s).length) return; for (const k in s.shot || {}) reshoot(by(k)); for (const k of ["done", "seen", "no"]) if (s[k]) S[k] = { ...s[k], ...S[k] }; if (!moved) { for (const i of FORM) if (s.form?.[i]) $(i).value = s.form[i]; if (s.at && s.at !== location.hash && /^#(shelter|owner|accuracy|about|home)/.test(s.at)) return to(s.at); } again(); };   // 網頁更新時接回剛才的進度；已經自己點過就不跳頁
    await Promise.all(home.map(i => cut(p, i))); drawHome(); again();
    hot?.ready ? hot.ready(back) : back(hot?.data);
    for (let i = 0; i < 12; i++) if (!home.includes(i)) { await cut(p, i); if ([1, 6, 7].includes(i)) again(); }
    again();
  } catch (e) { $("up-msg").textContent = $("verdict").textContent = "示範資料沒有載入，請重新整理。"; }
  try { sample = await window.claude?.use?.("sample"); canSee = !!sample && !!(await sample.limits()).images; if (canSee && view === "check") drawCheck(); } catch { }
})();
}
