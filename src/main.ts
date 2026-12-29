import './style.css';
import { Field, rotation, turn, type Frame, type Mat3 } from './field';
import { build, BODY_SCALE, F, INVOICE, N, points, TAMPERED, latticeSites } from './forms';
import { sha256, short } from './hash';
import { CASE, SEALED, gaps, volume as solid } from './plug';
import { stage } from './stage';
import { zh } from './zh';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 820px)');

/* ---------- language ---------- */
const nodes = [...document.querySelectorAll<HTMLElement>('[data-t]')];
const en: Record<string, string> = {
  stop: 'Stop the music', pause: 'Pause motion', skin: 'Back to the skin', restore: 'Put it back', play: 'Resume motion',
  marked: 'Marked. In RELAE you would now say what it feels like and since when.',
  ok: 'Accepted, same bytes', bad: 'Rejected, the file changed', audio: 'The track did not load. Try again.',
  open: 'Open it again', leaks: '4 corners still leak', shut: 'Sealed. No light gets through',
};
for (const n of nodes) en[n.dataset.t!] ??= n.innerHTML;
let zhOn = false;
const t = (k: string) => (zhOn ? zh[k] : undefined) ?? en[k] ?? '';
const layerText = (n: number, s: number) => (zhOn ? `${n} 层，${s} 个位点` : `${n} ${n === 1 ? 'layer' : 'layers'}, ${s} ${s === 1 ? 'site' : 'sites'}`);

/* ---------- state ---------- */
let layers = 5, bones = false, edited = false, playing = false, moving = !reduce.matches, marked = false;
let plug = CASE;
const show = { bone: 0, edit: 0, layers: 5, plug: CASE };

function render() {
  caption();
  root.lang = zhOn ? 'zh-CN' : 'en';
  document.title = zhOn ? 'Lyra Wang：独立研究与开源软件' : 'Lyra Wang: independent research and open-source software';
  for (const n of nodes) n.innerHTML = t(n.dataset.t!);
  $('lang').textContent = zhOn ? 'English' : '中文';
  $('lang').lang = zhOn ? 'en' : 'zh';
  const set = (id: string, on: boolean, a: string, b: string) => {
    $(id).innerHTML = t(on ? b : a);
    $(id).setAttribute('aria-pressed', String(on));
  };
  set('play', playing, 'vg.play', 'stop');
  set('bones', bones, 're.bones', 'skin');
  set('tamper', edited, 'cg.change', 'restore');
  drawPlug();
  $('motion').setAttribute('aria-label', t(moving ? 'pause' : 'play'));
  $('motion').title = t(moving ? 'pause' : 'play');
  root.classList.toggle('paused', !moving);
  $('mark').textContent = t(marked ? 'marked' : 're.tap');
  $('sites').textContent = layerText(layers, latticeSites(layers).length);
  $<HTMLButtonElement>('minus').disabled = layers === 1;
  $<HTMLButtonElement>('plus').disabled = layers === 5;
  void check();
}

const width = $<HTMLInputElement>('plug-width');
function drawPlug() {
  const shut = gaps(plug) === 0;
  width.valueAsNumber = plug;
  $('plug-size').textContent = plug.toFixed(1);
  $('plug-volume').textContent = solid(plug).toFixed(3);
  const said = t(shut ? 'shut' : 'leaks');
  if ($('plug-state').textContent !== said) $('plug-state').textContent = said;
  $('seal').innerHTML = t(shut ? 'open' : 'pl.seal');
  $('seal').setAttribute('aria-pressed', String(shut));
  $('gem').setAttribute('transform', `scale(${plug / CASE})`);
}

/** The real comparison: both fingerprints are computed from the text shown on the page. */
let run = 0;
async function check() {
  const mine = ++run;
  const [a, b] = await Promise.all([sha256(INVOICE.join('\n')), sha256((edited ? TAMPERED : INVOICE).join('\n'))]);
  if (mine !== run) return;
  $('h0').textContent = short(a);
  $('h1').textContent = short(b);
  $('verdict').textContent = t(a === b ? 'ok' : 'bad');
  $('hash').classList.toggle('bad', a !== b);
}

