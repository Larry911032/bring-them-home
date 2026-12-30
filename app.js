{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LINE = { 狗: [.678, .618], 貓: [.656, .586] }, LINE_UP = { 狗: [.70, .635], 貓: [.77, .70] };  // 由「沒人通報」的模擬定出；上傳的照片拍法不同，用較嚴的一組
const TIGHT = { 狗: [60, .034, .045], 貓: [30, .075, .06] };  // 通報越多越容易撞臉，所以份數超過基準時，標準跟著變嚴
const level = (s, up, sp, n = 0) => { const [n0, a, b] = TIGHT[sp], k = Math.max(0, Math.log((n || 1) / n0)), [l0, l1] = (up ? LINE_UP : LINE)[sp], very = l0 + a * k, some = l1 + b * k; return s >= very ? ["很像", "a"] : s >= some ? ["有點像", "b"] : ["不太像", "c"]; };
const MARK = { y: "像", n: "不像", q: "難說" };
let all = [], notes = [], cur = "n0", sp = "狗", pick = null, live = {}, own = [], sample = null, canSee = false;
let S = { done: {}, shot: {}, seen: {} };             // done[id] = {st:"draft|sent|home|none", report, msg}；shot[id] = 已換成重拍的照片；seen[這隻+通報] = 飼主寫的特徵，照片上看不看得到

const dec = b => { const t = atob(b), a = new Float32Array(t.length); let n = 0; for (let i = 0; i < t.length; i++) { const v = t.charCodeAt(i); a[i] = v > 127 ? v - 256 : v; n += a[i] ** 2; } n = Math.sqrt(n); return a.map(v => v / n); };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const sim = (a, b) => Math.max(...a.vec.flatMap(x => b.vec.map(y => dot(x, y))));
const pics = {};                                      // 照片拼在 photos-0.jpg 等大圖裡，位置記在 photos.json
const src = n => pics[n] || (/[:/]/.test(n) ? n : "data:image/gif;base64,R0lGODlhAQABAAAAACw=");
let ref = {};                                         // 不相干的狗 200 隻、貓 84 隻，用來看一隻是不是「跟誰都像」
const strict = x => x.pen ??= Math.max(0, .5 * (ref[x.sp].vec.map(v => dot(v, x.vec[0])).sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0) / 5 - ref[x.sp].mean));  // 只會變嚴，不會變鬆
const by = id => all.find(x => x.id === id);
const news = () => all.filter(x => x.kind === "new");
const rank = (x, list) => list.map(r => ({ r, s: sim(x, r) })).sort((a, b) => b.s - a.s);
const MORE = 30, many = n => n > MORE ? 10 : 5;       // 候選超過 30 份，列 10 份才夠（見「準不準」）

