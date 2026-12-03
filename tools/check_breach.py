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
     saved:inv.saved,escorts:inv.escorted,victimDead:n.dead,cap:100,active:g.titans.length,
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
    page.evaluate(GEOMETRY, True)
    page.locator("#radar-breach").wait_for(state="visible")
    assert page.locator("#radar-breach").inner_text() == "Brèche 362 m"
    assert page.evaluate("g.player.root.position.z === 49 && !g.supplies.equipped")
    assert page.evaluate("g.life.entities.filter(e=>e.kind==='éclaireur').length") == 4
    assert page.locator('#titans-remaining').inner_text() == '100/100'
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
    page.wait_for_function('g.mode==="survival"&&g.state==="playing"')
    page.evaluate(GEOMETRY, True)
    assert page.locator(".menu-nav .primary").get_attribute("id") == "play"
    page.wait_for_function("g.invasion.opening && g.titans.filter(t=>t.inView).length >= 18")
    if output:
        page.screenshot(path=output / "00-ouverture.jpg", type="jpeg", quality=83)
    page.wait_for_function("g.invasion.entered>=12", timeout=45000)
    page.wait_for_function("g.titans.some(t=>t.inView && t.resident)", timeout=45000)
    initial = page.evaluate('({titans:g.titans.length,gear:g.supplies.equipped,gas:g.supplies.gas})')
    assert initial["titans"] == 100 and initial["gear"] and initial["gas"] == 30, initial
    page.locator("#titan-diagnostics button").filter(has_text="Tester l’invasion").click()
    page.wait_for_function('g.mode==="breach-test"&&g.invasion.observe')
    page.evaluate("() => {window.breachReport=(" + WATCH + ")();}")
    stages = {
        "01-franchissement": "g.titans[0].pos.z>-315",
        "02-panique": "g.invasion.entered>=1&&g.city.people.filter(n=>n.mode==='flee').length>=8",
        "03-debattement": "g.city.people[0].held&&g.time-g.city.people[0].start>1.3",
        "05-issue": "g.city.people[0].dead&&g.invasion.eaten>=1",
    }
    if output:
        for name, predicate in stages.items():
            page.wait_for_function(f"({predicate}) || g.time-g.invasion.started>=18", timeout=90000)
            if page.evaluate(predicate):
                page.screenshot(path=output / f"{name}.jpg", type="jpeg", quality=83)
    report = page.evaluate("window.breachReport")
    report["comparison"] = {"survival": stats(baseline), "invasion": stats(report.pop("frames"))}
    assert report["entered"] >= 3 and report["eaten"] >= 1 and report["victimDead"], report
    assert report["escorts"] >= 1, report
    report["rescueFixture"] = page.evaluate("""() => {
     const t=g.titans[31], n=g.city.people[90];
     const scout=g.life.entities.find(e=>e.invasionDuty===0);
     t.role='inside';t.defeated=false;t.pos.set(0,0,49);
     t.actor.root.rotation.y=0;t.behavior.state='attack';
     n.dead=false;n.held=null;n.p.set(0,0,51);
     scout.rescueAt=0;scout.owner=-1;scout.order='';scout.p.set(3,0,49);
     const saved=g.invasion.saved;
     g.city.hold(t,n);
     g.titanRuntime.titans.rebuild([t]);
     const intervened=g.invasion.scout(scout,0);
     g.city.poseAttacks(true);
     return intervened&&!t.defeated&&!n.dead&&!n.held&&g.invasion.saved===saved+1;
    }""")
    assert report["rescueFixture"], report
    h = report["history"]
    assert h["fleeing"] >= 8 and h["reactions"] and h["scouts"] and h["approach"], report
    assert h["lift"] >= 2 and h["handToMouth"] <= 1.7 and h["struggle"] >= .13, report
    assert initial["titans"] == report["active"] == report["cap"] == 100, report
    started = page.evaluate('g.invasion.started')
    page.locator("#pause").click()
    page.locator("#restart-pause").click()
    page.wait_for_function('old=>g.mode==="breach-test"&&g.invasion.started>old&&g.invasion.eaten===0', arg=started)
    assert page.locator('#titans-remaining').inner_text() == '100/100'
    page.locator("#pause").click()
    page.locator("#quit").click()
    page.locator("#play").click()
    page.evaluate(GEOMETRY, True)
    report["population"] = page.evaluate("""async() => {
     const {districtAt}=await import('./src/city-plan.js');
     g.start(0,0,'solo');
     const initialCount=g.titans.length;
     const initialInside=g.titans.filter(t=>t.role==='inside').length;
     const initialIDs=g.titans.map(t=>t.id).join();
     const t=g.titans[99], p=g.titans[70].pos.clone();
     const first=g.defeatTitan(t), second=g.defeatTitan(t);
     const count=document.querySelector('#titans-remaining').textContent;
     g.invasion.testing=true;
     const marks=[],frame=[];
     for(let i=0;i<1500;i++){
      const before=performance.now();
      g.time+=.1;g.updateTitans(.1);
      frame.push(performance.now()-before);
      if(i%100===99)marks.push(g.invasion.entered+initialInside);
     }
     frame.sort((a,b)=>a-b);
     const districts={};
     for(const titan of g.titans){
      if(titan.defeated||titan.role!=='inside')continue;
      const zone=districtAt(titan.pos.x,titan.pos.z);
      districts[zone]=(districts[zone]??0)+1;
     }
     return {initialCount,initialInside,first,second,count,marks,districts,
      alive:g.titans.filter(t=>!t.defeated).length,dead:t.defeated,
      stableIDs:initialIDs===g.titans.map(t=>t.id).join(),
      distantMovement:g.titans[70].pos.distanceTo(p),
      stillOutside:g.titans.filter(t=>!t.defeated&&t.role==='entrant').map(t=>[t.id,t.pos.x,t.pos.z]),
      simulationP50:frame[750],simulationP95:frame[1425]};
    }""")
    p = report["population"]
    assert p["initialCount"] == 100 and p["initialInside"] >= 65, p
    assert p["first"] and not p["second"] and p["count"] == "99/100", p
    assert p["alive"] == 99 and p["dead"] and p["stableIDs"], p
    assert p["distantMovement"] > 20 and p["marks"][-1] == 100, p
    assert len(p["districts"]) >= 4, p
    report["gaits"] = page.evaluate("""async() => {
     const {poseTitanGait,advanceGait,GAITS}=await import('./src/titan-gait.js');
     const {terrain}=await import('./src/city-plan.js');
     const bones=['pelvis','spine_03','head','upperarm_l','upperarm_r','lowerarm_r','hand_l','index_01_l',
     'middle_01_l','thigh_l','calf_r','foot_r','ball_r'];
     return g.titans.slice(0,12).map(t=>{
      const a=t.actor.ensure();
      t.actor.setAnimation('run');
      for(let i=0;i<8;i++)advanceGait(t,.12,t.height*.078);
      t.lockFeet=true;
      a.update(.3,0);
      const before=bones.map(name=>a.bones[name].quaternion.clone());
      poseTitanGait(t,terrain);
      const changed=bones.filter((name,i)=>a.bones[name].quaternion.angleTo(before[i])>.015);
      const valid=bones.every(name=>a.bones[name].quaternion.toArray().every(Number.isFinite));
      t.actor.release();
      return {style:GAITS[t.profile.gait][0],changed,valid};
     });
    }""")
    assert len({gait["style"] for gait in report["gaits"]}) == 12, report["gaits"]
    assert all(gait["valid"] and len(gait["changed"]) >= 4 for gait in report["gaits"]), report["gaits"]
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
