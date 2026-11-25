import { BondChip } from '@/components/BondChip';
import type { Metadata } from 'next';
import { SourceList } from '@/components/Sources';
import { Missing, PageHead, Panel, Section, TableWrap } from '@/components/ui';
import { trophyIcons } from '@/lib/assets';
import { MODE_TYPE_LABEL, href } from '@/lib/format';
import { getView, seasonParams } from '@/lib/view';

// the trophy icons are drawn for the game's dark UI (white with a glow), so they sit on a dark tile in both themes
const TROPHY_TILE = '#1d1f23';
const RATE: Record<string, number> = { 低: 1, 中: 2, 高: 3 };

/** three rising bars, the first n filled: how fast a mode earns trophies */
function RateBars({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 14 12" width={14} height={12} aria-hidden="true" className="shrink-0">
      {[0, 1, 2].map((i) => <rect key={i} x={i * 5} y={8 - i * 4} width={3.5} height={4 + i * 4} rx={0.8} fill="currentColor" opacity={i < n ? 1 : 0.22} />)}
    </svg>
  );
}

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
  const trophy = d.season.trophyLevels ?? [];
  const icons = trophyIcons(season);
  const trophyModes = d.modes.filter((m) => m.trophyDesc);
  return (
    <div>
      <PageHead kicker="MODE INDEX" title="模式一览" sub={'共 ' + d.modes.length + ' 个模式。启用盟约按本赛季全部 ' + allBondIds.length + ' 个盟约比对列出。'} />
      <TableWrap>
        <table className="tbl min-w-[760px]">
          <thead><tr><th>模式</th><th>代码</th><th>类型</th><th>解锁</th><th className="text-right">启用盟约</th><th>未启用的盟约</th></tr></thead>
          <tbody>
            {d.modes.map((m) => {
              const off = allBondIds.filter((b) => !m.activeBondIds.includes(b));
              const extra = m.activeBondIds.filter((b) => !allBondIds.includes(b));
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{m.name}</td>
                  <td className="num whitespace-nowrap text-accent">{m.code ?? '—'}</td>
                  <td className="whitespace-nowrap text-xs">{m.type ? (MODE_TYPE_LABEL[m.type] ?? m.type) : '—'}</td>
                  <td className="text-xs text-muted">{m.unlockText ?? <span className="text-dim" title="游戏数据里没写解锁条件">—</span>}</td>
                  <td className="num text-right">{m.activeBondIds.length}{off.length === 0 && extra.length === 0 && <span className="ml-1 text-[11px] text-muted">全部</span>}</td>
                  <td className="text-xs">{off.length ? bondLinks(off) : <span className="text-dim">—</span>}{extra.length > 0 && <div className="text-muted">另含：{bondLinks(extra)}</div>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>

      {trophy.length > 0 && (
        <Section id="trophy" title="联合模拟奖杯" note="只有联合模拟结算时拿得到。累计数量决定奖杯等级，联合模拟里其他玩家能看到你的等级">
          <Panel inner="p-4 sm:p-5">
            <ol className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-8">
              {trophy.map((t, i) => {
                const icon = icons[t.iconId];
                const last = i === trophy.length - 1;
                return (
                  <li key={t.level} className="flex flex-col items-center gap-1.5" title={'第 ' + t.level + ' 级：累计 ' + t.count + ' 个奖杯' + (last ? '以上' : '起')}>
                    <span className="grid size-16 place-items-center rounded-lg" style={{ background: TROPHY_TILE }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {icon && <img src={icon.path} alt={'第 ' + t.level + ' 级奖杯'} width={56} height={56} loading="lazy" decoding="async" />}
                    </span>
                    <span className="num text-[15px] font-semibold leading-none">{t.count}{last && '+'}</span>
                    <span className="text-xs text-dim">第 {t.level} 级</span>
                  </li>
                );
              })}
            </ol>
            {trophyModes.length > 0 && (
              <div className="mt-5 border-t border-line pt-4 text-sm sm:flex sm:items-center sm:gap-x-5">
                <div className="mb-2 text-dim sm:mb-0">获取效率</div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:flex sm:gap-x-5">
                  {trophyModes.map((m) => (
                    <span key={m.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {m.name}
                      <span className="inline-flex items-center gap-1 text-muted"><RateBars n={RATE[m.trophyDesc!] ?? 0} />{m.trophyDesc}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Panel>
          <div className="mt-2">
            <SourceList refs={[
              { sourceId: 'src-gd-kengxxiao', ref: 'activity_table autoChessData.medalDataList' },
              { sourceId: 'src-gd-kengxxiao', ref: 'activity_table ' + d.season.actId + '.' + (d.season.versionId ?? '') + '.modeDataDict[].trophyDesc' },
              { sourceId: 'src-prts-main', ref: '联合成就奖杯与成就（规则说明）' },
            ]} />
          </div>
        </Section>
      )}

      <Section title="商店等级表" code="S-01" note="列名按游戏数据直译，含义没逐项核对。数值相同的模式合在一起显示">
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