const store = (k: string, v?: string) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch { /* storage can be blocked */ }
  return null;
};
const asked = new URLSearchParams(location.search).get('lang') ?? store('lyra-lang') ?? navigator.language;
zhOn = asked.toLowerCase().startsWith('zh');
$('lang').onclick = () => { zhOn = !zhOn; store('lyra-lang', zhOn ? 'zh' : 'en'); render(); measure(); };
$('bones').onclick = () => { bones = !bones; render(); kick(); };
$('tamper').onclick = () => { edited = !edited; render(); kick(); };
$('minus').onclick = () => { layers = Math.max(1, layers - 1); render(); kick(); };
$('plus').onclick = () => { layers = Math.min(5, layers + 1); render(); kick(); };
width.oninput = () => { plug = width.valueAsNumber; drawPlug(); kick(); };
$('seal').onclick = () => { plug = gaps(plug) ? SEALED : CASE; drawPlug(); kick(); };
$('motion').onclick = () => { moving = !moving; render(); kick(); };
reduce.onchange = () => { moving = !reduce.matches; render(); kick(); };

/* ---------- sound ---------- */
let ctx: AudioContext | undefined, analyser: AnalyserNode | undefined, src: AudioBufferSourceNode | undefined, track: AudioBuffer | undefined;
const bins = new Uint8Array(256);
let level = 0, bass = 0;
// Decoding and resume cannot be aborted. Each play owns a distinct signal,
// even when a later click has already changed playing back to true.
let playback: AbortController | undefined;
const volume = $<HTMLInputElement>('volume');
let gain: GainNode | undefined;
const amplitude = () => (volume.valueAsNumber / 100) ** 2;
volume.oninput = () => {
  if (ctx && gain) gain.gain.setTargetAtTime(amplitude(), ctx.currentTime, 0.018);
};
$('play').onclick = async () => {
  if (playing) { stopSound(); return; }
  playback = new AbortController();
  const { signal } = playback;
  playing = true;
  render();
  try {
    ctx ??= new AudioContext();
    await ctx.resume();
    if (signal.aborted) return;
    if (!track) {
      const response = await fetch(import.meta.env.BASE_URL + 'demo-track.mp3', { signal });
      if (!response.ok) throw new Error(String(response.status));
      const bytes = await response.arrayBuffer();
      if (signal.aborted) return;
      const decoded = await ctx.decodeAudioData(bytes);
      if (signal.aborted) return;
      track = decoded;
    }
    if (!analyser) {
      const node = new AnalyserNode(ctx, { fftSize: 512, smoothingTimeConstant: 0.72 });
      gain = new GainNode(ctx, { gain: amplitude() });
      node.connect(gain).connect(ctx.destination);
      analyser = node;
    }
    src = new AudioBufferSourceNode(ctx, { buffer: track, loop: true });
    src.connect(analyser);
    src.start();
    kick();
  } catch {
    if (signal.aborted) return;
    stopSound();
    $('play').textContent = t('audio');
  }
};
function stopSound() {
  playing = false;
  playback?.abort();
  playback = undefined;
  const old = src;
  src = undefined;
  if (old) {
    try { old.stop(); } catch { /* start may have failed */ }
    old.disconnect();
  }
  render();
}
window.addEventListener('pagehide', () => { if (playing) stopSound(); });
function listen(dt: number) {
  let l = 0, b = 0;
  if (src && analyser) {
    analyser.getByteFrequencyData(bins);
    // Spectral energy in Hz rather than fixed bins across devices.
    const hz = analyser.context.sampleRate / analyser.fftSize;
    const rms = (upper: number) => {
      const n = Math.max(1, Math.min(bins.length - 1, Math.floor(upper / hz)));
      let energy = 0;
      for (let i = 1; i <= n; i++) energy += bins[i]! ** 2;
      return Math.sqrt(energy / n) / 255;
    };
    l = Math.min(1, rms(9600) * 1.35);
    b = Math.max(0, rms(260) - 0.38) * 1.5;
  }
  const follow = (prev: number, next: number) =>
    prev + (next - prev) * (1 - Math.exp(-dt / (next > prev ? 0.035 : 0.19)));
  level = follow(level, l);
  bass = follow(bass, b);
}

