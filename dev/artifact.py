# 從 GitHub 這一版產生 claude.ai 上的那一版。用法：python3 dev/artifact.py /tmp/art
# 兩版的差別只有下面這幾句：
#   claude.ai 那版可以按「請 Claude 看圖比較」，GitHub 這版不行
#   claude.ai 那版的 find.bin 是較早轉的一份（13.3 MB，同一個 YOLOS-tiny），所以總大小不同；公開訪客拿不到模型檔，只有作者自己打開時才能上傳照片
import sys, os, shutil
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = sys.argv[1]
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(here, out, ignore=lambda d, n: [x for x in n if x in (".git", ".nojekyll", "dev", "eval", "README.md", "test.html", "quiz.json", "answer.html", "find.bin") or x.startswith(("reid-", "dog-"))])
def swap(f, pairs):
    p = os.path.join(out, f); s = open(p, encoding="utf-8").read()
    for a, b in pairs: assert s.count(a) == 1, (f, s.count(a), a); s = s.replace(a, b)
    open(p, "w", encoding="utf-8").write(s)
swap("index.html", [('<meta name="robots" content="noindex">\n', ''),
    ('示範的貓狗是預先寫好的；這個版本上傳的照片不會產生文字', '示範的貓狗是預先寫好；上傳的照片由你按下按鈕才即時產生'),
    ('你放的照片和通報只在自己的瀏覽器裡，重新整理就清空。', '你放的照片和通報只在自己的瀏覽器裡，重新整理就清空。只有按下「請 Claude 看圖比較」時，那一對照片會傳給 Claude。'),
    ('不會存起來，也不會傳出去。', '不會存起來。只有按下「請 Claude 看圖比較」時，那一對照片才會傳給 Claude。')])
swap("engine.js", [('const TOTAL = 59179110;', 'const TOTAL = 57549532;'),
    ('AI 模型檔沒有載入，請重新整理再試一次。收容所那一頁的示範貓狗不需要模型也能操作。', '這個連結沒有提供 AI 模型檔，收容所那一頁的示範貓狗都能完整操作。')])
swap("app.js", [('共約 59 MB', '共約 58 MB')])
print(out, sorted(os.listdir(out)), os.listdir(os.path.join(out, "model")))
