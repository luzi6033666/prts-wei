/**
 * Ban-position decision support (ban 位决策器).
 *
 * HONESTY CONTRACT (data accuracy > everything):
 *  - The formal 指令 ranking is driven ONLY by B/C-grade unpacked data: each strategy's
 *    `declaredBondIds` (relateBondList), `components[].bondIds`, `bondEffectReplacements[].bondId`
 *    (all from the client game data), plus bond names mentioned in the strategy effect text (grade C).
 *    Every score point shows a B/C evidence chain. The score itself is labelled 引擎推导（D，可解释）.
 *  - `modes[].activeBondIds` is B-grade: a FIXED per-mode bond pool. It is offered as a preset, not as
 *    a ban rule. The client game data contains NO rule for which bonds are randomly banned per match
 *    (how many, fixed or random) — only community (D) posts talk about 「被ban了」. So the site does
 *    NOT model ban rules: the user declares the available set, and the site ranks strategies against it.
 *  - D-grade community playbooks / consensus / ban claims NEVER enter the ranking calculation. They
 *    live in a separate, default-collapsed panel and the 速览卡 (pure extraction, marked D).
 *  - 速览卡 is PURE EXTRACTION from playbook fields (lineups/timeline/key_operators). Missing → 未知,
 *    never invented.
 *  - 大盟约可行性 (coreOutlook) is a D-grade lookup, shown in its own labelled panel: for each core bond it
 *    lists which of the additional bonds the community stacks with it (research layer, verbatim-quoted)
 *    are still in the declared pool. It is a set intersection, not a score, and never feeds the ranking.
 */
import type { SeasonData, Strategy } from '@/lib/schema';

export type EvidenceKind = 'declared' | 'component' | 'replacement' | 'text';
export interface BondEvidence {
  bondId: string;
  kind: EvidenceKind;
  grade: 'B' | 'C';
  text: string;
}
export interface StrategyAffinity {
  strategyId: string;
  name: string;
  initiator: string | null;
  bandType: string | null;
  effect: string;
  confidence: string;
  bondIds: string[];
  evidence: BondEvidence[];
}
export interface ScanCard {
  guideId: string;        // archetypeId
  guideName: string;
  completeness: 'full' | 'partial';
  /** 重点抓位是谁 — key operators marked 核心/主C/终端/必抓/优先, pure extraction */
  grabs: { name: string; role: string }[];
  /** 多少回合升什么本 — timeline rows mentioning 升/本, verbatim when/do */
  tempo: { when: string; do: string }[];
  /** 靠谁核心叠层 — key operators whose role mentions 叠层 */
  stackers: { name: string; role: string }[];
}
export interface CommunityNote {
  guideId: string;
  guideName: string;
  /** ban-related wording taken from the guide's summary/applicable/cautions; cut at 160 chars with a trailing … */
  quote: string;
}
export interface BanPlanData {
  grade: 'B/C evidence · D inference';
  disclaimer: string;
  bonds: { id: string; name: string; kind: 'core' | 'additional' }[];
  modes: { id: string; name: string; activeBondIds: string[] }[];
  strategies: StrategyAffinity[];
  /** strategy id -> thumbnail path, added by the /ban-data route */
  stratImg?: Record<string, string>;
  /** strategy -> 速览卡 (D, pure extraction). Empty when no linked playbook. */
  scanByStrategy: Record<string, ScanCard[]>;
  /** D-grade community ban notes (default-collapsed panel). */
  communityNotes: CommunityNote[];
  /** D-grade: per core bond, the additional bonds the community stacks with it (strong = argued for, weak = merely mentioned). */
  coreStacks?: CoreStacks[];
  /** archetype ids that have a structured 道中运营 page */
  runGuideIds?: string[];
  /** added by the /ban-data route: the latest balance update (“12.02 调整”, null when none) and, per archetype, whether
   *  its posts predate it and what it changed that the archetype relies on (lib/start.ts archetypeNotes) */
  impact?: { label: string | null; guides: Record<string, { era: 'before' | 'mixed' | 'sameDay' | 'current' | 'unknown'; impact: string[] | null }> };
}
export interface CoreStacks { coreId: string; strong: string[]; weak: string[] }
export interface ResearchLike {
  coreStacks?: Record<string, { pairs?: { additionalBondId: string; evidenceLevel: string }[] } | unknown> | null;
  runGuideIds?: string[];
}

// --- minimal structural types for curated inputs (avoid coupling to component modules) ---
// All playbook fields beyond id/archetypeId/name are OPTIONAL: the real guides.json carries them,
// but the narrow `PlaybookInput` view in guides.ts does not. Optional + defensive reads keep the
// engine honest (missing data -> 未知) and let either view be passed without casts.
export interface PlaybookLike {
  id: string; archetypeId: string; name: string;
  summary?: string | null; applicable?: string | null;
  completeness?: string | null;
  timeline?: { when: string; do: string }[];
  key_operators?: { name: string; role: string }[];
  cautions?: { text: string }[];
}
export interface CommunityLike {
  items: { id: string; name: string; strategies?: { id?: string | null }[] }[];
}
export interface DerivedStrategyLike {
  communityVariants?: { archetypeIds?: string[] }[];
}

