import { assetPath } from '@/lib/assets';
import type { Metadata } from 'next';
import EquipmentBrowser, { type EquipRow } from '@/components/EquipmentBrowser';
import { PageHead } from '@/components/ui';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '装备图鉴' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const rows: EquipRow[] = [...d.equipment].sort((a, b) => a.tier - b.tier).map((e) => ({
    id: e.id, name: e.name, tier: e.tier, price: e.price, base: e.effect.base, adv: e.effect.advanced, theme: e.themeBondId,
    fuse: !!(e.fuse && (e.fuse.with || e.fuse.result)), producers: r.equipOperators.get(e.id)?.length ?? 0, hidden: !!e.hideInShop,
    img: assetPath(season, 'equip', e.id),
  }));
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind }));
  return (
    <div>
      <PageHead kicker="EQUIPMENT INDEX" title="装备图鉴" sub={'商店装备 ' + d.equipment.length + ' 件。主题盟约来自解包字段 giveBondId，语义为推测（装备的盟约归属）。'} />
      <EquipmentBrowser season={season} rows={rows} bonds={bonds} />
    </div>
  );
}