/* 資料對不對得上：只標示，不改 AI 的排序，也不自動剔除 */
const TOWN = { 小港: [22.548, 120.353], 鹽埕: [22.624, 120.284], 新興: [22.63, 120.307], 前金: [22.627, 120.294], 前鎮: [22.592, 120.312], 楠梓: [22.721, 120.3], 鳳山: [22.614, 120.355], 大寮: [22.593, 120.411], 大樹: [22.711, 120.425], 大社: [22.74, 120.371], 仁武: [22.701, 120.36], 鳥松: [22.663, 120.373], 岡山: [22.805, 120.298], 橋頭: [22.753, 120.301], 燕巢: [22.788, 120.371], 田寮: [22.864, 120.396], 阿蓮: [22.87, 120.321], 路竹: [22.857, 120.266], 湖內: [22.893, 120.226], 旗山: [22.865, 120.475], 美濃: [22.9, 120.563], 六龜: [23.009, 120.658], 甲仙: [23.117, 120.623], 杉林: [22.997, 120.562], 內門: [22.957, 120.472], 茂林: [22.92, 120.752], 桃源: [23.225, 120.852], 那瑪夏: [23.263, 120.721], 林園: [22.505, 120.398], 茄萣: [22.882, 120.198], 永安: [22.822, 120.226], 彌陀: [22.779, 120.239], 梓官: [22.748, 120.259], 苓雅: [22.623, 120.32], 三民: [22.65, 120.318], 旗津: [22.583, 120.289], 鼓山: [22.648, 120.274], 左營: [22.685, 120.292] };  // 高雄 38 區的中心點，由內政部的鄉鎮市區界線算出
const FAR = 10, OLD = 5, HALF = 180;                  // 這三個門檻是我們自己訂的：10 公里、差 5 歲、走失超過 180 天先不比
const town = p => { const n = Object.keys(TOWN), t = String(p); return n.find(k => t.includes(k + "區")) || n.find(k => t.includes(k)); };
const km = (a, b) => Math.hypot((TOWN[a][0] - TOWN[b][0]) * 111, (TOWN[a][1] - TOWN[b][1]) * 102.7);
const day = x => Date.parse(x.when || "2026-" + x.date.replace("/", "-")) / 864e5;
const years = a => a == null ? "不清楚" : a < 1 ? "未滿 1 歲" : `${a} 歲`;
function facts(x, r) {                                // x＝進所的，r＝通報走失的
  const o = [], add = (part, mark, text, short) => o.push({ part, mark, text, short });
  const sure = v => v === "公" || v === "母";
  !sure(x.sex) || !sure(r.sex) ? add("性別", "q", "有一邊不確定，沒辦法比") : x.sex === r.sex ? add("性別", "y", `都是${x.sex}的`) : add("性別", "n", `通報是${r.sex}的，進所的是${x.sex}的`, "性別不同");
  const a = r.fix, b = x.fix;
  if (!["已結紮", "沒結紮"].includes(a) || !["已結紮", "沒結紮"].includes(b)) add("結紮", "q", "有一邊不確定，沒辦法比");
  else if (a === b) add("結紮", "y", `都${a}`);
  else if (a === "已結紮") add("結紮", "n", `通報寫已結紮，進所的沒結紮。${x.sex === "母" ? "母的不容易看出來，請再檢查一次" : "請再檢查一次"}`, "結紮不符");
  else add("結紮", "q", "通報寫沒結紮，進所的已結紮。可能是走失後才結紮的");
  if (x.age == null || r.age == null) add("年齡", "q", "有一邊沒有填，沒辦法比");
  else { const t = `通報 ${years(r.age)}，進所估 ${years(x.age)}`, lo = Math.min(x.age, r.age), gap = Math.abs(x.age - r.age); lo < 1 && gap >= 2 ? add("年齡", "n", `${t}，一隻是幼年、一隻是成年`, "年齡差太多") : gap >= OLD ? add("年齡", "q", `${t}，差得有點多`) : add("年齡", "y", t); }
  const n = Math.round(day(x) - day(r)), when = `${r.date} 走失，`;
  n < 0 ? add("日期", "n", `${when}但這隻 ${x.date} 就進所了`, "進所比走失早") : add("日期", "y", when + (n ? `${n} 天後進所` : "當天進所"));
  const p = town(x.place), q = town(r.place);
  if (!p || !q) add("距離", "q", "有一邊的地點沒有填，或不在示範的地區裡，算不出距離");
  else if (p === q) add("距離", "y", `都在${p}區`);
  else { const k = km(p, q); add("距離", k >= FAR ? "q" : "y", `${q}到${p}，直線約 ${Math.round(k)} 公里${k >= FAR ? "，有點遠" : ""}`); }
  return o;
}
const sameSex = (x, r) => x.sex === r.sex || ![x.sex, r.sex].every(v => v === "公" || v === "母");  // 性別不確定就都比
const fresh = (x, r) => day(x) - day(r) <= HALF;
const reports = x => all.filter(r => r.kind === "report" && r.sp === x.sp && (!$("recent").checked || fresh(x, r)));
const missing = (x, r) => (r.feat || []).filter((_, i) => S.seen[x.id + r.id]?.[i] === "n").map(t => ({ part: "特徵", mark: "n", text: `飼主說「${t}」，但照片上沒有`, short: "特徵對不上" }));
const clash = (x, r) => [...facts(x, r).filter(f => f.mark === "n"), ...missing(x, r)];
function match(x, P) {                                // 排名，加上像不像、資料有沒有矛盾
  const pen = strict(x);
  return rank(x, P).slice(0, many(P.length)).map(({ r, s }) => { const [w, k] = level(s - pen, x.up, x.sp, P.length); return { r, w, k, bad: clash(x, r) }; });
}

/* 模型 */
let worker, seq = 0; const wait = {};
function engine(status) {
  if (!worker) {
    worker = new Worker("engine.js");
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") return worker.say(`正在載入 AI 模型 ${Math.round(data.ratio * 100)}%（共約 15 MB，只要載一次）`);
      if (data.type === "ready") return;
      const w = wait[data.id]; if (!w) return worker.say("AI 模型載入失敗：" + (data.message || "")); delete wait[data.id];
      data.type === "done" ? w[0](data) : w[1](new Error(data.message));
    };
    worker.onerror = e => { for (const k in wait) { wait[k][1](new Error(e.message || "模型無法啟動")); delete wait[k]; } worker = null; };
  }
  worker.say = t => status.textContent = t;
}
const run = (blob, status, opt = {}) => new Promise((ok, no) => { engine(status); const id = ++seq; wait[id] = [ok, no]; worker.postMessage({ type: "run", id, blob, ...opt }); });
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

