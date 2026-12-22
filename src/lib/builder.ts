/**
 * 手动配队 (/[season]/builder/): the pure parts. A squad is what is on the board (战场), on the bench (整备区) and which of
 * those are 精锐. Bond counting is the engine's own computeActivation, so the page and the calculator always agree.
 */
import { computeActivation, SOLO_BOND, type BondState } from '@/engine/activation';
import type { Bond, Operator } from './schema';

export interface Squad { board: string[]; deck: string[]; elite: string[] }
export const EMPTY_SQUAD: Squad = { board: [], deck: [], elite: [] };
export interface SquadRules { maxBoard: number; maxDeck: number; /** 自选 per tier */ diyLimit: Record<string, number> }

const DIY = 'diy.';
export const isDiy = (id: string) => id.startsWith(DIY);
/** op.char_x → char_x; 自选 ids keep their prefix (the calculator's link format) */
const short = (id: string) => (isDiy(id) ? id : id.slice(3));
const long = (s: string) => (isDiy(s) ? s : 'op.' + s);
/** the character behind a 自选 id: the same one cannot fill two slots */
export const diyChar = (id: string) => id.slice(DIY.length).replace(/\.t\d+$/, '');

export function encodeSquad(s: Squad): string {
  const parts: string[] = [];
  const all = new Set([...s.board, ...s.deck]);
  const put = (k: string, ids: string[]) => { if (ids.length) parts.push(k + '=' + ids.map((x) => encodeURIComponent(short(x))).join(',')); };
  put('on', s.board); put('deck', s.deck); put('elite', s.elite.filter((x) => all.has(x)));
  return parts.join('&');
}

/** why an operator cannot join, or null; `to` is where it would go */
export function refuses(s: Squad, id: string, to: 'board' | 'deck', ops: Map<string, Operator>, r: SquadRules): string | null {
  const op = ops.get(id);
  if (!op) return '不在这个赛季的名单里';
  if (s.board.includes(id) || s.deck.includes(id)) return '已经在队里';
  if (to === 'board' && s.board.length >= r.maxBoard) return `战场最多放 ${r.maxBoard} 名`;
  if (to === 'deck' && s.deck.length >= r.maxDeck) return `整备区最多放 ${r.maxDeck} 名`;
  if (isDiy(id)) {
    const mine = [...s.board, ...s.deck].filter(isDiy);
    if (mine.some((x) => diyChar(x) === diyChar(id))) return '这名自选干员已经在队里';
    const lim = r.diyLimit[String(op.tier)] ?? 0;
    if (mine.filter((x) => ops.get(x)?.tier === op.tier).length >= lim) return `这一阶的自选干员最多带 ${lim} 名`;
  }
  return null;
}

/** a squad from a link: unknown operators, duplicates and anything over the limits are dropped (`lost` counts them) */
export function decodeSquad(q: URLSearchParams, ops: Map<string, Operator>, r: SquadRules): { squad: Squad; lost: number } {
  const list = (k: string) => (q.get(k) ?? '').split(',').filter(Boolean).map(long);
  let squad: Squad = { ...EMPTY_SQUAD }, lost = 0;
  for (const to of ['board', 'deck'] as const) for (const id of list(to === 'board' ? 'on' : 'deck')) {
    if (refuses(squad, id, to, ops, r)) lost += 1; else squad = { ...squad, [to]: [...squad[to], id] };
  }
  squad.elite = [...new Set(list('elite'))].filter((id) => squad.board.includes(id) || squad.deck.includes(id));
  return { squad, lost };
}

export function squadStates(s: Squad, ops: Map<string, Operator>, bonds: Bond[]): BondState[] {
  const get = (ids: string[]) => ids.map((id) => ops.get(id)).filter((o): o is Operator => !!o);
  return computeActivation({ board: get(s.board), deck: get(s.deck), elite: new Set(s.elite), bonds });
}

/** buying every copy needed at the shop's price (精锐 = upgradeFrom copies); null counts the ones without a price */
export function squadCost(s: Squad, ops: Map<string, Operator>): { cost: number; unpriced: number } {
  let cost = 0, unpriced = 0;
  for (const id of [...s.board, ...s.deck]) {
    const o = ops.get(id), p = o?.states.base.price?.buy;
    if (p == null) unpriced += 1; else cost += p * (s.elite.includes(id) ? (o!.states.elite.upgradeFrom ?? 3) : 1);
  }
  return { cost, unpriced };
}

