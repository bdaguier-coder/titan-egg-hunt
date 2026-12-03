"""Verify the breach, its simulation, rendering and solo mode in Chromium."""
import argparse
import json
import os
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright
from check_titan_factory import serve


GEOMETRY = """async expected => {
 const {Vector3,Raycaster}=await import('./vendor/three.module.js');
 const {terrain}=await import('./src/city-plan.js');
 const {collide}=await import('./src/world.js');
 const {BREACH_Z}=await import('./src/fort.js');
 const start=new Vector3(0,0,BREACH_Z-12), end=new Vector3(0,0,BREACH_Z+11);
 const routes=g.routes;
 const usable=routes.clear(start,end,1.35);
 if(usable!==expected)throw Error('Incorrect gate clearance');
 const outside=start.clone();outside.y=terrain(outside.x,outside.z);collide(outside,1.35,true);
 if((outside.z===start.z)!==expected)throw Error('Incorrect exterior boundary');
 if(expected){
  const path=routes.route(start,end,1.35);
  if(!path.some(p=>p.z<BREACH_Z)||!path.some(p=>p.z>BREACH_Z))throw Error('No navigation path through the wall');
  const masonry=new Vector3(27,0,BREACH_Z);
  masonry.y=terrain(masonry.x,masonry.z);collide(masonry,1.35,true);
  if(masonry.z===BREACH_Z&&masonry.x===27)throw Error('Surviving wall has no collision');
 }
 const beam=new Raycaster(new Vector3(0,25,BREACH_Z-10),new Vector3(0,0,1),.01,18);
 const hits=beam.intersectObjects(g.world.candidates(beam),false).length;
 if((hits===0)!==expected)throw Error('Incorrect sight ray at the gate');
 return routes.revision;
}"""

WATCH = """() => {
 const started=g.invasion.started,last={};
 const frames=[],history={fleeing:0,scouts:0,lift:0,handToMouth:1e6,struggle:0,held:0,reactions:0,approach:0};
 return new Promise(resolve=>{
  function collect(now){
   const inv=g.invasion,n=g.city.people[0],t=n.held;
   history.fleeing=Math.max(history.fleeing,g.city.people.filter(n=>!n.held&&!n.dead&&n.mode==='flee').length);
   history.scouts=Math.max(history.scouts,g.life.entities.filter(e=>e.intervening).length);
   history.reactions=Math.max(history.reactions,inv.witnesses);
   history.approach+=Number(g.titans.some(t=>t.behavior.state==='pursue'));
   if(t){
    history.held++;
    const wrist=t.actor.point('hand_r'),mouth=t.jaw?.mouth();
    history.lift=Math.max(history.lift,n.p.y-n.origin.y);
    if(mouth&&g.time-n.start>2.9)history.handToMouth=Math.min(history.handToMouth,wrist.distanceTo(mouth));
    const rig=g.city.detail.find(r=>r.pivot.visible&&r.pivot.position.distanceTo(n.p)<.001);
    if(rig)history.struggle=Math.max(history.struggle,Math.abs(rig.pivot.rotation.z));
   }
   if(last.time!==undefined){
    const {triangles,calls}=g.renderer.info.render;
    frames.push({fps:1000/(now-last.time),triangles,calls});
   }
   last.time=now;
   if(g.time-started>=18){
    resolve({history,frames,elapsed:g.time-started,entered:inv.entered,eaten:inv.eaten,
     saved:inv.saved,escorts:inv.escorted,victimDead:n.dead,cap:inv.roster.limit,active:g.titans.length,
     software:g.software,buffer:[g.renderer.domElement.width,g.renderer.domElement.height]});
   }else requestAnimationFrame(collect);
  }
  requestAnimationFrame(collect);
 });
}"""


def instrument(page):
    def replace(route):
        response = route.fetch()
        route.fulfill(response=response, body=response.text().replace(
            "game=new Game(settings,showResults)", "game=window.g=new Game(settings,showResults)"))
    page.route("**/src/main.js", replace)