/* 收容所 */
const ST = { draft: "訊息還沒送", sent: "已聯絡，等飼主確認", home: "飼主確認，回家了", none: "目前沒有符合" };
function other1(x) {                                  // 性別可能登記錯：同性別都不像時，另一個性別有沒有很像的
  const P = reports(x).filter(r => !sameSex(x, r)); if (!P.length) return null;
  const t = match(x, P)[0]; return t.k === "a" ? t.r : null;
}
const GROUP = { shoot: ["先重拍", "照片看不清楚"], call: ["先看這些", "長得很像，資料沒有矛盾"], look: ["要仔細看", "有點像，或資料有矛盾"], low: ["有空再看", "沒有夠像的通報"], done: ["處理好了", ""] };
const poor = x => x.first || x.unclear || (x.check || []).some(c => !c.ok);
function sortOut(x) {                                 // 這隻該排在哪一組
  const d = S.done[x.id]; if (d && d.st !== "draft") return ["done", ST[d.st]];
  if (poor(x)) return ["shoot", x.first ? x.first.why : "看過再決定要不要重拍"];
  const m = match(x, reports(x).filter(r => sameSex(x, r))), like = m.filter(t => t.k !== "c"), ok = like.find(t => t.k === "a" && !t.bad.length), note = d ? "，訊息還沒送" : "";
  if (ok) return ["call", `很像「${ok.r.name}」${note}`];
  if (like.length) return ["look", (like[0].bad.length ? `像「${like[0].r.name}」，但${like[0].bad[0].short}` : `有點像「${like[0].r.name}」`) + note];
  const cross = other1(x);
  return cross ? ["look", `很像「${cross.name}」，但性別不同${note}`] : ["low", (d ? "訊息還沒送" : "沒有夠像的")];
}
function drawStrip() {
  const g = Object.fromEntries(Object.keys(GROUP).map(k => [k, []])); for (const x of news()) { const [k, t] = sortOut(x); g[k].push([x, t]); }
  $("strip").innerHTML = Object.entries(GROUP).filter(([k]) => g[k].length).map(([k, [h, t]]) => `<div class="grp ${k}"><h3>${h}<span>${g[k].length} 隻</span></h3><p>${t || "已經有結果"}</p>${g[k].map(([x, t]) => `<button data-n="${esc(x.id)}" aria-pressed="${x.id === cur}"><img src="${esc(src(x.img[0]))}" alt=""><span><b>${esc(x.name)}</b> ${x.sp}，${esc(x.sex)}<br>${esc(t)}</span></button>`).join("")}</div>`).join("");
  const N = news(), v = N.map(x => S.done[x.id]?.st), c = k => v.filter(t => t === k).length, nochip = N.filter(x => /沒掃到/.test(x.chip)).length, dead = N.filter(x => /空號|打不通|聯絡不上/.test(x.chip)).length;
  $("tally").textContent = `今天進所 ${N.length} 隻：掃不到晶片 ${nochip} 隻，有晶片但找不到飼主 ${dead} 隻。已聯絡 ${c("sent") + c("home")} 隻，飼主確認回家 ${c("home")} 隻，沒有符合 ${c("none")} 隻。`;
  $("log").innerHTML = N.map(x => { const d = S.done[x.id], r = d && by(d.report); return `<tr><td>${esc(x.name)}</td><td>${x.sp}</td><td>${esc(x.date)}</td><td>${esc(x.chip)}</td><td>${r ? esc(r.name) : "無"}</td><td>${d?.st === "home" ? "是走失的，飼主確認" : esc(ST[d?.st] || "還沒處理")}</td></tr>`; }).join("");
}
function pool(x) { return reports(x).filter(r => !$("same-sex").checked || sameSex(x, r)); }
function shotBox(x) {                                 // 照片檢查：電腦先看，最後由人確認
  if (x.first) return `<div class="shot"><b>請先重拍這張</b><p>${esc(x.first.why)}，AI 容易認錯。</p><button class="go" data-shot="demo">換成重拍的照片</button><p class="sm">示範用：這張是把下一張調暗、加上籠條做出來的。</p></div>`;
  if (!x.check) return "";
  const no = x.check.filter(c => !c.ok);
  return `<div class="shot${no.length || x.unclear ? "" : " ok"}"><b>${x.unclear ? "請重拍一張" : no.length ? "這張可能要重拍" : x.clear ? "照片可以用" : "再看一眼照片"}</b>${no.length ? `<p>${no.map(c => esc(c.text)).join("；")}。</p>` : ""}${x.clear || x.unclear ? "" : `<p>臉和身體看得清楚嗎？有沒有被籠子擋住？</p>`}<p class="btns">${x.clear || x.unclear ? "" : `<button data-shot="clear">看得清楚</button>`}<button${no.length || x.unclear ? ` class="go"` : ""} data-shot="again">重拍一張</button><button data-shot="turn">轉 90 度</button></p></div>`;
}
const sel = (id, name, list, v) => `<select id="${id}" aria-label="${name}">${list.map(o => `<option${o === v ? " selected" : ""}>${o}</option>`).join("")}</select>`;
function drawDesk() {
  const x = by(cur), P = pool(x), top = match(x, P), best = top[0], d = S.done[cur], n = top.length; sp = x.sp;
  if (!top.some(t => t.r.id === pick)) pick = d?.report && top.some(t => t.r.id === d.report) ? d.report : best?.r.id;
  $("card").innerHTML = `<div><img src="${esc(src(x.img[0]))}" alt="新進的${sp} ${esc(x.name)}">${shotBox(x)}</div><div><h3 style="margin-top:12px">編號 ${esc(x.name)}</h3><dl><dt>性別</dt><dd>${x.up ? sel("up-sex", "性別", ["不確定", "母", "公"], x.sex) : esc(x.sex)}</dd><dt>結紮</dt><dd>${x.up ? sel("up-fix", "結紮", ["不確定", "已結紮", "沒結紮"], x.fix) : esc(x.fix)}</dd><dt>年齡</dt><dd>${x.age == null ? "未填" : "估 " + years(x.age)}</dd><dt>進所</dt><dd>${esc(x.date)}</dd><dt>撿到地點</dt><dd>${esc(x.place)}</dd><dt>晶片</dt><dd>${esc(x.chip)}</dd></dl><p class="soft sm">${x.up ? "剛剛在你的瀏覽器裡算出來的" : "晶片找不到飼主，所以交給 AI 比對"}</p></div>`;
  const cross = best.k === "c" && $("same-sex").checked && other1(x), k = best.k, bad = best.bad, alt = bad.length && top.find(t => t.k !== "c" && !t.bad.length), like = k === "a" ? "很像" : "有點像";
  $("verdict").textContent = x.first ? "先重拍，再決定要不要聯絡" : cross ? `「${cross.name}」很像，但性別不同` : k === "c" ? "目前沒有夠像的通報" : bad.length ? `「${best.r.name}」長得${like}，但資料有矛盾` : `有一份通報${like}：${best.r.name}`;
  $("why").textContent = x.first ? "下面是用這張照片先排的，只能參考。重拍後會重新比對。" : (strict(x) >= .02 ? `這隻的長相很常見，跟很多${sp}都像，所以 AI 用了更嚴的標準。` : "") + (cross ? `性別可能登記錯。取消勾選「只比同性別的通報」就看得到「${cross.name}」。` : k === "c" ? `先不用急著聯絡飼主。下面 ${n} 份只是相對最像的，給你核對有沒有漏掉。` : bad.length ? `${bad.map(f => f.text).join("；")}。${alt ? `也看看「${alt.r.name}」，長得${alt.w}，資料沒有矛盾。` : "資料也可能填錯，請核對後再決定。"}` : k === "a" ? "還是要看下面的比較。長得像的常常排在前面。" : "分數沒有很高，請仔細看照片再決定。");
  const late = $("recent").checked ? all.filter(r => r.kind === "report" && r.sp === x.sp && !fresh(x, r) && (!$("same-sex").checked || sameSex(x, r))).length : 0;
  $("count").textContent = `比對了 ${P.length} 份走失通報，列出最像的 ${n} 份${P.length > MORE ? `（超過 ${MORE} 份時列 10 份，比較不會漏掉）` : ""}${late ? `。另外 ${late} 份走失超過半年，先沒有比` : ""}`;
  $("posters").innerHTML = top.map(({ r, w, k, bad }) => `<button class="poster" data-r="${esc(r.id)}" aria-pressed="${r.id === pick}"><span class="top">尋${sp}</span><img src="${esc(src(r.img[0]))}" alt="走失的 ${esc(r.name)}"><span class="t"><b>${esc(r.name)}</b>${esc(r.sex)}，${esc(r.date)} 走失<br>${esc(r.place)}<br><span class="lv ${k}">${w}</span>${bad.length ? `<span class="bad">${bad.map(f => f.short).join("、")}</span>` : ""}</span></button>`).join("");
  const r = d && by(d.report);
  $("state").innerHTML = !d || d.st === "draft" ? "" : `<div class="stat"><span>${d.st === "none" ? "已記錄：目前沒有符合的通報。之後有新通報進來，會自動再比一次。" : d.st === "sent" ? `已聯絡「${esc(r.name)}」的飼主，等對方確認。` : `「${esc(r.name)}」的飼主確認是牠，空出一個籠位。`}</span><span>${d.st === "sent" ? `<button data-do="home">飼主確認是牠</button> <button data-do="wrong">飼主說不是</button> ` : ""}<button class="link" data-do="undo">復原</button></span></div>`;
  drawCmp();
}
function drawCmp() {
  const x = by(cur), r = by(pick), d = S.done[cur], rows = x.first ? [] : live[cur + pick] || notes.filter(n => n.new === cur && n.report === pick), isLive = !!live[cur + pick];
  $("cmp-h").textContent = `是不是「${r.name}」？`;
  $("pair").innerHTML = `<figure><figcaption>新進的${sp}</figcaption><img src="${esc(src(x.img[0]))}" alt="新進的${sp}"></figure><figure><figcaption>飼主給的照片</figcaption><div class="three">${r.img.map((i, n) => `<img src="${esc(src(i))}" alt="${esc(r.name)} 的照片 ${n + 1}">`).join("")}</div></figure>`;
  $("facts").innerHTML = facts(x, r).map(f => `<li><span>${f.part}</span><b class="${f.mark}">${{ y: "相符", n: "矛盾", q: "注意" }[f.mark]}</b><span>${esc(f.text)}</span></li>`).join("");
  const F = r.feat || [], mk = S.seen[cur + pick] || {}, off = missing(x, r).length;
  $("feats").innerHTML = F.map((t, i) => `<li><span>${esc(t)}</span><span class="tri" role="group" aria-label="${esc(t)}">${[["y", "有"], ["n", "沒有"], ["q", "看不清楚"]].map(([k, w]) => `<button data-f="${i}" data-k="${k}" aria-pressed="${mk[i] === k}">${w}</button>`).join("")}</span></li>`).join("");
  $("feat-p").textContent = !F.length ? "這份通報沒有寫特徵，請直接看照片。" : off ? `有 ${off} 項對不上，已經標成矛盾。` : F.every((_, i) => mk[i] === "y") ? `${F.length} 項都對得上。` : "看著新進那隻的照片，一項一項勾。勾「沒有」會標成矛盾。";
  $("secret").innerHTML = r.secret ? `<summary>請對方說出只有飼主知道的特徵，說完再按這裡看答案</summary><p>${esc(r.secret)}</p>` : `<summary>這份通報沒有留不公開的特徵，怎麼確認？</summary><p>請對方拿出以前的照片、看診紀錄或晶片資料。</p>`;
  $("rows").innerHTML = rows.map(n => `<li><span>${esc(n.part)}</span><b class="${MARK[n.mark] ? n.mark : "q"}">${MARK[n.mark] || "難說"}</b><span>${esc(n.text)}</span></li>`).join("");
  $("note-src").textContent = rows.length ? (isLive ? "Claude 剛剛看圖寫的，可能看錯，請以照片為準。" : "Claude 預先看圖寫的，可能看錯，請以照片為準。") : x.first ? "這張照片看不清楚，重拍後再逐項比較。" : canSee ? "這一對還沒有比較文字。" : window.claude ? "這一對沒有預先寫好的比較。用 Claude 帳號登入開啟時，可以請 Claude 即時看圖；現在請直接看照片。" : "這一對沒有預先寫好的比較，請直接看照片。";
  $("ask").hidden = !!rows.length || !canSee || !!x.first; $("ask-msg").textContent = "";
  const k = level(sim(x, r) - strict(x), x.up, sp, pool(x).length)[1], odd = clash(x, r).length, go = k === "a" && !odd && !x.first, lock = d && ["sent", "home"].includes(d.st), draft = d?.st === "draft" && d.report === pick;
  $("act").innerHTML = lock ? `<p class="soft">這隻已經處理過了，要改的話請按上面的「復原」。</p>` : `<button${go ? ` class="go"` : ""} data-do="yes">${go ? "很像，準備聯絡" : odd ? "核對過資料，還是準備聯絡" : "我看過覺得像，準備聯絡"}</button><button data-do="next">不是這隻</button><button${k === "c" && !x.first ? ` class="go"` : ""} data-do="none">${$("posters").children.length} 份都不是</button>`;
  $("draft").hidden = !draft; if (draft) $("msg").value = d.msg;
}
const draw = () => { drawStrip(); drawDesk(); };
function doIt(k) {
  const x = by(cur), r = by(pick);
  if (k === "yes") { S.done[cur] = { st: "draft", report: pick, msg: `您好，這裡是示範收容所。\n\n我們在 ${x.date} 收容了一隻${sp}，在${x.place}被發現，外觀和您通報走失的「${r.name}」相似，想請您確認。\n\n目前還不能確定是牠。方便的話，請帶牠以前的照片或晶片資料到收容所看看，或先回覆這則訊息，我們傳更多照片給您。\n\n收容編號：${x.name}` }; }
  if (k === "next") { const o = [...$("posters").children].map(b => b.dataset.r), i = o.indexOf(pick); pick = o[(i + 1) % o.length]; if (S.done[cur]?.st === "draft") delete S.done[cur]; }
  if (k === "none") S.done[cur] = { st: "none" };
  if (k === "home") S.done[cur].st = "home";
  if (k === "undo" || k === "wrong") delete S.done[cur];
  draw(); if (k === "yes") $("msg").focus({ preventScroll: true });
}
const other = (k, want) => k && k !== want ? `AI 覺得這張比較像${k}，也可能是認錯。如果真的是${k}，請改用「${k}」再比一次。` : "";
const inspect = o => [                               // 只抓得到明顯的問題，所以還要人再看一眼
  { ok: o.found, text: "沒有找到貓或狗" }, { ok: !o.found || o.p >= .5, text: "看不太出來是貓還是狗" },
  { ok: !o.found || o.area >= .12, text: "拍得太小，靠近一點" }, { ok: o.lum >= 65, text: "照片偏暗（如果牠本來就是深色，看得清楚就可以）" }];
