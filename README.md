# 帶牠回家

收容所走失比對的可操作原型。貓狗一進收容所，AI 先從走失通報裡挑出最像的幾張，標出結紮、年齡、日期有沒有矛盾，把飼主寫的特徵變成核對清單，再由人決定要不要聯絡飼主。

規劃先從高雄試起：高雄市動物保護處有自己的協尋網，沒有晶片也能登記，兩個公立收容所也是同一個單位在管。示範的地點用高雄的行政區當例子，資料都是模擬的。

參加「2026 法國皇家 AI for Pets 創新徵件計畫」的作品，與法國皇家、高雄市動物保護處、任何收容所或政府機關都沒有合作或背書關係。

## 怎麼用
打開網頁就能操作，不用安裝。先選你是誰：「我在收容所工作」或「我的貓狗走丟了」，之後每個畫面只做一件事。要用自己的照片試，選「我在收容所工作」，再按「放狗的照片」或「放貓的照片」。第一次會載入約 59 MB 的 AI 模型。照片只在你的瀏覽器裡計算，不會傳出去。

在自己的電腦上跑：

```
python3 -m http.server 8000
```

然後打開 http://localhost:8000

## 檔案
| 檔案 | 內容 |
|---|---|
| `index.html`、`app.js` | 畫面與流程：挑最像的、核對、聯絡飼主，還有飼主通報 |
| `engine.js` | 在瀏覽器裡把橫躺的照片轉正、找出貓狗（海報或拼貼可以找出好幾隻）、算出 512 個數字 |
| `model/` | 偵測模型與辨識模型（ONNX，半精度），和判斷照片有沒有橫躺的 `turn.bin` |
| `data.json`、`photos*` | 示範資料。名字、性別、年齡、結紮、特徵、地點、日期、晶片和通報都是模擬的 |
| `notes.json` | 示範貓狗的比較文字，Claude 預先看圖寫的 |
| `ref.json` | 不相干貓狗的特徵，用來判斷長相常不常見 |
| `test.html`、`quiz.json` | 小測驗：人自己看 30 張，和 AI 先挑 5 張，比時間和答對率。題目隨機抽，沒有挑過。貓題每題 29 張、狗題 30 張 |
| `dev/`、`eval/` | 測試網頁的程式與修改步驟；訓練與考試模型的程式 |

## 準不準
成績、考法與還做不好的地方，寫在網頁的「準不準」頁。2026/12/31 用桃園的真實收容所照片考過：62 隻、晶片證實，30 隻裡找 93% 排進前 5 名。飼主照對收容所照的真實案例有 1 個（一隻豹貓）。還沒有靠這個工具找到飼主的案例。考試與訓練的程式在 `eval/`，照片請到下面的來源下載。

## 來源與授權
| 項目 | 來源 | 授權 |
|---|---|---|
| 狗照片（展示與訓練） | [DogReID-1553](https://doi.org/10.7910/DVN/LVTRLG) | CC0 1.0 |
| 狗照片（只用於訓練） | [YT-BB-Dog](https://www.lirmm.fr/YT-BB-Dog_Sibetan/)（Ribeiro Neto 等人，2025；改自 YouTube-BoundingBoxes，Real 等人，2017） | CC BY 4.0 |
| 街狗照片（只用於考試） | [Sibetan](https://www.lirmm.fr/YT-BB-Dog_Sibetan/)（Ribeiro Neto 等人，2025） | CC BY 4.0 |
| 貓照片（展示與訓練，已裁切） | [Cat Individual Images](https://www.kaggle.com/datasets/timost1234/cat-individuals)，Tzu-Yuan Lin | CC BY 4.0，作者說明大多拍自雙北的公私立收容所 |
| 辨識模型 | 以 Meta 的 DINOv2-small 再訓練 | Apache 2.0 |
| 偵測模型 | YOLOS-tiny，轉成半精度 | Apache 2.0 |
| 瀏覽器執行環境 | ONNX Runtime Web 1.20.1 | MIT |
| 判斷照片有沒有橫躺 | 自己訓練的小分類器，用上面的貓照片和 YT-BB-Dog | 照片授權同上 |
| 走失與收容的統計數字 | 農業部 2026「[寵物遺失啟事](https://data.gov.tw/dataset/77682)」「[動物認領養](https://data.gov.tw/dataset/85903)」「[全國公立動物收容所收容處理情形統計表（細項）](https://data.gov.tw/dataset/73396)」 | [政府資料開放授權條款第 1 版](https://data.gov.tw/license) |
| 桃園的收容所照片（考試，和 `case-shelter.jpg`） | 桃園市動物保護教育園區[歷年入園犬貓](https://taw.tycg.gov.tw/X16_FResults.aspx) | 桃園市政府[政府網站資料開放宣告](https://www.tycg.gov.tw/cp.aspx?n=5847&s=1314)，政府資料開放授權條款第 1 版 |
| `case-owner.jpg` | 農業部 2026「[寵物遺失啟事](https://data.gov.tw/dataset/77682)」 | 政府資料開放授權條款第 1 版 |
| 高雄市的走失與拾獲登記 | 高雄市動物保護處[失蹤查詢、拾獲查詢](https://livestock.kcg.gov.tw/PickupSearchC001120.aspx?appname=PickupSearchC001120) | 該網站[資料開放宣告](https://livestock.kcg.gov.tw/Others/ZiliaoKaifang.htm) |
| 算距離用的各區中心點 | 內政部國土測繪中心「[鄉鎮市區界線(TWD97經緯度)](https://data.gov.tw/dataset/7441)」，取自 taiwan-atlas 2021.9.20，中心點由我們計算 | 政府資料開放授權條款第 1 版；MIT |
| 字型 | Noto Sans TC | SIL OFL 1.1 |

農業部的開放資料依政府資料開放授權條款進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。高雄市的登記資料只拿來統計和測試，這裡沒有放照片，也沒有保存姓名和電話。

`answer.html` 和 `dog-*.jpg` 是社群貼文猜題的答案頁，照片出自 DogReID-1553（CC0），編號 d10b05f3-04e3-42bc-872a-21f724d82ee2，有裁切。

`n4-dark.jpg` 是把 DogReID-1553 的一張照片調暗、模糊、畫上籠條做的示範，不是真的入所照。

## AI 使用揭露
程式、模型訓練與文字主要由 Claude（Anthropic）製作。題目方向、選題標準與取捨由參賽者決定，並試用、質疑和要求修改。

## 提醒
AI 只負責縮小範圍，不能證明是同一隻。本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。
