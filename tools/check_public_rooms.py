"""Exercise the public site and its signaling service from two independent Chrome processes."""
import os
import shutil

from playwright.sync_api import sync_playwright

GAME = 'https://bdaguier-coder.github.io/titan-egg-hunt/?safe=1'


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
    host.locator('#pause').tap()
    guest.locator('#pause-screen').wait_for(state='visible')
    guest.locator('#resume').tap()
    host.locator('#pause-screen').wait_for(state='hidden')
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