async function addNew(file, old) {                    // old＝重拍時要換掉照片的那一隻
  const st = $("load-new"), kind = old?.sp || want;
  try {
    st.textContent = "正在讀照片"; let blob = file.ready || await shrink(file); const o = await run(blob, st, { fixed: !!file.ready }), id = "u" + Date.now(); if (o.turned) blob = await spin(blob, o.turned);
    const got = { blob, img: [URL.createObjectURL(blob)], vec: [o.emb], check: inspect(o), clear: false, unclear: false, pen: undefined };
    if (old) { Object.assign(old, got); for (const m of [live, S.seen]) for (const k in m) if (k.startsWith(old.id)) delete m[k]; delete S.done[old.id]; }
    else all.push({ id, kind: "new", sp: kind, up: true, name: "上傳-" + (news().filter(n => n.up).length + 1), sex: "不確定", fix: "不確定", age: null, date: "12/30", place: "未填", chip: "未掃描", ...got });
    cur = old?.id || id; pick = null; draw();
    st.textContent = o.found ? `比對完成，計算花了 ${(o.ms / 1000).toFixed(1)} 秒。${o.turned ? "照片是橫的，已經自動轉正。" : ""}${other(o.kind, kind) || (sortOut(by(cur))[0] === "low" ? `示範的通報都是別人的${kind}，沒有夠像的很正常。` : "結果在下面。")}` : "沒有找到貓或狗，先用整張照片比對，結果可能不準。"; toDesk();
  } catch (e) { st.textContent = "沒辦法比對：" + e.message; }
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
    if (cur + pick === key) drawCmp();
  } catch (e) { m.textContent = e?.code === "rate_limited" ? "Claude 目前太忙，等一下再試。" : e?.code === "not_granted" ? "沒有取得使用 Claude 的同意，請直接看照片。" : "這次沒有成功，請直接看照片，或再試一次。"; }
  b.disabled = false;
}

