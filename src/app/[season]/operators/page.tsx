import { seasonMeta } from '@/lib/pageMeta';
import OperatorsBrowser, { type OpRow } from '@/components/OperatorsBrowser';
import { seasonKw } from '@/lib/keywords';
import { assetPath } from '@/lib/assets';
import { PageHead } from '@/components/ui';
import { profRank } from '@/lib/format';
import { getView, hasStacking, seasonParams, stackedBondIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('干员图鉴', ({ d }, name) => `${name}的 ${d.operators.length} 名干员：卫戍阶级、职业、所属盟约和特质，能按条件筛选。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const kw = seasonKw(season);
  const rows: OpRow[] = d.operators.map((o) => ({
    img: assetPath(season, 'op', o.id),
    kw: kw(o.id, o.name, o.appellation), id: o.id, name: o.name, en: o.appellation ?? null, prof: o.profession, profName: o.professionName, tier: o.tier, rarity: o.rarity,
    bondIds: o.bondIds, traitType: o.trait.type, trait: o.trait.base ?? '', stack: stackedBondIds(o), hasStack: hasStacking(o), special: o.isSpecial,
  })).sort((a, b) => a.tier - b.tier || profRank(a.prof) - profRank(b.prof) || a.name.localeCompare(b.name, 'zh'));
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind }));
  const special = d.operators.filter((o) => o.isSpecial).length;
  return (
    <div>
      <PageHead kicker="OPERATOR INDEX" title="干员图鉴" sub={<>共 {d.operators.length} 名（含 {special} 名特殊单位）。<b className="text-ink">卫戍阶级</b>（Ⅰ–Ⅵ）决定商店里什么时候出现、卖多少钱，和干员原本的<b className="text-ink">星级</b>（★）无关。“叠层→”后面是特质点名要叠的盟约，“泛指”是叠自己所属盟约这类不固定的目标。</>} />
      <OperatorsBrowser season={season} rows={rows} bonds={bonds} />
    </div>
  );
}