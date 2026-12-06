/**
 * What an in-season balance update changed that a piece of player content relies on (server only).
 *
 * Guides, archetypes, lineups and opinions name bonds, operators, strategies and equipment by id. season_diff.py lists
 * what the update changed against the archived version (data/derived/<season>/changes.json). An item written before
 * the update that names a changed entity may no longer hold: the page lists those changes on the item. The player's
 * claim itself is never rewritten; whether it still works is for posts written after the update to say.
 *
 * Besides the changes themselves, `bondCounts` recounts the item's bonds among the operators it lists, with the bond
 * membership before and after the update (20 operators changed bonds on 2026-12-02).
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadSeason } from './data';
import { loadDerived } from './derived';
import { eraOfItem, type ItemEra } from './eras';
import { hasUpdate } from './versions';
import { getView } from './view';

type Ent = { id: string; name: string };
type Changed = Ent & { fields: Record<string, { before: unknown; after: unknown }> };
type Kind = { added: Ent[]; removed: Ent[]; changed: Changed[] };
interface ChangesFile { old: string; new: string; kinds: Record<string, Kind> }

export interface ImpactHit { id: string; name: string; what: string; rank: number }
export interface BondCount { bondId: string; name: string; before: number; after: number }
export interface Impact { hits: ImpactHit[]; counts: BondCount[] }

const ID = /^(op|bond|strat|equip)\.[A-Za-z0-9_]+$/;
const cache = new Map<string, Map<string, ImpactHit> | null>();

function loadChanges(season: string): ChangesFile | null {
  const p = path.join(process.cwd(), 'data', 'derived', season, 'changes.json');
  if (!fs.existsSync(p)) return null;
  const c = JSON.parse(fs.readFileSync(p, 'utf8')) as ChangesFile;
  return c.new === season ? c : null;
}

/** “6 人效果” / “基础效果”: which lines of a bond's effect text differ */
function effectParts(before: unknown, after: unknown): string {
  const lines = (x: unknown) => String((x as { textGame?: string; text?: string } | null)?.textGame ?? (x as { text?: string } | null)?.text ?? '').split('\n');
  const a = lines(before), b = lines(after);
  const parts = new Set<string>();
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    const m = /^<在场(\d+)名/.exec(b[i] ?? a[i] ?? '');
    parts.add(m ? `${m[1]} 人效果` : '基础效果');
  }
  return parts.size ? `（${[...parts].join('、')}）` : '';
}

/** “特质改成“…”，原来是“…”” with the game text of the first state whose text differs (base, then elite) */
function traitChange(before: unknown, after: unknown): string {
  const t = (x: unknown, k: string) => String((x as Record<string, unknown> | null)?.[k] ?? '');
  const k = ['base', 'elite'].find((s) => t(before, s) !== t(after, s));
  if (!k) return '特质改了';
  const label = k === 'elite' ? '精锐特质' : '特质';
  if (!t(after, k)) return `${label}取消了，原来是“${t(before, k)}”`;
  return t(before, k) ? `${label}改成“${t(after, k)}”，原来是“${t(before, k)}”` : `${label}改成“${t(after, k)}”`;
}