/* ---------- field ---------- */
const canvas = $<HTMLCanvasElement>('field');
const scenes = [...document.querySelectorAll<HTMLElement>('.scene')];
const LAST = scenes.length - 1;
const kinds = scenes.map((s) => s.dataset.form as keyof typeof F);
let centres: number[] = [];
/** On narrow screens: the free space above each scene's text, as [centre, half-height] in view units. */
let room: [number, number][] = [];
let field: Field | undefined, raw: ArrayBuffer | null = null;
let time = 0, last = 0, raf = 0, at = 0, shown = 0;
let yaw = 0, pitch = 0, dragYaw = 0, dragPitch = 0, spin = 0;
let hover = 0, hoverTo = 0;
const pointer: [number, number] = [9, 9];
const mark: [number, number, number, number] = [0, 0, 0, -1];

function measure() {
  const h = innerHeight;
  centres = scenes.map((s) => {
    const top = s.getBoundingClientRect().top + scrollY;
    return top + (s.offsetHeight - h) / 2;
  });
  centres[0] = 0;
  const tall = canvas.clientHeight, head = document.querySelector('header')!.offsetHeight - 14;
  room = scenes.map((s) => {
    const copy = s.querySelector<HTMLElement>('.copy')!;
    const text = [...copy.children].find((e) => e.getClientRects().length)!.getBoundingClientRect().top - copy.getBoundingClientRect().top;
    const bottom = Math.max(head + 120, text - 14);
    return [1 - (head + bottom) / tall, (bottom - head) / tall];
  });
  field?.resize();
  onScroll();
  kick();
}
function onScroll() {
  at = stage(scrollY, centres);
  root.classList.toggle('past', scrollY > innerHeight * 0.5);
  if (playing && Math.abs(at - 1) > 0.6) stopSound();
  const near = Math.round(at);
  for (const a of document.querySelectorAll('nav a')) {
    const h = a.getAttribute('href');
    const on = h === '#about' ? near === LAST : h === '#research' ? near === 4 || near === 5 : h === '#work' ? near > 0 && near < 4 : false;
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
  kick();
}

/** How each formation sits in space before the visitor turns it. */
function pose(k: keyof typeof F): Mat3 {
  const s = Math.sin(time * 0.35);
  const y = yaw + dragYaw, p = pitch + dragPitch;
  switch (k) {
    case 'ring': return rotation(y - 0.38 + s * 0.1, p + 0.34 + Math.cos(time * 0.27) * 0.06);
    case 'galaxy': return rotation(y, p + 0.92);
    case 'skin': return rotation(y + Math.sin(time * 0.3) * 0.55, p * 0.4 + 0.04);
    case 'page': return rotation(y - 0.3 + s * 0.07, p + 0.09);
    case 'lattice': return rotation(y + time * 0.16, p + 0.2);
    case 'bore': return rotation(y - 0.5 + s * 0.12, p + 0.24);
    default: return rotation(y * 0.5 + s * 0.03, p * 0.5);
  }
}
const altOf = (k: keyof typeof F): [number, number] => (k === 'skin' ? [F.bone, show.bone] : k === 'page' ? [F.edited, show.edit] : [F[k], 0]);

/* ---------- the first screen: each line of the index shows its own formation ---------- */
const rows = [...document.querySelectorAll<HTMLAnchorElement>('[data-peek]')];
const tour: (keyof typeof F)[] = ['ring', ...rows.map((a) => a.dataset.peek as keyof typeof F)];
const DWELL = 6;
/** `front` is what the first screen shows now, `behind` what it is leaving, `turned` how far along the change is. */
let front: keyof typeof F = 'ring', behind: keyof typeof F = 'ring', turned = 1, wait = 0, held = false;
function peek(k: keyof typeof F) {
  wait = 0;
  if (k === front) return;
  // Changing course halfway: go on from whichever shape is closer to what is on screen.
  if (turned > 0.5) behind = front;
  front = k;
  caption();
  turned = behind === k ? 1 : 0;
  for (const a of rows) a.classList.toggle('on', a.dataset.peek === k);
  kick();
}
function caption() {
  const i = tour.indexOf(front);
  const names = zhOn ? ['环状星云', '声音花园', '人体地图', '文件交接', '四面体', '菱形塞'] :
    ['Ring Nebula', 'Voice Garden', 'RELAE', 'Contract Gate', 'Tetrahedron', 'Diamond plug'];
  $('figure').textContent = names[i]!;
  $('prev').setAttribute('aria-label', zhOn ? '上一个预览' : 'Previous preview');
  $('next').setAttribute('aria-label', zhOn ? '下一个预览' : 'Next preview');
  $('figure').dataset.hint = zhOn ? '拖动旋转' : 'Drag to rotate';
  $('figure').setAttribute('aria-live', moving ? 'off' : 'polite');
}
function cycle(delta: number) {
  peek(tour[(tour.indexOf(front) + delta + tour.length) % tour.length]!);
}
$('prev').onclick = () => cycle(-1);
$('next').onclick = () => cycle(1);
document.querySelector('.orbit')!.addEventListener('keydown', (event) => {
  if (event instanceof KeyboardEvent && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    cycle(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
for (const a of rows) {
  const hold = () => { held = true; peek(a.dataset.peek as keyof typeof F); };
  const free = () => { held = false; wait = 0; };
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(); });
  a.addEventListener('pointerleave', free);
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) hold(); });
  a.addEventListener('blur', free);
}
const kindAt = (n: number) => (n === 0 ? front : kinds[n]!);

