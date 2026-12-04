/**
 * Version blocks of a season: season.json `versions`, which scripts/build/versions.py derives from the game data.
 * An in-season balance update (2026-12-02) starts a new block. Player write-ups from before the block in force
 * describe an older game; every list of them marks those with eraOf() instead of presenting them as current.
 *
 * Posts only carry a day (yyyy-mm-dd, China time). A post from the day the block started may be from before or after
 * the maintenance, so it is 'sameDay', neither current nor old.
 */
import type { Season } from './schema';

export type VersionBlock = NonNullable<Season['versions']>[number];
export type Era = 'current' | 'sameDay' | 'before' | 'unknown';
type WithVersions = Pick<Season, 'versions'>;

export const blocksOf = (s: WithVersions | null | undefined): VersionBlock[] => s?.versions ?? [];

/** the block in force (the newest one that has started) */
export function currentBlock(s: WithVersions | null | undefined): VersionBlock | null {
  const v = blocksOf(s);
  return v.length ? v[v.length - 1] : null;
}

/** true once the season has had a balance update: there is an older game to tell apart */
export const hasUpdate = (s: WithVersions | null | undefined) => blocksOf(s).length > 1;

const day = (iso: string) => iso.slice(0, 10);

/** where a dated write-up stands against the block in force */
export function eraOf(s: WithVersions | null | undefined, date: string | null | undefined): Era {
  const cur = currentBlock(s);
  if (!cur || !hasUpdate(s)) return 'current';
  if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date)) return 'unknown';
  if (date.length > 10) return Date.parse(date) >= Date.parse(cur.from) ? 'current' : 'before';
  if (day(date) < day(cur.from)) return 'before';
  return day(date) === day(cur.from) ? 'sameDay' : 'current';
}

/** the block a dated write-up was written in (by day; null when unknown or the day is a block's first day) */
export function blockAt(s: WithVersions | null | undefined, date: string | null | undefined): VersionBlock | null {
  if (!date) return null;
  const d = day(date);
  const v = blocksOf(s);
  for (let i = v.length - 1; i >= 0; i--) {
    const from = day(v[i].from);
    if (d > from) return v[i];
    if (d === from) return i === 0 ? v[i] : null;
  }
  return null;
}

/** “12.02 调整前” / “12.02 调整当天” / “12.02 调整后”, or null when the season has not been adjusted */
export function eraText(s: WithVersions | null | undefined, era: Era): string | null {
  const cur = currentBlock(s);
  if (!cur || !hasUpdate(s)) return null;
  return { before: `${cur.label}前`, sameDay: `${cur.label}当天`, current: `${cur.label}后`, unknown: '日期未知' }[era];
}

/** “12.02” — the month.day the block in force started, for short counts (“12.02 后 5 条”) */
export function currentShort(s: WithVersions | null | undefined): string | null {
  const cur = currentBlock(s);
  return cur && hasUpdate(s) ? `${Number(cur.from.slice(5, 7))}.${cur.from.slice(8, 10)}` : null;
}
