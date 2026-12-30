// Builds /pain-words/: Chinese pain words in English, with a sentence builder to show a doctor.
// Usage: node scripts/pain-words.mjs <output dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const PATH = '/pain-words/';
const URL_ = 'https://lyrapower.github.io' + PATH;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// say: the whole sentence, {p} is "left knee". by: a different sentence for some places.
export const WORDS = [
  { zh: '刺痛', en: 'stabbing', say: 'I have a stabbing pain in my {p}.', note: '一下一下，像被刀尖戳。' },
  { zh: '针扎一样', en: 'pricking', say: 'I have a pricking pain in my {p}, like a needle.', note: '别说成 pins and needles，那是腿坐麻了的感觉。' },
  { zh: '酸痛', en: 'sore, achy', say: 'My {p} is sore and achy.', note: '运动后、打完疫苗后的那种。' },
  { zh: '胀痛', en: 'pressure, tight, bloated', say: 'My {p} aches, and it feels tight and full.', by: { belly: 'My {p} hurts, and it feels bloated and full.', 'upper belly': 'My {p} hurts, and it feels bloated and full.', head: 'My {p} hurts, and it feels like there is pressure inside.', 'forehead': 'My {p} hurts, and it feels like there is pressure inside.' }, note: '没有一个词能通用，要看部位：肚子说 bloated，头说 pressure，腿和胳膊说 tight and full。词典里的 distending 很少有人这么说。' },
  { zh: '隐痛', en: 'a dull ache', say: 'I have a dull ache in my {p}.', note: '不厉害，但一直在。' },
  { zh: '绞痛', en: 'cramping', say: 'I have a cramping pain in my {p}.', note: '拧着疼，一阵一阵，多用在肚子。' },
  { zh: '烧灼痛', en: 'burning', say: 'I have a burning pain in my {p}.', note: '' },
  { zh: '一跳一跳地疼', en: 'throbbing', say: 'I have a throbbing pain in my {p}.', note: '跟着心跳走的那种。' },
  { zh: '窜着疼、过电', en: 'shooting', say: 'I have a shooting pain in my {p}. It moves like an electric shock.', note: '从一处窜到另一处，再加一句 It goes down my leg，说清窜到哪。' },
  { zh: '一按就疼（压痛）', en: 'tender', say: 'My {p} is tender. It hurts when I press on it.', note: '很多词表把“压痛”写成 crushing。crushing 是被重物压住，意思完全不同。' },
  { zh: '像被重物压住', en: 'crushing, squeezing', say: 'I have a crushing pain in my {p}, like something heavy is pressing on it.', note: '' },
  { zh: '扯着疼', en: 'pulling', say: 'I have a pulling pain in my {p}.', note: '' },
  { zh: '发紧、发僵', en: 'stiff, tight', say: 'My {p} is stiff. It is hard to move.', note: '落枕：I woke up with a stiff neck.' },
  { zh: '发麻', en: 'tingling', say: 'My {p} is tingling, like pins and needles.', note: '还有感觉，像有小针在跳。' },
  { zh: '麻木', en: 'numb', say: 'My {p} is numb. I cannot feel much there.', note: '没有感觉了。和 tingling 是两回事，医生会分开问。' },
  { zh: '没力气', en: 'weak', say: 'My {p} feels weak.', note: '“酸软”可以说 sore and weak。' },
];

// side: whether left or right makes sense.
export const PLACES = [
  ['头', 'head'], ['额头', 'forehead'], ['太阳穴', 'temple', 1], ['后脑勺', 'back of the head'], ['嗓子', 'throat'], ['脖子', 'neck'],
  ['肩膀', 'shoulder', 1], ['肩胛骨', 'shoulder blade', 1], ['胸口', 'chest'], ['胃（上腹）', 'upper belly'], ['肚子', 'belly'], ['腰', 'lower back'],
  ['胯', 'hip', 1], ['大腿根', 'groin', 1], ['屁股', 'buttock', 1], ['大腿', 'thigh', 1], ['膝盖', 'knee', 1], ['小腿肚', 'calf', 1], ['脚踝', 'ankle', 1], ['脚跟', 'heel', 1], ['脚', 'foot', 1],
  ['胳膊', 'arm', 1], ['胳膊肘', 'elbow', 1], ['手腕', 'wrist', 1], ['手', 'hand', 1],
].map(([zh, en, side]) => ({ zh, en, side: Boolean(side) }));

