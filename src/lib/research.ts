/**
 * Community research layer (grade D), published by scripts/build/build_research.py into data/curated/<season>/.
 * Every statement carries verbatim quotes (`cites` / `quotes`) that the build re-checks against the corpus;
 * `sources` maps each quoted post to its original URL. Pages render these files as they are: nothing here
 * is scored, ranked by the engine, or mixed into B/C data.
 */
import { loadCurated } from './data';

export interface Cite { postId: string; quote: string }
export interface ResearchSource { url: string | null; title: string | null; author: string | null; date: string | null; platform: string }
export type Sources = Record<string, ResearchSource>;

/** strong = the post argues for the pairing; weak = the two bonds merely appear together (still grade D). */
export interface StackPair { additionalBondId: string; name: string; evidenceLevel: 'strong' | 'weak'; postCount: number; quotes: Cite[] }
export interface CoreBondStacks { bonds: Record<string, { name: string; pairs: StackPair[] }>; sources: Sources; quoteCount: number }

export function loadCoreBondStacks(season: string): CoreBondStacks | null {
  const f = loadCurated<Record<string, unknown> | null>(season, 'core-bond-stacks.json', null);
  if (!f) return null;
  const bonds: CoreBondStacks['bonds'] = {};
  for (const [k, v] of Object.entries(f)) if (k.startsWith('bond.')) bonds[k] = v as { name: string; pairs: StackPair[] };
  const quoteCount = Object.values(bonds).reduce((n, b) => n + b.pairs.reduce((m, p) => m + p.quotes.length, 0), 0);
  return { bonds, sources: (f.sources ?? {}) as Sources, quoteCount };
}

/** Strong pairings first, each group in the research file's own order (no engine re-ranking). */
export const orderedPairs = (pairs: StackPair[]) => [...pairs.filter((p) => p.evidenceLevel === 'strong'), ...pairs.filter((p) => p.evidenceLevel !== 'strong')];

export interface RunOpRef { id: string | null; diy: boolean; via: 'guide' | 'name' | 'unresolved'; kind?: 'strategy' | 'strategy-unit'; entityId?: string | null }
export interface RunArchetype {
  archetypeId: string; name: string;
  /** 停留回合 / 升本节奏 */
  stayRounds: { when: string; do: string; cites: Cite[] }[];
  /** 分阶段抓位；source: key_operators = 关键干员表，lineups = 阶段阵容表 */
  phaseGrabs: { phase: string; operators: string[]; why: string | null; source: string; cites: Cite[] }[];
  /** operators 是原文给出的候选名单（可能多于战场 8 格），不是同时上场名单 */
  finalLineup: { operators: string[]; note: string | null; cites: Cite[] } | null;
  finalPlacement: { text: string; cites: Cite[] }[];
  /** 语料没有给出的项，原样显示为未知 */
  unknown: string[];
  opRefs: Record<string, RunOpRef>;
}
export interface AegirPositioning { summary: string; rules: { text: string; cites: Cite[] }[]; specialPosts: Record<string, { title: string; quote: string }>; mapRefs: string[]; grade: string }
export interface RunGuides { archetypes: RunArchetype[]; aegirPositioning: AegirPositioning | null; sources: Sources; quoteCount: number }

const countCites = (x: unknown): number => Array.isArray(x) ? x.reduce((n: number, v) => n + countCites(v), 0)
  : x && typeof x === 'object' ? (('postId' in x && 'quote' in x) ? 1 : 0) + Object.values(x).reduce((n: number, v) => n + countCites(v), 0) : 0;

export function loadRunGuides(season: string): RunGuides | null {
  const f = loadCurated<{ archetypes?: RunArchetype[]; aegirPositioning?: AegirPositioning; sources?: Sources } | null>(season, 'run-guides.json', null);
  if (!f || !Array.isArray(f.archetypes)) return null;
  return { archetypes: f.archetypes, aegirPositioning: f.aegirPositioning ?? null, sources: f.sources ?? {}, quoteCount: countCites(f.archetypes) + countCites(f.aegirPositioning ?? null) };
}

export const runSlug = (archetypeId: string) => archetypeId.replace(/^community\./, '');
export const runHref = (season: string, archetypeId: string) => `/${season}/guides/run/${encodeURIComponent(runSlug(archetypeId))}/`;
export const EGIR_BOND = 'bond.egirShip';

/** 攻略动态: claims agy extracted from NEW posts (scripts/research/refresh.py). Verbatim-checked, not human-reviewed. */
export interface UpdateClaim { type: string; archetype: string | null; archetypeId: string | null; subject: string | null; phase: string | null; statement: string; quotes: Cite[] }
export interface UpdatePost { postId: string; url: string | null; title: string | null; author: string | null; date: string | null; platform: string; addedAt: string; claims: UpdateClaim[] }
export interface UpdatesFile { _meta: { grade?: string; note?: string; lastRun?: string; runs?: { at: string; newDocuments: number; postsWithClaims: number; claims: number; rejectedClaims: number; failedBatches: number; models: string[] }[] }; posts: UpdatePost[] }
export function loadUpdates(season: string): UpdatesFile | null {
  const f = loadCurated<UpdatesFile | null>(season, "updates.json", null);
  return f && Array.isArray(f.posts) ? f : null;
}

export type GuideCheckVerdict = '矛盾' | '无数据支持';

export interface GuideCheck {
  id: string;
  guides: string[];
  claims: string[];
  verdict: GuideCheckVerdict;
  data: string;
  conclusion: string;
  refs: string[];
}

export interface GuideChecksFile {
  _meta?: {
    note?: string;
    checkedAt?: string;
    verdicts?: Record<string, string>;
  };
  items?: GuideCheck[];
}

export function loadGuideChecks(season: string): GuideCheck[] {
  const f = loadCurated<GuideChecksFile | null>(season, 'guide-checks.json', null);
  return f && Array.isArray(f.items) ? f.items : [];
}

export function checksForGuide(season: string, no: string): GuideCheck[] {
  const clean = no.replace(/^community\./, '').padStart(3, '0');
  return loadGuideChecks(season).filter((c) => c.guides.includes(no) || c.guides.includes(clean));
}


/** 攻略动态 is paged by post date: /guides/updates/<YYYY-MM-DD>/ (posts without a date under `undated`). */
export const updateDay = (p: Pick<UpdatePost, 'date'>) => (p.date && /^\d{4}-\d{2}-\d{2}/.test(p.date) ? p.date.slice(0, 10) : 'undated');
export const updatesHref = (season: string, p: Pick<UpdatePost, 'date' | 'postId'>) => `/${season}/guides/updates/${updateDay(p)}/#${encodeURIComponent(p.postId)}`;
/** days newest first, each with its posts in the file's order */
export function updatesByDay(f: UpdatesFile): { day: string; posts: UpdatePost[] }[] {
  const m = new Map<string, UpdatePost[]>();
  for (const p of f.posts) { const k = updateDay(p); m.set(k, [...(m.get(k) ?? []), p]); }
  return [...m.entries()].sort((a, b) => (a[0] === 'undated' ? 1 : b[0] === 'undated' ? -1 : b[0].localeCompare(a[0]))).map(([day, posts]) => ({ day, posts }));
}
