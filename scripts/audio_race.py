"""Run after npm run build with Python Playwright and Chromium. Silent fixture only."""
import functools
import io
import os
import threading
import wave
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def silence():
    buf = io.BytesIO()
    with wave.open(buf, "wb") as f:
        f.setparams((1, 2, 44100, 0, "NONE", ""))
        f.writeframes(bytes(8820))
    return buf.getvalue()


# Native resume, decode, graph, start and stop. Control only promise completion order.
PROBE = """
const q = window.probe = {gates: [], active: new Set(), connected: new Set(), starts: 0, peak: 0};
for (const name of ['decodeAudioData','resume']) {
  const orig = AudioContext.prototype[name];
  AudioContext.prototype[name] = async function(...args) {
    const value = await orig.apply(this,args);
    if (name === q.hold) await new Promise((ok,fail)=>q.gates.push({ok,fail}));
    return value;
  };
}
const proto = AudioBufferSourceNode.prototype;
for (const name of ['connect','disconnect','start','stop']) {
  const orig = proto[name];
  proto[name] = function(...args) {
    const result = orig.apply(this,args);
    if (name==='connect') q.connected.add(this);
    if (name==='disconnect') q.connected.delete(this);
    if (name==='start') {
      q.active.add(this); q.starts++; q.peak=Math.max(q.peak,q.active.size);
      this.addEventListener('ended',()=>q.active.delete(this));
    }
    return result;
  };
}
"""


def exercise(browser, url, hold, stale):
    page = browser.new_page(reduced_motion="reduce", viewport={"width": 390, "height": 844})
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/demo-track.mp3", lambda route: route.fulfill(body=silence(), content_type="audio/wav"))
    page.add_init_script(PROBE)
    page.goto(url + "#work")
    page.evaluate("document.querySelector('#work').scrollIntoView({behavior:'instant',block:'center'})")
    page.wait_for_timeout(250)
    page.evaluate("mode=>probe.hold=mode", hold)
    play = page.locator("#play")
    play.click()
    page.wait_for_function("probe.gates.length===1")
    if stale == "hide":
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    else:
        play.click()
    page.evaluate("probe.hold=null")
    if stale not in ("stop", "hide"):
        play.click()
        page.wait_for_function("probe.starts===1")
    page.evaluate("op=>probe.gates[0][op]()", "fail" if stale == "reject" else "ok")
    page.wait_for_timeout(150)
    pressed = play.get_attribute("aria-pressed")
    if pressed == "true":
        play.click()
    page.wait_for_timeout(200)
    state = page.evaluate("({peak:probe.peak,active:probe.active.size,wired:probe.connected.size,starts:probe.starts})")
    print(hold, stale, pressed, state, flush=True)
    expected = 0 if stale in ("stop","hide") else 1
    assert state == dict(peak=expected, active=0, wired=0, starts=expected)
    assert pressed == ("true" if expected else "false") and not errors
    page.close()


