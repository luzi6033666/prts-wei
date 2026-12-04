/**
 * Which game version a piece of player content was written for, from the dates of the posts it cites (server only).
 * A guide item cites posts by sourceId (src-skland-…, src-bili-…) or postId (skland:…, skimg:…_0, bili:BV…,
 * biliasr:BV…_0), or carries the post `date` itself. Post dates come from the source registry (sources-extra.json
 * `version` is the post date for player posts).
 *
 * An item whose dated sources all predate the block in force is 'before': it describes the game before the latest
 * balance update and is marked so, never presented as the current meta.
 */
import { currentBlock, eraOf, eraText, hasUpdate, type Era } from './versions';
import { getView, sourceMap } from './view';

export type ItemEra = Era | 'mixed';
const DAY = /^\d{4}-\d{2}-\d{2}/;
const PLATFORM: Record<string, string> = { skland: 'skland', skimg: 'skland', bili: 'bili', biliasr: 'bili' };

/** a source id or post id → the post date (yyyy-mm-dd), or null when the registry has none */
export function dateOfRef(ref: string): string | null {
  const m = sourceMap();
  const day = (v: string | null | undefined) => (v && DAY.test(v) ? v.slice(0, 10) : null);
  const hit = m.get(ref);
  if (hit) return hit.type.startsWith('player') ? day(hit.version) : null;
  const p = /^(skland|skimg|bili|biliasr):([^_]+)(_\d+)?/.exec(ref);
  if (!p) return null;
  return day((p[1] === 'skimg' ? m.get(`src-skimg-${p[2]}${p[3] ?? ''}`) : undefined)?.version) ?? day(m.get(`src-${PLATFORM[p[1]]}-${p[2]}`)?.version);
}

/** every post date an item rests on: its `date` fields and the dates of the posts it cites */
export function datesIn(x: unknown, out: string[] = []): string[] {
  if (Array.isArray(x)) for (const v of x) datesIn(v, out);
  else if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      if (typeof v === 'string') {
        if (k === 'date' && DAY.test(v)) out.push(v.slice(0, 10));
        else if (k === 'sourceId' || k === 'postId') { const d = dateOfRef(v); if (d) out.push(d); }
      } else datesIn(v, out);
    }
  }
  return out;
}

/** 'before' when every dated source predates the block in force, 'current' when none does, else 'mixed' */
export function eraOfDates(season: string, dates: string[]): ItemEra {
  const S = getView(season).d.season;
  if (!hasUpdate(S)) return 'current';
  if (!dates.length) return 'unknown';
  const eras = new Set(dates.map((d) => eraOf(S, d)));
  if (eras.size === 1) return [...eras][0];
  return eras.has('before') ? 'mixed' : 'current';
}

export const eraOfItem = (season: string, x: unknown): ItemEra => eraOfDates(season, datesIn(x));

export interface EraTally { total: number; before: number; mixed: number; current: number; sameDay: number; unknown: number; newest: string | null; oldest: string | null }
export function tally(season: string, items: unknown[]): EraTally {
  const t: EraTally = { total: items.length, before: 0, mixed: 0, current: 0, sameDay: 0, unknown: 0, newest: null, oldest: null };
  for (const it of items) {
    const ds = datesIn(it);
    t[eraOfDates(season, ds)]++;
    for (const d of ds) { if (!t.newest || d > t.newest) t.newest = d; if (!t.oldest || d < t.oldest) t.oldest = d; }
  }
  return t;
}

/** the label of the block in force (“12.02 调整”), or null when the season has not been adjusted */
export function updateLabel(season: string): string | null {
  const S = getView(season).d.season;
  return hasUpdate(S) ? currentBlock(S)!.label : null;
}

export { eraText };
