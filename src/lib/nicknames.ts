/**
 * 玩家昵称词典（data/curated/<season>/aliases.json）的纯函数工具，供搜索索引与页面使用。
 * 与 scripts/build/nicknames.py 规则一致：忽略空白、引号与间隔号，拉丁字母不区分大小写；正式名优先于昵称。
 * kind=combo 的昵称（如 精灵奥 = 精准+灵巧+奥术）挂到每个成员盟约上。
 */
import type { AliasFile } from './schema';

type AliasItems = Pick<AliasFile, 'items'>;

export const normName = (s: string | null | undefined): string => String(s ?? '').replace(/[\s“”"‘’'「」『』【】·•・．.]/g, '').toLowerCase();

export const aliasTargets = (it: AliasFile['items'][number]): string[] => it.entityIds ?? (it.entityId ? [it.entityId] : []);

/** entityId → aliases (combo aliases are attached to every member). */
export function aliasesByEntity(file: AliasItems): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const it of file.items) for (const id of aliasTargets(it)) {
    const cur = m.get(id) ?? [];
    for (const a of it.aliases) if (!cur.includes(a)) cur.push(a);
    m.set(id, cur);
  }
  return m;
}

export interface NameEntry { id: string; name: string; via: 'name' | 'diy' }
export interface NickHit { entityIds: string[]; via: 'name' | 'diy' | 'alias'; note?: string }
export interface NickIndex { names: Map<string, NameEntry>; aliases: Map<string, { ids: string[]; note: string }> }

export function buildNickIndex(names: NameEntry[], file: AliasItems): NickIndex {
  const n = new Map<string, NameEntry>();
  for (const e of names) { const k = normName(e.name); if (k && !n.has(k)) n.set(k, e); }
  const a = new Map<string, { ids: string[]; note: string }>();
  for (const it of file.items) for (const al of it.aliases) { const k = normName(al); if (k && !a.has(k)) a.set(k, { ids: aliasTargets(it), note: it.note }); }
  return { names: n, aliases: a };
}

/** Official name first, then nickname; null when unknown. */
export function resolveNickname(idx: NickIndex, q: string): NickHit | null {
  const k = normName(q);
  if (!k) return null;
  const n = idx.names.get(k);
  if (n) return { entityIds: [n.id], via: n.via };
  const a = idx.aliases.get(k);
  return a ? { entityIds: a.ids, via: 'alias', note: a.note } : null;
}

/**
 * A name's search key, built on the server (keywords.ts): “正式名|别名…#|quanpin|initials…”, all normalised. One string per row
 * keeps the page small, and every list, the calculator and the ban fields match a name the same way the site search does.
 */
export function hitKw(kw: string | null | undefined, q: string): boolean {
  const nq = normName(q);
  if (!nq) return true;
  const [names, py = ''] = (kw ?? '').split('#');
  // pinyin counts from the start of a name only (“yh” finds 银灰, not every name with those letters inside), two letters up
  return names.includes(nq) || (/^[a-z]{2,}$/.test(nq) && py.includes('|' + nq));
}
