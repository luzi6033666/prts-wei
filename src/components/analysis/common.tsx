import Link from 'next/link';
import type { ReactNode } from 'react';
import { loadSeason } from '@/lib/data';
import { href, tierLabel } from '@/lib/format';
import { BondChip } from '@/components/BondChip';
import { Tag } from '@/components/ui';
import type { LineupSummary, RouteKind } from '@/engine/guides';
import { ROUTE_LABEL, ROUTE_DESC } from '@/engine/guides';
import { ROLE_LABEL } from '@/engine/roles';
import { Thumb } from '@/components/Thumb';
import { GRADE_LABEL, type PairAnalysis } from '@/engine/synergy';

export function names(season: string) {
  const d = loadSeason(season);
  const op = new Map(d.operators.map((o) => [o.id, o]));
  const bond = new Map(d.bonds.map((b) => [b.id, b]));
  const strat = new Map(d.strategies.map((s) => [s.id, s]));
  const equip = new Map(d.equipment.map((e) => [e.id, e]));
  return { d, op, bond, strat, equip };
}

export function EngineNote({ children }: { children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 border-l-2 border-conf-d bg-conf-d/5 px-3 py-1.5 text-[11px] text-muted">
      <span className="num border border-conf-d px-1 text-conf-d" title="D 级：引擎推导，未经游戏内实测">D</span>
      <span>攻略引擎根据 B 级数据推导，未经游戏内实测；评分是攻略评价，不是游戏内属性。</span>
      <Link href="/methodology/" className="text-accent hover:underline">算法说明</Link>
      {children}
    </div>
  );
}

export function OpLink({ season, id }: { season: string; id: string }) {
  const { op } = names(season);
  const o = op.get(id);
  if (!o) return <span className="text-dim">{id}</span>;
  return <a href={href.op(season, id)} className="chip pl-0"><Thumb season={season} kind="op" id={id} size={20} /><small>{tierLabel(o.tier)}</small>{o.name}</a>;
}

export function BondLink({ season, id, extra }: { season: string; id: string; extra?: string }) {
  const { bond } = names(season);
  const b = bond.get(id);
  if (!b) return <span className="text-dim">{id}</span>;
  return <BondChip season={season} id={b.id} name={b.name} kind={b.kind} extra={extra} />;
}

const GRADE_TONE: Record<PairAnalysis['grade'], 'accent' | 'yellow' | 'muted' | 'warn'> = { S: 'accent', A: 'accent', B: 'yellow', C: 'muted', conditional: 'yellow', not_recommended: 'warn' };
export function GradeTag({ g }: { g: PairAnalysis['grade'] }) {
  return <Tag tone={GRADE_TONE[g]} title="组合评分分级：按全部组合得分分位数划分（S 前 10%，A 前 30%，B 前 60%）">{GRADE_LABEL[g]}</Tag>;
}