function layout(): { off: [number, number]; scale: number } {
  const i = Math.min(LAST, Math.floor(shown)), f = shown - i;
  const aspect = field!.aspect;
  // Fraction of the view's half-height each formation should fill.
  const size = (n: number, k = kindAt(n)) => {
    const wide = { ring: 1.2, galaxy: 1.36, skin: 0.62, page: 1.24, lattice: 1.0, lyra: 0.95, bore: 1.12 } as Record<string, number>;
    const tall = { ring: 0.98, galaxy: 0.7, skin: 1.2, page: 0.86, lattice: 1.12, lyra: 1.16, bore: 1.02 } as Record<string, number>;
    const half = narrow.matches ? { x: aspect * 0.95, y: room[n]![1] * 0.98 } : { x: aspect * 0.5, y: 0.86 };
    return Math.min(half.x / wide[k]!, half.y / tall[k]!);
  };
  if (i === 0 && f === 0 && turned < 1) {
    const a = size(0, behind), b = size(0), m = turned * turned * (3 - 2 * turned);
    return { scale: a + (b - a) * m, off: narrow.matches ? [0, room[0]![0]] : [0.4, 0] };
  }
  const j = Math.min(LAST, i + 1), a = size(i), b = size(j);
  const m = f * f * (3 - 2 * f);
  return { scale: a + (b - a) * m, off: narrow.matches ? [0, room[i]![0] + (room[j]![0] - room[i]![0]) * m] : [0.4, 0] };
}

