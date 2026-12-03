"""Exercise the public site and its signaling service from two independent Chrome processes."""
import os
import shutil

from playwright.sync_api import sync_playwright

GAME = 'https://bdaguier-coder.github.io/titan-egg-hunt/?safe=1'


def walk(page, key, axis, goal, sign):
    page.keyboard.down(key)
    try:
        page.wait_for_function(
            "([axis,goal,sign]) => sign * (Number(document.body.dataset.playerPosition.split(',')[axis]) - goal) >= 0",
            arg=[axis, goal, sign], timeout=30000)
    finally:
        page.keyboard.up(key)


def exercise(host, guest, mode, role):
    for page in (host, guest):
        page.locator('#' + mode).tap()
    host.locator('#host-' + role).tap()
    host.wait_for_function("document.querySelector('#signal-out').value.length === 10")
    code = host.locator('#signal-out').input_value()
    guest.locator('#join-room').tap()
    guest.locator('#signal-in').fill(code.lower())
    guest.locator('#signal-accept').tap()
    for page in (host, guest):
        page.locator('#hud').wait_for(state='visible', timeout=65000)
    if role == 'titan':
        host.locator('#ground-hit').wait_for(state='visible')
        host.locator('#pov-toggle').tap()
        assert host.locator('#pov-toggle').get_attribute('aria-pressed') == 'true'
    if mode == 'race-menu':
        # A guaranteed street egg lies at (0, 43). Collect it, then visit the same spot as the rival.
        walk(guest, 'a', 0, .45, -1)
        walk(guest, 'w', 2, 43.3, -1)
        guest.wait_for_function("Number(document.querySelector('#egg-count').textContent) > 0")
        walk(host, 'd', 0, -.45, 1)
        walk(host, 'w', 2, 43.3, -1)
        assert int(host.locator('#egg-count').text_content()) == 0
        print('Guest collected street egg, rival visited it with no duplicate award', flush=True)
    host.locator('#pause').tap()
    guest.locator('#pause-screen').wait_for(state='visible')
    guest.locator('#resume').tap()
    host.locator('#pause-screen').wait_for(state='hidden')
    if role == 'titan':
        walk(guest, 'w', 2, 16.0, -1)
        probe = """async () => {
          const {shelterAt}=await import('./src/world.js');
          const {facingDot}=await import('./src/traversal.js');
          const d=g.duel,t=d.t,p=g.player.root.position;
          const eye=t.pos.clone();eye.y+=t.height*.68;
          const ray=g.raycaster,delta=p.clone();delta.y+=1;delta.sub(eye);
          ray.far=Math.max(0,delta.length()-.25);ray.set(eye,delta.normalize());
          return {role:d.role,titan:t.profile.id,height:t.height,p:p.toArray(),t:t.pos.toArray(),
           facing:facingDot(t,p),rootYaw:t.actor.root.rotation.y,origin:eye.toArray(),
           intent:d.intent,inputAge:performance.now()-d.inputAt,grabs:d.lastGrab,time:g.time,
           shelter:shelterAt(p)?.id,wall:ray.intersectObjects(g.world.candidates(ray),false).map(h=>h.distance),
           state:g.state,queued:d.wantGrab};
        }"""
        print('Avant la saisie', guest.evaluate(probe), host.evaluate(probe), flush=True)
        host.locator('#grapple').tap()
        guest.wait_for_timeout(1800)
        print('Après la saisie', guest.evaluate(probe), host.evaluate(probe), flush=True)
        for page in (host, guest):
            page.locator('#results').wait_for(state='visible', timeout=50000)
            assert page.locator('#result-title').text_content() == 'Victoire du Titan'
        print('Public Titan grabbed remote player, both received the same winner', flush=True)
        host.locator('#result-menu').tap()
        guest.locator('#result-menu').tap()
    else:
        host.locator('#pause').tap()
        host.locator('#quit').tap()
    guest.locator('#menu').wait_for(state='visible')
    print(mode, 'two clients entered, pause and resume exchanged, disconnect observed', flush=True)


with sync_playwright() as runtime:
    browsers = []
    pages = []
    errors = []
    try:
        for _ in range(2):
            browser = runtime.chromium.launch(
                executable_path=os.environ.get('CHROME_BIN') or shutil.which('google-chrome'),
                args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader',
                      '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
                      '--autoplay-policy=no-user-gesture-required'])
            browsers.append(browser)
            page = browser.new_page(service_workers='block', has_touch=True, viewport={'width': 1000, 'height': 600})
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.set_default_timeout(40000)
            def context_probe(route):
                response = route.fetch()
                route.fulfill(response=response,body=response.text().replace('game=new Game(settings,showResults)','game=window.g=new Game(settings,showResults)'))
            page.route('**/src/main.js',context_probe)
            page.goto(GAME, wait_until='domcontentloaded')
            page.wait_for_function('window.gameLoaded', timeout=120000)
            pages.append(page)
        exercise(*pages, 'duel-menu', 'titan')
        assert not errors, errors
    finally:
        for page in pages:
            print('Last screen:', page.locator('body').get_attribute('data-game-state'),
                  page.locator('#link-help').all_text_contents(), flush=True)
        for browser in browsers:
            browser.close()
