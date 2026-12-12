"""Run the city checks against the working tree with a local Chromium executable."""
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}/"
server = subprocess.Popen([sys.executable, str(root / "tools/serve_lan.py"),
                           "--port", str(port), "--bind", "127.0.0.1"])
errors = []
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN") or shutil.which("google-chrome"),
            args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
                  "--disable-dev-shm-usage", "--disable-background-timer-throttling"])
        def client(offline=False):
            ctx = browser.new_context(viewport={"width": 800, "height": 480}, has_touch=True)
            page = ctx.new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            if not offline:
                def instrument(route):
                    response = route.fetch()
                    route.fulfill(response=response, body=response.text().replace(
                        "game=new Game(settings,showResults)", "game=window.g=new Game(settings,showResults)"))
                page.route("**/src/main.js", instrument)
            page.goto(url + ("?safe=1&offline=1" if offline else "?safe=1&touch=1"))
            page.wait_for_function("window.gameLoaded", timeout=120000)
            return page

        host = client()
        host.locator("#play").tap()
        host.wait_for_function("!document.querySelector('#city-interact').hidden")
        host.locator("#city-interact").tap()
        if not host.locator("[data-cmd=take]").is_visible():
            host.locator('#city-sheet [data-id="1"]').tap()
        host.locator("[data-cmd=take]").tap()
        host.wait_for_function("document.querySelector('#city-interact').textContent==='Lancer la poule'")
        host.locator("#city-interact").tap()
        host.wait_for_function("g.life.entities[1].owner<0&&!g.life.entities[1].flight")
        assert host.evaluate("g.life.entities[1].p.distanceTo(g.player.root.position)>2")
        print("Touch pickup, throw and landing verified", flush=True)
        result = host.evaluate("""async()=>{
          const {lotPoint,stairRuns}=await import('./src/city-plan.js');
          const {collide,groundAt,shelterAt}=await import('./src/world.js');
          let doors=0;const blocked=[];
          for(const h of g.world.buildings)for(const side of [-1,1]){
            let clear=true;
            for(let u=6.9;u>=4.75;u-=.22){const pt=lotPoint(h,0,side*u),p={...pt,y:h.base};
              collide(p);if(Math.hypot(p.x-pt.x,p.z-pt.z)>.22){clear=false;break;}}
            if(clear)doors++;else blocked.push([h.id,side,h.x,h.z]);
          }
          const heights=stairRuns.map(r=>{const p={x:r.x,y:0,z:r.z};
            for(let i=0;i<800;i++){p.x+=.1*r.dir;collide(p);p.y=groundAt(p.x,p.z,p.y);}return p.y;});
          const h=g.world.buildings[1],out=lotPoint(h,0,8.2),inside=lotPoint(h,0,2.4);
          const s=g.life.entities[0],player=g.player.root.position,t=g.titans[0];
          g.titans.forEach(t=>t.defeated=true);s.p.set(out.x,h.base,out.z);player.copy(s.p);
          g.life.execute(0,0,'follow');player.set(inside.x,h.base,inside.z);
          for(let i=0;i<220;i++){g.time+=.05;g.life.updateEntity(s,.05);}
          const followed=shelterAt(s.p)===h;
          s.p.set(2,0,51);player.copy(s.p);t.defeated=false;t.role='inside';t.pos.set(2,0,55);
          g.life.execute(0,0,'attack');let cable=false;
          for(let i=0;i<160&&!t.defeated;i++){g.time+=.04;g.life.updateEntity(s,.04);cable||=!!s.cable;}
          return {houses:g.world.buildings.length,doors,blocked,heights,followed,cable,defeated:t.defeated};
        }""")
        print(result, flush=True)
        assert result["houses"] > 1000 and result["doors"] == 2 * result["houses"]
        assert result["heights"][0] > 41 and result["heights"][1] > 41 and result["followed"] and result["cable"] and result["defeated"]
        host.evaluate("""async() => {
          const {STABLE}=await import('./src/city-plan.js');
          g.start(0,0,'solo');
          g.player.root.position.set(STABLE.x-3.5,0,STABLE.z-2.7);
        }""")
        host.locator("#mount-horse").tap()
        host.wait_for_function("!!g.life.mounted")
        distance = host.evaluate("""() => {
          const horse=g.life.mounted,input=g.controls.vector;
          g.yaw=0;
          const measures=[false,true].map(running=>{
           horse.p.set(0,0,36);
           g.controls.vector=()=>({x:0,y:1,running});
           for(let i=0;i<30;i++)g.updatePlayer(1/60);
           return 36-horse.p.z;
          });
          g.controls.vector=input;
          return measures;
        }""")
        assert abs(distance[0]-3.2375)<.05 and abs(distance[1]-5.92)<.05,distance
        host.keyboard.press("h")
        host.wait_for_function("!g.life.mounted && g.onGround")
        print("Stable, mounting, walk, gallop and dismount verified", flush=True)
        escorted = host.evaluate("""async() => {
          const {shelterAt}=await import('./src/world.js');
          const a=g.adventure,n=a.npcs.farmer,p=g.player.root.position;
          const {house,door,destination}=a.refuge;
          g.elapsed=120;g.invasion.tick(.016);
          const mission=a.handle('talk:farmer').find(q=>q.id==='escort');
          a.advance(mission,'talk:farmer',n);g.life.dialogue.close();
          p.copy(door);
          for(let i=0;i<120&&n.p.distanceTo(door)>1;i++){g.time+=.1;a.lead(n,.1);}
          p.copy(destination);
          for(let i=0;i<100&&n.adventureFollowing;i++){g.time+=.1;a.lead(n,.1);}
          return shelterAt(n.p)===house&&a.log.get(mission)===2;
        }""")
        assert escorted
        print("Resident crossed the refuge door and completed the escort", flush=True)
        print("Checking Titan persistence and behavior", flush=True)
        host.goto(url + "?safe=1&diagnostics=1")
        host.wait_for_function("window.gameLoaded", timeout=120000)
        host.locator("#play").tap()
        lod = host.evaluate("""() => {
          const g=window.g,t=g.titans[0],root=t.actor.root;
          g.elapsed=120;g.invasion.tick(.016);
          const before=t.pos.clone(),camera=g.camera,saved=camera.position.clone();
          camera.position.copy(t.pos).addScalar(115);camera.lookAt(t.pos);camera.updateMatrixWorld();
          g.titanVisibility(camera,'low');
          const rendered=root.visible&&t.inView&&g.titanRendering.instances>0;
          camera.lookAt(camera.position.clone().multiplyScalar(2));camera.updateMatrixWorld();
          g.titanVisibility(camera,'low');
          const culled=root.visible&&!t.inView;
          t.entryAt=g.time;
          for(let i=0;i<20;i++){g.time+=.05;g.updateTitans(.05);}
          const moved=t.pos.distanceTo(before)>.1;
          camera.position.copy(saved);g.updateCamera(.016,true);
          return {rendered,culled,moved};
        }""")
        assert all(lod.values()), lod
        host.get_by_role("button", name="Tester une poursuite", exact=True).tap()
        host.wait_for_function(
            "['complete','timeout'].includes(document.querySelector('#titan-diagnostics').dataset.stage)",
            timeout=120000)
        diagnostic = host.locator("#titan-diagnostics")
        states = diagnostic.get_attribute("data-states").split(",")
        assert diagnostic.get_attribute("data-stage") == "complete", diagnostic.inner_text()
        assert {"pursue", "attack", "inspect", "search-shelter"}.issubset(states), states
        assert diagnostic.get_attribute("data-fixture-fled") == "true"
        assert diagnostic.get_attribute("data-fixture-sheltered") == "true"
        assert int(diagnostic.get_attribute("data-grabs")) >= 1
        assert int(diagnostic.get_attribute("data-damaged")) >= 1
        persisted = host.evaluate("""() => {
          const g=window.g,h=g.diagnostics.house,stage=h.damage;
          for(let i=0;i<25;i++){g.time+=.1;g.updateTitans(.1);g.city.tick(.1,true);}
          return h.damage>=stage;
        }""")
        assert persisted
        reopened = host.evaluate("""async () => {
          const {collide}=await import('./src/world.js');
          const g=window.g,h=g.diagnostics.house;
          const before={x:h.x,y:h.base,z:h.z};
          collide(before,.45,true);
          while(h.damage<4)g.city.damage(h);
          const after={x:h.x,y:h.base,z:h.z};
          collide(after,.45,true);
          return Math.hypot(before.x-h.x,before.z-h.z)>.4&&Math.hypot(after.x-h.x,after.z-h.z)<.01;
        }""")
        assert reopened
        print("Silhouette beyond 134 m, off-camera movement, chase, grab, persistent damage and reopened collision verified", flush=True)
        host.evaluate("g.menu()")
        guest = client()
        for mode in ("race", "duel"):
            for page in (host, guest):
                page.locator("#" + mode + "-menu").tap()
                page.wait_for_function("document.querySelector('#link-help')?.textContent.includes('Wi-Fi disponible')")
            host.locator("#host-human").tap()
            host.wait_for_function("document.querySelector('#signal-out').value.length>0")
            guest.locator("#join-room").tap()
            guest.locator("#signal-in").fill(host.locator("#signal-out").input_value())
            guest.locator("#signal-accept").tap()
            for page in (host, guest):
                page.wait_for_function("g.duel.active")
            assert host.evaluate("g.eggs.map(e=>e.x)") == guest.evaluate("g.eggs.map(e=>e.x)")
            assert host.evaluate("g.titans.map(t=>t.profile.id)") == guest.evaluate("g.titans.map(t=>t.profile.id)")
            if mode == "race":
                guest.evaluate("g.player.root.position.set(1.7,0,45.8)")
                host.wait_for_function("g.duel.race.other.root.position.z<46")
                guest.evaluate("g.life.command(1,'take')")
                for page in (host, guest):
                    page.wait_for_function("g.life.entities[1].owner===1")
                guest.evaluate("g.life.command(1,'throw')")
                for page in (host, guest):
                    page.wait_for_function("g.life.entities[1].owner===-1")
                guest.evaluate("""async() => {
                  const {STABLE}=await import('./src/city-plan.js');
                  g.player.root.position.set(STABLE.x-3.5,0,STABLE.z-2.7);
                }""")
                host.wait_for_function("g.duel.race.other.root.position.z>65")
                guest.locator("#mount-horse").tap()
                for page in (host, guest):
                    page.wait_for_function("!!g.life.horseFor(1)")
                guest.keyboard.down("w")
                try:
                    host.wait_for_function("g.life.horseFor(1)?.p.z<64")
                finally:
                    guest.keyboard.up("w")
                guest.keyboard.press("h")
                for page in (host, guest):
                    page.wait_for_function("!g.life.horseFor(1)")
                print("Guest mounted at the stable, moved and dismounted on both clients", flush=True)
            else:
                recovery = host.evaluate("""() => {
                  const g=window.g,t=g.duel.t;
                  const scout=g.life.entities.find(e=>e.kind==='éclaireur');
                  const saved={time:g.time,position:scout.p.clone(),order:scout.order,
                    target:scout.target,owner:scout.owner,stunned:t.stunnedUntil};
                  const aim=()=>scout.p.copy(t.pos).add({
                    x:-Math.sin(t.actor.root.rotation.y)*1.1,y:t.height*.82,z:-Math.cos(t.actor.root.rotation.y)*1.1
                  });
                  scout.owner=-1;scout.order='attack';scout.target=t.id;
                  t.defeated=false;t.stunnedUntil=g.time+4;
                  aim();g.life.scout(scout,0);
                  const canRecover=!t.defeated;
                  g.time=t.stunnedUntil+1.3;
                  aim();g.life.scout(scout,0);
                  const remainsVulnerable=!t.defeated&&t.stunnedUntil>g.time;
                  g.time=saved.time;scout.p.copy(saved.position);
                  scout.order=saved.order;scout.target=saved.target;scout.owner=saved.owner;
                  t.defeated=false;t.stunnedUntil=saved.stunned;
                  return {canRecover,remainsVulnerable};
                }""")
                assert all(recovery.values()), recovery
                print("Controlled Titan recovers and becomes vulnerable to scouts again", flush=True)
                guest.evaluate("g.duel.send({type:'move',x:1,z:0,yaw:0,run:true})")
                host.wait_for_function("g.duel.t.pos.x>.05")
            assert host.locator("#titans-remaining").inner_text() == "100/100"
            assert guest.locator("#titans-remaining").inner_text() == "100/100"
            removed = host.evaluate("g.defeatTitan(g.titans[99])&&!g.defeatTitan(g.titans[99])")
            assert removed
            guest.wait_for_function("g.titans[99].defeated&&document.querySelector('#titans-remaining').textContent==='99/100'")
            assert host.locator("#titans-remaining").inner_text() == "99/100"
            id = host.evaluate("""() => {
              const g=window.g,h=g.world.buildings.find(b=>b.id%3!==1&&!b.damage);
              g.city.damage(h);g.city.damage(h);return h.id;
            }""")
            guest.wait_for_function("id=>g.world.buildings[id].damage===2", arg=id)
            assert guest.evaluate("g.routes.revision") > 1
            host.evaluate("g.menu()")
            guest.wait_for_function("g.state==='menu'")
            print(mode, "two clients verified", flush=True)
        host.context.close()
        guest.context.close()
        offline = client(True)
        offline.evaluate("navigator.serviceWorker.ready")
        offline.wait_for_function("!!navigator.serviceWorker.controller")
        offline.context.set_offline(True)
        offline.goto(url + "launch.html")
        offline.wait_for_function("window.gameLoaded", timeout=120000)
        offline.locator("#play").tap()
        offline.locator("#hud").wait_for(state="visible")
        offline.goto(url + "factory.html")
        offline.locator("#factory-status").wait_for(state="hidden", timeout=120000)
        assert offline.locator("#character option").count() >= 20
        print("Installed entry point and gallery started offline", flush=True)
        assert not errors, errors
        browser.close()
finally:
    server.terminate()
    server.wait()
