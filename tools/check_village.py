"""Check the two solo starts, population, dialogue, and object pursuit in Chromium."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from check_breach import instrument
from check_titan_factory import serve
chrome=os.environ.get('CHROME_BIN')
flags=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']
with serve(Path(__file__).resolve().parents[1]) as url, sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=chrome,args=flags)
 p=b.new_page(viewport={'width':960,'height':590},has_touch=True)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.add_init_script('localStorage.setItem("teh-settings-v1",JSON.stringify({quality:"low",sound:false,music:false}))')
 instrument(p);p.goto(url+'?safe=1&diagnostics=1')
 p.wait_for_function('window.gameLoaded',timeout=90000)
 p.locator('#play').tap()
 result=p.evaluate("""async() => {
  const {districtAt}=await import('./src/city-plan.js');
  const g=window.g;
  const districts={};
  for(const t of g.titans){if(t.role!=='inside')continue;const d=districtAt(t.pos.x,t.pos.z);districts[d]=(districts[d]??0)+1;}
  return {mode:g.mode,z:g.player.root.position.z,total:g.titans.length,
    people:g.city.people.length,districts,groups:[...new Set(g.city.people.map(n=>n.group))],
    coats:new Set(g.city.people.map(n=>n.coat)).size,jobs:new Set(g.city.people.map(n=>n.job)).size};
 }""")
 print('Village',result,flush=True)
 assert result['mode']=='solo' and 48<result['z']<51
 assert result['total']==100 and len(result['districts'])==7 and sum(result['districts'].values())>=65,result
 assert result['people']==288 and len(result['groups'])==3 and result['coats']>=8 and result['jobs']==12,result
 p.evaluate("""() => {
  for(const t of g.titans){ t.role='entrant';t.entryAt=g.time+60; }
  const n=g.city.people[0]; n.p.set(0,0,46.6);n.mode='walk';n.dead=false;n.chatUntil=g.time+20;
  g.life.menuFor(-1);
 }""")
 p.get_by_role('button',name='Parler',exact=True).tap()
 p.locator('#dialogue-bubble').wait_for(state='visible')
 assert p.locator('#dialogue-bubble strong').inner_text()=='Toi'
 p.locator('#dialogue-next').tap()
 assert p.locator('#dialogue-bubble strong').inner_text()!='Toi'
 p.locator('#dialogue-close').tap()
 p.locator('#dialogue-bubble').wait_for(state='hidden')
 print('Dialogue verified',flush=True)
 p.evaluate("""() => {
  g.roundStart-=3500;
  g.player.root.position.set(0,0,49);g.yaw=0;g.pitch=0;
  const t=g.titans[0];
  t.pos.set(0,0,35);t.role='inside';t.path=[t.pos.clone()];t.index=0;
  t.behavior.state='observe';t.behavior.until=g.time+8;
  const e=g.life.entities.find(e=>e.kind==='chat');
  e.p.set(0,0,48.1);e.rest=15;g.life.execute(0,e.id,'take');
  window.held=e.id;
  g.titanRuntime.reindexAt=0;
 }""")
 assert p.evaluate('g.life.heldBy(0)?.id===held')
 p.locator('#drop-object').tap()
 p.wait_for_function('!g.life.heldBy(0)&&!g.life.entities[held].flight')
 p.evaluate("""() => {
  const e=g.life.entities[held];
  e.p.set(0,0,48.3);e.rest=20;
  g.life.execute(0,e.id,'take');g.titanRuntime.reindexAt=0;
 }""")
 p.locator('#city-interact').tap()
 p.wait_for_function('g.titans[0].behavior.provocation?.target===g.humanTarget',timeout=20000)
 p.wait_for_function("g.titans[0].chasing && g.titans[0].actor.current==='run'")
 assert p.locator('#titans-remaining').inner_text()=='100/100'
 print('Pick up, put down, throw, hit and pursuit verified',flush=True)
 p.evaluate('g.menu()')
 p.locator('#invasion-menu').tap()
 assert p.evaluate("g.mode==='survival'&&g.player.root.position.z<-275")
 print('Survival starts at the breach',flush=True)
 assert not errors,errors
 b.close()
