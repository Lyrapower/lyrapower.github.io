// Builds /pain-diary/: a two-page pain diary to print. Marked in Chinese, read by the doctor in English.
// Usage: node scripts/pain-diary.mjs <output dir>       the web page
//        node scripts/pain-diary.mjs --sheet hans|hant   the sheet itself, printed to PDF by scripts/pain-diary-pdf.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLACES, WORDS } from './pain-words.mjs';

export const PATH = '/pain-diary/';
const URL_ = 'https://lyrapower.github.io' + PATH;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Simplified to traditional, only the characters this sheet uses.
const HANT = JSON.parse('{"万": "萬", "东": "東", "两": "兩", "个": "個", "为": "爲", "么": "麼", "从": "從", "会": "會", "体": "體", "册": "冊", "写": "寫", "准": "準", "几": "幾", "别": "別", "动": "動", "医": "醫", "协": "協", "单": "單", "厉": "厲", "压": "壓", "发": "發", "后": "後", "听": "聽", "国": "國", "图": "圖", "处": "處", "复": "復", "头": "頭", "妈": "媽", "对": "對", "层": "層", "带": "帶", "帮": "幫", "并": "並", "广": "廣", "应": "應", "开": "開", "张": "張", "弯": "彎", "录": "錄", "征": "徵", "拧": "擰", "换": "換", "数": "數", "断": "斷", "时": "時", "机": "機", "来": "來", "样": "樣", "气": "氣", "没": "沒", "点": "點", "烧": "燒", "热": "熱", "状": "狀", "现": "現", "电": "電", "画": "畫", "盖": "蓋", "种": "種", "窜": "竄", "简": "簡", "紧": "緊", "约": "約", "纸": "紙", "给": "給", "绞": "絞", "维": "維", "缓": "緩", "联": "聯", "肤": "膚", "胀": "脹", "脏": "髒", "脑": "腦", "脚": "腳", "药": "藥", "裤": "褲", "见": "見", "觉": "覺", "让": "讓", "记": "記", "诉": "訴", "诊": "診", "词": "詞", "译": "譯", "话": "話", "语": "語", "误": "誤", "说": "說", "费": "費", "资": "資", "转": "轉", "软": "軟", "载": "載", "边": "邊", "过": "過", "运": "運", "还": "還", "这": "這", "适": "適", "选": "選", "递": "遞", "里": "裡", "针": "針", "钟": "鍾", "错": "錯", "长": "長", "问": "問", "阳": "陽", "阵": "陣", "隐": "隱", "页": "頁", "项": "項", "预": "預", "额": "額", "饭": "飯"}');
export const hant = (s) => s.replace(/后脑/g, '後腦').replace(/[\u3400-\u9fff]/g, (c) => HANT[c] ?? c);

export const LETTERS = WORDS.map((w, i) => ({ letter: String.fromCharCode(65 + i), zh: w.zh, en: w.en }));
export const NUMBERS = PLACES.map((p, i) => ({ n: i + 1, zh: p.zh, en: p.en }));
const SINCE = [['几天', 'days'], ['几周', 'weeks'], ['几个月', 'months'], ['一年以上', 'over a year']];
const PATTERN = [['一直疼', 'all the time'], ['一阵一阵', 'comes and goes'], ['夜里更疼', 'worse at night'], ['早上更疼', 'worse in the morning']];
const WORSE = [['坐久了', 'sitting'], ['站着、走路', 'standing, walking'], ['弯腰', 'bending'], ['提重物', 'lifting'], ['按下去', 'pressing'], ['吃完饭', 'after eating'], ['天冷', 'cold']];
const BETTER = [['躺下', 'lying down'], ['活动一下', 'moving'], ['热敷', 'heat'], ['冰敷', 'ice'], ['吃药', 'medicine'], ['都没用', 'nothing helps']];
const STOPS = [['睡觉', 'sleep'], ['走路', 'walking'], ['做事', 'tasks']];

