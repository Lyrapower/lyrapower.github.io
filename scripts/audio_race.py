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


if __name__ == "__main__":
    handler = functools.partial(Static, directory=os.getenv("SITE_DIST", "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--mute-audio"])
        for stage in ("decodeAudioData", "resume"):
            for action in ("resolve", "reject", "stop", "hide"):
                exercise(browser, "http://127.0.0.1:%d/" % server.server_port, stage, action)
        browser.close()
        server.shutdown()
