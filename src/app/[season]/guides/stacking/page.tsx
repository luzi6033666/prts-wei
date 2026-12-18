import { Thumb } from '@/components/Thumb';
import { seasonMeta } from '@/lib/pageMeta';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { href, tierLabel } from '@/lib/format';
import { BondChip } from '@/components/BondChip';
import { PageHead, Missing, TableWrap } from '@/components/ui';
import { EngineNote } from '@/components/analysis/common';
import { ASSUMPTION_LABELS } from '@/engine/assumptions';
import { updateLabel } from '@/lib/eras';
import { priorStackers } from '@/lib/impact';

export const generateMetadata = seasonMeta('卫戍协议叠层攻略', ({ d }, name) => loadDerived(d.season.id)
  ? `明日方舟${name}的 ${d.bonds.length} 个盟约各有几名干员能叠层、谁叠得最多，按典型的每回合层数排出前 5。`
  : `${name}只收录游戏数据，没有叠层攻略。`);

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Overview only: the full per-bond stacker table lives in each bond page's 「玩法」 tab (same engine component). */
export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) return <div><PageHead kicker="STACKING" title="盟约叠层攻略" /><Missing reason="历史版本不提供攻略分析" /></div>;
  const { d, r } = getView(season);
  const bonds = [...d.bonds].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'core' ? -1 : 1));
  // the same number before the latest update, when it differs (struck through), or 新 when the operator did not stack this bond then
  const prior = priorStackers(season);
  const label = prior ? updateLabel(season) : null;
  const shown = (x: { typical: number; oneShot: number }) => (x.typical ? fmt(x.typical) : fmt(x.oneShot) + ' 一次性');
  return (
    <div>
      <PageHead kicker="STACKING · 叠层研究" title="盟约叠层攻略" sub={'每个盟约有几名干员能叠层，按典型的每回合层数排出前 5（一次性层数也折算进来）。保底、上限和可靠性在各盟约页的「玩法」里。' + (label ? `划掉的数字是${label}前的，标“新”的是调整后才给这个盟约叠层。` : '')} />
      <EngineNote />
      <details className="mb-4 rounded-[var(--r-lg)] border border-line bg-panel p-3 text-xs text-muted">
        <summary className="cursor-pointer text-accent">本页使用的假设（非游戏数据，可在计算器中调整）</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(der.meta.assumptions).map(([k, v]) => <li key={k}>{ASSUMPTION_LABELS[k as keyof typeof ASSUMPTION_LABELS] ?? k}：<span className="num text-ink">{String(v)}</span></li>)}</ul>
      </details>
      <TableWrap>
        <table className="tbl">
          <thead><tr><th>盟约</th><th className="text-right">叠层干员</th><th>叠层最多的 5 名（数字是典型每回合层数）</th><th></th></tr></thead>
          <tbody>
            {bonds.map((b) => {
              const rows = der.bonds[b.id]?.stackers ?? [];
              const top = rows.slice(0, 5);
              return (
                <tr key={b.id} id={b.id.slice(5)}>
                  <td><BondChip season={season} id={b.id} name={b.name} kind={b.kind} /></td>
                  <td className="num text-right">{rows.length}</td>
                  <td className="text-xs">
                    {top.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {top.map((x) => {
                          const o = r.op.get(x.opId);
                          const v = x.typical ? fmt(x.typical) : fmt(x.oneShot);
                          const was = label ? prior!.get(b.id + '|' + x.opId) : undefined;
                          const moved = !!label && (!was || shown(was) !== shown(x));
                          return (
                            <a key={x.opId} href={href.op(season, x.opId)} className={'chip pl-0 hover:border-line2 hover:text-accent' + (x.isMember ? '' : ' border-dashed')}
                              data-prev={moved ? (was ? shown(was) : 'new') : undefined}
                              title={(o?.name ?? x.opId) + '：' + (x.typical ? '典型每回合 ' + v + ' 层' : '一次性 ' + v + ' 层') + (x.isMember ? '' : '；不是这个盟约的成员，从外部给它叠层') + (moved ? `；${label}前` + (was ? (was.typical ? '典型每回合 ' + fmt(was.typical) : '一次性 ' + fmt(was.oneShot)) + ' 层' : '不给这个盟约叠层') : '')}>
                              <Thumb season={season} kind="op" id={x.opId} /><small>{tierLabel(x.tier)}</small>{o?.name ?? x.opId}
                              {moved && (was ? <s className="num text-dim">{was.typical ? fmt(was.typical) : fmt(was.oneShot)}</s> : <small className="text-warn">新</small>)}
                              <span className="num font-semibold text-accent2">{v}</span>{!x.typical && <small>一次性</small>}{!x.isMember && <small>外部</small>}
                            </a>
                          );
                        })}
                      </div>
                    ) : <span className="text-dim">没有干员给这个盟约叠层</span>}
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