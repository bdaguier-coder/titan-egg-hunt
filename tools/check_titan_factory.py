"""Verify the Titan Factory using the actual game and its gallery."""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import shutil
import socket
from statistics import median
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

FIXTURE = """async ([i, close]) => {
 const {terrain}=await import('./src/city-plan.js');
 if(g.state==='menu'){
   g.start(0);
   g.state='factory-check';
   for(const id of ['menu','hud','touch-controls','sound-gate','toast'])
     document.getElementById(id)?.classList.add('hidden');
 }
 const t=g.titans[i], h=t.height;
 g.titans.forEach((v,j)=>v.actor.root.visible=i===j);
 g.player.root.visible=false;
 t.pos.set(.6,terrain(.6,55),55);t.actor.root.rotation.y=Math.PI;
 t.actor.ensure?.();t.actor.model.visible=true;t.actor.setLOD(0);t.actor.setAnimation('idle');
 t.actor.update(.3,0);
 const y=t.pos.y;
 const skull=t.actor.point('head').y;
 g.camera.position.set(.6+h*(close?.095:.29),close?skull+.052*h:y+.56*h,55-h*(close?.31:1.26));
 g.camera.lookAt(.6,close?skull+.035*h:y+.52*h,55);
 g.camera.updateMatrixWorld(true);
}"""

CHECK = """async () => {
 const {aimedTarget,napePosition}=await import('./src/traversal.js');
 const {Raycaster,Vector3}=await import('./vendor/three.module.js');
 const {prepareJaw}=await import('./src/capture.js');
 g.start(0,0);
 g.state='factory-check';
 return g.titans.slice(0,3).map(t=>{
  const a=t.actor;a.ensure?.();
  t.pos.set(0,0,45);a.root.rotation.set(0,0,0);
  const skin=a.model.getObjectByProperty('isSkinnedMesh',true);
  const meshList=[];
  a.model.traverse(m=>{if(m.isSkinnedMesh)meshList.push(m);});
  const tris=[];
  for(let i=0;i<4;i++){a.setLOD(i);tris.push(meshList.filter(m=>m.visible).reduce((n,m)=>n+m.geometry.index.count/3,0));}
  if(!tris.every((count,i)=>count>0&&(!i||count<tris[i-1])))throw Error('LOD non décroissant '+tris);
  if(tris[0]>42000||tris[1]>20000||tris[2]>9500||tris[3]>4400)throw Error('Budget de triangles dépassé '+tris);
  a.setLOD(0);
  const {array:position}=skin.geometry.attributes.position;
  const neutral=position.slice();
  const poses={};
  for(const name of g.factory.expressions){
   a.titan.express(name,2);
   poses[name]=+(position.reduce((sum,v,i)=>sum+Math.abs(v-neutral[i]),0)).toFixed(4);
  }
  if(Object.values(poses).some(v=>v<=.1)||new Set(Object.values(poses)).size!==5)throw Error('Pose de visage inactive');
  a.titan.express('neutral',2);
  if(position.some((v,i)=>Math.abs(v-neutral[i])>.0001))throw Error('Retour neutre incorrect');
  a.setAnimation('walk');a.update(.15,0);
  const left=a.point('foot_l'),right=a.point('foot_r');
  a.update(.28,0);
  if(left.distanceTo(a.point('foot_l'))<.015||right.distanceTo(a.point('foot_r'))<.015)throw Error('Pieds immobiles');
  a.setAnimation('run');a.update(.2,0);
  if(a.current!=='run')throw Error('Course inactive');
  const reachable=a.point('hand_r').add(new Vector3(.25,.25,.35));
  a.reach(reachable);
  if(a.point('hand_r').distanceTo(reachable)>.30)throw Error('Prise de la main incorrecte');
  a.setAnimation('idle');a.update(.3,0);
  const back=new Vector3(0,t.height*.68,38);
  const ray=new Raycaster(back,new Vector3(0,0,1),.01,54);
  const hook=aimedTarget(ray,[],[t],back.clone());
  if(!hook?.rear||hook.titan!==t)throw Error('Accroche arrière indisponible');
  const nape=napePosition(t);
  if(nape.z>=t.pos.z||nape.y<t.height*.42)throw Error('Ancrage de la nuque incorrect');
  const jaw=prepareJaw(a);
  const closed=jaw.mouth(), before=skin.geometry.index.count;
  jaw.open(.7);
  const after=skin.geometry.index.count;
  jaw.open(0);
  jaw.dispose();
  if(!closed.toArray().every(Number.isFinite)||after>=before||before!==skin.geometry.index.count)throw Error('Articulation de la bouche incompatible');
  return {id:t.profile.id, height:t.height, radius:t.radius, tris, poses, jawTriangles:(before-after)/3};
 });
}"""