const SHEET_CSS = `@page{size:Letter;margin:.5in}*{box-sizing:border-box}html{color:#000;background:#fff}body{margin:0;font:12.5px/1.35 "Noto Sans CJK SC",sans-serif}
html[lang=zh-Hant] body{font-family:"Noto Sans CJK TC",sans-serif}
section{height:9.95in;display:flex;flex-direction:column}section+section{break-before:page}
h1{font-size:25px;line-height:1.1;margin:0}h1 span{font-weight:400;margin-left:.45em}h2{font-size:14px;margin:0 0 5px}h2 span,small{font-weight:400}
.top{display:flex;justify-content:space-between;align-items:end;border-bottom:2px solid #000;padding-bottom:9px;margin-bottom:11px}
.f{display:flex;gap:18px;font-size:13px}.f i{display:inline-block;border-bottom:1px solid #000;width:1.5in;height:19px}.f .s i{width:.85in}
.mid{display:grid;grid-template-columns:4.45in 1fr;gap:.25in}.body{position:relative}.body img{width:100%;display:block;margin-top:20px}
.body b{position:absolute;font-size:13px;white-space:nowrap}.how{margin:6px 0 0;font-size:12.5px}
ul{list-style:none;margin:0;padding:0}.w li{display:grid;grid-template-columns:22px 19px 1fr;align-items:center;border-bottom:1px solid #bbb;padding:6px 0}.w b{font-size:14px}.w em{font-style:normal;margin-left:.5em}
.q{display:inline-block;width:12px;height:12px;border:1.3px solid #000;flex:none}
.row{border-top:1px solid #000;padding:7px 0}.row ul{display:flex;flex-wrap:wrap;gap:5px 15px}.row li{display:flex;gap:5px;align-items:center}
.ask{flex:1;border-top:1px solid #000;padding-top:7px}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #000;padding:3px 5px;text-align:left;vertical-align:top}th{font-size:12px;line-height:1.25}th small{display:block;font-size:11.5px}td{height:.5in}
td ul li{display:flex;gap:4px;align-items:center;font-size:10.5px;line-height:1.4}td .q{width:9px;height:9px;border-width:1px}
.key{margin-top:11px;font-size:11.5px;line-height:1.5}.key ol{list-style:none;margin:2px 0 6px;padding:0;columns:4;column-gap:12px}.key li{break-inside:avoid}
.end{margin-top:auto;border-top:1px solid #000;padding-top:5px;display:flex;justify-content:space-between;gap:14px;font-size:10px;white-space:nowrap}.end p{margin:0}`;

const both = ([zh, en]) => `<li><i class="q"></i>${zh} ${en}</li>`;