const K_GRAB = /核心|主C|主c|终端|必抓|优先|抓位|关键/;
// rows that actually talk about 升本 / 调度中心等级 (the old /升|本|回合/ matched 133 of 134 timeline rows)
const K_TEMPO = /升.{0,8}本|[0-9一二三四五六两]\s*本|升级|调度中心|速[0-9一二三四五六]/;
const K_STACK = /叠层/;
const BAN_WORD = /ban|禁用|被禁|已禁/i;

function unique<T>(xs: T[]): T[] { return [...new Set(xs)]; }

/** B/C evidence: which bonds a strategy links to, and why (from unpacked fields). */
export function strategyAffinity(d: SeasonData, s: Strategy): StrategyAffinity {
  const nameOf = (id: string) => d.bonds.find((b) => b.id === id)?.name ?? id;
  const ev: BondEvidence[] = [];
  const add = (bondId: string, kind: EvidenceKind, grade: 'B' | 'C', text: string) => {
    if (!bondId) return;
    if (!d.bonds.some((b) => b.id === bondId)) return; // ignore ids not in this season's bond table
    ev.push({ bondId, kind, grade, text });
    // declared dominates weaker evidence for the same bond
  };
  for (const b of s.declaredBondIds) add(b, 'declared', 'B', `游戏数据标注关联【${nameOf(b)}】`);
  for (const c of s.components ?? []) {
    for (const b of c.bondIds ?? []) add(b, 'component', 'B', `效果里提到【${nameOf(b)}】：${(c.raw ?? '').slice(0, 70)}`);
    for (const b of c.target?.bondIds ?? []) add(b, 'component', 'B', `效果作用于【${nameOf(b)}】`);
  }
  for (const r of s.bondEffectReplacements ?? []) {
    if (r.bondId) add(r.bondId, 'replacement', 'B', `会替换【${nameOf(r.bondId)}】的阶段效果（游戏数据）`);
  }
  const named = new Set(ev.map((e) => e.bondId));
  const strong = new Set(s.declaredBondIds);
  for (const b of s.relatedBondIds ?? []) {
    if (named.has(b) || strong.has(b)) continue;
    // relatedBondIds = declared ∪ bond names mentioned in effect text (grade C, textual)
    add(b, 'text', 'C', `策略效果文本点名【${nameOf(b)}】`);
  }
  // dedupe: keep the strongest evidence per bond (declared > component > replacement > text)
  const rank: Record<EvidenceKind, number> = { declared: 3, component: 2, replacement: 2, text: 1 };
  const byBond = new Map<string, BondEvidence>();
  for (const e of ev) {
    const cur = byBond.get(e.bondId);
    if (!cur || rank[e.kind] > rank[cur.kind]) byBond.set(e.bondId, e);
  }
  const evidence = [...byBond.values()].sort((a, b) => rank[b.kind] - rank[a.kind] || a.bondId.localeCompare(b.bondId));
  return {
    strategyId: s.id,
    name: s.name,
    initiator: s.initiator,
    bandType: s.bandType,
    effect: s.effect,
    confidence: s.confidence,
    bondIds: unique(evidence.map((e) => e.bondId)),
    evidence,
  };
}

/** 速览卡: PURE extraction from a playbook; empty arrays (未知) when the guide doesn't say. */
export function scanCard(g: PlaybookLike): ScanCard {
  const ko = g.key_operators ?? [];
  const tl = g.timeline ?? [];
  const grabs = ko.filter((k) => K_GRAB.test(k.role)).slice(0, 6).map((k) => ({ name: k.name, role: k.role }));
  const tempo = tl.filter((t) => K_TEMPO.test(t.when) || K_TEMPO.test(t.do)).slice(0, 6).map((t) => ({ when: t.when, do: t.do }));
  const stackers = ko.filter((k) => K_STACK.test(k.role)).slice(0, 4).map((k) => ({ name: k.name, role: k.role }));
  const completeness: 'full' | 'partial' = g.completeness === 'partial' ? 'partial' : 'full';
  return { guideId: g.archetypeId, guideName: g.name, completeness, grabs, tempo, stackers };
}

