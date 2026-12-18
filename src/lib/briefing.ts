/**
 * The run's briefing as filled in on 开局 (mode, absent bonds, banned operators), carried to other pages of the same tab.
 * Kept as the query string the opening flow already writes to its URL (?mode=…&ban=…&op=…), so there is one format:
 * links pass it along, and sessionStorage holds the last one for visitors who come by the navigation instead.
 */
const key = (season: string) => 'protocol-lab.brief.' + season;

export function saveBriefing(season: string, query: string): void {
  try { if (query) sessionStorage.setItem(key(season), query); else sessionStorage.removeItem(key(season)); } catch { /* private mode */ }
}
export function savedBriefing(season: string): string {
  try { return sessionStorage.getItem(key(season)) ?? ''; } catch { return ''; }
}

/** what the visitor cannot use this run: bond ids and operator ids */
export interface RunLimits { absent: string[]; banned: string[] }
interface LimitData {
  bonds: readonly { id: string }[];
  operators: readonly { id: string; isSpecial?: boolean }[];
  modes: readonly { id: string; activeBondIds?: readonly string[] }[];
}
const list = (v: string | null) => (v ?? '').split(',').filter(Boolean);

/**
 * Limits named by a query string. Ids that are not in the season's data are dropped. `poolOf`: also count the bonds
 * outside the mode's fixed pool as absent (a briefing means that; a calculator share link's mode= is only the timeline's).
 */
export function limitsOf(query: URLSearchParams, d: LimitData, poolOf: boolean): RunLimits {
  const gone = new Set(list(query.get('ban')).map((s) => 'bond.' + s));
  const mode = poolOf ? d.modes.find((m) => m.id === 'mode.' + query.get('mode')) : undefined;
  const pool = mode?.activeBondIds ? new Set(mode.activeBondIds) : null;
  const ops = new Set(list(query.get('op')).map((s) => 'op.' + s));
  return {
    absent: d.bonds.filter((b) => gone.has(b.id) || (pool && !pool.has(b.id))).map((b) => b.id),
    banned: d.operators.filter((o) => !o.isSpecial && ops.has(o.id)).map((o) => o.id),
  };
}

/** the season data without the absent bonds: they cannot be activated, and no operator counts as a member of one */
export function withoutBonds<T extends { bonds: { id: string }[]; operators: { bondIds: string[] }[] }>(d: T, absent: readonly string[]): T {
  if (!absent.length) return d;
  const gone = new Set(absent);
  return {
    ...d,
    bonds: d.bonds.filter((b) => !gone.has(b.id)),
    operators: d.operators.map((o) => (o.bondIds.some((b) => gone.has(b)) ? { ...o, bondIds: o.bondIds.filter((b) => !gone.has(b)) } : o)),
  };
}