@contextmanager
def serve(root):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    command = [sys.executable, "-m", "http.server", str(port),
               "--bind", "127.0.0.1", "--directory", str(root)]
    with subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as server:
        try:
            for _ in range(50):
                try:
                    with socket.create_connection(("127.0.0.1", port), timeout=.2):
                        break
                except OSError:
                    time.sleep(.05)
            yield f"http://127.0.0.1:{port}/"
        finally:
            server.terminate()


def game(browser, url):
    page = browser.new_page(viewport={"width": 960, "height": 650}, device_scale_factor=1)
    def instrument(route):
        response = route.fetch()
        route.fulfill(response=response, body=response.text().replace(
            "game=new Game(settings,showResults)", "game=window.g=new Game(settings,showResults)"))
    page.route("**/src/main.js", instrument)
    page.add_init_script('localStorage.setItem("teh-settings-v1",JSON.stringify({quality:"high",stable:true,sound:false,music:false}))')
    page.goto(url + "?diagnostics=1")
    page.wait_for_function("window.gameLoaded", timeout=120000)
    return page


def gallery(browser, url, output, minimum):
    page = browser.new_page(viewport={"width": 1080, "height": 770}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url + "factory.html")
    page.locator("#factory-status").wait_for(state="hidden", timeout=120000)
    count = page.locator("#character option").count()
    assert count >= minimum
    page.select_option("#comparison", "la-cigogne")
    assert "14,6" in page.locator("#comparison-size").inner_text()
    if output:
        page.screenshot(path=output / "galerie.jpg", type="jpeg", quality=89)
    page.locator("#face").click()
    page.select_option("#expression", "surprise")
    page.locator("#rotate-right").click()
    assert page.locator("#face").get_attribute("aria-pressed") == "true"
    for profile in page.locator("#character option").evaluate_all("(options)=>options.map(o=>o.value)"):
        page.select_option("#character", profile)
    page.set_viewport_size({"width": 390, "height": 760})
    assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
    assert not errors, errors
    page.close()
    return count


def capture(page, output):
    output.mkdir(parents=True, exist_ok=True)
    stats = {"readyMs": page.evaluate("performance.now()")}
    for i in range(3):
        for close in (False, True):
            key = f"{i+1}-" + ("visage" if close else "silhouette")
            page.evaluate(FIXTURE, [i, close])
            page.locator("#game-canvas").screenshot(path=output / (key + ".jpg"), type="jpeg", quality=89)
            result = page.evaluate("""async () => {
              const intervals=[];const counts=[];let last=await new Promise(requestAnimationFrame);
              for(let i=0;i<14;i++){
                const next=await new Promise(requestAnimationFrame);
                const frame=g.renderer.info.render.frame;
                if(frame!==counts.at(-1)){if(counts.length)intervals.push(next-last);counts.push(frame);last=next;}
              }
              return {intervals,heapBytes:performance.memory?.usedJSHeapSize,...g.renderer.info.memory,...g.renderer.info.render};
            }""")
            intervals = result.pop("intervals")
            result["medianFrameMs"] = round(median(intervals),1) if intervals else None
            stats[key] = result
            print(key, result, flush=True)
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tree", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path)
    parser.add_argument("--baseline", action="store_true")
    parser.add_argument("--minimum", type=int, default=20)
    args = parser.parse_args()
    args.output = args.output.resolve() if args.output else None
    with serve(args.tree) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN") or shutil.which("google-chrome"),
            args=["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader",
                  "--disable-dev-shm-usage","--enable-precise-memory-info"])
        page = game(browser, url)
        stats = capture(page, args.output) if args.output else {}
        if not args.baseline:
            stats["prototypes"] = page.evaluate(CHECK)
            print(stats["prototypes"], flush=True)
            page.close()
            stats["galleryCount"] = gallery(browser, url, args.output, args.minimum)
            print(stats["galleryCount"], "Titans testés dans la galerie", flush=True)
        if args.output:
            (args.output / "mesures.json").write_text(json.dumps(stats, indent=2) + "\n")


if __name__ == "__main__":
    main()
