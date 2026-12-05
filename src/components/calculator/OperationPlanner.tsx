'use client';
import { useMemo, useState } from 'react';
import { planOperation, PLAN_PRESETS, type PlanRound, type ShopLevelRow } from '@/engine/promotion';
import { tierLabel } from '@/lib/format';

export default function OperationPlanner({ levels, rounds, defaultDuet = false, economy = [] }: { levels: ShopLevelRow[]; rounds: number; defaultDuet?: boolean; economy?: { statement: string; quote: string; url: string | null; who: string; old?: string | null }[] }) {
  const [preset, setPreset] = useState(defaultDuet ? 'duet_l1' : 'steady');
  const [duet, setDuet] = useState(defaultDuet);
  const [path, setPath] = useState<PlanRound[]>(() => PLAN_PRESETS.find((p) => p.id === (defaultDuet ? 'duet_l1' : 'steady'))!.path(rounds));
  const res = useMemo(() => planOperation(levels, path, { duet }), [levels, path, duet]);
  const choose = (id: string) => { const p = PLAN_PRESETS.find((x) => x.id === id)!; setPreset(id); setDuet(p.duet); setPath(p.path(rounds)); };
  const set = (i: number, k: 'shopLevel' | 'promotions', v: number) => setPath(path.map((r, j) => {
    if (k === 'shopLevel') return j < i ? r : { ...r, shopLevel: Math.max(j === i ? v : r.shopLevel, v) };
    return j === i ? { ...r, promotions: v } : r;
  }).map((r, j, a) => ({ ...r, shopLevel: Math.max(r.shopLevel, j ? a[j - 1].shopLevel : 1) })));
  if (!levels.length) return null;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted">
        <label>预设 <select value={preset} onChange={(e) => choose(e.target.value)} className="border border-line2 bg-panel2 px-1 text-ink">{PLAN_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={duet} onChange={(e) => setDuet(e.target.checked)} />二重奏（复奏分队）</label>
        <span className="text-dim">{PLAN_PRESETS.find((p) => p.id === preset)?.source}</span>
      </div>
      <div className="overflow-x-auto"><table className="tbl min-w-[620px]">
        <thead><tr><th className="min-w-[6em] whitespace-nowrap">回合</th>{res.rounds.map((r) => <th key={r.round} className="text-right">{r.round}</th>)}</tr></thead>
        <tbody>
          <tr><td className="min-w-[6em] whitespace-nowrap">调度中心等级</td>{res.rounds.map((r, i) => <td key={r.round} className="text-right"><input aria-label={`第 ${r.round} 回合的调度中心等级`} type="number" min={1} max={6} value={path[i].shopLevel} onChange={(e) => set(i, 'shopLevel', Number(e.target.value))} className="w-10 border border-line2 bg-panel2 text-right text-ink" /></td>)}</tr>
          <tr><td className="min-w-[6em] whitespace-nowrap">晋升次数</td>{res.rounds.map((r, i) => <td key={r.round} className="text-right"><input aria-label={`第 ${r.round} 回合的晋升次数`} type="number" min={0} max={5} value={path[i].promotions} onChange={(e) => set(i, 'promotions', Number(e.target.value))} className="w-10 border border-line2 bg-panel2 text-right text-ink" /></td>)}</tr>
          <tr><td className="min-w-[6em] whitespace-nowrap">升级花费资金</td>{res.rounds.map((r) => <td key={r.round} className="num text-right">{r.upgradeGold || ''}</td>)}</tr>
          <tr><td className="min-w-[6em] whitespace-nowrap">晋升奖励</td>{res.rounds.map((r) => <td key={r.round} className="num text-right text-accent">{r.rewardTier ? `${tierLabel(r.rewardTier)}×${r.rewardPicks}` : ''}</td>)}</tr>
        </tbody>
      </table></div>
      <div className="mt-2 text-xs text-muted">升级总花费 <b className="num text-ink">{res.totalUpgradeGold}</b> 资金；免费高阶干员：{Object.entries(res.picksByTier).sort().map(([t, n]) => `${tierLabel(Number(t))}阶 ×${n}`).join('，') || '无'}</div>
      <ul className="mt-1 list-disc pl-4 text-[11px] text-dim">{res.notes.map((n, i) => <li key={i}>{n}</li>)}<li>晋升次数取决于抽牌运气，属于你的输入；每回合资金收入与商店出卡概率不在客户端数据中，本表不判断资金是否足够。</li></ul>
      {economy.length > 0 && (
        <details className="mt-2 text-[11px]"><summary className="cursor-pointer text-muted">社区关于资金的描述（玩家经验，{economy.length} 条）</summary>
          <ul className="mt-1 space-y-0.5 text-dim">{economy.map((e, i) => <li key={i}>{e.old && <span className="tg y mr-1" title="依据的帖子发在调整之前，可能已经过时">{e.old}</span>}<span className="text-ink/80">{e.statement}</span> “{e.quote}” —{e.url ? <a className="lnk" href={e.url} target="_blank" rel="noopener noreferrer nofollow">{e.who}</a> : e.who}</li>)}</ul>
        </details>
      )}
    </div>
  );
}