function step(now: number) {
  raf = 0;
  if (!field) return;
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0.016));
  last = now;
  if (moving) time += dt;
  const ease = !moving ? 1 : 1 - Math.exp(-dt * 7);
  if (turned < 1) {
    turned = !moving ? 1 : Math.min(1, turned + dt / (at > 0.02 ? 0.35 : 1.5));
    if (turned < 1) shown = Math.min(shown, 1e-4); // finish this change before the scroll takes over
  }
  if (turned === 1) shown += (at - shown) * ease;
  if (at < 0.02 && turned === 1 && moving && !held && !dragging) {
    wait += dt;
    if (wait > DWELL) peek(tour[(tour.indexOf(front) + 1) % tour.length]!);
  }
  if (at < 0.02 && front !== 'ring') {
    const progress = held || !moving ? 1 : Math.min(1, wait / DWELL);
    $('index').style.setProperty('--wait', progress.toFixed(3));
  }
  show.bone += ((bones ? 1 : 0) - show.bone) * (!moving ? 1 : 1 - Math.exp(-dt * 3.2));
  show.edit += ((edited ? 1 : 0) - show.edit) * (!moving ? 1 : 1 - Math.exp(-dt * 4));
  show.layers += (layers - show.layers) * (!moving ? 1 : 1 - Math.exp(-dt * 5));
  show.plug += (plug - show.plug) * (!moving ? 1 : 1 - Math.exp(-dt * 6));
  if (Math.abs(plug - show.plug) < 0.002) show.plug = plug;
  hover += (hoverTo - hover) * (1 - Math.exp(-dt * 6));
  if (!moving) { spin = 0; hoverTo = hover = 0; }
  if (!dragging && moving) { dragYaw += spin * dt; spin *= Math.exp(-dt * 2.6); dragPitch *= Math.exp(-dt * 0.9); }
  if (mark[3] >= 0) mark[3] += dt;
  listen(dt);
  if (playing && Math.abs(at - 1) > 0.6) stopSound();
  const i = Math.min(LAST, Math.floor(shown + 1e-3)), j = Math.min(LAST, i + 1);
  const turning = i === 0 && turned < 1;
  const a = turning ? behind : kindAt(i), b = turning ? front : kinds[j]!, x = altOf(a), y = altOf(b);
  const { off, scale } = layout();
  const part = turning ? turned : Math.max(0, Math.min(1, shown - i));
  const f: Frame = {
    form: [F[a], x[0], F[b], y[0]], alt: [x[1] < 0.004 ? 0 : x[1], y[1] < 0.004 ? 0 : y[1]],
    mix: turning ? turned : Math.max(0, Math.min(1, shown - i)) < 0.002 ? 0 : shown - i,
    time, level: moving ? level : 0, bass: moving ? bass : 0, layers: show.layers, plug: show.plug, drift: reduce.matches ? 0 : 1, scale, hover: a === 'skin' ? hover * 0.25 : a === 'page' ? hover * 0.5 : hover,
    ra: pose(a), rb: pose(b), off, pointer, mark, count: narrow.matches ? 34000 : N,
    // The ring is small on a phone, so its particles crowd together and need less light.
    gain: narrow.matches ? 1.25 - 0.62 * ((a === 'ring' ? 1 - part : 0) + (b === 'ring' ? part : 0)) : 1,
  };
  field.draw(f);
  const settled = Math.abs(at - shown) + Math.abs((bones ? 1 : 0) - show.bone) + Math.abs((edited ? 1 : 0) - show.edit) + Math.abs(layers - show.layers) + Math.abs(plug - show.plug) < 0.003;
  if (moving || !settled || turned < 1) kick();
}
function kick() {
  if (!raf && field && !document.hidden) raf = requestAnimationFrame(step);
}

