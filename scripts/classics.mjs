// Builds one plain, readable page per chapter of four Chinese classics, plus the sitemap.
// Usage: node scripts/classics.mjs <output dir>      Data: data/classics (CC0, from Lyrapower/earth-online-guide)
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://lyrapower.github.io';
const GUIDE = '/Lyrapower/earth-online-guide/';
const out = process.argv[2] ?? 'dist';
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cut = (s, n) => ([...s].length > n ? [...s].slice(0, n).join('') + '…' : s);
const opening = (s) => cut(s.split(/[。；？！：]/)[0], 14);

const BOOKS = [
  { slug: 'daodejing', file: 'ddj', app: 'ddj', zh: '道德经', en: 'Tao Te Ching', by: '老子', audio: ['zh', 'en'],
    about: '八十一章原文，James Legge 1891 年英译，中英文朗读。', aboutEn: 'All 81 chapters in Chinese with James Legge’s 1891 translation, read aloud in both languages.' },
  { slug: 'sunzi', file: 'sunzi', app: 'sunzi', zh: '孙子兵法', en: 'The Art of War', by: '孙武', audio: ['en'],
    about: '十三篇原文，Lionel Giles 1910 年英译，英文朗读。', aboutEn: 'All 13 chapters in Chinese with Lionel Giles’s 1910 translation, read aloud in English.' },
  { slug: 'zhuangzi', file: 'zz', app: 'zz', zh: '庄子', en: 'Zhuangzi', by: '庄周', audio: [],
    about: '内篇、外篇、杂篇三十三篇全文，James Legge 1891 年英译，逐段对照。', aboutEn: 'All 33 chapters in Chinese with James Legge’s 1891 translation, paragraph by paragraph.' },
  { slug: 'yijing', file: 'yi', app: 'yi', zh: '周易', en: 'I Ching', by: '', audio: [],
    about: '六十四卦的卦辞、爻辞和十翼原文，每卦附卦象。', aboutEn: 'The Chinese text of all 64 hexagrams, with the Ten Wings and a drawing of each hexagram.' },
];

export const hexagram = (lines) => {
  // lines[0] is the bottom line; 1 is a solid line, 0 a broken one.
  const row = (v, i) => { const y = 100 - i * 18; return v === '1' ? `<path d="M0 ${y}h120"/>` : `<path d="M0 ${y}h50M70 ${y}h50"/>`; };
  return `<svg class="hex" viewBox="-4 2 128 106" role="img" aria-label="卦象">${[...lines].map(row).join('')}</svg>`;
};

function names(b, s) {
  if (b.slug === 'daodejing') {
    const o = opening(s.zh[0]);
    return { h: o, sub: `道德经 ${s.title}`, subEn: `Tao Te Ching, chapter ${s.n}`, title: `道德经${s.title}「${o}」原文、英译与朗读 | Tao Te Ching ${s.n}`, link: o, linkEn: `Chapter ${s.n}` };
  }
  if (b.slug === 'yijing') {
    const gua = Boolean(s.lines), t = gua ? s.name : s.title;
    return { h: t, sub: gua ? `周易第${s.n}卦　下${s.lower}上${s.upper}` : '周易　十翼', subEn: gua ? `I Ching, hexagram ${s.n}` : 'I Ching, Ten Wings',
      title: gua ? `周易${s.name}卦（第${s.n}卦）原文：卦辞、爻辞、彖传、象传 | I Ching Hexagram ${s.n}` : `周易${s.title}全文 | I Ching, Ten Wings`, link: t, linkEn: gua ? `Hexagram ${s.n}` : 'Ten Wings' };
  }
  const t = s.title.replace(/第[一二三四五六七八九十]+$/, '');
  return { h: t, sub: `${b.zh} ${s.title.slice(t.length)}篇`, subEn: `${b.en}, chapter ${s.n}: ${s.title_en}`, title: `${b.zh}·${t} 原文与英译 | ${b.en} ${s.n}: ${s.title_en}`, link: t, linkEn: s.title_en };
}

function shell({ path, title, desc, body, crumbs }) {
  const url = `${SITE}${path}`;
  desc = desc.replace(/\s+/g, ' ');
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) };
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/classics/card.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0d0c0a"><meta name="theme-color" content="#f3ecdd">
<link rel="stylesheet" href="/classics/style.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<nav class="crumbs" aria-label="位置">${crumbs.map(([n, p], i) => (i === crumbs.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${p}">${esc(n)}</a>`)).join('<i>/</i>')}</nav>
${body}
<footer>
<p>原文以四部丛刊、四库全书的逐字录入（汉籍リポジトリ）为底本，标点取通行本逐字对齐。英译为公版译本，朗读为合成语音。整理数据以 CC0 开放，见 <a href="https://github.com/Lyrapower/earth-online-guide">GitHub</a>。</p>
<p>想边看插画边读、按书提问，或在没有网络时阅读，打开<a href="${GUIDE}">地球Online 玩家指南</a>。</p>
<p><a href="/">Lyra Wang</a></p>
</footer>
</body>
</html>
`;
}

