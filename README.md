# 帶牠回家

收容所走失比對的可操作原型。貓狗一進收容所，AI 先從走失通報裡挑出最像的幾張，標出結紮、年齡、日期有沒有矛盾，再由人決定要不要聯絡飼主。

參加「2026 法國皇家 AI for Pets 創新徵件計畫」的作品，與法國皇家、任何收容所或政府機關都沒有合作或背書關係。

## 怎麼用
打開網頁就能操作，不用安裝。按「上傳狗的照片」或「上傳貓的照片」可以用自己的照片試。第一次上傳會載入約 59 MB 的 AI 模型。照片只在你的瀏覽器裡計算，不會傳出去。

在自己的電腦上跑：

```
python3 -m http.server 8000
```

然後打開 http://localhost:8000

## 檔案
| 檔案 | 內容 |
|---|---|
| `index.html`、`app.js` | 畫面與流程：分組、資料矛盾、記錄、飼主通報 |
| `engine.js` | 在瀏覽器裡找出貓狗、算出 512 個數字 |
| `model/` | 偵測模型與辨識模型（ONNX，半精度） |
| `data.json`、`photos*` | 示範資料。名字、性別、年齡、結紮、地點、日期、晶片和通報都是模擬的 |
| `notes.json` | 示範貓狗的比較文字，Claude 預先看圖寫的 |
| `ref.json` | 不相干貓狗的特徵，用來判斷長相常不常見 |

## 準不準
成績、考法與還做不好的地方，寫在網頁的「準不準」頁。目前還沒有確認成功的真實案例。

## 來源與授權
| 項目 | 來源 | 授權 |
|---|---|---|
| 狗照片（展示與訓練） | [DogReID-1553](https://doi.org/10.7910/DVN/LVTRLG) | CC0 1.0 |
| 狗照片（只用於訓練） | [YT-BB-Dog](https://www.lirmm.fr/YT-BB-Dog_Sibetan/) | CC BY 4.0 |
| 貓照片（展示與訓練，已裁切） | [Cat Individual Images](https://www.kaggle.com/datasets/timost1234/cat-individuals)，Tzu-Yuan Lin | CC BY 4.0 |
| 辨識模型 | 以 Meta 的 DINOv2-small 再訓練 | Apache 2.0 |
| 偵測模型 | YOLOS-tiny，轉成半精度 | Apache 2.0 |
| 瀏覽器執行環境 | ONNX Runtime Web 1.20.1 | MIT |
| 字型 | Noto Sans TC | SIL OFL 1.1 |

`n4-dark.jpg` 是把 DogReID-1553 的一張照片調暗、模糊、畫上籠條做的示範，不是真的入所照。

## AI 使用揭露
程式、文字與模型訓練由 Claude（Anthropic）協助製作，題目方向與取捨由參賽者決定。

## 提醒
AI 只負責縮小範圍，不能證明是同一隻。本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。
