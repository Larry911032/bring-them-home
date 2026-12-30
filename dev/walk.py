# 一步一步走的新介面：手機與電腦各走一遍，截圖
import asyncio,sys,os;H=os.path.join(os.path.dirname(os.path.abspath(__file__)),"photos","")
from playwright.async_api import async_playwright as P
U="http://localhost:8123/"
async def walk(b,name,vp,dark=False):
    c=await b.new_context(viewport=vp,color_scheme="dark" if dark else "light",device_scale_factor=2 if vp["width"]<500 else 1,has_touch=vp["width"]<500);g=await c.new_page();T=g.inner_text;g.on("pageerror",lambda e:print("ERR",name,e));g.on("response",lambda r:print(r.status,r.url) if r.status>399 else None)
    n=0
    async def snap(t,full=True):
        nonlocal n;n+=1;await g.wait_for_timeout(250);w=await g.evaluate("document.documentElement.scrollWidth");h=await g.evaluate("document.documentElement.scrollHeight");br=await g.evaluate("[...document.images].filter(i=>i.offsetParent&&!i.naturalWidth).length");print(name,n,t,"寬",w,"高",h,"破圖",br);await g.screenshot(path=f"/tmp/s_{name}_{n}.png",full_page=full)
    await g.goto(U);await g.wait_for_function("document.querySelector('#how2').children.length>0");await g.wait_for_timeout(2500);await snap("首頁")
    await g.click(".tabs a[href='#shelter']");await g.wait_for_selector("#groups .item");await snap("名單");print([t.replace("\n"," ") for t in await g.locator("#groups>div").all_inner_texts()])
    await g.click(".item[href='#shelter/n0']");await snap("挑最像的");print(await T("#verdict"),"|",await T("#why"),"|",await T("#none"))
    await g.click(".poster.lead");await snap("核對");print(await T("#cmp-h"),"|",(await T("#facts")).replace("\n"," "),"|",await T("#yes"))
    await g.click("[data-f='0'][data-k=y]");await g.click("[data-f='1'][data-k=y]");await g.click("[data-f='2'][data-k=y]");print(await T("#feat-p"))
    await g.click("[data-t='1']");await g.click("#yes");await snap("聯絡");print(await T("#msg-h"));await g.click("#sent");await snap("已聯絡");print(await T("#verdict"),"|",(await T("#result")).replace("\n"," "))
    await g.click("[data-do=home]");print(await T("#verdict"),"|",(await T("#result")).replace("\n"," "));await g.click("#result a.go");await g.wait_for_timeout(300);print("下一隻",await T("#verdict"),await g.evaluate("location.hash"))
    await g.goto(U+"#shelter/n4");await g.wait_for_timeout(300);await snap("先重拍");await g.click("[data-shot=demo]");print("重拍後",await T("#verdict"))
    await g.goto(U+"#shelter/n12");await g.wait_for_timeout(300);await snap("有矛盾");print(await T("#verdict"),"|",await T("#why"))
    await g.click(".poster.lead");await g.wait_for_timeout(200);print(await T("#yes"));await g.click("#no");await g.wait_for_timeout(200);print("按不是後",await T("#verdict"),"|",await g.evaluate("location.hash"))
    await g.goto(U+"#shelter/n5");await g.wait_for_timeout(300);await snap("沒有像的");await g.click("#none");print(await T("#verdict"),"|",await T("#why"));await g.go_back();await g.wait_for_timeout(200)
    await g.goto(U+"#home");await g.click(".tabs a[href='#owner']");await snap("飼主1");await g.click("#sample");await g.wait_for_selector("#report");await snap("飼主2");await g.click("#report");await g.wait_for_function("document.querySelector('#hits').children.length>0",timeout=120000);await snap("飼主3");print(await T("#own-h"),"|",await T("#own-p"))
    for v in("accuracy","about"):await g.goto(U+"#"+v);await snap(v)
    await c.close()
async def main():
    async with P() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        if len(sys.argv)<2 or sys.argv[1]=="m":await walk(b,"m",dict(width=390,height=760))
        if len(sys.argv)<2 or sys.argv[1]=="d":await walk(b,"d",dict(width=1280,height=860))
        if len(sys.argv)>1 and sys.argv[1]=="k":await walk(b,"k",dict(width=390,height=760),True)
        if len(sys.argv)>1 and sys.argv[1]=="s":await walk(b,"s",dict(width=340,height=640))
        if len(sys.argv)>1 and sys.argv[1]=="t":await walk(b,"t",dict(width=768,height=1024))
        await b.close()
asyncio.run(main())