export const SINCE = [['今天开始', 'It started today.'], ['好几天了', 'I have had it for several days.'], ['好几周了', 'I have had it for several weeks.'], ['好几个月了', 'I have had it for several months.']];
export const PATTERN = [['一直疼', 'It is there all the time.'], ['一阵一阵', 'It comes and goes.'], ['夜里更疼', 'It is worse at night.'], ['一动就疼', 'It hurts when I move.'], ['吃完饭更疼', 'It is worse after I eat.']];

/** The sentence for a word at a place. Used by the page and by the tests. */
export function sentence(word, place, side) {
  const p = (side && place.side ? side + ' ' : '') + place.en;
  const s = (word.by?.[place.en] ?? word.say).replace('{p}', p);
  return place.en === 'back of the head' ? s.replace(/\bmy back of the head/i, (m) => (m[0] === 'M' ? 'The' : 'the') + ' back of my head') : s;
}

const CSS = `:root{color-scheme:light dark;--bg:#fff;--tx:#10203a;--soft:#53627a;--line:#d5dce6;--dot:#d8412f;--card:#0e2340;--ct:#f4f9ff;--on:#10203a;--ont:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#0b1526;--tx:#e8eff9;--soft:#9fb0c8;--line:#2a3a54;--dot:#ff7a68;--card:#e8f1fb;--ct:#0b1526;--on:#e8eff9;--ont:#0b1526}}
*{box-sizing:border-box}html{background:var(--bg);color:var(--tx);-webkit-text-size-adjust:100%}
body{margin:0 auto;max-width:1080px;padding:28px clamp(18px,5vw,48px) 72px;font:18px/1.75 "PingFang SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif}
h1{font-size:clamp(38px,8vw,72px);line-height:1.15;font-weight:700;margin:clamp(24px,6vh,64px) 0 16px;text-wrap:balance}h1 i{display:inline-block;width:.24em;height:.24em;border-radius:50%;background:var(--dot);margin-left:.12em}
h2{font-size:clamp(25px,4vw,34px);line-height:1.35;margin:64px 0 12px}p{margin:0 0 12px;max-width:38em}.soft{color:var(--soft)}a{color:inherit;text-underline-offset:.25em}
:focus-visible{outline:3px solid var(--dot);outline-offset:3px}
.make{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,4vw,52px);align-items:start;margin-top:36px}
fieldset{border:0;margin:0 0 22px;padding:0;min-width:0}legend{padding:0;font-weight:700;margin-bottom:10px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips label{position:relative}.chips input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.chips span{display:block;padding:9px 15px;min-height:44px;line-height:26px;font-size:16px;border:1px solid var(--line);border-radius:22px}
.chips input:checked+span{background:var(--on);color:var(--ont);border-color:var(--on)}.chips input:focus-visible+span{outline:3px solid var(--dot);outline-offset:2px}.chips input:disabled+span{opacity:.4}
.card{position:sticky;top:18px;background:var(--card);color:var(--ct);border-radius:18px;padding:clamp(22px,4vw,34px)}
.card output{display:block;font:600 clamp(23px,3.4vw,31px)/1.42 system-ui,sans-serif;min-height:7.2em}.card output span{display:block}.card output span+span{margin-top:.3em}
.card button{font:inherit;font-size:16px;min-height:44px;margin-top:18px;padding:0 20px;border-radius:22px;border:1px solid currentColor;background:none;color:inherit;cursor:pointer}
.now{border-left:5px solid var(--dot);padding:4px 0 4px 16px;margin:18px 0}.card .now{margin:16px 0 0;font-size:16px;line-height:1.6}
dl{margin:22px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:0 clamp(28px,5vw,60px)}dl div{border-top:1px solid var(--line);padding:18px 0}
dt{font-weight:700;font-size:20px}dt b{color:var(--dot);margin-left:.6em;font-family:system-ui,sans-serif}dd{margin:4px 0 0}dd[lang]{font-family:system-ui,sans-serif}dd.soft{font-size:16px}
.places{list-style:none;margin:22px 0 0;padding:0;columns:3;column-gap:44px}.places li{break-inside:avoid;border-top:1px solid var(--line);padding:9px 0;display:flex;justify-content:space-between;gap:16px}.places span{font-family:system-ui,sans-serif}
footer{margin-top:72px;font-size:16px;color:var(--soft)}
@media(max-width:800px){.make{grid-template-columns:minmax(0,1fr)}.card{bottom:10px;top:auto;padding:16px 18px;border-radius:16px;box-shadow:0 0 0 8px var(--bg)}.card output{font-size:19px;line-height:1.4;min-height:0}.card button{margin-top:12px}.card .now{font-size:15px;margin-top:12px}dl{grid-template-columns:1fr}.places{columns:2;column-gap:26px}.places li{font-size:16px}}
@media(max-width:430px){.places{columns:1}}
@media print{.make fieldset,.card button,nav{display:none}}`;