/* 飼主 */
function drawOwn() { $("slots").innerHTML = own.map((o, i) => `<figure><img src="${esc(o.url)}" alt="通報照片 ${i + 1}"><button class="link" data-turn="${i}">轉 90 度</button></figure>`).join(""); $("report").disabled = !own.length; }
const swap = (o, blob) => { o.blob = blob; o.url = URL.createObjectURL(blob); o.fixed = true; };
async function takeOwn(files) {
  own = []; try { for (const f of [...files].slice(0, 3)) { const blob = await shrink(f); own.push({ blob, url: URL.createObjectURL(blob) }); } $("load-own").textContent = files.length > 3 ? "只取前 3 張。" : ""; } catch (e) { $("load-own").textContent = "有照片讀不出來，請換一張。"; } drawOwn();
}
const words = t => t.split(/[、，,；;。\n]+/).map(w => w.trim()).filter(Boolean).slice(0, 6);
async function report() {
  const st = $("load-own"), kind = $("own-sp").value; $("report").disabled = true;
  try {
    st.textContent = "正在準備"; const vec = [], miss = [], lay = [], cuts = []; let odd = "";
    for (const [i, o] of own.entries()) {
      const r = await run(o.blob, st, { many: true, fixed: o.fixed }); odd ||= other(r.kind, kind); vec.push(r.emb); if (!r.found) miss.push(i + 1);
      if (r.turned) { swap(o, await spin(o.blob, r.turned)); lay.push(i + 1); }
      for (const m of r.more) cuts.push({ url: await clip(o.blob, m.box), v: m.emb, n: i + 1 });
      st.textContent = `算完第 ${i + 1} 張`;
    }
    const me = { id: "o" + Date.now(), kind: "report", sp: kind, name: $("own-name").value.trim() || "未命名", sex: $("own-sex").value, fix: $("own-fix").value, age: $("own-age").value === "" ? null : +$("own-age").value, when: $("own-date").value || "2026-12-30", date: ($("own-date").value || "2026-12-30").slice(5).replace("-", "/"), place: $("own-place").value.trim() || "未填", feat: words($("own-feat").value), secret: $("own-secret").value.trim(), img: own.map(o => o.url), base: vec, cuts, up: !own.demo };
    me.tip = `${lay.length ? `第 ${lay.join("、")} 張是橫的，已經自動轉正。` : ""}${miss.length ? `第 ${miss.join("、")} 張沒找到${kind}，結果可能不準。` : ""}${odd}`;
    all = all.filter(x => x.id !== report.last); report.last = me.id; all.push(me); drawOwn();
    showOwn(me); $("own-out").hidden = false; st.textContent = ""; $("own-out").scrollIntoView({ block: "start" });
  } catch (e) { st.textContent = "沒辦法比對：" + e.message; }
  $("report").disabled = !own.length;
}
function showOwn(me) {                                // 飼主看到的結果；拿掉切錯的那一隻會重排
  me.vec = [...me.base, ...me.cuts.map(c => c.v)]; const kind = me.sp;
  const list = all.filter(x => x.sp === kind && (x.kind === "stay" || (x.kind === "new" && !x.up)) && sameSex(x, me)), top = rank(me, list).slice(0, many(list.length)).map(({ r, s }) => { const [w, k] = level(s - strict(r), me.up, kind, list.length); return { r, w, k, bad: clash(r, me) }; }), { k, bad } = top[0];
  $("own-h").textContent = k === "c" ? "現在收容所裡沒有夠像的" : `收容所裡有一隻${k === "a" ? "很像" : "有點像"}${bad.length ? "，但資料有矛盾" : ""}`;
  $("own-p").textContent = `比對了 ${list.length} 隻同性別的${kind}，列出最像的 ${top.length} 隻。通報已加入名單，之後有新的${kind}進所會自動再比。${me.tip}`;
  $("cuts").hidden = !me.cuts.length; $("cuts").innerHTML = me.cuts.length ? `<p>照片裡不只一隻，可能是海報或拼貼，這幾個也拿來比了。不是牠就拿掉：</p><div class="slots">${me.cuts.map((c, i) => `<figure><img src="${esc(c.url)}" alt="第 ${c.n} 張照片裡的另一隻"><button class="link" data-cut="${i}">不是牠，拿掉</button></figure>`).join("")}</div>` : "";
  $("cuts").onclick = e => { const b = e.target.closest("[data-cut]"); if (b) { me.cuts.splice(+b.dataset.cut, 1); showOwn(me); } };
  $("hits").innerHTML = top.map(({ r, w, k, bad }) => `<div><img src="${esc(src(r.img[0]))}" alt="收容中的${kind} ${esc(r.name)}"><b>編號 ${esc(r.name)}</b><br><span class="sm">${esc(r.sex)}，${esc(r.fix)}，估 ${years(r.age)}<br>${esc(r.date)} 進所，${esc(r.place)}</span><br><span class="lv ${k}">${w}</span>${bad.length ? `<span class="bad">${bad.map(f => f.short).join("、")}</span>` : ""}</div>`).join("");
  draw();
}

