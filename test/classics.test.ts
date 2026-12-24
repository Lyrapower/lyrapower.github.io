import { mkdtempSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain script without types
import { build } from '../scripts/classics.mjs';

const dir = mkdtempSync(join(tmpdir(), 'classics-'));
const all: string[] = build(dir);
const pages = all.filter((u) => u.includes('/classics/')).map((u) => new URL(u).pathname);
const read = (p: string) => readFileSync(join(dir, p, 'index.html'), 'utf8');

describe('classics', () => {
  it('writes one page per chapter and lists each once', () => {
    expect(pages.length).toBe(1 + 4 + 81 + 13 + 33 + 69);
    expect(new Set(all).size).toBe(all.length);
    expect(pages.every((p) => existsSync(join(dir, p, 'index.html')))).toBe(true);
  });
  it('gives every page its own title, description and canonical address', () => {
    const t = new Set<string>(), d = new Set<string>();
    for (const p of pages) {
      const h = read(p);
      t.add(h.match(/<title>(.*?)<\/title>/)![1]!); d.add(h.match(/name="description" content="(.*?)"/)![1]!);
      expect(h).toContain(`<link rel="canonical" href="https://lyrapower.github.io${p}">`);
      expect(h).not.toMatch(/[>\"\/](undefined|null|NaN)[<\"\/]|\[object/);
    }
    expect([t.size, d.size]).toEqual([pages.length, pages.length]);
  });
  it('links only to pages that exist', () => {
    const known = new Set(pages);
    for (const p of pages) for (const m of read(p).matchAll(/href="(\/classics\/[^"]*)"/g)) expect(known.has(m[1]!) || m[1] === '/classics/style.css').toBe(true);
  });
  it('keeps the text whole', () => {
    expect(read('/classics/daodejing/8/')).toContain('上善若水。水善利万物而不争，处众人之所恶，故几于道。');
    const src = JSON.parse(readFileSync('data/classics/zz.json', 'utf8')).sections;
    for (const s of src) for (const para of s.zh) expect(read(`/classics/zhuangzi/${s.n}/`)).toContain(para);
  });
  it('draws each hexagram from its two trigrams', () => {
    const tri: Record<string, string> = { 乾: '111', 兑: '110', 离: '101', 震: '100', 巽: '011', 坎: '010', 艮: '001', 坤: '000' };
    const g = JSON.parse(readFileSync('data/classics/yi.json', 'utf8')).sections.filter((s: { lines?: string }) => s.lines);
    expect(g.length).toBe(64);
    for (const s of g) expect(tri[s.lower]! + tri[s.upper]!).toBe(s.lines);
    expect(new Set(g.map((s: { lines: string }) => s.lines)).size).toBe(64);
  });
  it('publishes the key search engines read before accepting new addresses', () => {
    const f = readdirSync('public').filter((x) => /^[0-9a-f]{32}\.txt$/.test(x));
    expect(f.length).toBe(1);
    expect(readFileSync(join('public', f[0]!), 'utf8')).toBe(f[0]!.slice(0, 32));
  });
});
