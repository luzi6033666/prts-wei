/** Search keys for names (server only: pinyin-pro is a large dictionary). Matched in the browser by hitKw (nicknames.ts). */
import { pinyin } from 'pinyin-pro';
import { loadCurated } from './data';
import { aliasesByEntity, normName } from './nicknames';
import type { AliasFile } from './schema';

/** full pinyin and initials of a name's Chinese characters (English appellations and punctuation dropped) */
export function namePinyin(name: string): { py: string; pi: string } | null {
  const zh = name.replace(/[^\u4e00-\u9fff]/g, '');
  if (!zh) return null;
  const syl = pinyin(zh, { toneType: 'none', type: 'array', v: true }).map((x) => x.toLowerCase());
  return { py: syl.join(''), pi: syl.map((x) => x[0]).join('') };
}

export function kwOf(...names: (string | null | undefined)[]): string {
  const all = [...new Set(names.filter((n): n is string => !!n))];
  const py = all.map(namePinyin).filter((p) => p !== null).flatMap((p) => [p.py, p.pi]);
  return [...new Set(all.map(normName))].join('|') + (py.length ? '#|' + [...new Set(py)].join('|') : '');
}

/** key of an entity by id: its name, English name and the season's player nicknames */
export function seasonKw(season: string): (id: string, ...names: (string | null | undefined)[]) => string {
  const al = aliasesByEntity(loadCurated<Pick<AliasFile, 'items'>>(season, 'aliases.json', { items: [] }));
  return (id, ...names) => kwOf(...names, ...(al.get(id) ?? []));
}
