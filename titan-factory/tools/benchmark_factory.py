from playwright.sync_api import sync_playwright
from pathlib import Path
import threading,os,time,json,statistics,sys
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with sync_playwright() as pw:
 for root in sys.argv[1:]:
  srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
  b=pw.chromium.launch(executable_path=os.environ['CHROME_BIN'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  for safe in [True,False]:
   page=b.new_page(viewport={'width':960,'height':600},has_touch=True);err=[];page.on('pageerror',lambda e:err.append(str(e)))
   def instrument(route):r=route.fetch();route.fulfill(response=r,body=r.text().replace("game=new Game(settings,showResults)","game=window.g=new Game(settings,showResults)"))
   page.route('**/src/main.js',instrument);page.goto(f'http://127.0.0.1:{srv.server_port}/?touch=1'+('&safe=1' if safe else ''));page.wait_for_function('window.gameLoaded',timeout=120000);page.locator('#play').tap()
   result=page.evaluate("""async()=>{const intervals=[];const start=performance.now();let last=start;while(intervals.length<40){const now=await new Promise(requestAnimationFrame);if(now-start>1200)intervals.push(now-last);last=now;}return {ms:intervals,ratio:g.renderer.getPixelRatio(),titans:g.titans.length,triangles:g.renderer.info.render.triangles,state:g.state}}""")
   ms=result.pop('ms');print(root,safe,result,'FPS',round(1000/statistics.mean(ms),2),'median ms',round(statistics.median(ms),1),'errors',err,flush=True);page.close()
  b.close();srv.shutdown()
