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
    for page in (host, guest):
        assert page.locator('#titans-remaining').inner_text() == '100/100'
    authority = guest if role == 'titan' else host
    assert authority.evaluate('g.defeatTitan(g.titans[99])&&!g.defeatTitan(g.titans[99])')
    for page in (host, guest):
        page.wait_for_function("document.querySelector('#titans-remaining').textContent==='99/100'")
    print(mode, '100/100 then 99/100 on both public clients', flush=True)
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
        host.locator('#grapple').tap()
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
            page = browser.new_page(has_touch=True, viewport={'width': 1000, 'height': 600})
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.set_default_timeout(40000)
            def instrument(route):
                response = route.fetch()
                route.fulfill(response=response, body=response.text().replace(
                    'game=new Game(settings,showResults)', 'game=window.g=new Game(settings,showResults)'))
            page.route('**/src/main.js', instrument)
            page.goto(GAME, wait_until='domcontentloaded')
            page.wait_for_function('window.gameLoaded', timeout=120000)
            pages.append(page)
        exercise(*pages, 'race-menu', 'human')
        exercise(*pages, 'duel-menu', 'titan')
        assert not errors, errors
    finally:
        for page in pages:
            print('Last screen:', page.locator('body').get_attribute('data-game-state'),
                  page.locator('#link-help').all_text_contents(), flush=True)
        for browser in browsers:
            browser.close()
