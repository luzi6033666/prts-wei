import { seasonKw } from '@/lib/keywords';
import { assetPath } from '@/lib/assets';
import { seasonMeta } from '@/lib/pageMeta';
import EquipmentBrowser, { type EquipRow } from '@/components/EquipmentBrowser';
import { PageHead } from '@/components/ui';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('装备图鉴', ({ d }, name) => `${name}的 ${d.equipment.length} 件商店装备：等阶、售价、基础效果和进阶效果。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const kw = seasonKw(season);
  const rows: EquipRow[] = [...d.equipment].sort((a, b) => a.tier - b.tier).map((e) => ({
    kw: kw(e.id, e.name), id: e.id, name: e.name, tier: e.tier, price: e.price, base: e.effect.base, adv: e.effect.advanced, theme: e.themeBondId,
    fuse: !!(e.fuse && (e.fuse.with || e.fuse.result)), producers: r.equipOperators.get(e.id)?.length ?? 0, hidden: !!e.hideInShop,
    img: assetPath(season, 'equip', e.id),
  }));
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind }));
  return (
    <div>
      <PageHead kicker="EQUIPMENT INDEX" title="装备图鉴" sub={'商店装备 ' + d.equipment.length + ' 件。“主题盟约”是按游戏数据推测的装备所属盟约，没实测过。'} />
      <EquipmentBrowser season={season} rows={rows} bonds={bonds} />
    </div>
  );
}