/* 分頁與事件 */
let want = "狗", redo = null;
const toDesk = () => { if (innerWidth <= 900) $("desk").scrollIntoView({ block: "start" }); };
document.querySelectorAll("[data-up]").forEach(b => b.onclick = () => { want = b.dataset.up; redo = null; $("new-file").click(); });
const views = ["shelter", "owner", "accuracy", "about"];
function route() { const h = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : "shelter"; for (const v of views) $("v-" + v).hidden = v !== h; document.querySelectorAll("nav a").forEach(a => a.getAttribute("href") === "#" + h ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); scrollTo(0, 0); }
addEventListener("hashchange", route); route();
$("strip").onclick = e => { const b = e.target.closest("button"); if (!b) return; cur = b.dataset.n; pick = null; const at = $("strip").scrollLeft; draw(); $("strip").scrollLeft = at; toDesk(); };
$("new-file").onchange = e => { if (e.target.files[0]) addNew(e.target.files[0], redo); e.target.value = ""; };
$("same-sex").onchange = () => { pick = null; drawDesk(); };
$("recent").onchange = () => { pick = null; draw(); };
$("feats").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; const m = S.seen[cur + pick] ||= {}, { f, k } = b.dataset; m[f] === k ? delete m[f] : m[f] = k; draw(); $("feats").querySelector(`[data-f="${f}"][data-k="${k}"]`)?.focus({ preventScroll: true }); };
$("card").onchange = e => { const f = { "up-sex": "sex", "up-fix": "fix" }[e.target.id]; if (f) { by(cur)[f] = e.target.value; pick = null; draw(); } };
$("card").onclick = e => { const k = e.target.closest("[data-shot]")?.dataset.shot, x = by(cur); if (k === "demo") { reshoot(x); pick = null; draw(); } if (k === "clear") { x.clear = true; x.check.forEach(c => c.ok = true); draw(); } if (k === "again") { redo = x; x.unclear = true; draw(); $("new-file").click(); } if (k === "turn") spin(x.blob, 90).then(b => addNew({ ready: b }, x)); };
$("posters").onclick = e => { const b = e.target.closest(".poster"); if (b) { pick = b.dataset.r; drawDesk(); } };
for (const i of ["act", "state"]) $(i).onclick = e => { const b = e.target.closest("[data-do]"); if (b) doIt(b.dataset.do); };
$("msg").oninput = e => { if (S.done[cur]) S.done[cur].msg = e.target.value; };
$("sent").onclick = () => { S.done[cur].st = "sent"; draw(); };
$("copy").onclick = () => navigator.clipboard.writeText($("msg").value).then(() => $("copy-msg").textContent = "已複製。原型不會真的寄出訊息。", () => { $("msg").select(); $("copy-msg").textContent = "請按 Ctrl+C 或長按複製。"; });
$("ask").onclick = ask;
$("pick").onclick = () => $("own-file").click();
$("own-file").onchange = e => { if (e.target.files.length) takeOwn(e.target.files); e.target.value = ""; };
for (const [btn, id] of [["sample", "o0"], ["sample-cat", "o1"]]) $(btn).onclick = async () => { const s = by(id); $("own-sp").value = s.sp; own = await Promise.all(s.img.map(async i => { const blob = await (await fetch(src(i))).blob(); return { blob, url: src(i) }; })); own.demo = true; own.forEach(o => o.url = URL.createObjectURL(o.blob)); $("own-name").value = s.name; $("own-sex").value = s.sex; $("own-place").value = s.place; $("own-fix").value = s.fix; $("own-age").value = s.age; $("own-date").value = "2026-" + s.date.replace("/", "-"); $("own-feat").value = (s.feat || []).join("、"); $("own-secret").value = s.secret || ""; $("load-own").textContent = "已放入示範照片，按下面的按鈕開始比對。"; drawOwn(); };
$("slots").onclick = e => { const b = e.target.closest("[data-turn]"); if (b) { const o = own[b.dataset.turn]; spin(o.blob, 90).then(x => { swap(o, x); drawOwn(); }); } };
$("report").onclick = report;