/* ---------- pointer: drag to turn, tap the body to mark ---------- */
let dragging = false, px = 0, py = 0, moved = 0, lastMove = 0;
const free = (e: Event) => !(e.target as Element).closest('a,button,input,label,output,p,h1,h2,dl,.more,footer,header,.stepper');
const toView = (e: PointerEvent) => {
  pointer[0] = ((e.clientX / innerWidth) * 2 - 1) * (field?.aspect ?? 1);
  pointer[1] = 1 - (e.clientY / canvas.clientHeight) * 2;
};
addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || !free(e) || e.button) return;
  dragging = true; moved = 0; px = e.clientX; py = e.clientY; spin = 0; lastMove = e.timeStamp;
  kick();
});
addEventListener('pointermove', (e) => {
  if (!e.isPrimary) return;
  toView(e);
  hoverTo = e.pointerType === 'mouse' && free(e) && moving ? 1 : 0;
  if (dragging) {
    const dx = e.clientX - px, dy = e.clientY - py;
    moved += Math.abs(dx) + Math.abs(dy);
    dragYaw += dx * 0.006;
    dragPitch = Math.max(-0.9, Math.min(0.9, dragPitch + dy * 0.005));
    spin = Math.max(-3, Math.min(3, (dx * 0.006) / Math.max(0.008, (e.timeStamp - lastMove) / 1000)));
    lastMove = e.timeStamp; px = e.clientX; py = e.clientY;
    e.preventDefault();
  }
  kick();
}, { passive: false });
const end = (e: PointerEvent) => {
  if (!e.isPrimary) return;
  if (dragging && e.type === 'pointerup' && moved < 8 && Math.abs(at - 2) < 0.35) place(e);
  if (e.timeStamp - lastMove > 80) spin = 0;
  dragging = false;
  root.classList.remove('drag');
};
addEventListener('pointerup', end);
addEventListener('pointercancel', end);
document.addEventListener('pointerleave', () => { hoverTo = 0; });
document.addEventListener('selectstart', (e) => { if (dragging) e.preventDefault(); });

function place(e: PointerEvent) {
  if (!raw || !field) return;
  toView(e);
  const { off, scale } = layout(), R = pose('skin');
  const v = points(raw, bones);
  let best = 0.05, hit: [number, number, number] | undefined, front = -9;
  for (let o = 0; o < v.byteLength; o += 8) {
    const p = [0, 2, 4].map((k) => (v.getInt16(o + k, true) / 32000) * BODY_SCALE) as [number, number, number];
    const q = turn(R, ...p);
    const w = 3.6 - q[2] * scale;
    const d = Math.hypot((q[0] * scale * 3.6) / w + off[0] * field.aspect - pointer[0], (q[1] * scale * 3.6) / w + off[1] - pointer[1]);
    // Closest to the finger, then closest to the viewer.
    if (d < 0.02 ? q[2] > front : d < best && front === -9) {
      if (d < 0.02) front = q[2];
      best = d; hit = p;
    }
  }
  if (!hit) return;
  [mark[0], mark[1], mark[2]] = hit;
  mark[3] = 0;
  marked = true;
  render();
  kick();
}

/* ---------- start ---------- */
/** The still picture is on the page from the first paint. If the particles cannot be drawn, it simply stays. */
function giveUp() { if (playing) stopSound(); field = undefined; root.classList.add('still'); }
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', measure);
narrow.onchange = measure;
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) stopSound(); last = performance.now(); kick(); });
render();
(async () => {
  const assets = new AbortController();
  const limit = setTimeout(() => assets.abort(), 8000);
  const [bin] = await Promise.all([
    fetch(import.meta.env.BASE_URL + 'body.bin', { signal: assets.signal }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null),
    // The font only shapes the invoice; never hold the picture back for it.
    Promise.race([document.fonts.load('40px Marcellus').catch(() => []), new Promise((r) => setTimeout(r, 2500))]),
  ]);
  clearTimeout(limit);
  raw = bin;
  if (!raw) { giveUp(); return; }
  try {
    field = new Field(canvas, build(raw, 'Marcellus, serif'));
    canvas.addEventListener('webglcontextlost', giveUp);
  } catch (e) {
    console.warn(e);
    giveUp();
    return;
  }
  measure();
  shown = at;
  step(performance.now());
  if (!field.painted()) { giveUp(); return; }
  new ResizeObserver(() => measure()).observe(document.querySelector('main')!);
  root.classList.add('ready');
  measure();
})();

// Opening the sources preserves the current plug width and scroll position.
$('sources').addEventListener('click', () => $<HTMLDialogElement>('proof').showModal());
