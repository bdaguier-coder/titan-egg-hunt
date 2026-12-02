"""Capture the same six frozen in-game viewpoints from two worktrees."""
import argparse
import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright

SHOTS = ("marche", "rue", "interieur", "muraille", "grappin", "titan")

FIXTURE = """async (shot) => {
 const {lotPoint,terrain} = await import('./src/city-plan.js');
 const game = window.g, camera = game.camera;
 if (game.state === 'menu') game.start(0);
 game.state = 'graphic-check';
 for (const id of ['menu','hud','touch-controls','sound-gate','toast'])
   document.getElementById(id)?.classList.add('hidden');
 const house = game.world.buildings[3];
 const at = (u,v,y) => {const p = lotPoint(house,u,v); return [p.x,house.base+y,p.z];};
 const views = {
   marche: [[4.5,2.6,8.5],[1,2.8,-13]],
   rue: [[-9,2.4,32],[-15,4,4]],
   interieur: [at(4.4,1.52,1.81),at(2.6,-4.6,1.53)],
   muraille: [[31,44.7,305],[17,18,142]],
   grappin: [[12,29,57],[3,12,16]],
   titan: [[1.0,2.3,41],[.7,5.2,55]]
 };
 const [from,to] = views[shot];
 camera.position.set(...from); camera.lookAt(...to); camera.updateMatrixWorld(true);
 game.player.root.visible = shot === 'grappin';
 game.player.root.position.set(...(shot === 'grappin' ? [10,23.5,48] :
   shot === 'interieur' ? at(3.55,1,0) : [from[0],terrain(from[0],from[2]),from[2]]));
 game.setEquipment(shot === 'grappin');
 game.player.setAnimation('jump',1); game.player.update(.18,0);
 game.titans.forEach((t,index) => {t.actor.root.visible = shot === 'titan' && index === 0;});
 if (shot === 'titan') {
   const t = game.titans[0];
   t.pos.set(.6,terrain(.6,55),55); t.actor.root.rotation.y = Math.PI;
   t.actor.setAnimation('walk',1); t.actor.update(.24,0);
 }
 game.rope.visible = shot === 'grappin';
 if (game.rope.visible) {
   const line = game.rope.geometry.attributes.position;
   line.setXYZ(0,10,24.9,48); line.setXYZ(1,3,14,16); line.needsUpdate = true;
 }
}"""

def capture(browser, root, output, profile, shadow):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(port),
                               "--bind", "127.0.0.1", "--directory", str(root)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for attempt in range(50):
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=.2):
                    break
            except OSError:
                time.sleep(.05)
        page = browser.new_page(viewport={"width": 960, "height": 540}, device_scale_factor=1)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text)
                if message.type == "error" and "THREE.WebGL" in message.text else None)
        def instrument(route):
            response = route.fetch()
            route.fulfill(response=response, body=response.text().replace(
                "game=new Game(settings,showResults)", "game=window.g=new Game(settings,showResults)"))
        page.route("**/src/main.js", instrument)
        page.add_init_script(f"localStorage.setItem('teh-settings-v1','{{\"quality\":\"{profile}\",\"stable\":true,\"sound\":false}}')")
        page.goto(f"http://127.0.0.1:{port}/?diagnostics=1")
        page.wait_for_function("window.gameLoaded", timeout=120000)
        if shadow:
            page.evaluate("""() => {
              if (g.graphics) {g.software=false;g.applyQuality();}
              g.renderer.setPixelRatio(.8);
              g.sun.castShadow=g.renderer.shadowMap.enabled=true;
              g.sun.shadow.mapSize.set(1024,1024);
            }""")
        output.mkdir(parents=True, exist_ok=True)
        stats = {}
        for shot in SHOTS:
            page.evaluate(FIXTURE, shot)
            page.wait_for_timeout(650)
            page.locator("#game-canvas").screenshot(path=output / f"{shot}.png", timeout=60000)
            frames = page.evaluate("""async () => {
              const frames = [];
              let last = await new Promise(requestAnimationFrame);
              for (let i=0;i<8;i++) {
               const now=await new Promise(requestAnimationFrame); frames.push(now-last);last=now;
              }
              return frames;
            }""")
            stats[shot] = page.evaluate("""() => {
              const r=g.renderer;
              return {buffer:[r.domElement.width,r.domElement.height],
               textures:r.info.memory.textures,geometries:r.info.memory.geometries,
               calls:r.info.render.calls,triangles:r.info.render.triangles,
               renderer:r.getContext().getParameter(r.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
            }""")
            stats[shot]["medianFrameMs"] = round(median(frames), 1)
            print(shot, stats[shot], flush=True)
        if errors:
            raise RuntimeError(errors)
        (output / "mesures.json").write_text(json.dumps(stats, indent=2) + "\n")
        page.close()
    finally:
        server.terminate()
        server.wait()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tree", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--profile", default="high")
    parser.add_argument("--shadows", action="store_true", help="Enable shadows at 1024 px in both software-rendered versions")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN") or shutil.which("chromium"),
            args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        capture(browser, args.tree.resolve(), args.output.resolve(), args.profile, args.shadows)
