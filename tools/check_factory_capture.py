"""Simulate complete POV and exterior captures through Game's capture state."""
import os,shutil,threading,math,json
from functools import partial
from http.server import ThreadingHTTPServer
from review_factory import Quiet,ROOT
from playwright.sync_api import sync_playwright
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':960,'height':600});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def instrument(route):
        r=route.fetch();route.fulfill(response=r,body=r.text().replace('game=new Game(settings,showResults)','game=window.g=new Game(settings,showResults)'))
    page.route('**/src/main.js',instrument);page.goto(f'http://127.0.0.1:{server.server_port}/?safe=1');page.wait_for_function('window.gameLoaded',timeout=120000)
    for pov in (False,True):
        for kind in ('street','flight','roof','interior','facade','moving'):
            result=page.evaluate("""([pov,kind])=>{
             g.start(0);g.settings.pov=pov;const t=g.titans[0],player=g.player;
             player.root.position.copy(t.pos);player.root.position.z+=.8;
             if(['roof','flight'].includes(kind))player.root.position.y+=t.height*.52;
             g.capture(t);g.captureKind=kind;
             let tip=0;for(let i=0;i<115;i++){
               g.updateCapture(1/24);
               const v=t.actor.point('hand_r');if(![...v.toArray(),...g.camera.position.toArray(),...g.camera.quaternion.toArray()].every(Number.isFinite))throw Error('Pose invalide');
               if(i===74)tip=v.distanceTo(t.jaw.mouth());if(g.state==='result')break;
             }return [g.state,g.bit,tip]
            }""",[pov,kind])
            assert result[0]=='result' and result[1] and math.isfinite(result[2]),result
            print('POV' if pov else 'Extérieur',kind,'OK',flush=True)
    assert not errors,errors;browser.close()
server.shutdown()
