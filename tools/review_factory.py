"""Render fixed poses, four-frame movement studies and the city with the real WebGL renderer."""
import argparse,base64,io,json,os,shutil,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def review(out,root):
    profiles=json.loads((ROOT/'factory/profiles.json').read_text())
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or shutil.which('chromium'),
            args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':970,'height':590})
        errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/character-lab.html')
        page.wait_for_function('window.studio',timeout=120000)
        def shot(i,v,c='idle',t=.7):
            url=page.evaluate('args=>studio.shot(...args)',[i,v,c,t])
            return Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB')
        font=ImageFont.truetype('DejaVuSans.ttf',16)
        def strip(frames,labels):
            panel=Image.new('RGB',(len(frames)*190,246),'#1c201e');d=ImageDraw.Draw(panel)
            for k,frame in enumerate(frames):
                frame.thumbnail((190,220));panel.paste(frame,(190*k+(190-frame.width)//2,0));d.text((190*k+8,222),labels[k],font=font,fill='#dce2d5')
            return panel
        for i,p in enumerate(profiles):
            still=[shot(i,v) for v in ['front','side','back','quarter','face','scale']]
            face=shot(i,'face');face.save(out/f'portrait-{i}.webp',quality=86)
            rows=[strip(still,['Face','Profil','Dos','Trois quarts','Visage','Échelle'])]
            for key,view,clip in [('Marche','front',p['gait']),('Course','side',p['run']),('Saisie','grip','idle')]:
                times=[.05,.23,.42,.6,.78,.96] if key!='Saisie' else [.12,.76,1.3,2.1,2.9,3.55]
                frames=[shot(i,view,clip,t) for t in times];rows.append(strip(frames,[f'{key} {t:.2f} s' for t in times]))
            sheet=Image.new('RGB',(1140,1016),'#232822');draw=ImageDraw.Draw(sheet);draw.text((10,5),p['name'],font=font,fill='white')
            for j,row in enumerate(rows):sheet.paste(row,(0,32+246*j))
            sheet.save(out/f'etude-{i}.webp',quality=82)
        page.evaluate('studio.setStreet(true)')
        streets=[shot(i,'street',p['gait']) for i,p in enumerate(profiles)]
        canvas=Image.new('RGB',(950,492),'#1c201e')
        for j in range(2):canvas.paste(strip(streets[j*5:j*5+5],[p['name'] for p in profiles[j*5:j*5+5]]),(0,246*j))
        canvas.save(out/'rues.webp',quality=84)
        if errors:raise RuntimeError(errors)
        browser.close()
    server.shutdown()
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=ROOT/'docs/factory');p.add_argument('--root',type=Path,default=ROOT)
    args=p.parse_args();review(args.out,args.root)
