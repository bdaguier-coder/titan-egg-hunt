"""Automatically write standalone skinned GLBs (the game streams shared components)."""
import argparse,base64,json,os,shutil,threading,struct
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from review_factory import Quiet,ROOT

def export(out):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or shutil.which('chromium'),
            args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/character-lab.html')
        page.wait_for_function('window.studio',timeout=120000)
        for i in range(10):
            data=page.evaluate("""async i=>{const blob=new Blob([await studio.exportModel(i,false)]);
               const reader=new FileReader();return new Promise(resolve=>{reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob)})}""",i)
            b=base64.b64decode(data);n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n])
            assert len(g['animations'])>=60 and g['skins'] and any('targets' in p for m in g['meshes'] for p in m['primitives'])
            (out/f'titan-{i}.glb').write_bytes(b);print(i,len(b),len(g['animations']),flush=True)
        browser.close()
    server.shutdown()
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);export(p.parse_args().out)
