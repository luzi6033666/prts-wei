'use client';
/**
 * Client-side lineup calculator UI. Engine: src/engine/lineup.ts (same code used for the precomputed guides).
 */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { SeasonData, Operator } from '@/lib/schema';
import { calculate, OBJECTIVES, LIMITATIONS, type CalcResult, type Objective, type Lineup } from '@/engine/lineup';
import { DEFAULT_ASSUMPTIONS, ASSUMPTION_LABELS, type Assumptions } from '@/engine/assumptions';
import { ROLE_LABEL } from '@/engine/roles';
import { href, tierLabel, bondColor } from '@/lib/format';

const LS = 'protocol-lab.calc.v1';

function Chip({ on, onClick, children, color, title }: { on: boolean; onClick: () => void; children: React.ReactNode; color?: string; title?: string }) {
  return (
    <button type="button" title={title} onClick={onClick}
      className={'border px-2 py-0.5 text-xs ' + (on ? 'border-accent bg-accent/10 text-accent' : 'border-line2 text-muted hover:text-ink')}
      style={on && color ? { borderColor: color, color, background: color + '1a' } : undefined}>{children}</button>
  );
}

function Box({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="frame cut"><div className="cut h-full bg-panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-medium">{title}</h3>{right}</div>
      {children}
    </div></div>
  );
}