const chips = (name, items, type, on) => items.map(([zh], i) => `<label><input type="${type}" name="${name}" value="${i}"${i === on ? ' checked' : ''}><span>${esc(zh)}</span></label>`).join('');

export function page() {
  const title = '疼用英文怎么说：在美国看医生，把疼痛说准 | Chinese pain words in English';
  const desc = '酸痛、胀痛、隐痛、压痛、发麻用英文怎么说。点选疼法和部位，拼出一段英文直接给医生看，并附常见词表里说错的几个词。';
  const first = [sentence(WORDS[2], PLACES[11]), SINCE[1][1], PATTERN[0][1]];
  const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: URL_, inLanguage: ['zh-CN', 'en'] };
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${URL_}">
<meta property="og:type" content="article"><meta property="og:title" content="疼，用英文怎么说"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${URL_}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b1526"><meta name="theme-color" content="#ffffff">
<link rel="icon" href="/bodymap/icon-192.png">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<main>
<h1>疼，用英文怎么说<i></i></h1>
<p>点选怎么疼、哪里疼，拼成一段英文，把手机递给医生就行。</p>
<div class="make">
<form id="f">
<fieldset><legend>怎么疼</legend><div class="chips">${chips('w', WORDS.map((w) => [w.zh]), 'radio', 2)}</div></fieldset>
<fieldset><legend>哪里疼</legend><div class="chips">${chips('p', PLACES.map((p) => [p.zh]), 'radio', 11)}</div></fieldset>
<fieldset><legend>哪一边</legend><div class="chips">${chips('d', [['不分左右'], ['左边'], ['右边']], 'radio', 0)}</div></fieldset>
<fieldset><legend>多久了</legend><div class="chips">${chips('s', SINCE, 'radio', 1)}</div></fieldset>
<fieldset><legend>什么时候疼（可多选）</legend><div class="chips">${chips('t', PATTERN, 'checkbox', 0)}</div></fieldset>
</form>
<div class="card"><output id="o" lang="en" for="f">${first.map((s) => `<span>${esc(s)}</span>`).join('')}</output><p class="now" id="n" hidden>胸口疼、发紧或像被压住，几分钟不缓解或反复出现：在美国先打 911，不要先查词。</p><button type="button" id="c">复制这段英文</button></div>
</div>

<h2>最容易说错的三个</h2>
<p><b>压痛不是 crushing。</b>“压痛”是按下去才疼，说 tender。crushing 是胸口像被大石头压住，医生听到会往急症想。不少中英对照表把“压痛”译成了 crushing。</p>
<p><b>胀痛没有万能词。</b>肚子胀说 bloated，头胀说 pressure，腿胀说 tight and full。</p>
<p><b>腰不是 waist。</b>waist 是量裤子的那一圈。腰疼说 lower back pain。</p>

