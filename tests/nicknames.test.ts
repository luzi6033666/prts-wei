import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { aliasesByEntity, buildNickIndex, normName, resolveNickname } from '../src/lib/nicknames';
import type { AliasFile } from '../src/lib/schema';

const file = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/curated/regulation-s1/aliases.json'), 'utf8')) as AliasFile;

describe('昵称词典 (nicknames.ts)', () => {
  it('normName 忽略空白、引号、间隔号与大小写', () => {
    expect(normName(' “暴躁铁皮” ')).toBe('暴躁铁皮');
    expect(normName('维娜·维多利亚')).toBe('维娜维多利亚');
    expect(normName('FF0')).toBe('ff0');
  });
  it('正式名优先，其次昵称；combo 返回多个盟约', () => {
    const idx = buildNickIndex([{ id: 'op.char_4027_heyak', name: '霍尔海雅', via: 'name' }], file);
    expect(resolveNickname(idx, '霍尔海雅')).toEqual({ entityIds: ['op.char_4027_heyak'], via: 'name' });
    expect(resolveNickname(idx, '雅雅')?.entityIds).toEqual(['op.char_4027_heyak']);
    expect(resolveNickname(idx, '火陈')?.entityIds[0]).toMatch(/^diy\./);
    expect(resolveNickname(idx, '精灵奥')?.entityIds.length).toBe(3);
    expect(resolveNickname(idx, '不存在')).toBeNull();
  });
  it('aliasesByEntity 把 combo 昵称挂到每个成员盟约', () => {
    const m = aliasesByEntity(file);
    const combo = file.items.find((x) => x.kind === 'combo')!;
    for (const id of combo.entityIds!) expect(m.get(id)).toContain(combo.aliases[0]);
  });
});