def stats(samples):
    return {key: round(median(s[key] for s in samples), 1) for key in ("fps", "triangles", "calls")}


def check(browser, url, output):
    context = browser.new_context(viewport={"width": 960, "height": 590}, has_touch=True, device_scale_factor=1)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("websocket", lambda socket: errors.append(f"Unexpected socket in solo: {socket.url}"))
    page.add_init_script('localStorage.setItem("teh-settings-v1",JSON.stringify({quality:"low",sound:false,music:false,intense:false,stable:true}))')
    instrument(page)
    page.goto(url + "?diagnostics=1")
    page.locator("#play").click(timeout=90000)
    page.wait_for_function('document.body.dataset.gameState==="playing"')
    page.evaluate(GEOMETRY, False)
    baseline = page.evaluate("""() => new Promise(resolve=>{
     const frames=[];let last;
     function tick(now){if(last!==undefined){
      const {triangles,calls}=g.renderer.info.render;frames.push({fps:1000/(now-last),triangles,calls});
     }last=now;if(frames.length<24)requestAnimationFrame(tick);else resolve(frames);}
     requestAnimationFrame(tick);
    })""")
    page.locator("#pause").click()
    page.locator("#quit").click()
    page.locator("#invasion-menu").click()
    page.wait_for_function('g.mode==="invasion"&&g.state==="playing"')
    page.evaluate(GEOMETRY, True)
    page.wait_for_function('g.invasion.entered>=1', timeout=45000)
    initial = page.evaluate('({titans:g.titans.length,gear:g.supplies.equipped,gas:g.supplies.gas})')
    assert initial["gear"] and initial["gas"] == 30, initial
    page.locator("#titan-diagnostics button").filter(has_text="Tester l’invasion").click()
    page.wait_for_function('g.mode==="breach-test"&&g.invasion.observe')
    page.evaluate("() => {window.breachReport=(" + WATCH + ")();}")
    stages = {
        "01-franchissement": "g.titans[0].pos.z>-315&&g.titans[0].pos.z<-309",
        "02-panique": "g.invasion.entered>=1&&g.city.people.filter(n=>n.mode==='flee').length>=8",
        "03-debattement": "g.city.people[0].held&&g.time-g.city.people[0].start>1.3",
        "04-machoire": "g.city.people[0].held&&g.time-g.city.people[0].start>2.8&&g.time-g.city.people[0].start<3.48",
        "05-issue": "g.city.people[0].dead&&g.invasion.eaten>=1",
    }
    for name, predicate in stages.items():
        page.wait_for_function(predicate, timeout=60000)
        if output:
            page.screenshot(path=output / f"{name}.jpg", type="jpeg", quality=83)
    report = page.evaluate("window.breachReport")
    report["comparison"] = {"survival": stats(baseline), "invasion": stats(report.pop("frames"))}
    assert report["entered"] >= 3 and report["eaten"] >= 1 and report["victimDead"], report
    assert report["saved"] >= 1 and report["escorts"] >= 1, report
    h = report["history"]
    assert h["fleeing"] >= 8 and h["reactions"] and h["scouts"] and h["approach"], report
    assert h["lift"] >= 2 and h["handToMouth"] <= 1.7 and h["struggle"] >= .13, report
    assert initial["titans"] <= report["active"] <= report["cap"], report
    page.locator("#pause").click()
    page.locator("#restart-pause").click()
    page.wait_for_function('g.mode==="breach-test"&&g.invasion.entered===0&&g.invasion.eaten===0')
    page.locator("#pause").click()
    page.locator("#quit").click()
    page.locator("#play").click()
    page.evaluate(GEOMETRY, False)
    assert not errors, errors
    context.close()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
    with serve(Path(__file__).resolve().parents[1]) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN"),
            args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        report = check(browser, url, args.output)
        print(json.dumps(report, indent=2))
        if args.output:
            (args.output / "mesures.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