<h2>疼法对照</h2>
<dl>${WORDS.map((w) => `<div><dt>${esc(w.zh)}<b lang="en">${esc(w.en)}</b></dt><dd lang="en">${esc(sentence(w, w.zh === '像被重物压住' ? PLACES[8] : w.zh.startsWith('绞') || w.zh === '胀痛' ? PLACES[10] : w.zh === '发紧、发僵' ? PLACES[5] : PLACES[16], 'left'))}</dd>${w.note ? `<dd class="soft">${esc(w.note)}</dd>` : ''}</div>`).join('')}</dl>
<p class="soft" style="margin-top:18px">“上火”没有对应的英文，直接说症状：My throat is sore and my mouth is dry.</p>

<h2>部位对照</h2>
<ul class="places">${PLACES.map((p) => `<li>${esc(p.zh)}<span lang="en">${esc(p.en)}</span></li>`).join('')}</ul>
<p class="soft" style="margin-top:18px">“心口疼”有人指胸口，有人指胃的上方。说不准的时候用手指出来：It hurts right here.</p>

<h2>说不清，可以要翻译</h2>
<p lang="en">I need a Mandarin interpreter, please.</p>
<p>在美国，拿联邦资金的医院和诊所要为英文不好的病人提供语言协助，见 <a href="https://www.hhs.gov/civil-rights/for-individuals/special-topics/limited-english-proficiency/index.html">HHS 的说明</a>。说广东话就把 Mandarin 换成 Cantonese。预约时就提。</p>

<h2>疼的地方，直接指给医生看</h2>
<p><a href="/bodymap/">RELAE</a> 是一个可以转动的三维人体：点在疼的地方，从皮肤一层层看到骨头，部位名中英文都有，最后生成一页给医生看的记录。不用注册，记录只留在你的手机里。</p>
<p>想用纸笔记，打印这张<a href="/pain-diary/">中英对照的疼痛日记</a>：用中文勾，医生看英文。</p>

<p class="now">出现心脏病发作的征兆时，先打 911。征兆见<a href="https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack">美国心脏协会的说明</a>。</p>
</main>
<footer>
<p>这一页只帮你把话说准，不判断病因。发现哪个词不地道，<a href="https://github.com/Lyrapower/lyrapower.github.io/issues">告诉我</a>。</p>
<p><a href="/">Lyra Wang</a></p>
</footer>
<script type="module">
const W=${JSON.stringify(WORDS.map(({ say, by }) => ({ say, by }))).replace(/</g, '\\u003c')},P=${JSON.stringify(PLACES.map(({ en, side }) => ({ en, side })))},S=${JSON.stringify(SINCE.map((x) => x[1]))},T=${JSON.stringify(PATTERN.map((x) => x[1]))};
${sentence.toString()}
const f=document.getElementById('f'),o=document.getElementById('o'),n=document.getElementById('n'),c=document.getElementById('c');
function draw(){
  const d=new FormData(f),p=P[d.get('p')],side=[...f.elements.d];
  side.forEach((x,i)=>{x.disabled=i>0&&!p.side});if(!p.side)side[0].checked=true;
  const s=['','left','right'][side.findIndex(x=>x.checked)];
  o.replaceChildren(...[sentence(W[d.get('w')],p,s),S[d.get('s')],...d.getAll('t').map(i=>T[i])].map(t=>{const e=document.createElement('span');e.textContent=t;return e}));
  n.hidden=p.en!=='chest';c.textContent='复制这段英文';
}
f.addEventListener('input',draw);draw();
c.addEventListener('click',async()=>{try{await navigator.clipboard.writeText([...o.children].map(e=>e.textContent).join(' '));c.textContent='已复制'}catch{getSelection().selectAllChildren(o);c.textContent='已选中，长按复制'}});
</script>
</body>
</html>
`;
}

export function build(dir) {
  mkdirSync(join(dir, PATH), { recursive: true });
  writeFileSync(join(dir, PATH, 'index.html'), page());
}
if (process.argv[1]?.endsWith('pain-words.mjs')) build(process.argv[2] ?? 'dist');
