import type { Metadata } from 'next';
import { BondChip } from '@/components/BondChip';
import { Missing, PageHead, Section, TableWrap, Tag } from '@/components/ui';
import { MODE_TYPE_LABEL } from '@/lib/format';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '模式一览' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const withShop = d.modes.filter((m) => m.shopLevels && Object.keys(m.shopLevels).length);
  return (
    <div>
      <PageHead kicker="MODE INDEX" title="模式一览" sub={'共 ' + d.modes.length + ' 个模式。难度代码为解包原值（difficulty）。'} />
      <TableWrap>
        <table className="tbl min-w-[760px]">
          <thead><tr><th>模式</th><th>代码</th><th>类型</th><th>难度代码</th><th>解锁</th><th className="text-right">启用盟约</th><th>启用盟约明细</th></tr></thead>
          <tbody>
            {d.modes.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{m.name}</td>
                <td className="num whitespace-nowrap text-accent">{m.code ?? '—'}</td>
                <td className="whitespace-nowrap text-xs">{m.type ? (MODE_TYPE_LABEL[m.type] ?? m.type) : '—'}<div className="num text-[10px] text-dim">{m.type}</div></td>
                <td className="num text-xs">{m.difficulty ?? '—'}</td>
                <td className="text-xs text-muted">{m.unlockText ?? <span className="text-dim">表内无</span>}</td>
                <td className="num text-right">{m.activeBondIds.length}</td>
                <td>
                  <details>
                    <summary className="cursor-pointer text-xs text-muted">展开</summary>
                    <div className="mt-1 flex max-w-md flex-wrap gap-1">{m.activeBondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : <Tag key={b}>{b}</Tag>; })}</div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>

      <Section title="商店等级表" code="S-01" note="列名为解包字段直译（initialUpgradePrice / charChessCount / itemCount），游戏内含义未逐项核实">
        {withShop.length ? withShop.map((m) => (
          <div key={m.id} className="mb-4">
            <div className="mb-1 text-sm">{m.name} <span className="num text-xs text-muted">{m.code}</span></div>
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>等级</th><th className="text-right">升级初始价格</th><th className="text-right">干员栏位</th><th className="text-right">装备栏位</th></tr></thead>
                <tbody>
                  {Object.values(m.shopLevels ?? {}).sort((a, b) => a.shopLevel - b.shopLevel).map((l) => (
                    <tr key={l.shopLevel}><td className="num">{l.shopLevel}</td><td className="num text-right">{l.initialUpgradePrice}</td><td className="num text-right">{l.charChessCount}</td><td className="num text-right">{l.itemCount}</td></tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </div>
        )) : <Missing reason="该赛季未收录商店等级表" />}
      </Section>
    </div>
  );
}