/** The sheet, two Letter pages. It also fits A4. */
export function sheet(script = 'hans') {
  const html = `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><title>疼痛日记 Pain diary</title><style>${SHEET_CSS}</style></head><body>
<section>
<div class="top"><h1>疼痛日记<span>Pain diary</span></h1><div class="f"><span>姓名 Name <i></i></span><span class="s">日期 Date <i></i></span></div></div>
<div class="mid"><div class="body"><img src="body.png" alt=""><b style="left:0;top:0">右 R</b><b style="left:15.5%;top:0">正面 Front</b><b style="left:41%;top:0">左 L</b><b style="left:53%;top:0">左 L</b><b style="left:70%;top:0">背面 Back</b><b style="right:0;top:0">右 R</b>
<p class="how">在疼的地方画圈，旁边写 0 到 10。0 是不疼，10 是疼到受不了。<br>Circles mark the pain. The number beside each is 0 (none) to 10 (worst).</p></div>
<div><h2>怎么疼 <span>What it feels like</span></h2><ul class="w">${LETTERS.map((w) => `<li><b>${w.letter}</b><i class="q"></i><span>${w.zh}<em>${w.en}</em></span></li>`).join('')}</ul></div></div>
<div class="row" style="margin-top:9px"><h2>疼了多久 <span>How long I have had it</span></h2><ul>${SINCE.map(both).join('')}</ul></div>
<div class="row"><h2>什么时候疼 <span>When it hurts</span></h2><ul>${PATTERN.map(both).join('')}</ul></div>
<div class="row"><h2>什么会更疼 <span>What makes it worse</span></h2><ul>${WORSE.map(both).join('')}</ul></div>
<div class="row"><h2>什么会好一点 <span>What helps</span></h2><ul>${BETTER.map(both).join('')}</ul></div>
<div class="ask"><h2>想问医生的 <span>My questions</span></h2></div>
<div class="end"><p>看病要翻译 I need an interpreter:&ensp;<i class="q"></i> 普通话 Mandarin&ensp;<i class="q"></i> 广东话 Cantonese</p><p>Written by the patient. Not a diagnosis.</p></div>
</section>
<section>
<div class="top"><h1>每天记一行<span>One line a day</span></h1><div class="f"><span>姓名 Name <i></i></span></div></div>
<table><colgroup><col style="width:9.5%"><col style="width:10.5%"><col style="width:13%"><col style="width:10.5%"><col style="width:12.5%"><col><col style="width:14.5%"></colgroup>
<thead><tr><th>日期<small>Date</small></th><th>最疼几分<small>Worst 0–10</small></th><th>哪里，写数字<small>Where (no.)</small></th><th>怎么疼<small>Type (letter)</small></th><th>疼几小时<small>Hours</small></th><th>吃了什么药，照药瓶抄<small>Medicine and dose</small></th><th>耽误了什么<small>Got in the way of</small></th></tr></thead>
<tbody>${`<tr><td></td><td></td><td></td><td></td><td></td><td></td><td><ul>${STOPS.map(both).join('')}</ul></td></tr>`.repeat(10)}</tbody></table>
<div class="key"><b>哪里 Where.</b> 左边加 L，右边加 R，比如 17L 是左膝盖。Add L for left, R for right: 17L is the left knee.<ol>${NUMBERS.map((p) => `<li>${p.n} ${p.zh} ${p.en}</li>`).join('')}</ol>
<b>怎么疼 Type.</b><ol>${LETTERS.map((w) => `<li>${w.letter} ${w.zh} ${w.en}</li>`).join('')}</ol></div>
<div class="end"><p>胸口疼、发紧或像被压住，几分钟不缓解或反复出现：在美国先打 911。</p><p>lyrapower.github.io/pain-diary&ensp;Figure: Z-Anatomy, BodyParts3D, CC BY-SA 4.0</p></div>
</section></body></html>`;
  return script === 'hant' ? hant(html).replace('zh-Hans', 'zh-Hant') : html;
}

const CSS = `:root{color-scheme:light dark;--bg:#fff;--tx:#10203a;--soft:#53627a;--line:#d5dce6;--dot:#d8412f;--on:#10203a;--ont:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#0b1526;--tx:#e8eff9;--soft:#9fb0c8;--line:#2a3a54;--dot:#ff7a68;--on:#e8eff9;--ont:#0b1526}}
*{box-sizing:border-box}html{background:var(--bg);color:var(--tx);-webkit-text-size-adjust:100%}
body{margin:0 auto;max-width:1080px;padding:28px clamp(18px,5vw,48px) 72px;font:18px/1.75 "PingFang SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif}
h1{font-size:clamp(38px,7.4vw,68px);line-height:1.15;font-weight:700;margin:clamp(20px,5vh,56px) 0 16px;text-wrap:balance}h1 i{display:inline-block;width:.24em;height:.24em;border-radius:50%;background:var(--dot);margin-left:.12em}
h2{font-size:clamp(25px,4vw,34px);line-height:1.35;margin:64px 0 12px}p{margin:0 0 12px;max-width:36em}a{color:inherit;text-underline-offset:.25em}.soft{color:var(--soft);font-size:16px}
:focus-visible{outline:3px solid var(--dot);outline-offset:3px}
.first{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:clamp(28px,5vw,64px);align-items:center}
.get{display:flex;flex-wrap:wrap;gap:10px;margin:26px 0 14px}.get a{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:26px;background:var(--on);color:var(--ont);text-decoration:none;font-weight:700}
.pages{display:grid;grid-template-columns:1fr 1fr;gap:14px}.pages img{display:block;width:100%;height:auto;background:#fff;border:1px solid var(--line);border-radius:6px}
ol.do{margin:18px 0 0;padding:0;list-style:none;counter-reset:n}ol.do li{border-top:1px solid var(--line);padding:16px 0 16px 48px;position:relative;counter-increment:n;max-width:40em}ol.do li::before{content:counter(n);position:absolute;left:4px;color:var(--dot);font:700 24px/1.4 system-ui,sans-serif}
.now{border-left:5px solid var(--dot);padding:4px 0 4px 16px;margin:18px 0}footer{margin-top:72px;font-size:16px;color:var(--soft)}
@media(max-width:800px){.first{grid-template-columns:minmax(0,1fr)}}`;

