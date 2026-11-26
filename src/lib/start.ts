/**
 * Data for the 开局 decision flow on the season home (简报 → 大盟约 → 流派).
 * Everything here is a lookup over existing layers, assembled at build time and handed to the client component
 * as props: the research layer (community consensus, D), community archetypes with their run guides (D), and the
 * strategies' unpacked bond declarations (B). No score is computed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadCurated, loadSeason } from './data';
import { loadCoreBondStacks, loadRunGuides, orderedPairs } from './research';
import { assetPath } from './assets';
import { aliasesByEntity } from './nicknames';
import { bossSlug, mapSlug } from './enemies';
import type { AliasFile } from './schema';

export interface StartBond { id: string; name: string; kind: 'core' | 'additional'; slug: string }
export interface StartStrat { id: string; name: string; slug: string; img: string | null }
export interface StartArchetype {
  id: string; slug: string; name: string; partial: boolean;
  /** bonds of the archetype's final lineup (derived/archetype-bonds.json), core bonds first */
  bondIds: string[];
  /** strategy (分队) names the community plays it with */
  strategies: StartStrat[];
  /** 回合 / 本 of each stage, in order; empty = unknown */
  tempo: string[];
  /** operator names of the final lineup as written; empty = unknown */
  lineup: string[];
  hasRun: boolean;
  sources: number;
}
export interface StartData {
  bonds: StartBond[];
  /** core bond id -> additional bonds the community explicitly stacks with it (D) */
  stacks: Record<string, string[]>;
  archetypes: StartArchetype[];
  /** core bond id -> strategies whose unpacked data declares that bond (B) */
  declared: Record<string, StartStrat[]>;
}

const slugOf = (id: string) => id.slice(id.indexOf('.') + 1);

export function loadStartData(season: string): StartData | null {
  const stacks = loadCoreBondStacks(season);
  const community = loadCurated<{ items: { id: string; name: string; bonds: { id: string | null }[]; strategies: { id: string | null }[]; sources: unknown[] }[] } | null>(season, 'community.json', null);
  if (!stacks || !community) return null;
  const d = loadSeason(season);
  const abP = path.join(process.cwd(), 'data', 'derived', season, 'archetype-bonds.json');
  const ab: Record<string, { bondIds: string[] }> = fs.existsSync(abP) ? JSON.parse(fs.readFileSync(abP, 'utf8')) : {};
  const guides = new Map((loadCurated<{ items: { archetypeId: string; completeness?: string }[] } | null>(season, 'guides.json', null)?.items ?? []).map((g) => [g.archetypeId, g]));
  const runs = new Map((loadRunGuides(season)?.archetypes ?? []).map((a) => [a.archetypeId, a]));
  const strat = new Map(d.strategies.map((s) => [s.id, s]));
  const known = new Set(d.bonds.map((b) => b.id));
  const sRef = (id: string): StartStrat => ({ id, name: strat.get(id)!.name, slug: slugOf(id), img: assetPath(season, 'strat', id) });
  return {
    bonds: d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind as 'core' | 'additional', slug: slugOf(b.id) })),
    stacks: Object.fromEntries(Object.entries(stacks.bonds).map(([id, v]) => [id, orderedPairs(v.pairs).filter((p) => p.evidenceLevel === 'strong' && known.has(p.additionalBondId)).map((p) => p.additionalBondId)])),
    archetypes: community.items.map((it) => {
      const run = runs.get(it.id);
      const bondIds = (ab[it.id]?.bondIds?.length ? ab[it.id].bondIds : it.bonds.map((b) => b.id).filter((x): x is string => !!x)).filter((b) => known.has(b));
      return {
        id: it.id, slug: it.id.replace(/^community\./, ''), name: it.name, partial: guides.get(it.id)?.completeness === 'partial',
        bondIds: [...new Set(bondIds)],
        strategies: [...new Set(it.strategies.map((s) => s.id).filter((x): x is string => !!x && strat.has(x)))].map(sRef),
        tempo: run?.stayRounds.map((s) => s.when) ?? [],
        lineup: run?.finalLineup?.operators ?? [],
        hasRun: !!run, sources: it.sources.length,
      };
    }),
    declared: Object.fromEntries(d.bonds.filter((b) => b.kind === 'core').map((b) => [b.id, d.strategies.filter((s) => s.declaredBondIds.includes(b.id)).map((s) => sRef(s.id))])),
  };
}

