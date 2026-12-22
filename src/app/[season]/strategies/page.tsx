import { seasonMeta } from '@/lib/pageMeta';
import { LimitIcon } from '@/components/StrategiesBrowser';
import StrategiesBrowser, { type StratRow } from '@/components/StrategiesBrowser';
import { seasonKw } from '@/lib/keywords';
import { assetPath } from '@/lib/assets';
import { PageHead } from '@/components/ui';
import { availText } from '@/lib/format';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('策略图鉴', ({ d }, name) => `${name}的 ${d.strategies.length} 个策略：效果、发起人、初始生命、主动还是被动，能按关联盟约筛选。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const kw = seasonKw(season);
  const rows: StratRow[] = d.strategies.map((x) => ({
    img: assetPath(season, 'strat', x.id),
    kw: kw(x.id, x.name), id: x.id, name: x.name, initiator: x.initiator, hp: x.initialHp, bandType: x.bandType, skillType: x.skill?.type ?? null,
    cost: x.skill ? x.skill.cost : null, avail: x.skill && x.skill.availType === 'ROUND_RESET' ? availText(x.skill.availType, x.skill.availCount).text : null,
    effect: x.effect, bonds: [...new Set(x.relatedBondIds)], inactive: x.inactiveModeIds.length, unlock: x.unlock,
  }));
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind }));
  return (
    <div>
      <PageHead kicker="STRATEGY INDEX" title="策略图鉴" sub={<>共 {d.strategies.length} 个。带 <span className="inline-flex align-middle"><LimitIcon title="部分模式禁用" /></span> 的在部分模式里禁用（按游戏数据）。修订期会禁哪些，官方还没公布。</>} />
      <StrategiesBrowser season={season} rows={rows} bonds={bonds} />
    </div>
  );
}