export function LineupCard({ season, kind, l, title }: { season: string; kind?: RouteKind; l: LineupSummary; title?: string }) {
  const { op, bond } = names(season);
  return (
    <div className="frame cut">
      <div className="cut h-full bg-panel p-3">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-sm font-medium">{title ?? (kind ? ROUTE_LABEL[kind] : '阵容')}{kind && <span className="ml-2 text-[11px] text-muted">{ROUTE_DESC[kind]}</span>}</div>
          {!l.feasible && <Tag tone="warn">不可行：{l.missing.map((m) => `${bond.get(m.bondId)?.name}差${m.missing}`).join('、')}</Tag>}
        </div>
        <div className="mb-2 flex flex-wrap gap-1">
          {l.opIds.map((id) => {
            const m = l.members.find((x) => x.opId === id);
            return (
              <span key={id} className="inline-flex flex-col">
                <OpLink season={season} id={id} />
                {m && <span className="text-[10px] text-dim">{l.genericIds?.includes(id) ? <span className="text-accent2" title="不属于目标盟约，因叠层/联动价值入选；可按需替换">非成员组件</span> : m.roles.map((r) => ROLE_LABEL[r]).join('/') || '—'}{m.breaksActivation ? ' · 关键' : ''}</span>}
              </span>
            );
          })}
        </div>
        <div className="num grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted sm:grid-cols-4">
          <span>典型叠层/回合 <b className="text-ink">{l.stackTypical}</b></span>
          <span>保底/回合 <b className="text-ink">{l.stackFloor}</b></span>
          <span>一次性 <b className="text-ink">{l.oneShot}</b></span>
          <span>购买资金 <b className="text-ink">{l.cost}</b></span>
          <span>受益成员 <b className="text-ink">{l.beneficiaries}</b></span>
          <span>最高阶 <b className="text-ink">{tierLabel(l.maxTier)}</b></span>
          <span>≥Ⅴ阶 <b className="text-ink">{l.highTierCount}</b></span>
          <span>激活盟约 <b className="text-ink">{l.activeBondIds.length}</b></span>
          <span>阶段效果 <b className="text-ink">{l.milestones.length}</b></span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {l.activeBondIds.map((b) => {
            const ms = l.milestones.filter((x) => x.bondId === b).map((x) => x.phase);
            return <BondLink key={b} season={season} id={b} extra={ms.length ? '★' + ms.join('/') : undefined} />;
          })}
        </div>
        {l.pairs?.length > 0 && (
          <div className="mt-2 text-[11px] text-muted">站位：{l.pairs.map((p) => <span key={p.back + p.front} className="mr-2">{op.get(p.front)?.name} 在 {op.get(p.back)?.name} 身前</span>)}<span className="text-dim">（可行性假设）</span></div>
        )}
        {(l.conflicts.length > 0 || l.notes.length > 0) && (
          <ul className="mt-2 list-disc pl-4 text-[11px] text-muted">
            {l.conflicts.map((c, i) => <li key={'c' + i} className="text-warn">{c}</li>)}
            {l.notes.map((c, i) => <li key={'n' + i}>{c}</li>)}
          </ul>
        )}
        {l.excluded.length > 0 && (
          <p className="mt-2 text-[11px] text-dim">未选：{l.excluded.map((x) => `${op.get(x.opId)?.name}（${x.reason}）`).join('；')}</p>
        )}
      </div>
    </div>
  );
}

export function Routes({ season, routes, collapse = true, lite = false }: { season: string; routes: Partial<Record<RouteKind, LineupSummary>>; collapse?: boolean; lite?: boolean }) {
  const kinds = (['theory', 'stable', 'budget', 'ceiling'] as RouteKind[]).filter((k) => routes[k]);
  const seen = new Map<string, RouteKind>();
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {kinds.map((k) => {
        const l = routes[k]!;
        const key = [...l.opIds].sort().join(',');
        const dup = seen.get(key); if (!dup) seen.set(key, k);
        if (dup) return <div key={k} className="border border-dashed border-line2 p-3 text-xs text-muted"><b className="text-ink">{ROUTE_LABEL[k]}</b>：与「{ROUTE_LABEL[dup]}」为同一阵容。</div>;
        if (!lite && (k === kinds[0] || !collapse)) return <LineupCard key={k} season={season} kind={k} l={l} />;
        const { op } = names(season);
        if (lite) return <p key={k} className="border border-line bg-panel p-2 text-xs"><b className="text-ink">{ROUTE_LABEL[k]}</b> <span className="text-muted">{l.opIds.map((id) => op.get(id)?.name).join('、')} · 叠层 {l.stackTypical}/回合 · 资金 {l.cost}</span></p>;
        return (
          <details key={k} className="border border-line bg-panel p-3 text-xs">
            <summary className="cursor-pointer"><b className="text-ink">{ROUTE_LABEL[k]}</b> <span className="text-muted">{l.opIds.map((id) => op.get(id)?.name).join('、')} · 叠层 {l.stackTypical}/回合 · 资金 {l.cost}</span></summary>
            <div className="mt-2"><LineupCard season={season} kind={k} l={l} /></div>
          </details>
        );
      })}
    </div>
  );
}

export function Phases({ season, phases }: { season: string; phases: { early: string[]; mid: string[]; late: string[]; notes: string[] } }) {
  const row = (label: string, ids: string[], hint: string) => (
    <div className="grid gap-1 sm:grid-cols-[6rem_1fr]">
      <div className="text-xs text-muted">{label}<div className="text-[10px] text-dim">{hint}</div></div>
      <div className="flex flex-wrap gap-1">{ids.length ? ids.map((id) => <OpLink key={id} season={season} id={id} />) : <span className="text-xs text-dim">—</span>}</div>
    </div>
  );
  return (
    <div className="space-y-2">
      {row('前期', phases.early, 'Ⅰ~Ⅱ阶')}
      {row('中期', phases.mid, 'Ⅲ~Ⅳ阶')}
      {row('后期成型', phases.late, '推荐阵容')}
      {phases.notes.length > 0 && <ul className="list-disc pl-4 text-xs text-muted">{phases.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
    </div>
  );
}