def interactions(browser, url):
    page = browser.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce", has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url+"?v=5&lang=en")
    page.wait_for_selector("html.ready #next")
    assert page.locator("html.paused").count()
    page.locator("#next").tap()
    assert "Voice Garden" in page.locator("#figure").inner_text()
    page.locator("#next").press("ArrowLeft")
    assert "Ring Nebula" in page.locator("#figure").inner_text()
    page.locator("#prev").tap()
    assert "Diamond plug" in page.locator("#figure").inner_text()
    for lang in ["en","zh-CN"]:
        assert page.locator("html").get_attribute("lang") == lang
        for width,height in [(320,568),(390,844),(768,1024),(1360,840)]:
            page.set_viewport_size(dict(width=width,height=height))
            assert page.evaluate("""() => Array.from(document.querySelectorAll('header a,header button,.orbit button,.index a,h1')).every(e=>{
              const r=e.getBoundingClientRect(); return r.left>=-1 && r.right<=innerWidth+1
            })"""), (width,lang)
        page.locator("#lang").click()
    page.locator('#tamper').click()
    page.wait_for_selector('#hash.bad')
    page.locator('#tamper').click()
    page.wait_for_selector('#hash:not(.bad)')
    page.locator('#minus').click()
    assert '20 sites' in page.locator('#sites').inner_text()
    assert 'leak' in page.locator('#plug-state').inner_text()
    page.locator('#seal').click()
    assert 'Sealed' in page.locator('#plug-state').inner_text()
    assert page.locator('#plug-volume').inner_text() == '16.000'
    page.locator('#plug-width').press('ArrowLeft')
    assert 'leak' in page.locator('#plug-state').inner_text()
    page.locator('#plug-width').press('ArrowRight')
    page.locator('#seal').click()
    assert page.locator('#plug-volume').inner_text() == '15.500'
    assert not errors, errors
    page.close()
    for failing in ['webgl','geometry']:
        page=browser.new_page()
        if failing=='geometry':
            page.route("**/body.bin", lambda r:r.abort())
        else:
            page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext=function(k,...a){return k.startsWith('webgl')?null:get.call(this,k,...a)}""")
        page.goto(url)
        page.wait_for_selector(".fallback")
        assert not page.locator("#play").is_visible()
        assert page.locator("#work .links a").first.is_visible()
        page.close()
    print("Preview, keyboard, touch, layout, handoff, lattice and fallback checks passed")


def check_catalog(browser, base):
    url = base + 'lyrapower-software/?lang=en'
    page = browser.new_page(reduced_motion='reduce', has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    assert page.locator('article').count() == 5
    assert page.locator('#motion').get_attribute('aria-label') == 'Resume motion'
    for lang in ('en', 'zh'):
        assert page.locator('html').get_attribute('lang') == lang
        for width, height in [(320, 568), (390, 844), (768, 1024), (1440, 900)]:
            page.set_viewport_size(dict(width=width, height=height))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            for i in (1, 2, 3, 4, 0):
                page.locator('#switcher button').nth(i).tap()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.wait_for_function("""() => {
              const c = document.querySelector('canvas');
              if (c.width !== Math.round(c.clientWidth * devicePixelRatio)) return false;
              const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
              return new Uint32Array(data.buffer).some(value => value !== 0);
            }""")
        page.locator('#lang').tap()
    for index in (2, 3, 4, 5, 1):
        page.locator('#form').press('Enter')
        assert page.locator('#fig').inner_text().startswith('0' + str(index))
    tabs = page.locator('#switcher button')
    for i in range(5):
        tabs.nth(i).tap()
        product = tabs.nth(i).get_attribute('data-id')
        assert page.locator('.jump').get_attribute('href') == page.locator('#' + product + ' .open').get_attribute('href')
        assert page.locator('#demos > section:visible').count() == 1
    page.locator('#change').tap()
    assert 'changed' in page.locator('#verdict').inner_text()
    page.locator('#restore').tap()
    assert 'match' in page.locator('#verdict').inner_text()
    page.locator('#amount').fill('1,280.00 ')
    assert 'changed' in page.locator('#verdict').inner_text()
    tabs.nth(3).tap()
    page.locator('#next').tap()
    assert '万物' in page.locator('#quote').inner_text()
    tabs.nth(2).tap()
    page.locator('#answers button').first.tap()
    assert 'Try again' in page.locator('#reason').inner_text()
    page.locator('#answers button').nth(1).tap()
    assert 'Correct' in page.locator('#reason').inner_text()
    tabs.nth(1).tap()
    page.locator('#pins button').last.tap()
    page.locator('#level').fill('8')
    assert 'Knee · 8/10' in page.locator('#pain').inner_text()
    tabs.nth(0).tap()
    before = page.locator('canvas').evaluate('c => c.toDataURL()')
    page.locator('#power').fill('95')
    assert before != page.locator('canvas').evaluate('c => c.toDataURL()')
    # A permission grant after a switch must never revive the microphone.
    page.evaluate("""() => {
      navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
        window.grant = () => resolve({getTracks:()=>[{stop(){window.released=true}}]})
      })
    }""")
    page.locator('#mic').tap()
    page.wait_for_function('!!window.grant')
    tabs.nth(4).tap()
    page.evaluate('grant()')
    page.wait_for_function('window.released')
    tabs.nth(0).tap()
    page.evaluate("navigator.mediaDevices.getUserMedia = async () => { throw Error('denied') }; void 0")
    page.locator('#mic').tap()
    page.wait_for_function("document.querySelector('#signal').textContent.includes('unavailable')")
    assert page.locator('#power').is_enabled()
    # A real silent MediaStream exercises the browser graph without hardware.
    page.evaluate("""() => {
      window.fixture = new AudioContext()
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = fixture.createMediaStreamDestination().stream
        window.track = stream.getAudioTracks()[0]
        return stream
      }
    }""")
    for action in ('stop', 'switch', 'hide'):
        page.locator('#mic').tap()
        page.wait_for_function("document.querySelector('#signal').textContent.includes('Live')")
        assert page.evaluate("track.readyState === 'live'")
        if action == 'stop':
            page.locator('#mic').tap()
        elif action == 'switch':
            tabs.nth(3).tap()
        else:
            page.evaluate("window.dispatchEvent(new Event('pagehide'))")
        assert page.evaluate("track.readyState === 'ended'")
        tabs.nth(0).tap()
        assert page.locator('#power').is_enabled()
    page.evaluate('fixture.close()')
    page.locator('nav a[href="#products"]').click()
    assert page.url.endswith('#products')
    assert not errors, errors
    page.close()
    for mode in ('static', 'no-canvas'):
        fallback = browser.new_page(java_script_enabled=mode != 'static')
        if mode == 'no-canvas':
            fallback.add_init_script('HTMLCanvasElement.prototype.getContext = () => null')
        fallback.goto(url)
        assert fallback.locator('.orbit').is_visible()
        assert fallback.locator('article a').count() == 10
        assert not fallback.locator('#form').is_visible()
        fallback.close()
    print('Catalog layout, canvas, language, keyboard and fallback checks passed')


if __name__ == "__main__":
    handler = functools.partial(Static, directory=os.getenv("SITE_DIST", "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--mute-audio"])
        check_catalog(browser, "http://127.0.0.1:%d/" % server.server_port)
        interactions(browser, "http://127.0.0.1:%d/" % server.server_port)
        for stage in ("decodeAudioData", "resume"):
            for action in ("resolve", "reject", "stop", "hide"):
                exercise(browser, "http://127.0.0.1:%d/" % server.server_port, stage, action)
        browser.close()
        server.shutdown()
