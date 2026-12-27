import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain script without types
import { PLACES, WORDS, build, sentence } from '../scripts/pain-words.mjs';
// @ts-expect-error plain script without types
import { build as sitemap } from '../scripts/classics.mjs';

type Word = { zh: string; en: string; say: string; by?: Record<string, string> };
type Place = { zh: string; en: string; side: boolean };
const word = (zh: string) => (WORDS as Word[]).find((w) => w.zh.startsWith(zh))!;
const place = (en: string) => (PLACES as Place[]).find((p) => p.en === en)!;

describe('pain words', () => {
  it('makes a whole sentence for every word at every place', () => {
    for (const w of WORDS as Word[]) for (const p of PLACES as Place[]) for (const side of ['', 'left', 'right']) {
      const s: string = sentence(w, p, side);
      expect(s).toMatch(/^[A-Z].*\.$/);
      expect(s).not.toMatch(/[{}]|undefined|\s{2}|my back of|My back of/);
      expect(/\b(left|right)\b/.test(s)).toBe(Boolean(side) && p.side);
    }
  });
  it('keeps the words people mix up apart', () => {
    expect(word('一按就疼').en).toBe('tender');
    expect(sentence(word('一按就疼'), place('knee'), 'left')).toBe('My left knee is tender. It hurts when I press on it.');
    expect(sentence(word('胀痛'), place('belly'), '')).toContain('bloated');
    expect(sentence(word('胀痛'), place('head'), '')).toContain('pressure');
    expect(sentence(word('胀痛'), place('calf'), 'right')).toBe('My right calf aches, and it feels tight and full.');
    expect((PLACES as Place[]).find((p) => p.zh === '腰')!.en).toBe('lower back');
    expect(sentence(word('刺痛'), place('back of the head'), 'left')).toBe('I have a stabbing pain in the back of my head.');
    expect(sentence(word('酸痛'), place('back of the head'), '')).toBe('The back of my head is sore and achy.');
  });
  it('only replaces places that exist', () => {
    const known = new Set((PLACES as Place[]).map((p) => p.en));
    for (const w of WORDS as Word[]) for (const k of Object.keys(w.by ?? {})) expect(known.has(k)).toBe(true);
  });
  it('is written, listed for search engines and carries the emergency note', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pain-'));
    build(dir);
    const file = join(dir, 'pain-words', 'index.html');
    expect(existsSync(file)).toBe(true);
    const h = readFileSync(file, 'utf8');
    expect(h).toContain('911');
    expect(h).toContain('href="/bodymap/"');
    expect(sitemap(dir)).toContain('https://lyrapower.github.io/pain-words/');
  });
});
