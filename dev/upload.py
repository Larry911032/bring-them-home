# 新介面的上傳測試：手機大小，用自己的照片走收容所和飼主兩條路
import asyncio,sys,os;H=os.path.join(os.path.dirname(os.path.abspath(__file__)),"photos","")
from playwright.async_api import async_playwright as P
U=sys.argv[1] if len(sys.argv)>1 else "http://localhost:8123/";W=int(sys.argv[2]) if len(sys.argv)>2 else 390
async def main():
    async with P() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);c=await b.new_context(viewport=dict(width=W,height=760),device_scale_factor=2,has_touch=W<500);g=await c.new_page();T=g.inner_text;g.on("pageerror",lambda e:print("ERR",e))
        await g.goto(U);await g.wait_for_function("document.querySelector('#how2').children.length>0");await g.wait_for_timeout(3000)
        async def snap(n):
            await g.wait_for_timeout(250);w=await g.evaluate("document.documentElement.scrollWidth");br=await g.evaluate("[...document.images].filter(i=>i.offsetParent&&!i.naturalWidth).length");print("   圖",n,"寬",w,"破圖",br);await g.screenshot(path=f"/tmp/s_u_{n}.png",full_page=True)
        n=0
        for f,k in(("u_n4","狗"),("u_n4_side","狗"),("u_n1","狗"),("u_none","狗"),("u_n10","貓"),("u_n10_side","貓"),("u_n10","狗")):
            n+=1;await g.goto(U+"#home");await g.click(".tabs a[href='#shelter']")
            async with g.expect_file_chooser() as fc:await g.click(f"[data-up={k}]")
            await (await fc.value).set_files(H+f"{f}.jpg");await g.wait_for_timeout(400)
            if n==1:print("載入中",(await T("#result")).replace("\n"," "));await g.screenshot(path="/tmp/s_u_0.png")
            await g.wait_for_function("!document.querySelector('.busy')&&document.querySelector('#verdict').textContent!=='AI 正在看照片'",timeout=180000);print(f,k,"→",await T("#verdict"),"|",await T("#why"),"|",(await T("#result")).replace("\n"," "));await snap(n)
        print("改成貓");await g.click("[data-shot=kind]");print(await T("#verdict"),"|",await T("#why"),"|",(await T("#me")).replace("\n"," "))
        await g.goto(U+"#shelter");await g.wait_for_timeout(200);print("名單裡",[t.replace("\n"," ") for t in await g.locator("#groups .item").all_inner_texts() if "上傳" in t]);await snap("list")
        await g.locator("#groups .item",has_text="上傳-4").click();await g.wait_for_timeout(200);print("沒有貓狗的",await T("#verdict"));await g.click("[data-shot=skip]");print("先用這張比",await T("#verdict"),"|",await T("#why"),"|",(await T("#me")).replace("\n"," "))
        await g.goto(U+"#shelter");await g.locator("#groups .item",has_text="上傳-1").first.click();await g.select_option("#up-sex","母");await g.wait_for_timeout(200);print("選母的",await T("#verdict"));await g.locator(".poster").first.click();await g.wait_for_timeout(200);print("核對",await T("#cmp-h"),"|",(await T("#facts")).replace("\n"," "));await snap("check");await g.click("#yes");await g.wait_for_timeout(200);print("草稿",(await g.input_value("#msg")).replace("\n"," ")[:90])
        for f in("u_poster","u_n4_side"):
            await g.goto(U+"#owner/1");await g.wait_for_timeout(200);await g.set_input_files("#own-file",H+f"{f}.jpg");await g.wait_for_function("document.querySelector('#slots').children.length>0&&!document.querySelector('#own-next').disabled");await snap("own1_"+f);await g.click("#own-next");await g.wait_for_selector("#report");await g.fill("#own-name","測試");await g.select_option("#own-sex","母");await g.fill("#own-place","高雄市三民區");await g.click("#report");await g.wait_for_function("document.querySelector('#hits').children.length>0||document.querySelector('#own-h').textContent.includes('沒辦法')",timeout=180000);print("飼主",f,await T("#own-h"),"|",await T("#own-p"),"| 切出",await g.locator("[data-cut]").count());await snap("own3_"+f)
        await b.close()
asyncio.run(main())
