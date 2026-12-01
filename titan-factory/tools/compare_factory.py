"""Render the published baseline through the same studio camera; output photographic comparisons."""
import argparse,io,base64,json,os,shutil,threading,subprocess,tempfile
from pathlib import Path
from http.server import ThreadingHTTPServer
from functools import partial
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
from review_factory import ROOT,Quiet

BASE='51f982ec292951f38f07ff224613aa851e091a7f'
def compare(out):
    out.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
        old=Path(d)
        # Reuse unchanged source assets; replace every modified baseline input.
        for folder in ('src','factory','assets/models','assets/textures','docs/factory','vendor'):
            dest=old/folder
            if folder in ('src','factory','assets/models'):shutil.copytree(ROOT/folder,dest)
            else:dest.parent.mkdir(exist_ok=True,parents=True);dest.symlink_to(ROOT/folder,target_is_directory=True)
        for f in ('src/giants.js','src/actors.js','src/lod.js','src/capture.js','assets/models/giant-forms.json','assets/models/giant-forms.png'):
            (old/f).write_bytes(subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+f]))
        shutil.copy(ROOT/'character-lab.html',old)
        lab=old/'factory/lab.js';lab.write_text(lab.read_text().replace('const names=forms.meta.profiles.map(p=>p.name);','const names=Array.from({length:10},(_,i)=>String(i));forms.clips=[];forms.meta.files={shared:0,skins:names.map(()=>0)};'))
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        pages=[];servers=[]
        for root in [old,ROOT]:
            srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));servers.append(srv);threading.Thread(target=srv.serve_forever,daemon=True).start()
            pg=browser.new_page(viewport={'width':1000,'height':650});pg.goto(f'http://127.0.0.1:{srv.server_port}/character-lab.html');pg.wait_for_function('window.studio',timeout=90000);pages.append(pg)
        def snap(pg,i,v,clip='idle',t=.7):
            data=pg.evaluate('args=>studio.shot(...args)',[i,v,clip,t]);return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
        font=ImageFont.truetype('DejaVuSans.ttf',18)
        for k,view in enumerate(['quarter','face']):
            columns=[]
            for pg,i,title in [(pages[0],4,'Version initiale · Titan de 3 m'),(pages[1],0,'Titan Factory · Le Désarticulé')]:
                im=snap(pg,i,view);im.thumbnail((340,390));col=Image.new('RGB',(340,420),'#202522');col.paste(im,((340-im.width)//2,0));ImageDraw.Draw(col).text((8,392),title,font=font,fill='white');columns.append(col)
            if k==0:sheet=Image.new('RGB',(680,840))
            for x,col in enumerate(columns):sheet.paste(col,(x*340,k*420))
        sheet.save(out/'comparaison.webp',quality=90)
        frames=[]
        for n in range(32):
            pair=Image.new('RGB',(520,315),'#202522')
            for j,(pg,i,clip) in enumerate([(pages[0],4,'walk'),(pages[1],0,'CMU_Stride')]):
                im=snap(pg,i,'quarter',clip,n/24);im.thumbnail((260,290));pair.paste(im,(j*260+(260-im.width)//2,0));ImageDraw.Draw(pair).text((j*260+8,292),['Version initiale','Le Désarticulé'][j],font=font,fill='white')
            frames.append(pair)
        frames[0].save(out/'marche.webp',save_all=True,append_images=frames[1:],duration=42,loop=0,quality=78)
        browser.close()
        for srv in servers:srv.shutdown()
if __name__=='__main__':compare(ROOT/'docs/factory')
