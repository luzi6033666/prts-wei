import { describe, expect, it } from 'vitest';
import { aka, bonds, clip, plain, seasonName } from '../src/lib/pageMeta';

describe('page descriptions', () => {
  it('game text becomes one line, without the notes after <hr>', () => {
    expect(plain('【炎】干员攻击力+10%\n<战斗中>每秒回复{value_1}点<hr>※只算一次')).toBe('【炎】干员攻击力+10%；‹战斗中›每秒回复N点');
    expect(plain('第一句。\n第二句')).toBe('第一句。第二句');
    expect(plain(null)).toBe('');
  });

  it('PRTS templates leave only the words a reader sees', () => {
    expect(plain('造成{{修正|物理流失|原文=物理伤害|原因=6|group=阿戈尔|bc=#41CF88}}')).toBe('造成物理流失');
    expect(plain('A{{color|#727272|（在场{{修正lite|不同名的|原文=2名及以上|原因=6}}干员）}}B')).toBe('A（在场不同名的干员）B');
    expect(plain('伤害{{popup|内容=举例来说，干员蓝毒}}。')).toBe('伤害。');
  });

  it('a long text is cut at a punctuation mark', () => {
    expect(clip('短')).toBe('短');
    const cut = clip('一二三四五六，七八九十', 9);
    expect(cut).toBe('一二三四五六…');
    expect([...clip('字'.repeat(300))].length).toBe(110);
  });

  it('names', () => {
    expect(bonds(['炎', undefined, '精准'])).toBe('【炎】【精准】');
    expect(aka([])).toBe('');
    expect(aka(['甲', '乙'])).toBe('（又名甲、乙）');
    expect(seasonName({ name: '卫戍协议·规程' })).toBe('卫戍协议·规程');
  });
});
