import { BondChip } from '@/components/BondChip';
import type { Metadata } from 'next';
import { Missing, PageHead, Section, TableWrap } from '@/components/ui';
import { MODE_TYPE_LABEL, href } from '@/lib/format';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '模式一览' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const allBondIds = d.bonds.map((b) => b.id);
  const bondLinks = (ids: string[]) => <span className="inline-flex flex-wrap gap-1">{ids.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} small /> : <span key={b} className="num">{b}</span>; })}</span>;
  // modes whose shop level tables are identical are shown once
  const shopGroups = new Map<string, { modes: typeof d.modes; levels: NonNullable<(typeof d.modes)[number]['shopLevels']>[string][] }>();
  for (const m of d.modes) {
    if (!m.shopLevels || !Object.keys(m.shopLevels).length) continue;
    const levels = Object.values(m.shopLevels).sort((a, b) => a.shopLevel - b.shopLevel);
    const key = JSON.stringify(levels.map((l) => [l.shopLevel, l.initialUpgradePrice, l.charChessCount, l.itemCount]));
    const g = shopGroups.get(key) ?? { modes: [], levels };
    g.modes.push(m);
    shopGroups.set(key, g);
  }
  return (
    <div>
      <PageHead kicker="MODE INDEX" title="模式一览" sub={'共 ' + d.modes.length + ' 个模式。难度代码为解包原值。启用盟约按本赛季全部 ' + allBondIds.length + ' 个盟约比对列出。'} />
      <TableWrap>
        <table className="tbl min-w-[760px]">
          <thead><tr><th>模式</th><th>代码</th><th>类型</th><th>难度代码</th><th>解锁</th><th className="text-right">启用盟约</th><th>未启用的盟约</th></tr></thead>
          <tbody>
            {d.modes.map((m) => {
              const off = allBondIds.filter((b) => !m.activeBondIds.includes(b));
              const extra = m.activeBondIds.filter((b) => !allBondIds.includes(b));
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{m.name}</td>
                  <td className="num whitespace-nowrap text-accent">{m.code ?? '—'}</td>
                  <td className="whitespace-nowrap text-xs">{m.type ? (MODE_TYPE_LABEL[m.type] ?? m.type) : '—'}</td>
                  <td className="num text-xs">{m.difficulty ?? '—'}</td>
                  <td className="text-xs text-muted">{m.unlockText ?? <span className="text-dim">表内无</span>}</td>
                  <td className="num text-right">{m.activeBondIds.length}{off.length === 0 && extra.length === 0 && <span className="ml-1 text-[11px] text-muted">全部</span>}</td>
                  <td className="text-xs">{off.length ? bondLinks(off) : <span className="text-dim">—</span>}{extra.length > 0 && <div className="text-muted">另含：{bondLinks(extra)}</div>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>

      <Section title="商店等级表" code="S-01" note="列名为解包字段直译（initialUpgradePrice / charChessCount / itemCount），游戏内含义未逐项核实；数值完全相同的模式合并显示">
        {shopGroups.size ? [...shopGroups.values()].map((g, gi) => (
          <div key={gi} className="mb-4">
            <div className="mb-1 text-sm">{g.modes.map((m) => m.name).join('、')} <span className="num text-xs text-muted">（{g.modes.length} 个模式）</span></div>
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>等级</th><th className="text-right">升级初始价格</th><th className="text-right">干员栏位</th><th className="text-right">装备栏位</th></tr></thead>
                <tbody>
                  {g.levels.map((l) => (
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