async function cut(p, i) {                            // 把一張大圖切回單張照片
  const b = await createImageBitmap(await fetch(`photos-${i}.jpg`).then(r => r.blob()));
  await Promise.all(p.filter(x => x.sheet === i).map(x => new Promise(ok => {
    const c = document.createElement("canvas"); c.width = x.w; c.height = x.h; c.getContext("2d").drawImage(b, -x.x, -x.y);
    c.toBlob(o => { pics[x.name] = URL.createObjectURL(o); ok(); }, "image/jpeg", .88);
  })));
}
(async () => {
  try {
    const [d, n, p, f] = await Promise.all(["data.json", "notes.json", "photos.json", "ref.json"].map(u => fetch(u).then(r => r.json())));
    ref = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, { mean: v.mean, vec: v.emb.map(dec) }])); await Promise.all([0, 1, 6].map(i => cut(p, i)));
    all = d.map(x => { const o = { ...x, vec: x.emb.map(dec) }; return x.first ? { ...o, good: { img: x.img, vec: o.vec }, img: [x.first.img], vec: [dec(x.first.emb)] } : o; }); notes = n;
    const FORM = ["own-sp", "own-name", "own-sex", "own-fix", "own-age", "own-date", "own-place", "own-feat", "own-secret"], hot = window.claude?.hot; hot?.snapshot?.(() => ({ done: Object.fromEntries(Object.entries(S.done).filter(([k]) => k[0] === "n")), seen: Object.fromEntries(Object.entries(S.seen).filter(([k]) => /^n\d+r\d+$/.test(k))), shot: S.shot, cur: cur[0] === "n" ? cur : "n0", form: Object.fromEntries(FORM.map(i => [i, $(i).value])) }));
    const back = s => { for (const k in s?.shot || {}) reshoot(by(k)); if (s?.done) S.done = s.done; if (s?.seen) S.seen = s.seen; if (s?.cur && by(s.cur)) { cur = s.cur; sp = by(cur).sp; } for (const i of FORM) if (s?.form?.[i]) $(i).value = s.form[i]; draw(); };
    hot?.ready ? hot.ready(back) : back(hot?.data);
    if (!hot) draw();
    for (const i of [7, 8, 9, 10, 11, 2, 3, 4, 5]) { await cut(p, i); if (i === 7 || i === 11) draw(); }
    draw();
  } catch (e) { $("verdict").textContent = "資料沒有載入，請重新整理。"; }
  try { sample = await window.claude?.use?.("sample"); canSee = !!sample && !!(await sample.limits()).images; if (canSee) drawCmp(); } catch { }
})();
}