const STATE_KEY: Record<string, string> = { level: '等级', skillLevel: '技能等级', moduleLevel: '模组等级', buy: '购买价', sell: '出售价', equipSlots: '装备栏', elite: '精英化' };
/** leaf differences of two small objects: “精锐 等级 55→60” */
function leafDiff(a: unknown, b: unknown, pre = '', out: string[] = []): string[] {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const label = k === 'base' ? '普通' : k === 'elite' && pre === '' ? '精锐' : STATE_KEY[k] ?? (k === 'price' ? '' : k);
      leafDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], [pre, label].filter(Boolean).join(' '), out);
    }
  } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${pre} ${a ?? '无'}→${b ?? '无'}`.trim());
  return out;
}

/** id → what the update changed about it, for the season in force (null when there was no update) */
function changeIndex(season: string): Map<string, ImpactHit> | null {
  if (cache.has(season)) return cache.get(season)!;
  const S = getView(season).d.season;
  const c = hasUpdate(S) ? loadChanges(season) : null;
  if (!c) { cache.set(season, null); return null; }
  const oldD = loadSeason(c.old), newD = loadSeason(season);
  const bondName = new Map([...oldD.bonds, ...newD.bonds].map((b) => [b.id, b.name]));
  const opName = new Map([...oldD.operators, ...newD.operators].map((o) => [o.id, o.name]));
  const names = (ids: unknown, m: Map<string, string>) => ((ids as string[] | null) ?? []).map((x) => m.get(x) ?? x);
  const idx = new Map<string, ImpactHit>();
  const add = (e: Ent, what: string, rank: number) => {
    const h = idx.get(e.id);
    if (h) { h.what += '；' + what; h.rank = Math.min(h.rank, rank); } else idx.set(e.id, { id: e.id, name: e.name, what, rank });
  };
  const k = c.kinds;
  for (const b of k.bonds?.changed ?? []) {
    if (b.fields.effect) add(b, '盟约效果改了' + effectParts(b.fields.effect.before, b.fields.effect.after), 0);
    if (b.fields.activation) add(b, '激活人数改了', 0);
    if (b.fields.memberIds) {
      const before = new Set(b.fields.memberIds.before as string[]), after = new Set(b.fields.memberIds.after as string[]);
      const out = [...before].filter((x) => !after.has(x)), inn = [...after].filter((x) => !before.has(x));
      add(b, '成员变了' + (out.length ? `：移出 ${names(out, opName).join('、')}` : '') + (inn.length ? `${out.length ? '；' : '：'}加入 ${names(inn, opName).join('、')}` : ''), 1);
    }
  }
  for (const s of k.strategies?.changed ?? []) {
    const f = s.fields;
    if (f.initialHp) add(s, `初始生命 ${f.initialHp.before}→${f.initialHp.after}`, 0);
    if (f.effect || f.skill) add(s, '策略效果改了', 0);
    for (const x of Object.keys(f).filter((x) => !['initialHp', 'effect', 'skill'].includes(x))) add(s, `${x} 改了`, 1);
  }
  for (const o of k.operators?.removed ?? []) add(o, '已暂离（调整后不在名单里）', 1);
  for (const o of k.operators?.changed ?? []) {
    const f = o.fields;
    if (f.bondIds) add(o, `盟约 ${names(f.bondIds.before, bondName).join('、') || '无'} → ${names(f.bondIds.after, bondName).join('、') || '无'}`, 1);
    if (f.trait) add(o, traitChange(f.trait.before, f.trait.after), 2);
    if (f.states) add(o, leafDiff(f.states.before, f.states.after).join('，') || '阶段数据改了', 2);
    if (f.tier) add(o, `阶级 ${f.tier.before}→${f.tier.after}`, 1);
  }
  for (const e of k.equipment?.changed ?? []) add(e, '装备效果改了', 2);
  cache.set(season, idx);
  return idx;
}

export interface EntityChange { what: string; added: boolean; old: string; section: string }
/** where each kind is listed on the 版本变化 page (src/app/[season]/changes/page.tsx) */
const SECTION: Record<string, string> = { bonds: 'bonds', operators: 'operators', strategies: 'strategies', equipment: 'strategies', bosses: 'bosses', enemies: 'enemies', maps: 'enemies', diy: 'diy' };

/** bosses, enemies and maps are not named by guides, so they are described here only, for their own page */
function otherChange(season: string, kind: string, e: Changed): string {
  const f = e.fields;
  if (kind === 'bosses' && f.hp) {
    const h = f.hp as { before: Record<string, number>; after: Record<string, number> };
    const groups = new Map<number, string[]>();
    for (const [m, v] of Object.entries(h.before)) if (v && h.after[m]) { const r = Math.round((h.after[m] / v) * 1000) / 1000; groups.set(r, [...(groups.get(r) ?? []), m]); }
    const sorted = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
    const modeName = new Map(getView(season).d.modes.map((m) => [m.id, m.name]));
    const nm = 'mode.mode_multi_normal';
    return `各模式生命值变成原来的 ×${sorted[0]?.[0]}` +
      sorted.slice(1).map(([r, ms]) => `（${ms.length > 3 ? ms.length + ' 个模式' : ms.map((m) => modeName.get(m) ?? m).join('、')} ×${r}）`).join('') +
      (h.before[nm] && h.after[nm] ? `，${modeName.get(nm) ?? '险境模拟'} ${h.before[nm].toLocaleString()} → ${h.after[nm].toLocaleString()}` : '');
  }
  if (kind === 'enemies' && f.special) {
    type Sp = { type: string; typeName: string; randomWeight: number };
    const sp = f.special as { before: Sp[]; after: Sp[] };
    const w = sp.before.map((b) => ({ b, a: sp.after.find((y) => y.type === b.type) })).filter((p) => p.a && p.a.randomWeight !== p.b.randomWeight);
    return w.length ? w.map(({ b, a }) => `${b.typeName.replace('特训敌人·', '')}特训的随机权重 ${b.randomWeight} → ${a!.randomWeight}${a!.randomWeight === 0 ? '（不再被抽到）' : ''}`).join('；') : '特训设置变了';
  }
  if (kind === 'maps') {
    if (f.weight) return `出现权重 ${(f.weight as { before: number }).before} → ${(f.weight as { after: number }).after}`;
    if (f.weightShare) return '别的战场权重改了，这张在各模式候选里的占比跟着变了';
  }
  return Object.keys(f).length ? '数据改了' : '';
}

/** What the update in force changed about one entity, for its own 图鉴 page; null when the update did not touch it. */
export function entityChange(season: string, id: string): EntityChange | null {
  const idx = changeIndex(season);
  if (!idx) return null;
  const c = loadChanges(season)!;
  for (const [kind, v] of Object.entries(c.kinds)) {
    const section = SECTION[kind] ?? kind;
    if (v.added.some((e) => e.id === id)) return { what: '', added: true, old: c.old, section };
    const e = v.changed.find((x) => x.id === id);
    if (!e) continue;
    const what = idx.get(id)?.what ?? otherChange(season, kind, e);
    return what ? { what, added: false, old: c.old, section } : null;
  }
  return null;
}

/** every entity id an item names (any string value shaped like op.… / bond.… / strat.… / equip.…) */
export function idsIn(x: unknown, out = new Set<string>()): Set<string> {
  if (typeof x === 'string') { if (ID.test(x)) out.add(x); }
  else if (Array.isArray(x)) for (const v of x) idsIn(v, out);
  else if (x && typeof x === 'object') for (const v of Object.values(x)) idsIn(v, out);
  return out;
}

const memberCache = new Map<string, Map<string, Set<string>>>();
function bondsByOp(season: string): Map<string, Set<string>> {
  if (!memberCache.has(season)) memberCache.set(season, new Map(loadSeason(season).operators.map((o) => [o.id, new Set(o.bondIds)])));
  return memberCache.get(season)!;
}

/**
 * The update's changes an item relies on. `x` is the item (or several objects that belong together, e.g. a guide and
 * its archetype). Returns null when the season has not been adjusted or nothing the item names was changed.
 */
export function impactOf(season: string, x: unknown): Impact | null {
  const idx = changeIndex(season);
  if (!idx) return null;
  const ids = idsIn(x);
  const hits = [...ids].map((i) => idx.get(i)).filter((h): h is ImpactHit => !!h)
    .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
  const c = loadChanges(season)!;
  const before = bondsByOp(c.old), after = bondsByOp(season);
  const ops = [...ids].filter((i) => i.startsWith('op.'));
  const bondName = new Map(loadSeason(season).bonds.map((b) => [b.id, b.name]));
  const counts: BondCount[] = [];
  if (ops.length >= 3) {
    for (const b of [...ids].filter((i) => i.startsWith('bond.'))) {
      const n0 = ops.filter((o) => before.get(o)?.has(b)).length, n1 = ops.filter((o) => after.get(o)?.has(b)).length;
      if (n0 !== n1) counts.push({ bondId: b, name: bondName.get(b) ?? b, before: n0, after: n1 });
    }
  }
  return hits.length || counts.length ? { hits, counts } : null;
}

/** impactOf for items written before the update only (era before / mixed / sameDay / unknown); null for newer ones */
export function staleImpact(season: string, x: unknown, era?: ItemEra): Impact | null {
  const e = era ?? eraOfItem(season, x);
  return e === 'current' ? null : impactOf(season, x);
}

/** the short form for lists (“炎 2→1 人”, then the other changed names), computed on the server and handed to client
 *  components as plain data */
export function impactBrief(season: string, x: unknown, era?: ItemEra): string[] | null {
  const im = staleImpact(season, x, era);
  if (!im) return null;
  const counted = new Set(im.counts.map((c) => c.bondId));   // “炎 2→1 人” already names the bond
  return [...im.counts.map((c) => `${c.name} ${c.before}→${c.after} 人`), ...im.hits.filter((h) => !counted.has(h.id)).map((h) => h.name)].filter((v, i, a) => a.indexOf(v) === i);
}

/** operators the latest update took out of the roster, name -> id. Lineups written as names (道中运营 final lineups)
 *  can still list them, and impactOf only sees ids. */
export function leftRoster(season: string): Map<string, string> {
  const still = new Set(loadSeason(season).operators.map((o) => o.name));   // an id the update renumbered is not gone
  return new Map((loadChanges(season)?.kinds.operators?.removed ?? []).filter((o) => !still.has(o.name)).map((o) => [o.name, o.id]));
}

/* ---------- engine output before the update (工具 pages: what moved) ---------- */

/** the archived version the latest update is measured against (changes.json `old`); null when the season has none */
export function previousVersion(season: string): string | null {
  return loadChanges(season)?.old ?? null;
}

/** what the latest update removed (operators, bonds, strategies, equipment): id -> name and kind. A shared link into
 *  the current version can still name one of them. */
export function removedIds(season: string): Record<string, { name: string; kind: 'op' | 'bond' | 'strat' | 'equip' }> {
  const c = loadChanges(season);
  const K: Record<string, 'op' | 'bond' | 'strat' | 'equip'> = { operators: 'op', bonds: 'bond', strategies: 'strat', equipment: 'equip' };
  return Object.fromEntries(Object.entries(K).flatMap(([k, kind]) => (c?.kinds[k]?.removed ?? []).map((e) => [e.id, { name: e.name, kind }])));
}

export const pairKey = (a: string, b: string) => [a, b].sort().join('+');

/** grade and score of each bond pair in the version before the latest update, by pairKey; null without one */
export function priorPairs(season: string): Map<string, { grade: string; score: number }> | null {
  const old = previousVersion(season);
  const der = old ? loadDerived(old) : null;
  return der ? new Map(der.pairs.map((p) => [pairKey(p.a, p.b), { grade: p.grade, score: p.score }])) : null;
}

/** each stacker's layers in the version before the latest update, by `${bondId}|${opId}`; null without one */
export function priorStackers(season: string): Map<string, { typical: number; oneShot: number }> | null {
  const old = previousVersion(season);
  const der = old ? loadDerived(old) : null;
  if (!der) return null;
  return new Map(Object.entries(der.bonds).flatMap(([bondId, g]) => (g.stackers ?? []).map((x) => [`${bondId}|${x.opId}`, { typical: x.typical, oneShot: x.oneShot }] as const)));
}
