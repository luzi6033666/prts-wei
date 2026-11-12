import type { Metadata } from 'next';
import OperatorsBrowser, { type OpRow } from '@/components/OperatorsBrowser';
import { assetPath } from '@/lib/assets';
import { PageHead } from '@/components/ui';
import { profRank } from '@/lib/format';
import { getView, hasStacking, seasonParams, stackedBondIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '干员图鉴' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const rows: OpRow[] = d.operators.map((o) => ({
    img: assetPath(season, 'op', o.id),
    id: o.id, name: o.name, en: o.appellation ?? null, prof: o.profession, profName: o.professionName, tier: o.tier, rarity: o.rarity,
    bondIds: o.bondIds, traitType: o.trait.type, trait: o.trait.base ?? '', stack: stackedBondIds(o), hasStack: hasStacking(o), special: o.isSpecial,
  })).sort((a, b) => a.tier - b.tier || profRank(a.prof) - profRank(b.prof) || a.name.localeCompare(b.name, 'zh'));
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind }));
  const special = d.operators.filter((o) => o.isSpecial).length;
  return (
    <div>
      <PageHead kicker="OPERATOR INDEX" title="干员图鉴" sub={<>共 {d.operators.length} 名（含 {special} 名特殊单位）。<b className="text-ink">卫戍阶级</b>（Ⅰ–Ⅵ）决定商店出现与价格，与干员原本<b className="text-ink">星级</b>（★）无关，两者分别筛选。“叠层→”后为特质组件中明确点名的叠层目标盟约；“泛指”表示目标为自身所属盟约等非固定对象。</>} />
      <OperatorsBrowser season={season} rows={rows} bonds={bonds} />
    </div>
  );
}