export default function Calculator({ season }: { season: string }) {
  const sp = useSearchParams();
  const [d, setD] = useState<SeasonData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [poolMode, setPoolMode] = useState<'all' | 'owned'>('all');
  const [owned, setOwned] = useState<string[]>([]);
  const [locked, setLocked] = useState<string[]>([]);
  const [elite, setElite] = useState<string[]>([]);
  const [strategy, setStrategy] = useState<string>('');
  const [equips, setEquips] = useState<string[]>([]);
  const [board, setBoard] = useState(8);
  const [maxTier, setMaxTier] = useState(6);
  const [goal, setGoal] = useState<number | ''>('');
  const [ass, setAss] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const [mani, setMani] = useState(false);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<CalcResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Objective>('overall');

  useEffect(() => {
    fetch(`/calc-data/${season}.json`).then((r) => r.json()).then((x: SeasonData) => {
      setD(x);
      setBoard(x.season.constants.maxBoard ?? 8);
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LS + '.' + season) : null;
      if (saved) { try { const s = JSON.parse(saved); setOwned(s.owned ?? []); if (s.owned?.length) setPoolMode('owned'); } catch { /* ignore */ } }
      const bonds = sp.get('bonds')?.split(',').filter((b) => x.bonds.some((y) => y.id === b));
      if (bonds?.length) setTargets(bonds);
      const st = sp.get('strategy'); if (st && x.strategies.some((s) => s.id === st)) setStrategy(st);
      const lk = sp.get('lock'); if (lk && x.operators.some((o) => o.id === lk)) {
        setLocked([lk]);
        if (!bonds?.length) { const o = x.operators.find((o) => o.id === lk)!; const core = o.bondIds.find((b) => x.bonds.find((y) => y.id === b)?.kind === 'core'); setTargets([core ?? o.bondIds[0]]); }
      }
    }).catch((e) => setErr(String(e)));
  }, [season, sp]);

  useEffect(() => { if (d) localStorage.setItem(LS + '.' + season, JSON.stringify({ owned })); }, [owned, d, season]);

  const ops = useMemo(() => (d ? d.operators.filter((o) => !o.isSpecial) : []), [d]);
  const opName = useMemo(() => new Map((d?.operators ?? []).map((o) => [o.id, o])), [d]);
  const bondMap = useMemo(() => new Map((d?.bonds ?? []).map((b) => [b.id, b])), [d]);

  if (err) return <div className="text-warn">数据加载失败：{err}</div>;
  if (!d) return <div className="text-sm text-muted">正在加载赛季数据…</div>;

  const toggle = (arr: string[], set: (v: string[]) => void, id: string) => set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  const run = () => {
    setBusy(true);
    setTimeout(() => {
      try {
        const r = calculate(d, {
          targetBondIds: targets, pool: poolMode === 'owned' ? owned : undefined, locked, eliteIds: elite,
          strategyIds: strategy ? [strategy] : [], equipmentIds: equips, boardSize: board, maxTier,
          targetLayers: goal && targets[0] ? { [targets[0]]: Number(goal) } : undefined, assumptions: ass, maniCountsForPhases: mani,
        });
        setRes(r); setTab('overall');
      } finally { setBusy(false); }
    }, 20);
  };
  const shown = ops.filter((o) => !q || o.name.includes(q) || o.bondIds.some((b) => bondMap.get(b)?.name.includes(q)));
  const byTier = [1, 2, 3, 4, 5, 6].map((t) => shown.filter((o) => o.tier === t));
  const best = res?.best[tab];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_1fr]">
      <div className="space-y-3">
        <Box title="① 目标盟约" right={<span className="text-[11px] text-muted">第一个为主目标</span>}>
          {(['core', 'additional'] as const).map((k) => (
            <div key={k} className="mb-2 flex flex-wrap gap-1">
              <span className="w-full text-[11px] text-muted">{k === 'core' ? '核心盟约' : '附加盟约'}</span>
              {d.bonds.filter((b) => b.kind === k).map((b) => (
                <Chip key={b.id} on={targets.includes(b.id)} color={bondColor(b.id, b.kind)} onClick={() => toggle(targets, setTargets, b.id)}>
                  {targets.indexOf(b.id) === 0 ? '★' : ''}{b.name}
                </Chip>
              ))}
            </div>
          ))}
          <label className="mt-1 flex items-center gap-2 text-xs text-muted">主目标盟约目标层数 <input type="number" min={0} value={goal} onChange={(e) => setGoal(e.target.value === '' ? '' : Number(e.target.value))} className="w-20 border border-line2 bg-panel2 px-1 text-ink" /></label>
        </Box>

        <Box title="② 可用干员" right={<div className="flex gap-1"><Chip on={poolMode === 'all'} onClick={() => setPoolMode('all')}>全部（理论）</Chip><Chip on={poolMode === 'owned'} onClick={() => setPoolMode('owned')}>仅已拥有 {owned.length}</Chip></div>}>
          <p className="mb-2 text-[11px] text-dim">点击干员名切换“已拥有”；点“场”锁定为当前在场（必须出现在方案中）；点“精”视为精锐状态。已拥有列表保存在本机浏览器。</p>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="筛选：干员名或盟约名" className="mb-2 w-full border border-line2 bg-panel2 px-2 py-1 text-sm" />
          <div className="mb-2 flex flex-wrap gap-1">
            {targets.map((t) => <button key={t} type="button" className="border border-line2 px-1.5 text-[11px] text-muted hover:text-accent" onClick={() => setOwned([...new Set([...owned, ...ops.filter((o) => o.bondIds.includes(t)).map((o) => o.id)])])}>+ 全部【{bondMap.get(t)?.name}】成员</button>)}
            <button type="button" className="border border-line2 px-1.5 text-[11px] text-muted hover:text-warn" onClick={() => setOwned([])}>清空已拥有</button>
          </div>
          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {byTier.map((list, i) => list.length > 0 && (
              <div key={i}>
                <div className="num mb-1 text-[11px] text-accent">{tierLabel(i + 1)} 阶</div>
                <div className="flex flex-wrap gap-1">
                  {list.map((o) => (
                    <span key={o.id} className={'inline-flex items-stretch border text-xs ' + (owned.includes(o.id) ? 'border-accent/70' : 'border-line2')}>
                      <button type="button" onClick={() => toggle(owned, setOwned, o.id)} className={'px-1.5 ' + (owned.includes(o.id) ? 'text-accent' : 'text-muted')} title={o.bondIds.map((b) => bondMap.get(b)?.name).join(' / ')}>{o.name}</button>
                      <button type="button" onClick={() => toggle(locked, setLocked, o.id)} className={'border-l border-line2 px-1 ' + (locked.includes(o.id) ? 'bg-accent2/20 text-accent2' : 'text-dim')} title="锁定为在场">场</button>
                      <button type="button" onClick={() => toggle(elite, setElite, o.id)} className={'border-l border-line2 px-1 ' + (elite.includes(o.id) ? 'bg-accent/20 text-accent' : 'text-dim')} title="精锐状态">精</button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Box>

        <Box title="③ 策略 / 装备 / 条件">
          <label className="mb-2 block text-xs text-muted">策略
            <select value={strategy} onChange={(e) => setStrategy(e.target.value)} className="mt-1 w-full border border-line2 bg-panel2 px-1 py-1 text-ink">
              <option value="">不指定</option>
              {d.strategies.map((s) => <option key={s.id} value={s.id}>{s.name}（{s.initiator}）</option>)}
            </select>
          </label>
          <details className="mb-2 text-xs"><summary className="cursor-pointer text-muted">已获得装备（{equips.length}）</summary>
            <div className="mt-1 flex max-h-40 flex-wrap gap-1 overflow-y-auto">{d.equipment.map((e) => <Chip key={e.id} on={equips.includes(e.id)} onClick={() => toggle(equips, setEquips, e.id)} title={e.effect.base ?? ''}>{e.name}</Chip>)}</div>
          </details>
          <div className="grid grid-cols-2 gap-2 text-xs text-muted">
            <label>战场位 <input type="number" min={1} max={10} value={board} onChange={(e) => setBoard(Number(e.target.value))} className="w-14 border border-line2 bg-panel2 px-1 text-ink" /></label>
            <label>调度中心最高阶 <input type="number" min={1} max={6} value={maxTier} onChange={(e) => setMaxTier(Number(e.target.value))} className="w-14 border border-line2 bg-panel2 px-1 text-ink" /></label>
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={mani} onChange={(e) => setMani(e.target.checked)} />【调和】的+1 也计入 6 人阶段（未确认，默认关闭）</label>
          <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted">模型假设（非游戏数据）</summary>
            <div className="mt-2 grid grid-cols-1 gap-1">
              {(Object.keys(ass) as (keyof Assumptions)[]).map((k) => (
                <label key={k} className="flex items-center justify-between gap-2"><span>{ASSUMPTION_LABELS[k]}</span>
                  <input type="number" step={k === 'conditionalCapShare' ? 0.1 : 1} value={ass[k]} onChange={(e) => setAss({ ...ass, [k]: Number(e.target.value) })} className="w-20 border border-line2 bg-panel2 px-1 text-right text-ink" /></label>
              ))}
              <button type="button" className="mt-1 justify-self-start text-accent" onClick={() => setAss(DEFAULT_ASSUMPTIONS)}>恢复默认</button>
            </div>
          </details>
        </Box>
        <button type="button" disabled={!targets.length || busy} onClick={run} className="cut w-full bg-accent px-4 py-2 text-sm font-semibold text-bg disabled:opacity-40">{busy ? '计算中…' : !targets.length ? '请先选择目标盟约' : '计算阵容'}</button>
      </div>

      <div className="min-w-0 space-y-3">
        {!res && <div className="border border-dashed border-line2 p-6 text-sm text-muted">选择目标盟约后点击“计算阵容”。算法说明见 <Link href="/methodology/" className="text-accent">方法论</Link>。</div>}
        {res && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>候选干员 <b className="num text-ink">{res.candidates.length}</b></span>
              <span>评估组合 <b className="num text-ink">{res.evaluated}</b></span>
              <span>Pareto 方案 <b className="num text-ink">{res.pareto.length}</b></span>
              <span className="border border-conf-d px-1 text-conf-d" title="引擎推导，非实测">D · 引擎推导</span>
            </div>
            {res.infeasibleReason && <div className="border border-warn/60 bg-warn/10 p-3 text-sm text-warn">{res.infeasibleReason}</div>}
            <div className="flex flex-wrap gap-1">{OBJECTIVES.map((o) => <Chip key={o.id} on={tab === o.id} onClick={() => setTab(o.id)} title={o.desc}>{o.label}</Chip>)}</div>
            <p className="text-[11px] text-dim">{OBJECTIVES.find((o) => o.id === tab)?.desc}</p>
            {best ? <LineupView l={best} d={d} opName={opName} bondMap={bondMap} targets={targets} season={season} /> : <div className="text-sm text-muted">无结果</div>}
            <Box title="全部 Pareto 最优方案" right={<span className="text-[11px] text-muted">任一方案都不会在所有指标上被其他方案超越</span>}>
              <div className="overflow-x-auto"><table className="tbl min-w-[720px]"><thead><tr><th>阵容</th><th className="text-right">典型叠层</th><th className="text-right">保底</th><th className="text-right">资金</th><th className="text-right">≥Ⅴ阶</th><th className="text-right">激活盟约</th><th className="text-right">阶段</th></tr></thead>
                <tbody>{res.pareto.map((l) => (<tr key={l.key}><td className="text-xs">{l.opIds.map((id) => opName.get(id)?.name).join('、')}</td><td className="num text-right">{l.metrics.stackTypical.toFixed(1)}</td><td className="num text-right">{l.metrics.stackFloor.toFixed(1)}</td><td className="num text-right">{l.metrics.cost}</td><td className="num text-right">{l.metrics.highTierCount}</td><td className="num text-right">{l.metrics.activeCount}</td><td className="num text-right">{l.metrics.milestones.length}</td></tr>))}</tbody></table></div>
            </Box>
            {res.extraSources.length > 0 && <Box title="策略/装备的额外叠层来源"><ul className="text-xs text-muted">{res.extraSources.map((x, i) => <li key={i}>{x.kind === 'strategy' ? '策略' : '装备'}「{x.name}」：{x.note}</li>)}</ul></Box>}
            <Box title="计算限制"><ul className="list-disc pl-4 text-xs text-muted">{LIMITATIONS.map((x, i) => <li key={i}>{x}</li>)}</ul></Box>
          </>
        )}
      </div>
    </div>
  );
}

function LineupView({ l, d, opName, bondMap, targets, season }: { l: Lineup; d: SeasonData; opName: Map<string, Operator>; bondMap: Map<string, SeasonData['bonds'][number]>; targets: string[]; season: string }) {
  const m = l.metrics;
  return (
    <div className="space-y-3">
      <Box title="方案" right={!m.feasible ? <span className="text-xs text-warn">不可行：{m.missing.map((x) => `${bondMap.get(x.bondId)?.name}差${x.missing}`).join('、')}</span> : <span className="text-xs text-accent">目标盟约全部激活</span>}>
        <div className="num mb-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted sm:grid-cols-4">
          <span>典型叠层/回合 <b className="text-ink">{m.stackTypical.toFixed(1)}</b></span>
          <span>保底/回合 <b className="text-ink">{m.stackFloor.toFixed(1)}</b></span>
          <span>一次性 <b className="text-ink">{m.oneShot}</b></span>
          <span>购买资金 <b className="text-ink">{m.cost}</b></span>
          <span>最高阶 <b className="text-ink">{tierLabel(m.maxTier)}</b></span>
          <span>激活盟约 <b className="text-ink">{m.activeCount}</b></span>
          <span>阶段效果 <b className="text-ink">{m.milestones.length}</b></span>
          <span>代理战斗力 <b className="text-ink">{m.power}</b></span>
        </div>
        {Object.entries(m.roundsToTarget).map(([b, r]) => <div key={b} className="text-xs text-accent2">【{bondMap.get(b)?.name}】达到目标层数约需 {r == null ? '—（无每回合叠层）' : r + ' 回合'}（按典型值）</div>)}
        <div className="overflow-x-auto"><table className="tbl mt-2 min-w-[720px]">
          <thead><tr><th>干员</th><th>角色</th><th>激活盟约</th><th>目标盟约叠层</th><th className="text-right">边际贡献</th><th>可替代为</th></tr></thead>
          <tbody>{(l.members ?? []).map((x) => { const o = opName.get(x.opId)!; return (
            <tr key={x.opId}>
              <td className="whitespace-nowrap"><Link href={href.op(season, x.opId)} className="hover:text-accent"><span className="num mr-1 text-[10px] text-accent">{tierLabel(o.tier)}</span>{o.name}</Link>{x.breaksActivation && <span className="ml-1 border border-warn/60 px-1 text-[10px] text-warn" title="移除后目标盟约失效">关键</span>}{x.irreplaceable && <span className="ml-1 border border-warn px-1 text-[10px] text-warn">不可替代</span>}</td>
              <td className="text-xs text-muted">{x.roles.map((r) => ROLE_LABEL[r]).join('、')}</td>
              <td className="text-xs">{x.activates.map((b) => bondMap.get(b)?.name).join('、')}</td>
              <td className="num text-xs">{Object.entries(x.stack).map(([b, v]) => `${bondMap.get(b)?.name} ${v}`).join('，') || '—'}{x.notes.length > 0 && <div className="text-[10px] text-dim">{x.notes.join('；')}</div>}</td>
              <td className="num text-right">{x.breaksActivation ? '激活必需' : x.marginal.toFixed(1)}</td>
              <td className="text-xs text-muted">{x.substitute ? `${opName.get(x.substitute.opId)?.name}（${x.substitute.delta >= 0 ? '+' : ''}${x.substitute.delta.toFixed(1)}）` : '—'}</td>
            </tr>); })}</tbody>
        </table></div>
      </Box>
      <Box title="盟约状态">
        <div className="flex flex-wrap gap-1">{l.bondStates.filter((s) => s.count > 0).sort((a, b) => Number(b.active) - Number(a.active)).map((s) => (
          <span key={s.bondId} className={'border px-1.5 text-xs ' + (s.active ? 'border-accent/60 text-ink' : 'border-line2 text-dim')} style={s.active ? { borderColor: bondColor(s.bondId, s.kind) } : undefined} title={s.note}>
            {targets.includes(s.bondId) ? '◎' : ''}{s.name} <span className="num">{s.distinct}{s.count !== s.distinct ? '+1' : ''}/{s.required}</span>{s.phaseReached.length > 1 ? ' ★' + s.phaseReached.slice(1).join('/') : ''}{s.nextPhase ? <span className="num text-dim"> →{s.nextPhase}</span> : ''}
          </span>))}</div>
        {(l.conflicts.length > 0 || l.notes.length > 0) && <ul className="mt-2 list-disc pl-4 text-xs text-muted">{l.conflicts.map((c, i) => <li key={i} className="text-warn">{c}</li>)}{l.notes.map((c, i) => <li key={'n' + i}>{c}</li>)}</ul>}
      </Box>
      {l.excludedWhy && l.excludedWhy.length > 0 && <Box title="为什么不选其他干员"><ul className="space-y-0.5 text-xs text-muted">{l.excludedWhy.map((x) => <li key={x.opId}><b className="text-ink">{opName.get(x.opId)?.name}</b>：{x.reason}{x.bestSwapOut ? `（最佳替换对象：${opName.get(x.bestSwapOut)?.name}）` : ''}</li>)}</ul></Box>}
      <p className="text-[11px] text-dim">数据：{d.season.name} · {d.season.dataVersion}</p>
    </div>
  );
}
