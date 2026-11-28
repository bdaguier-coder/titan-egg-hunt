"""Open the published game in Android Chrome; pin and reopen its launcher icon."""
import re
import subprocess
import time
from urllib.request import urlopen
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright

URL = 'https://bdaguier-coder.github.io/titan-egg-hunt/'
def adb(*args, check=True):
    return subprocess.run(['adb', *args], check=check, capture_output=True, text=True, timeout=35).stdout.strip()

def nodes():
    adb('shell','uiautomator','dump','/sdcard/window.xml',check=False)
    data=adb('shell','cat','/sdcard/window.xml',check=False)
    return list(ET.fromstring(data).iter('node')) if '<hierarchy' in data else []

def select(words, attempts=4):
    for _ in range(attempts):
        items=nodes()
        texts={n.get('text','') for n in items}
        if 'Chrome notifications make things easier' in texts or any("isn't responding" in t for t in texts):
            for n in items:
                if n.get('text') in ['No thanks','Close app']:
                    x,y,r,b=map(int,re.findall(r'\d+',n.get('bounds')))
                    adb('shell','input','tap',str((x+r)//2),str((y+b)//2));time.sleep(1);break
            continue
        for word in words:
            for n in items:
                labels=[n.get('text','').casefold(),n.get('content-desc','').casefold(),n.get('resource-id','').rsplit('/',1)[-1].casefold()]
                if word.casefold() not in labels or n.get('enabled')=='false': continue
                x,y,r,b=map(int,re.findall(r'\d+',n.get('bounds')))
                if r<=x or b<=y:continue
                adb('shell','input','tap',str((x+r)//2),str((y+b)//2));time.sleep(1);return True
        time.sleep(1)
    print('Visible Android controls:',[(n.get('text'),n.get('content-desc')) for n in items if n.get('text') or n.get('content-desc')][:30],flush=True)
    return False

def open_game():
    adb('shell','am','start','-a','android.intent.action.VIEW','-d',URL,'-p','com.android.chrome')

adb('shell','am','set-debug-app','--persistent','com.android.chrome')
adb('shell',"echo '_ --disable-fre --no-first-run --disable-default-browser-promo --remote-debugging-port=0' > /data/local/tmp/chrome-command-line")
open_game()
adb('forward','tcp:9222','localabstract:chrome_devtools_remote')
for attempt in range(12):
    try:
        with urlopen('http://127.0.0.1:9222/json/list',timeout=2) as r:
            if 'titan-egg-hunt' in r.read().decode(): break
    except OSError: pass
    select(['Use without an account','Continue without an account','No thanks','Accept & continue','Got it','Skip'],1)
with sync_playwright() as pw:
    browser=pw.chromium.connect_over_cdp('http://127.0.0.1:9222')
    page=next(p for c in browser.contexts for p in c.pages if 'titan-egg-hunt' in p.url)
    page.bring_to_front()
    page.on('pageerror',lambda err:print('Game error',err,flush=True))
    page.wait_for_function('window.gameLoaded',timeout=110000)
    print('Android Chrome loaded menu',page.title(),flush=True)
    page.evaluate("navigator.serviceWorker.ready.then(r=>r.active.state)")
    assert select(['More options','menu_button','Customize and control Google Chrome'])
    menu_actions=['Add to Home screen','Install app','Install']
    if not select(menu_actions,3):
        if select(['Close app','Wait'],1):select(['Customize and control Google Chrome','More options','menu_button'],2)
        adb('shell','input','swipe','1100','640','1100','220','360')
        assert select(menu_actions,4)
    select(['Install','Add','Add to Home screen','Add automatically','Create shortcut'],3)
    select(['Add','Create','Install','Add to Home screen','Add automatically'],2)
    time.sleep(6);adb('shell','am','force-stop','com.android.chrome');adb('shell','input','keyevent','3');time.sleep(2)
    if not select(['Titan Egg Hunt'],3):
        adb('shell','input','swipe','1300','600','160','600','400')
        assert select(['Titan Egg Hunt'],3), 'Launcher icon not observed'
    print('Launcher icon tapped after stopping Chrome',flush=True)
    assert select(['Solo — Survie →','Solo — Survie'],25), 'Game menu not ready after tapping icon'
    time.sleep(3)
    if select(['Pause'],12):
        assert select(['Reprendre →','Reprendre'],3)
        print('Cold launcher opened playable game: round paused and resumed',flush=True)
    else:
        print(adb('shell','dumpsys','activity','activities')[:2500],flush=True)
        raise AssertionError('Round HUD not observed after tapping Play')