export function page() {
  const title = '疼痛日记，中英对照，可打印：用中文勾，医生看英文 | Printable pain diary in Chinese and English';
  const desc = '两页纸的疼痛日记，简体和繁体各一份 PDF，免费。用中文勾选怎么疼、哪里疼，每天写数字和字母，医生直接看英文。适合不会英文的爸妈看病前记录。';
  const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: URL_, inLanguage: ['zh-CN', 'zh-Hant', 'en'], isAccessibleForFree: true };
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${URL_}">
<meta property="og:type" content="article"><meta property="og:title" content="疼痛日记，用中文勾，医生看英文"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${URL_}"><meta property="og:image" content="${URL_}page-1.webp">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b1526"><meta name="theme-color" content="#ffffff">
<link rel="icon" href="/bodymap/icon-192.png">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<main>
<div class="first"><div>
<h1>疼痛日记，用中文勾，医生看英文<i></i></h1>
<p>给不会说英文的爸妈，也给疼起来说不清的自己。看病前记几天，带着去。</p>
<div class="get"><a href="pain-diary-zh-hans.pdf" download>下载简体 PDF</a><a href="pain-diary-zh-hant.pdf" download lang="zh-Hant">下載繁體 PDF</a></div>
<p class="soft">两页，免费，不用注册。黑白打印就行，Letter 和 A4 纸都能用。</p>
</div><div class="pages"><img src="page-1.webp" width="816" height="1056" alt="第一页：正反两面人体图、16 种疼法、什么时候疼、什么会更疼"><img src="page-2.webp" width="816" height="1056" alt="第二页：每天一行的表格，共 10 天"></div></div>

<h2>怎么填</h2>
<ol class="do">
<li>在人体图上，把疼的地方圈出来，旁边写 0 到 10。</li>
<li>怎么疼、什么时候疼，用中文勾。每一项后面都印着英文。</li>
<li>第二页每天写一行。哪里疼写数字，怎么疼写字母，一个英文单词都不用会。比如左膝盖一跳一跳地疼，写 17L 和 H。</li>
<li>药名照着药瓶抄。没吃药就空着。</li>
</ol>

<h2>为什么要记</h2>
<p>到了诊室，常常只记得今天疼不疼。记上几天，医生能看到哪天最疼、疼多久、吃药有没有用。</p>
<p>家人帮忙写也可以，但分数让疼的人自己定。</p>

<h2>不想打印</h2>
<p><a href="/bodymap/">RELAE</a> 是手机上能用的版本：在可以转动的三维人体上点出疼的地方，最后生成一页给医生看的记录，中英文都有。不用注册，记录只留在你的手机里。</p>
<p>只想知道一个词怎么说，看<a href="/pain-words/">疼用英文怎么说</a>。</p>

<p class="now">胸口疼、发紧或像被压住，几分钟不缓解或反复出现：在美国先打 911，不要先填表。征兆见<a href="https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack">美国心脏协会的说明</a>。</p>
</main>
<footer>
<p>这张表只帮你记录，不判断病因。哪里不好填，<a href="https://github.com/Lyrapower/lyrapower.github.io/issues">告诉我</a>。</p>
<p>人体图来自 Z-Anatomy 和 BodyParts3D，CC BY-SA 4.0。</p>
<p><a href="/">Lyra Wang</a></p>
</footer>
</body>
</html>
`;
}

export function build(dir) {
  mkdirSync(join(dir, PATH), { recursive: true });
  writeFileSync(join(dir, PATH, 'index.html'), page());
}
if (process.argv[1]?.endsWith('pain-diary.mjs')) process.argv[2] === '--sheet' ? console.log(sheet(process.argv[3])) : build(process.argv[2] ?? 'dist');