/** Build the full client payload at build time. */
export function buildBanPlan(
  d: SeasonData,
  derivedStrategies: Record<string, DerivedStrategyLike>,
  guides: { items: PlaybookLike[] } | null,
  community: CommunityLike | null,
  research: ResearchLike | null = null,
): BanPlanData {
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind as 'core' | 'additional' }));
  const modes = d.modes.map((m) => ({ id: m.id, name: m.name, activeBondIds: m.activeBondIds }));
  const strategies = d.strategies.map((s) => strategyAffinity(d, s));

  // strategy -> linked playbook ids (D-grade links, only used for 速览卡, never for ranking)
  const byStrategy = new Map<string, string[]>();
  const link = (sid: string, gid: string) => {
    const a = byStrategy.get(sid) ?? [];
    if (!a.includes(gid)) a.push(gid);
    byStrategy.set(sid, a);
  };
  for (const it of community?.items ?? []) {
    for (const s of it.strategies ?? []) if (s.id) link(s.id, it.id);
  }
  for (const [sid, ds] of Object.entries(derivedStrategies)) {
    for (const v of ds.communityVariants ?? []) for (const gid of v.archetypeIds ?? []) link(sid, gid);
  }
  const guideById = new Map((guides?.items ?? []).map((g) => [g.archetypeId, g]));
  const scanByStrategy: Record<string, ScanCard[]> = {};
  for (const [sid, gids] of byStrategy) {
    const cards = gids.map((gid) => guideById.get(gid)).filter((g): g is PlaybookLike => !!g).map(scanCard);
    if (cards.length) scanByStrategy[sid] = cards;
  }

  // D-grade community ban notes (verbatim excerpts) — for the collapsed reference panel
  const communityNotes: CommunityNote[] = [];
  for (const g of guides?.items ?? []) {
    const hay = [g.summary ?? '', g.applicable ?? '', ...(g.cautions ?? []).map((c) => c.text)];
    const hit = hay.find((t) => t && BAN_WORD.test(t));
    if (hit) communityNotes.push({ guideId: g.archetypeId, guideName: g.name, quote: hit.length > 160 ? hit.slice(0, 160) + '…' : hit });
  }

  return {
    grade: 'B/C evidence · D inference',
    disclaimer: '游戏数据里只有每个模式固定的盟约池，没有每局缺席哪些盟约的规则，所以这里不模拟 ban。照这局实际能用的盟约勾选；下面的排序只看盟约和策略有没有关联，不是游戏给的推荐。',
    bonds, modes, strategies, scanByStrategy, communityNotes,
    coreStacks: bonds.filter((b) => b.kind === 'core').flatMap((b) => {
      const pairs = (research?.coreStacks?.[b.id] as { pairs?: { additionalBondId: string; evidenceLevel: string }[] } | undefined)?.pairs;
      if (!pairs) return [];
      const known = (id: string) => bonds.some((x) => x.id === id && x.kind === 'additional');
      return [{ coreId: b.id, strong: pairs.filter((p) => p.evidenceLevel === 'strong' && known(p.additionalBondId)).map((p) => p.additionalBondId), weak: pairs.filter((p) => p.evidenceLevel !== 'strong' && known(p.additionalBondId)).map((p) => p.additionalBondId) }];
    }),
    runGuideIds: research?.runGuideIds ?? [],
  };
}

/** D-grade lookup: which community-stacked additional bonds of each core bond are still available. No score. */
export interface CoreOutlook { coreId: string; coreAvailable: boolean; strongOk: string[]; strongOut: string[] }
export function coreOutlook(plan: BanPlanData, available: Set<string>): CoreOutlook[] {
  const order = new Map(plan.bonds.map((b, i) => [b.id, i]));
  return (plan.coreStacks ?? []).map((c) => ({
    coreId: c.coreId, coreAvailable: available.has(c.coreId),
    strongOk: c.strong.filter((x) => available.has(x)), strongOut: c.strong.filter((x) => !available.has(x)),
  })).sort((a, b) => Number(b.coreAvailable) - Number(a.coreAvailable) || a.strongOut.length - b.strongOut.length || (order.get(a.coreId) ?? 0) - (order.get(b.coreId) ?? 0));
}

/** Deterministic, explainable ranking over the user's AVAILABLE bond set. Pure function (testable). */
export interface RankedStrategy {
  s: StrategyAffinity;
  score: number;
  matched: BondEvidence[];      // B/C evidence whose bond is available
  missing: BondEvidence[];      // B/C evidence whose bond is NOT available (strategy wants a banned bond)
  reasons: string[];
}
const W: Record<EvidenceKind, number> = { declared: 3, component: 2, replacement: 2, text: 1 };

export function rankStrategies(plan: BanPlanData, available: Set<string>): RankedStrategy[] {
  const out: RankedStrategy[] = plan.strategies.map((s) => {
    const matched = s.evidence.filter((e) => available.has(e.bondId));
    const missing = s.evidence.filter((e) => !available.has(e.bondId));
    const score = matched.reduce((n, e) => n + W[e.kind], 0);
    const reasons = matched.map((e) => `${e.grade}｜${e.text}`);
    return { s, score, matched, missing, reasons };
  });
  // default: only strategies with at least one B/C link to an available bond. Strategies with zero links
  // are 通用 — surfaced separately by the client, not hidden (honesty).
  return out.sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name, 'zh'));
}
