/**
 * Community guides (grade D): archetypes summarised from player videos/posts via agy web search.
 * Never mixed into engine recommendations; shown side by side with an explicit comparison.
 */
import { loadCurated } from '@/lib/data';
import { loadDerived } from '@/lib/derived';
import { href } from '@/lib/format';
import { names, OpLink, BondLink } from './common';
import { Tag } from '@/components/ui';

interface Ref { raw: string | null; id: string | null; role?: string | null }
export interface CommunityItem {
  id: string; name: string; aliases: string[]; bonds: Ref[]; operators: Ref[]; strategies: Ref[]; equipment: string[];
  timeline: { phase: string; actions: string }[]; winCondition: string | null; modes: string | null; pros: string[]; cons: string[];
  bosses: string | null; claims: string[]; agreement: string | null; sources: { sourceId: string; ref?: string }[];
  confidence: 'D'; status: 'current' | 'unverified_date'; jobs: string[];
}
export interface CommunityFile {
  _meta: { queries: string[]; notes: string[]; excludedCount: number; tool: string };
  items: CommunityItem[];
  tips: { tip: string; sources: { sourceId: string }[] }[];
  strategyOpinions: { strategy: Ref; opinion: string; sources: { sourceId: string }[] }[];
}

export function loadCommunity(season: string): CommunityFile | null {
  const f = loadCurated<CommunityFile | null>(season, 'community.json', null);
  return f && Array.isArray(f.items) ? f : null;
}

export function communityFor(season: string, pred: (it: CommunityItem) => boolean) {
  return loadCommunity(season)?.items.filter(pred) ?? [];
}

function SourceLinks({ season, refs }: { season: string; refs: { sourceId: string }[] }) {
  const extra = loadCurated<{ id: string; name: string; url: string | null; version: string | null }[]>(season, 'sources-extra.json', []);
  return (
    <span className="text-[11px] text-dim">
      {refs.length > 3 && <span className="mr-1">来源 {refs.length} 条：</span>}
      {refs.slice(0, 3).map((r, i) => {
        const s = extra.find((x) => x.id === r.sourceId);
        return s?.url ? <a key={i} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk mr-2">{s.name}{s.version ? ` · ${s.version}` : ''}</a> : <span key={i} className="mr-2">{s?.name ?? r.sourceId}</span>;
      })}
      {refs.length > 3 && <details className="inline"><summary className="inline cursor-pointer text-accent">展开其余 {refs.length - 3} 条</summary>{refs.slice(3).map((r, i) => { const s = extra.find((x) => x.id === r.sourceId); return s?.url ? <a key={i} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk mr-2 block">{s.name}{s.version ? ` · ${s.version}` : ''}</a> : null; })}</details>}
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
            : <a key={i} className="chip" href={href.strat(season, x.id)}>{strat.get(x.id)?.name}</a>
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
      {ids.length > hit.length && <>；引擎未选：{ids.filter((x) => !engineOps.has(x)).map((x) => op.get(x)?.name).join('、')}</>}
    </div>
  );
}

export function CommunityCard({ season, it, compact = false }: { season: string; it: CommunityItem; compact?: boolean }) {
  return (
    <div id={compact ? undefined : it.id} className="scroll-mt-20 border border-line bg-panel p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-ink">{it.name}</span>
        {it.aliases.length > 0 && <span className="text-[11px] text-dim">又称 {it.aliases.join('、')}</span>}
        <span className="cb D" title="D 级：玩家经验，未经实测">D</span>
        {it.status !== 'current' && <Tag tone="warn">发布日期未确认是规程赛季</Tag>}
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
      {!compact && (it.pros.length > 0 || it.cons.length > 0) && <p className="mt-1 text-xs text-muted">{it.pros.length > 0 && <>优点：{it.pros.join('；')}。</>}{it.cons.length > 0 && <>缺点：{it.cons.join('；')}。</>}</p>}
      {!compact && it.claims.length > 0 && <p className="mt-1 text-[11px] text-dim">原文数值主张（未核实）：{it.claims.join('；')}</p>}
      <EngineCompare season={season} it={it} />
      <div className="mt-1"><SourceLinks season={season} refs={it.sources} /></div>
    </div>
  );
}

export function CommunityBlock({ season, items, title = '社区流派（玩家攻略整理）' }: { season: string; items: CommunityItem[]; title?: string }) {
  if (!items.length) return null;
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-medium text-ink">{title}<span className="ml-2 text-[11px] font-normal text-muted">D 级：来自 B 站 / NGA 等社区，未经实测，仅供对照</span></h3>
      <div className="space-y-2">{items.map((it) => <CommunityCard key={it.id} season={season} it={it} compact />)}</div>
      <a className="lnk mt-1 inline-block text-xs" href={`/${season}/guides/community/`}>查看全部社区流派与运营时间线 →</a>
    </div>
  );
}

export function StrategyOpinions({ season, id }: { season: string; id: string }) {
  const ops = loadCommunity(season)?.strategyOpinions.filter((x) => x.strategy.id === id) ?? [];
  if (!ops.length) return null;
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-medium text-ink">社区评价<span className="ml-2 text-[11px] font-normal text-muted">D 级</span></h3>
      <ul className="space-y-1 text-xs text-muted">{ops.map((o, i) => <li key={i}>{o.opinion} <SourceLinks season={season} refs={o.sources} /></li>)}</ul>
    </div>
  );
}