# 小測驗走一遍：兩種分組都全部做完、做到一半重新整理可以接著做、張數看不出答案
import asyncio,json,os,re
from playwright.async_api import async_playwright as P
Q=[{q['q']:q for q in h} for h in json.load(open('quiz.json'))];ALL={**Q[0],**Q[1]}
async def main():
    async with P() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        for w in(1,2):
            c=await b.new_context(viewport=dict(width=390,height=760),device_scale_factor=2);g=await c.new_page();g.on("pageerror",lambda e:print("ERR",e))
            await g.goto("http://localhost:8123/test.html");await g.click(f"[data-p='{w}']");await g.wait_for_selector("#ready:not([hidden])",timeout=60000)
            for i in range(20):
                if i==7:
                    await g.reload();print(await g.inner_text("#again"));await g.click("#again");await g.wait_for_selector("#ready:not([hidden])",timeout=60000)
                await g.click("#next");await g.wait_for_timeout(120)
                xs=await g.eval_on_selector_all("#grid button","e=>e.map(x=>x.dataset.x)");br=await g.evaluate("[...document.images].filter(i=>i.offsetParent&&!i.naturalWidth).length")
                q=next(v for v in ALL.values() if xs in(v['all'],v['ai']));over=await g.evaluate("document.documentElement.scrollWidth");assert br==0 and over==390,(br,over)
                if w==1 and i in(0,5):await g.screenshot(path=f"/tmp/quiz_{i}.png")
                if q['yes']:await g.click(f"[data-x='{q['yes']}']");await g.click("#pick")
                else:await g.click("#none")
            print("第",w,"位",(await g.inner_text("#res")).replace("\n"," "));raw=await g.input_value("#raw");print(raw.count("對"),"題對");await g.screenshot(path=f"/tmp/quiz_end{w}.png",full_page=True);await c.close()
        await b.close()
asyncio.run(main())