/* ---------- 模拟简报: what the game shows before a run (mode, map, leader, 特训敌人, absent bonds, banned operators) ----------
 * All of it is game data (B): mode bond pools, which maps and leaders a mode uses, HP per mode, ability text.
 * The visitor copies what their briefing says; nothing here is predicted. */
export interface BriefMode { id: string; name: string; group: 'multi' | 'level' | 'other'; level: number | null; bondIds: string[] }
export interface BriefMap { id: string; slug: string; code: string; img: string | null; modeIds: string[]; devices: { name: string; key: string | null }[]; terrain: string[] }
export interface BriefLeader {
  id: string; slug: string; name: string; img: string | null; damage: string[];
  /** HP per mode id, only for modes the leader actually appears in */
  hp: Record<string, number>;
  /** ability lines of the normal form; the 隐秘核心 lines separately */
  abilities: string[]; coreAbilities: string[];
  /** the 隐秘核心 form's HP per mode, when the game has one */
  coreHp: Record<string, number>;
}
export interface BriefFoe { type: string; name: string; desc: string; img: string | null }
export interface BriefOp { id: string; slug: string; name: string; img: string | null; tier: number | null; bondIds: string[]; nick: string[] }
export interface Brief { modes: BriefMode[]; maps: BriefMap[]; leaders: BriefLeader[]; foes: BriefFoe[]; ops: BriefOp[] }

export function loadBrief(season: string): Brief {
  const d = loadSeason(season);
  const modes: BriefMode[] = d.modes.map((m) => {
    const lv = /^mode\.mode_single_(\d+)$/.exec(m.id);
    return { id: m.id, name: m.name, group: m.type === 'MULTI' ? 'multi' : lv ? 'level' : 'other', level: lv ? Number(lv[1]) : null, bondIds: m.activeBondIds };
  });
  const maps = d.maps ?? [];
  const deviceKey = new Map(maps.flatMap((m) => m.fields.flatMap((f) => f.units)).filter((u) => u.name).map((u) => [u.name as string, u.key]));
  const byId = new Map((d.bosses ?? []).map((b) => [b.id, b]));
  // HP only for the modes the leader (or its 隐秘核心 form) actually appears in
  const inMode = (b: { hp: Record<string, number>; hpUnusedModeIds: string[]; appearances: { modeId: string }[] }) => {
    const seen = new Set(b.appearances.map((a) => a.modeId));
    return Object.fromEntries(Object.entries(b.hp).filter(([k]) => seen.has(k) && !b.hpUnusedModeIds.includes(k)));
  };
  const nick = aliasesByEntity(loadCurated<Pick<AliasFile, 'items'>>(season, 'aliases.json', { items: [] }));
  return {
    modes,
    maps: maps.map((m) => ({
      id: m.id, slug: mapSlug(m), code: m.code, img: assetPath(season, 'map', m.id + '_' + (m.fields[0]?.index ?? 1)), modeIds: m.modeIds,
      devices: (m.prts?.devices ?? []).map((n) => ({ name: n, key: deviceKey.get(n) ?? null })),
      terrain: [...new Set(m.specialTerrain.map((t) => t.name).filter((x): x is string => !!x))],
    })),
    leaders: (d.bosses ?? []).filter((b) => !b.isHidingBoss).map((b) => {
      const at = b.abilities.findIndex((a) => a.title);
      const core = b.hiddenCoreId ? byId.get(b.hiddenCoreId) : undefined;
      return {
        id: b.id, slug: bossSlug(b), name: b.name, img: assetPath(season, 'enemy', b.enemyId), damage: b.damageType,
        hp: inMode(b), coreHp: core ? inMode(core) : {},
        abilities: (at < 0 ? b.abilities : b.abilities.slice(0, at)).map((a) => a.text),
        coreAbilities: at < 0 ? [] : b.abilities.slice(at).filter((a) => !a.title).map((a) => a.text),
      };
    }),
    foes: [...(d.enemyTypes ?? [])].sort((a, b) => a.sortId - b.sortId).map((t) => ({
      type: t.type, name: t.name.replace(/^特训敌人·/, ''), desc: t.description, img: t.random?.showEnemyId ? assetPath(season, 'enemy', t.random.showEnemyId) : null,
    })),
    ops: d.operators.filter((o) => !o.isSpecial).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || a.name.localeCompare(b.name, 'zh'))
      .map((o) => ({ id: o.id, slug: o.id.slice(o.id.indexOf('.') + 1), name: o.name, img: assetPath(season, 'op', o.id), tier: o.tier ?? null, bondIds: o.bondIds, nick: nick.get(o.id) ?? [] })),
  };
}
