# 給接手的人（或下一個 Claude 對話）

**這個 repo 根目錄就是線上的網頁，改這裡就好。** 另一個版本在 claude.ai，用程式從這裡產生。

## 改一次要做的事
1. 改根目錄的檔。畫面與流程在 `index.html`、`app.js`，模型在 `engine.js`，示範資料在 `data.json`
2. 測試（要有 Chrome 與 `pip install playwright`；程式裡的 Chrome 路徑是 `/usr/bin/google-chrome`）
   ```
   python3 -m http.server 8123 &
   python3 dev/walk.py m      # 手機走一遍。d＝電腦、k＝深色、s＝窄、t＝平板
   python3 dev/upload.py      # 用自己的照片：正的、橫的、海報、沒有貓狗的、按錯貓狗的
   python3 dev/recheck.py     # 飼主登記後，收容所名單會自動冒出來再看一次
   ```
   要看的是：沒有 `ERR`、破圖都是 0、寬度等於視窗寬度。截圖在 `/tmp/s_*.png`
3. `git push`，一兩分鐘後 https://larry911032.github.io/bring-them-home/ 就會更新
4. claude.ai 那一版：`python3 dev/artifact.py /tmp/art`，再用發布工具只送有改的檔（`index.html`、`app.js`、`engine.js`、`data.json` 等）。`model/find.bin` 和 `model/reid-*.bin` 不要送，那邊原本就有

## 其他
- `lib.py`：用 Python 算出和網頁一樣的結果
- `mkquiz.py`：重抽小測驗 `test.html` 的題目
- `quizwalk.py`：把小測驗從頭做到尾，改了 `test.html` 或題目就跑一次
- `photos/`：測試用的照片，都是從示範照片（CC0、CC BY 4.0）做的
- 訓練與考試的程式在 `eval/`
