"""Exercise the bundled offline page in Chrome without reaching into the game state."""
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'test-results'
OUTPUT.mkdir(exist_ok=True)
errors = []

def open_game(browser, w, h, mobile=False):
    page = browser.new_page(viewport=dict(width=w, height=h), has_touch=mobile,
                            is_mobile=mobile, offline=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto((ROOT / 'index.html').as_uri())
    page.wait_for_selector('body[data-mode="ready"] #play')
    return page

def snap(page, name):
    page.screenshot(path=OUTPUT / (name+'.jpg'), type='jpeg', quality=94)

def state(page):
    return page.locator('body').get_attribute('data-mode')

def wait_mode(page, mode, timeout=6000):
    page.wait_for_selector('body[data-mode="'+mode+'"]', timeout=timeout)

def test_finish(browser):
    page=open_game(browser,1280,720)
    snap(page,'coastline')
    page.get_by_role('button',name='开始滑行').click()
    wait_mode(page,'run')
    page.wait_for_timeout(440)
    page.keyboard.press('Escape')
    wait_mode(page,'pause')
    now=page.locator('#timer').inner_text()
    page.wait_for_timeout(350)
    assert page.locator('#timer').inner_text()==now
    page.keyboard.press('Escape')
    page.keyboard.press('m')
    assert page.get_by_role('button',name='开启声音').is_visible()
    page.keyboard.press('m')
    assert page.get_by_role('button',name='关闭声音').is_visible()
    wait_mode(page,'run')
    started=monotonic()
    held=False
    shots = [(2.6,'tuck'),(5.25,'carve'),(10.3,'downhill'),(14.4,'overlook'),(18.1,'shore'),(20.2,'turn')]
    while state(page)=='run' and monotonic()-started<135:
        hint=page.locator('#hint').inner_text()
        if '按住空格' in hint and not held:
            page.wait_for_timeout(220)
            page.keyboard.down('Space')
            held=True
        elif '松开' in hint and held:
            page.wait_for_timeout(160)
            page.keyboard.up('Space')
            held=False
        if shots and float(page.locator('#timer').inner_text())>=shots[0][0]:
            _,name=shots.pop(0)
            snap(page,name)
        page.wait_for_timeout(58)
    if held:
        page.keyboard.up('Space')
    snap(page,'end')
    print('Result',state(page),page.locator('#info').inner_text(),flush=True)
    assert state(page)=='finish'
    assert float(page.locator('#timer').inner_text())>40
    assert int(page.locator('#score').inner_text())>600
    page.keyboard.press('Space')
    wait_mode(page,'run')
    assert int(page.locator('#score').inner_text())==0
    page.keyboard.down('ArrowRight')
    wait_mode(page,'crash')
    page.keyboard.up('ArrowRight')
    assert '路肩' in page.locator('#info').inner_text()
    page.wait_for_timeout(2380)
    snap(page,'fall')
    page.keyboard.press('r')
    wait_mode(page,'run')
    wait_mode(page,'crash',timeout=24000)
    assert '入弯太快' in page.locator('#info').inner_text()
    page.wait_for_timeout(2200)
    snap(page,'crash')
    print('Keyboard, timer, pause, audio toggle, score, shoulder and bend crashes passed',flush=True)
    page.close()

def test_touch(browser):
    page=open_game(browser,390,844,True)
    snap(page,'phone')
    page.locator('#play').tap()
    wait_mode(page,'run')
    page.wait_for_timeout(1120)
    snap(page,'portrait')
    cdp=page.context.new_cdp_session(page)
    def points(*actions):
        ps=[]
        for i,action in enumerate(actions):
            box=page.locator('[data-action="'+action+'"]').bounding_box()
            ps.append(dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=i+1))
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if ps else 'touchEnd','touchPoints':ps})
    points('right','brake')
    page.wait_for_timeout(375)
    assert page.locator('#pads .on').count()==2
    snap(page,'touch')
    points()
    assert page.locator('#pads .on').count()==0
    page.locator('#pause').tap()
    wait_mode(page,'pause')
    page.set_viewport_size(dict(width=844,height=390))
    page.locator('#play').tap()
    wait_mode(page,'run')
    snap(page,'landscape')
    points('left')
    wait_mode(page,'crash')
    points()
    page.locator('#play').tap()
    wait_mode(page,'run')
    print('Touch, simultaneous turn and slide, rotation, pause and retry passed',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome', headless=True,args=['--enable-gpu','--enable-unsafe-swiftshader'])
        test_touch(browser)
        test_finish(browser)
        browser.close()
        assert not errors, errors
        print('Offline Chrome checks passed without runtime errors or network requests')
