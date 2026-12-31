// 桃園收容所照片考試（2026/12/31）。在瀏覽器開 https://taw.tycg.gov.tw/X16_FResults.aspx ，於主控台執行；照片不下載保存，晶片號碼只轉成雜湊值比對
// 前置：T＝進園紀錄 {sn: {no 編號, d 進園日, br 品種, h 晶片雜湊}}，2024/1/1–2026/12/31 共 2,861 筆，從「歷年入園犬貓」逐筆讀；E＝{sn: 512 個數字}，用本 repo 的 engine.js 算
// 題目：同一個晶片出現兩次以上的 68 組。剔除同一張照片 4 組、晶片登錯（同日連號、性別或品種不同）2 組，剩狗 40、貓 22
// 干擾：同園區隨機抽狗 200、貓 200（種子 20261231），加上其他題目第一次進園的照片。每隻 1 張
const exam = (pairs, distract, E, N, K = 1000) => {           // pairs：[第一次 sn, 最近一次 sn]，同一個種類
  let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
  const per = pairs.map(([a, b]) => {
    const t = dot(E[b], E[a]), other = [...distract, ...pairs.filter(p => p[0] !== a).map(p => p[0])].map(k => dot(E[b], E[k]));
    let top1 = 0, top5 = 0;
    for (let r = 0; r < K; r++) { const u = new Set(); while (u.size < N - 1) u.add(Math.floor(rnd() * other.length)); const above = [...u].filter(j => other[j] > t).length; top1 += above < 1; top5 += above < 5; }
    return { top1: top1 / K, top5: top5 / K };
  });
  const mean = k => per.reduce((t, x) => t + x[k], 0) / per.length, boot = [];
  for (let r = 0; r < 2000; r++) { let z = 0; for (let j = 0; j < per.length; j++) z += per[Math.floor(rnd() * per.length)].top5; boot.push(z / per.length); }
  boot.sort((a, b) => a - b); return { n: per.length, top1: mean("top1"), top5: mean("top5"), range: [boot[50], boot[1949]] };
};
// 結果，前 5 名有牠：30 隻裡找，狗 94%（87–99）、貓 91%（81–98）；100 隻裡找，狗 82%（72–92）、貓 77%（58–91）。第 1 名就是牠：30 隻裡找，狗 68%、貓 67%
