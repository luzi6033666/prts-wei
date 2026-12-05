/**
 * Community guides (grade D): archetypes summarised from player videos/posts via agy web search.
 * Never mixed into engine recommendations; shown side by side with an explicit comparison.
 */
import { Thumb } from '@/components/Thumb';
import { loadCurated } from '@/lib/data';
import { loadDerived } from '@/lib/derived';
import { href } from '@/lib/format';
import { names, OpLink, BondLink } from './common';
import { archivesOf } from '@/lib/data';
import { Prov, Tag } from '@/components/ui';
import PreUpdateNote from '@/components/PreUpdateNote';
import { UpdateImpactLine } from '@/components/UpdateImpact';
import { VersionChip } from '@/components/VersionChip';
import { eraOfItem, updateLabel } from '@/lib/eras';

interface Ref { raw: string | null; id: string | null; role?: string | null }
export interface GroundedClaim { type: string; archetype: string | null; subject: string | null; phase: string | null; statement: string; evidence: { sourceId: string; quote: string }[]; fromImage?: boolean; dbCheck?: { ok: boolean; mismatch: string[] } | null; branch?: string | null }
export interface CommunityItem {
  id: string; name: string; aliases: string[]; bonds: Ref[]; operators: Ref[]; strategies: Ref[]; equipment: string[];
  timeline: { phase: string; actions: string }[]; winCondition: string | null; modes: string | null; pros: string[]; cons: string[];
  bosses: string | null; claims: string[]; agreement: string | null; sources: { sourceId: string; ref?: string }[];
  confidence: 'D'; status: 'current' | 'unverified_date'; jobs: string[];
  grounded?: GroundedClaim[];
}
export interface CommunityFile {
  _meta: { queries: string[]; notes: string[]; excludedCount: number; tool: string };
  items: CommunityItem[];
  tips: { tip: string; sources: { sourceId: string }[] }[];
  strategyOpinions: { strategy: Ref; opinion: string; sources: { sourceId: string }[]; quotes?: string[] }[];
  clues?: GroundedClaim[];
  economy?: GroundedClaim[];
}

export function loadCommunity(season: string): CommunityFile | null {
  const f = loadCurated<CommunityFile | null>(season, 'community.json', null);
  return f && Array.isArray(f.items) ? f : null;
}

export function communityFor(season: string, pred: (it: CommunityItem) => boolean) {
  return loadCommunity(season)?.items.filter(pred) ?? [];
}

