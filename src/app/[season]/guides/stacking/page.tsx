import { Thumb } from '@/components/Thumb';
import type { Metadata } from 'next';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { href, tierLabel } from '@/lib/format';
import { BondChip } from '@/components/BondChip';
import { PageHead, Missing, TableWrap } from '@/components/ui';
import { EngineNote } from '@/components/analysis/common';
import { ASSUMPTION_LABELS } from '@/engine/assumptions';

export const metadata: Metadata = { title: '盟约叠层攻略' };

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Overview only: the full per-bond stacker table lives in each bond page's 「玩法」 tab (same engine component). */
export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) return <div><PageHead kicker="STACKING" title="盟约叠层攻略" /><Missing reason="历史版本不提供攻略分析" /></div>;
  const { d, r } = getView(season);
  const bonds = [...d.bonds].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'core' ? -1 : 1));
  return (
    <div>
      <PageHead kicker="STACKING · 叠层研究" title="盟约叠层攻略" sub="每个盟约的叠层来源概览：叠层干员数与引擎排行（按典型每回合层数，一次性层数折算）前 5 名。完整排行（保底/上限/一次性/可靠性）在各盟约页的「玩法」标签。" />
      <EngineNote />
      <details className="mb-4 border border-line bg-panel p-3 text-xs text-muted">
        <summary className="cursor-pointer text-accent">本页使用的假设（非游戏数据，可在计算器中调整）</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(der.meta.assumptions).map(([k, v]) => <li key={k}>{ASSUMPTION_LABELS[k as keyof typeof ASSUMPTION_LABELS] ?? k}：<span className="num text-ink">{String(v)}</span></li>)}</ul>
      </details>
      <TableWrap>
        <table className="tbl">
          <thead><tr><th>盟约</th><th className="text-right">叠层干员</th><th>引擎排行前 5（阶级 · 干员 · 典型层/回合）</th><th></th></tr></thead>
          <tbody>
            {bonds.map((b) => {
              const rows = der.bonds[b.id]?.stackers ?? [];
              const top = rows.slice(0, 5);
              return (
                <tr key={b.id} id={b.id.slice(5)}>
                  <td><BondChip season={season} id={b.id} name={b.name} kind={b.kind} /></td>
                  <td className="num text-right">{rows.length}</td>
                  <td className="text-xs">
                    {top.length ? top.map((x, i) => { const o = r.op.get(x.opId); return <span key={x.opId}>{i > 0 && <span className="text-dim"> · </span>}<span className="num text-accent">{tierLabel(x.tier)}</span> <a href={href.op(season, x.opId)} className="inline-flex items-center gap-1 align-middle hover:text-accent"><Thumb season={season} kind="op" id={x.opId} />{o?.name ?? x.opId}</a> <span className="num text-muted">{x.typical ? fmt(x.typical) : '一次性 ' + fmt(x.oneShot)}</span>{!x.isMember && <span className="text-dim">（外部）</span>}</span>; }) : <span className="text-dim">没有干员为该盟约叠层</span>}
                  </td>
                  <td className="whitespace-nowrap text-xs"><a href={href.bond(season, b.id) + '#analysis'} className="lnk">完整排行 →</a></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}