export interface Suggestion { id: string; /** bonds it would switch on */ on: string[]; /** later phases it would reach: [bond, people] */ phase: [string, number][]; /** bonds one more member away afterwards */ near: string[]; /** bonds it would switch off (独行) */ off: string[] }

/**
 * Who adds the most bonds to the board next. It only counts what activation says (switched on, next phase reached, one
 * short afterwards), so the reasons can be read off the bond list; it knows nothing about how strong an operator is.
 */
export function suggest(s: Squad, ops: Map<string, Operator>, bonds: Bond[], r: SquadRules, skip: Set<string>, n = 6): Suggestion[] {
  if (!s.board.length || s.board.length >= r.maxBoard) return [];
  const now = new Map(squadStates(s, ops, bonds).map((x) => [x.bondId, x]));
  const out: { x: Suggestion; w: number; tier: number; name: string }[] = [];
  for (const [id, o] of ops) {
    if (skip.has(id) || o.isSpecial || isDiy(id)) continue;
    const deck = s.deck.includes(id) ? s.deck.filter((x) => x !== id) : s.deck;
    if (refuses({ ...s, deck }, id, 'board', ops, r)) continue;
    const x: Suggestion = { id, on: [], phase: [], near: [], off: [] };
    for (const b of squadStates({ ...s, board: [...s.board, id], deck }, ops, bonds)) {
      const a = now.get(b.bondId)!;
      if (b.active && !a.active) x.on.push(b.bondId);
      else if (!b.active && a.active) x.off.push(b.bondId);
      else if (b.active && b.phaseReached.length > a.phaseReached.length && b.kind === 'core') x.phase.push([b.bondId, b.phaseReached[b.phaseReached.length - 1]]);
      else if (!b.active && b.missing === 1 && b.count > a.count && a.count > 0 && b.bondId !== SOLO_BOND) x.near.push(b.bondId);
    }
    const w = x.on.length * 10 + x.phase.length * 8 + x.near.length * 2 - x.off.length * 10;
    if (w > 0) out.push({ x, w, tier: o.tier, name: o.name });
  }
  return out.sort((a, b) => b.w - a.w || a.tier - b.tier || a.name.localeCompare(b.name, 'zh')).slice(0, n).map((y) => y.x);
}

/** the calculator with this squad locked in: it fills the empty places. null without a bond to aim for */
export function calcQuery(s: Squad, states: BondState[]): string | null {
  const by = (kind: string, on: boolean) => states.filter((x) => x.kind === kind && x.distinct > 0 && x.active === on).sort((a, b) => b.distinct - a.distinct).map((x) => x.bondId);
  const core = by('core', true);
  const bonds = core.length ? core : [...by('core', false), ...by('additional', true), ...by('additional', false)].slice(0, 1);
  if (!s.board.length || !bonds.length) return null;
  const p = [`bonds=${bonds.join(',')}`, `locked=${s.board.map(short).join(',')}`];
  const elite = s.elite.filter((x) => s.board.includes(x)); if (elite.length) p.push('elite=' + elite.map(short).join(','));
  const diy = s.board.filter(isDiy); if (diy.length) p.push('diy=' + diy.map((x) => x.slice(DIY.length)).join(','));
  return p.join('&');
}

/* ---------- saved squads (this browser only) ---------- */
export interface Saved { name: string; q: string; t: number }
export const MAX_SAVED = 30;
const KEY = 'protocol-lab.lineups.v1.';
export function parseSaved(raw: string | null): Saved[] {
  try {
    const v = JSON.parse(raw ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is Saved => !!x && typeof x.name === 'string' && typeof x.q === 'string' && typeof x.t === 'number').slice(0, MAX_SAVED) : [];
  } catch { return []; }
}
export const readSaved = (season: string): Saved[] => { try { return parseSaved(localStorage.getItem(KEY + season)); } catch { return []; } };
export function writeSaved(season: string, list: Saved[]): boolean { try { localStorage.setItem(KEY + season, JSON.stringify(list.slice(0, MAX_SAVED))); return true; } catch { return false; } }