export function SourceLinks({ season, refs }: { season: string; refs: { sourceId: string }[] }) {
  const extra = loadCurated<{ id: string; name: string; url: string | null; version: string | null }[]>(season, 'sources-extra.json', []);
  return (
    <span className="text-[11px] text-dim">
      {refs.length > 3 && <span className="mr-1">来源 {refs.length} 条：</span>}
      {refs.slice(0, 3).map((r, i) => {
        const s = extra.find((x) => x.id === r.sourceId);
        return s?.url ? <a key={i} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk mr-2">{s.name}{s.version ? ` · ${s.version}` : ''}</a> : <span key={i} className="mr-2">{s?.name ?? r.sourceId}</span>;
      })}
      {refs.length > 3 && <details className="inline"><summary className="inline cursor-pointer text-accent">展开其余 {refs.length - 3} 条</summary>{refs.slice(3).map((r, i) => { const s = extra.find((x) => x.id === r.sourceId); return s?.url ? <a key={i} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk mr-2 block">{s.name}{s.version ? ` · ${s.version}` : ''}</a> : <span key={i} className="mr-2 block">{s?.name ?? r.sourceId}</span>; })}</details>}
    </span>
  );
}

function RefList({ season, list, kind }: { season: string; list: Ref[]; kind: 'op' | 'bond' | 'strat' }) {
  const { strat } = names(season);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {list.map((x, i) => x.id
        ? kind === 'op' ? <span key={i} className="inline-flex items-center gap-0.5"><OpLink season={season} id={x.id} />{x.role && <small className="text-dim">{x.role}</small>}</span>
          : kind === 'bond' ? <BondLink key={i} season={season} id={x.id} />
            : <a key={i} className="chip pl-0" href={href.strat(season, x.id)}><Thumb season={season} kind="strat" id={x.id} />{strat.get(x.id)?.name}</a>
        : <span key={i} className="chip" title="未能对应到数据库条目">{x.raw}？</span>)}
    </span>
  );
}

/** Compare with engine: share of community key operators present in the engine's recommended lineups for the same core bond. */
function EngineCompare({ season, it }: { season: string; it: CommunityItem }) {
  const der = loadDerived(season);
  if (!der) return null;
  const sid = it.strategies.find((s) => s.id && der.strategies[s.id]?.routes.length)?.id;
  const core = it.bonds.find((b) => b.id && names(season).bond.get(b.id)?.kind === 'core')?.id;
  const routes = sid ? der.strategies[sid].routes.flatMap((r) => Object.values(r.routes)) : core ? Object.values(der.bonds[core]?.lineup.routes ?? {}) : [];
  if (!routes.length) return <div className="mt-1 text-[11px] text-muted">攻略引擎对该流派{sid ? '所用策略' : ''}没有可对照的推荐阵容（见下方“已知差异”）。</div>;
  const label = sid ? `策略「${names(season).strat.get(sid)?.name}」` : `【${names(season).bond.get(core!)?.name}】`;
  const engineOps = new Set(routes.flatMap((r) => r?.opIds ?? []));
  const ids = it.operators.map((x) => x.id).filter((x): x is string => !!x);
  if (!ids.length) return null;
  const hit = ids.filter((x) => engineOps.has(x));
  const { op } = names(season);
  return (
    <div className="mt-1 text-[11px] text-muted">
      与引擎{label}推荐阵容对比：社区关键干员 {ids.length} 名中 {hit.length} 名出现在引擎方案里
      {ids.length > hit.length && <>；引擎未选：{ids.filter((x) => !engineOps.has(x)).map((x) => op.get(x)?.name ?? archivesOf(season).map((a) => names(a).op.get(x)?.name).find(Boolean) ?? x).join('、')}</>}
    </div>
  );
}

const CLAIM_LABEL: Record<string, string> = { archetype: '概述', timeline: '运营', operator_value: '干员', strategy_opinion: '策略', bond_opinion: '盟约', mechanic: '机制', ban: 'ban 位' };

export function GroundedList({ season, claims, max = 99 }: { season: string; claims: GroundedClaim[]; max?: number }) {
  if (!claims.length) return null;
  const extra = loadCurated<{ id: string; name: string; url: string | null }[]>(season, 'sources-extra.json', []);
  const row = (cl: GroundedClaim, i: number) => (
    <li key={i}>
      <span className="tg mr-1">{CLAIM_LABEL[cl.type] ?? cl.type}{cl.phase ? ' · ' + cl.phase : ''}</span>
      {cl.branch && <span className="tg y mr-1" title={cl.branch}>分支</span>}
      <span className="text-ink">{cl.statement}</span>
      {cl.fromImage && <span className="ml-1 text-[10px] text-accent2" title="引文出自帖子图片的 AI 转录，可能有识别错误">图片转录</span>}
      {cl.dbCheck?.ok && <span className="ml-1 text-[10px] text-accent" title="引文数值与数据库中的干员特质一致。">数值已核对</span>}
      {cl.evidence.slice(0, 2).map((e, j) => {
        const s = extra.find((x) => x.id === e.sourceId);
        return <div key={j} className="ml-4 text-[11px] text-dim">“{e.quote}” —{s?.url ? <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk">{s.name}</a> : e.sourceId}</div>;
      })}
    </li>
  );
  const shown = claims.slice(0, max);
  const main = shown.filter((c) => !c.branch);
  const branch = shown.filter((c) => c.branch);
  // No branch claims: keep the original flat list (all 33 other archetypes).
  if (!branch.length) {
    return <ul className="mt-2 space-y-1 text-xs">{main.map(row)}{claims.length > max && <li className="text-dim">另有 {claims.length - max} 条…</li>}</ul>;
  }
  const branchLabel = branch[0].branch!;
  return (
    <div className="mt-2 text-xs">
      <h4 className="mb-1 font-medium text-muted">主线结论（{main.length}）</h4>
      <ul className="space-y-1">{main.map(row)}</ul>
      <details className="mt-2 border-l-2 border-line2 pl-2">
        <summary className="cursor-pointer text-muted">分支结论（{branch.length}）· {branchLabel}</summary>
        <p className="mt-1 text-[11px] text-dim">这是另一套打法的结论，挂在本流派名下单独列出，避免和主线混淆，不代表主线运营。</p>
        <ul className="mt-1 space-y-1">{branch.map(row)}</ul>
      </details>
      {claims.length > max && <p className="mt-1 text-dim">另有 {claims.length - max} 条…</p>}
    </div>
  );
}

export function CommunityCard({ season, it, compact = false }: { season: string; it: CommunityItem; compact?: boolean }) {
  return (
    <div id={compact ? undefined : it.id} className="scroll-mt-20 border border-line bg-panel p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-ink">{it.name}</span>
        {it.aliases.length > 0 && <span className="text-[11px] text-dim">又称 {it.aliases.join('、')}</span>}
        {it.status !== 'current' && <Tag tone="warn">发布日期未确认是规程赛季</Tag>}
        <VersionChip era={eraOfItem(season, it.sources)} label={updateLabel(season)} />
        {it.agreement && <span className="text-[11px] text-muted">{it.agreement}</span>}
      </div>
      <div className="mt-2 grid gap-1 text-xs">
        {it.bonds.length > 0 && <div><span className="text-muted">盟约：</span><RefList season={season} list={it.bonds} kind="bond" /></div>}
        {it.operators.length > 0 && <div><span className="text-muted">关键干员：</span><RefList season={season} list={it.operators} kind="op" /></div>}
        {it.strategies.length > 0 && <div><span className="text-muted">策略：</span><RefList season={season} list={it.strategies} kind="strat" /></div>}
        {it.equipment.length > 0 && <div><span className="text-muted">装备：</span>{it.equipment.join('、')}</div>}
        {it.modes && <div><span className="text-muted">适用：</span>{it.modes}</div>}
      </div>
      {!compact && it.timeline.length > 0 && (
        <ol className="mt-2 space-y-0.5 text-xs">{it.timeline.map((t, i) => <li key={i}><b className="text-accent2">{t.phase}</b> <span className="text-muted">{t.actions}</span></li>)}</ol>
      )}
      {!compact && it.winCondition && <p className="mt-1 text-xs text-muted">成型条件：{it.winCondition}</p>}
      {!compact && <GroundedList season={season} claims={it.grounded ?? []} />}
      {compact && (it.grounded?.length ?? 0) > 0 && (() => {
        const nBranch = (it.grounded ?? []).filter((c) => c.branch).length;
        return <p className="mt-1 text-[11px] text-dim">另有 {it.grounded!.length} 条带原文引用的社区结论{nBranch > 0 ? `（其中 ${nBranch} 条属另一套打法的分支结论，见逐条结论页分区）` : ''}，见社区流派页</p>;
      })()}
      {!compact && (it.pros.length > 0 || it.cons.length > 0) && <p className="mt-1 text-xs text-muted">{it.pros.length > 0 && <>优点：{it.pros.join('；')}。</>}{it.cons.length > 0 && <>缺点：{it.cons.join('；')}。</>}</p>}
      {!compact && it.claims.length > 0 && <p className="mt-1 text-[11px] text-dim">原文数值主张（未核实）：{it.claims.join('；')}</p>}
      <UpdateImpactLine season={season} x={[it.bonds, it.operators, it.strategies]} era={eraOfItem(season, it.sources)} />
      <EngineCompare season={season} it={it} />
      <div className="mt-1"><SourceLinks season={season} refs={it.sources} /></div>
    </div>
  );
}

export function CommunityBlock({ season, items, title = '社区流派' }: { season: string; items: CommunityItem[]; title?: string }) {
  if (!items.length) return null;
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-medium text-ink">{title}<Prov k="exp" className="ml-2 align-middle" /><span className="ml-2 text-[11px] font-normal text-muted">B 站、森空岛的玩家攻略</span></h3>
      <PreUpdateNote season={season} items={items.map((it) => it.sources)} impact={items.map((it) => [it.bonds, it.operators, it.strategies])} what="个流派" chips />
      <ul className="space-y-1 text-xs">{items.slice(0, 8).map((it) => (
        <li key={it.id}><a className="lnk" href={communityHref(season, it.id)}>{it.name}</a> <VersionChip era={eraOfItem(season, it.sources)} label={updateLabel(season)} /><span className="ml-2 text-dim">{(it.grounded?.length ?? 0) + it.timeline.length} 条结论 · {it.sources.length} 个来源{it.agreement ? ' · ' + it.agreement.slice(0, 24) : ''}</span>
          <UpdateImpactLine season={season} x={[it.bonds, it.operators, it.strategies]} era={eraOfItem(season, it.sources)} /></li>
      ))}</ul>
      {items.length > 8 && <p className="text-[11px] text-dim">另有 {items.length - 8} 个</p>}
    </div>
  );
}

export const communityHref = (season: string, id: string) => `/${season}/guides/community/${encodeURIComponent(id.replace(/^community\./, ''))}/`;

export function StrategyOpinions({ season, id }: { season: string; id: string }) {
  const ops = loadCommunity(season)?.strategyOpinions.filter((x) => x.strategy.id === id) ?? [];
  if (!ops.length) return null;
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-medium text-ink">社区评价<Prov k="exp" className="ml-2 align-middle" /></h3>
      <ul className="space-y-1 text-xs text-muted">{ops.map((o, i) => <li key={i}>{o.opinion} <SourceLinks season={season} refs={o.sources} /></li>)}</ul>
    </div>
  );
}
/** Community co-occurrence (D): among community archetypes that use X, how often each bond / strategy appears. */
export function communityPairing(season: string, by: { strategyId?: string; bondId?: string }) {
  const items = loadCommunity(season)?.items ?? [];
  const hit = items.filter((it) => (by.strategyId ? it.strategies.some((s) => s.id === by.strategyId) : true) && (by.bondId ? it.bonds.some((b) => b.id === by.bondId) : true));
  const bonds = new Map<string, number>(), strats = new Map<string, number>();
  for (const it of hit) {
    for (const b of new Set(it.bonds.map((x) => x.id).filter((x): x is string => !!x))) if (b !== by.bondId) bonds.set(b, (bonds.get(b) ?? 0) + 1);
    for (const s of new Set(it.strategies.map((x) => x.id).filter((x): x is string => !!x))) if (s !== by.strategyId) strats.set(s, (strats.get(s) ?? 0) + 1);
  }
  const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
  return { n: hit.length, bonds: sort(bonds), strategies: sort(strats), items: hit };
}

export function CommunityPairing({ season, strategyId, bondId }: { season: string; strategyId?: string; bondId?: string }) {
  const p = communityPairing(season, { strategyId, bondId });
  if (!p.n || (!p.bonds.length && !p.strategies.length)) return null;
  const { strat } = names(season);
  return (
    <div className="mt-4 border-l-2 border-conf-d/60 pl-3 text-xs">
      <div className="mb-1 text-muted">社区常见搭配（{p.n} 个社区流派中的出现次数，与引擎推荐分开统计）</div>
      {p.bonds.length > 0 && <div className="flex flex-wrap items-center gap-1">{p.bonds.slice(0, 8).map(([b, n]) => <BondLink key={b} season={season} id={b} extra={'×' + n} />)}</div>}
      {p.strategies.length > 0 && <div className="mt-1 flex flex-wrap items-center gap-1 text-muted">策略：{p.strategies.slice(0, 6).map(([s, n]) => <a key={s} className="chip pl-0" href={href.strat(season, s)}><Thumb season={season} kind="strat" id={s} />{strat.get(s)?.name}<small>×{n}</small></a>)}</div>}
    </div>
  );
}
/** Economy statements from community (D), flattened for the operation planner. */
export function economyClaims(season: string) {
  const f = loadCommunity(season);
  const extra = loadCurated<{ id: string; name: string; url: string | null }[]>(season, 'sources-extra.json', []);
  const label = updateLabel(season);
  return (f?.economy ?? []).map((cl) => {
    const e = cl.evidence[0]; const s = extra.find((x) => x.id === e.sourceId);
    const era = eraOfItem(season, cl.evidence);
    return { statement: cl.statement, quote: e.quote, url: s?.url ?? null, who: s?.name ?? e.sourceId, old: label && era !== 'current' ? `${label}前` : null };
  });
}