export function build(dir) {
  const urls = ['/classics/'];
  const put = (path, html) => { mkdirSync(join(dir, path), { recursive: true }); writeFileSync(join(dir, path, 'index.html'), html); };
  const home = ['古籍原文', '/classics/'];
  for (const b of BOOKS) {
    const secs = JSON.parse(readFileSync(`data/classics/${b.file}.json`, 'utf8')).sections;
    const base = `/classics/${b.slug}/`, at = (s) => `${base}${s.n}/`;
    const groups = new Map();
    for (const s of secs) { const g = s.group ?? ''; groups.set(g, [...(groups.get(g) ?? []), s]); }
    urls.push(base);
    put(base, shell({ path: base, title: `${b.zh}全文${b.slug === 'yijing' ? '：六十四卦原文与卦象' : '：原文与英译对照'} | ${b.en}`, desc: `${b.about}${b.aboutEn}`, crumbs: [home, [b.zh, base]],
      body: `<main class="toc"><h1>${b.zh}</h1><p class="lead">${b.about}</p><p class="lead" lang="en">${b.aboutEn}</p>
${[...groups].map(([g, list]) => `${g ? `<h2>${g}</h2>` : ''}<ol class="${b.slug}">${list.map((s) => { const n = names(b, s); return `<li><a href="${at(s)}">${s.lines ? hexagram(s.lines) : ''}<b>${esc(n.link)}</b><span lang="en">${esc(n.linkEn)}</span></a></li>`; }).join('')}</ol>`).join('\n')}</main>` }));
    secs.forEach((s, i) => {
      const n = names(b, s), prev = secs[i - 1], next = secs[i + 1], path = at(s);
      const zh = s.zh.map((p) => `<p>${esc(p)}</p>`), en = (s.en ?? []).map((p) => `<p>${esc(p)}</p>`);
      const paired = en.length === zh.length && zh.length > 1;
      const text = !en.length ? `<div class="one">${zh.join('')}</div>`
        : paired ? zh.map((p, k) => `<div class="pair"><div>${p}</div><div lang="en">${en[k]}</div></div>`).join('')
        : `<div class="pair"><div>${zh.join('')}</div><div lang="en">${en.join('')}</div></div>`;
      const sound = b.audio.map((l) => `<label>${l === 'zh' ? '中文朗读' : 'Read in English'}<audio controls preload="none" src="${GUIDE}audio/${b.app}/${l}/${String(s.n).padStart(3, '0')}.mp3"></audio></label>`).join('');
      urls.push(path);
      put(path, shell({ path, title: n.title, desc: `${n.sub}原文：${cut(s.zh.join(''), 70)}${s.en ? ' ' + cut(s.en[0], 90) : ''}`, crumbs: [home, [b.zh, base], [n.link, path]],
        body: `<main><header>${s.lines ? hexagram(s.lines) : ''}<div><h1>${esc(n.h)}</h1><p>${esc(n.sub)}</p><p lang="en">${esc(n.subEn)}</p></div></header>
${sound ? `<div class="sound">${sound}</div>` : ''}
<article>${text}</article>
<nav class="turn" aria-label="翻页">${prev ? `<a rel="prev" href="${at(prev)}"><small>上一篇</small>${esc(names(b, prev).link)}</a>` : '<span></span>'}<a href="${base}"><small>目录</small>${b.zh}</a>${next ? `<a rel="next" href="${at(next)}"><small>下一篇</small>${esc(names(b, next).link)}</a>` : '<span></span>'}</nav></main>` }));
    });
  }
  put('/classics/', shell({ path: '/classics/', title: '古籍原文：道德经、孙子兵法、庄子、周易 | Chinese classics, bilingual', desc: '道德经、孙子兵法、庄子、周易四部古籍全文，三部附公版英译，可以听朗读。Four Chinese classics in full, three with public-domain English translations.', crumbs: [['Lyra Wang', '/'], home],
    body: `<main class="toc"><h1>古籍原文</h1><p class="lead">四部书，一章一页。</p><p class="lead" lang="en">Four classics, one chapter to a page.</p><ul class="books">${BOOKS.map((b) => `<li><a href="/classics/${b.slug}/"><b>${b.zh}</b><span lang="en">${b.en}</span></a><p>${b.about}</p></li>`).join('')}</ul></main>` }));
  for (const f of ['style.css', 'card.jpg']) copyFileSync(`data/classics/${f}`, join(dir, 'classics', f));
  const works = ['/', '/pain-words/', '/pain-diary/', '/bodymap/', '/voice-garden/', '/Lyrapower/', '/Lyrapower/mangxingji/', '/Lyrapower/how-python-runs/', '/Lyrapower/earth-online-guide/', '/Lyrapower/night-shift/', '/lyrapower-software/'];
  const all = [...works, ...urls].map((u) => SITE + u);
  writeFileSync(join(dir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  return all;
}

if (process.argv[1]?.endsWith('classics.mjs')) console.log(`${build(out).length} addresses in the sitemap`);
