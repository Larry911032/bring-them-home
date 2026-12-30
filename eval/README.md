# 訓練與考試的程式

這些是實際跑過的原始程式，路徑是當時工作環境的，要自己改。照片不在這裡，請到首頁 README 的來源下載。

| 檔案 | 做什麼 |
|---|---|
| prep.py、tok.py | 把三個公開資料集裁成同一種格式，並先算好 DINOv2-small 前 8 層（`python tok.py cl 0`、`python tok.py cl 1`） |
| ft2.py | 再訓練 DINOv2-small 最後 4 層，並切出沒進訓練的考題：狗 400 隻、貓 130 隻。網頁上的輕量版就是這個 |
| test.py | 考 ft2.py 的模型 |
| catsplit.py、catlight.py | 網頁上的輕量版考貓：重建同一批 130 隻，用示範的貓核對過位置完全相同 |
| sibtest.py | 網頁上的輕量版考沒練過的街狗（Sibetan） |
| gate.py | 「很像／不太像」漏掉多少、誤標多少 |
| extra.py | 補考：沒再訓練的 DINOv2-small 對照，還有把入所照模擬成昏暗、模糊、有籠條 |
| big.py、bh.py、hd.py | 完整版：用 DINOv2-base 的特徵訓練另一層，和它的考試。設定是看同一批考題選的，成績會偏高 |
| thresholds.py | 算出通報變多時，標準要變嚴多少 |
| turn_features.py、turn_more.py、curve.py、turn_fit.py、turn_exam.py | 訓練「照片有沒有橫躺」的小分類器，和它對比對成績的影響 |
