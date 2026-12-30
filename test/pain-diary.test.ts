import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain script without types
import { LETTERS, NUMBERS, build, hant, page, sheet } from '../scripts/pain-diary.mjs';
// @ts-expect-error plain script without types
import { WORDS } from '../scripts/pain-words.mjs';

const hans: string = sheet('hans'), trad: string = sheet('hant'), web: string = page();

describe('pain diary', () => {
  it('has PDFs that were printed from the current sheet', () => {
    const sums = JSON.parse(readFileSync('data/pain-diary.json', 'utf8'));
    for (const [k, h] of [['hans', hans], ['hant', trad]]) {
      expect(createHash('sha256').update(h).digest('hex')).toBe(sums[k]);
      const pdf = readFileSync(`public/pain-diary/pain-diary-zh-${k}.pdf`, 'latin1');
      expect(pdf.startsWith('%PDF-')).toBe(true);
      expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
    }
  });
  it('puts English beside every choice, once per page', () => {
    expect(LETTERS).toHaveLength((WORDS as unknown[]).length);
    for (const w of LETTERS as { letter: string; zh: string; en: string }[]) {
      expect(w.letter).toMatch(/^[A-Z]$/);
      expect(hans.split(w.en).length - 1).toBeGreaterThanOrEqual(2);
    }
    for (const li of hans.match(/<li><i class="q"><\/i>[^<]*<\/li>/g)!) expect(li).toMatch(/[\u3400-\u9fff].* [a-z]/);
  });
  it('explains itself with an example that is true', () => {
    expect((NUMBERS as { n: number; en: string }[])[16]).toMatchObject({ n: 17, en: 'knee' });
    expect((LETTERS as { letter: string; en: string }[])[7]).toMatchObject({ letter: 'H', en: 'throbbing' });
    expect(web).toContain('左膝盖一跳一跳地疼，写 17L 和 H');
  });
  it('has left and right the right way round', () => {
    // Facing you, the right side of the body is on the left of the paper. Seen from behind it is not.
    expect(hans.replace(/<[^>]+>/g, ' ')).toMatch(/右 R\s+正面 Front\s+左 L\s+左 L\s+背面 Back\s+右 R/);
  });
  it('turns every simplified character on the sheet', () => {
    expect(hant('后脑勺，几天后，吃药，头发麻')).toBe('後腦勺，幾天後，吃藥，頭發麻');
    expect(trad).not.toMatch(/[记这为么过从时来样药压边头脚医问页电发针见觉长热紧]/);
    expect(trad).toContain('lang="zh-Hant"');
  });
  it('is written, listed and carries the emergency note', () => {
    const dir = mkdtempSync(join(tmpdir(), 'diary-'));
    build(dir);
    expect(existsSync(join(dir, 'pain-diary', 'index.html'))).toBe(true);
    for (const h of [hans, web]) expect(h).toContain('911');
    for (const f of web.match(/(?:href|src)="([\w-]+\.(?:pdf|webp))"/g)!) expect(existsSync('public/pain-diary/' + f.split('"')[1])).toBe(true);
    expect(web).toContain('href="/bodymap/"');
    expect(readFileSync('scripts/classics.mjs', 'utf8')).toContain("'/pain-diary/'");
  });
});
