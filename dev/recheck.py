# 有新通報就回頭再比：飼主登記 → 收容所名單自動冒出來 → 核對 → 聯絡；按過「都不是」的也會重新打開
import asyncio,sys,os;H=os.path.join(os.path.dirname(os.path.abspath(__file__)),"photos","")
from playwright.async_api import async_playwright as P
U=sys.argv[1] if len(sys.argv)>1 else "http://localhost:8123/"
async def main():
    async with P() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);c=await b.new_context(viewport=dict(width=390,height=760),device_scale_factor=2,has_touch=True);g=await c.new_page();T=g.inner_text;g.on("pageerror",lambda e:print("ERR",e))
        await g.goto(U);await g.wait_for_function("document.querySelector('#how2').children.length>0");await g.wait_for_timeout(3000)
        async def snap(n):
            await g.wait_for_timeout(250);print("   圖",n,"寬",await g.evaluate("document.documentElement.scrollWidth"),"破圖",await g.evaluate("[...document.images].filter(i=>i.offsetParent&&!i.naturalWidth).length"));await g.screenshot(path=f"/tmp/s_r_{n}.png",full_page=True)
        async def groups():print([t.replace("\n"," ") for t in await g.locator("#groups>div").all_inner_texts()],"|",await T("#tally"))
        async def reg(sample=None,f=None,sex="母",sp="狗"):
            await g.goto(U+"#owner/1");await g.wait_for_timeout(200)
            if sample:await g.click(sample)
            else:
                await g.set_input_files("#own-file",f);await g.wait_for_function("!document.querySelector('#own-next').disabled");await g.click("#own-next");print("表單",await g.input_value("#own-sp"),await g.input_value("#own-place"),await g.input_value("#own-date"));await g.select_option("#own-sp",sp);await g.fill("#own-name","測試");await g.select_option("#own-sex",sex)
            await g.wait_for_selector("#report");await g.click("#report");await g.wait_for_function("document.querySelector('#hits').children.length>0||document.querySelector('#own-h').textContent.includes('沒辦法')",timeout=180000);print("登記後",await T("#own-h"),"|",await T("#own-p"),"|",(await T("#own-later")).replace("\n"," "))
        await reg("#sample");await snap("own");await g.click("#own-later a");await g.wait_for_timeout(300);await groups();await snap("list")
        await g.click("#groups .again .item");await g.wait_for_timeout(300);print(await T("#verdict"),"|",await T("#why"),"|",(await T("#me")).replace("\n"," "));await snap("one")
        await g.click(".poster.lead");await g.wait_for_timeout(300);print(await T("#cmp-h"),"|",(await T("#facts")).replace("\n"," "),"|",await T("#yes"),"|",await T("#feats"));await snap("check")
        await g.click("#yes");print("沒按特徵就按可能是牠：",await T("#feat-p"),"|",await g.evaluate("location.hash"))
        for i in range(await g.locator("#feats li").count()):await g.click(f"[data-f='{i}'][data-k=y]")
        await g.click("#yes");await g.wait_for_timeout(200);print((await g.input_value("#msg")).replace("\n"," ")[:120]);await g.click("#sent");await g.wait_for_timeout(200);print(await T("#verdict"));await g.goto(U+"#shelter");await g.wait_for_timeout(200);await groups()
        await reg("#sample-cat");await g.goto(U+"#shelter");await g.wait_for_timeout(200);await groups()
        await g.goto(U+"#shelter/n1");await g.wait_for_timeout(200);await g.click("#none");await g.wait_for_timeout(200);print("n1",await T("#verdict"),"|",await T("#why"));await g.goto(U+"#shelter");await g.wait_for_timeout(200);await groups()
        await reg(None,H+"u_n1.jpg");await g.goto(U+"#shelter");await g.wait_for_timeout(200);await groups();await g.goto(U+"#shelter/n1");await g.wait_for_timeout(200);print("n1",await T("#verdict"),"|",await T("#why"))
        await reg(None,H+"u_n1.jpg","公");await g.goto(U+"#shelter");await g.wait_for_timeout(200);await groups();await g.goto(U+"#shelter/n1");await g.wait_for_timeout(200);print("n1",await T("#verdict"),"|",await T("#why"));await snap("cross")
        await reg(None,H+"u_none.jpg","不確定");await g.goto(U+"#shelter");await g.wait_for_timeout(200);await groups()
        await b.close()
asyncio.run(main())
