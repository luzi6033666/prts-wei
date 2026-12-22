import { seasonMeta } from '@/lib/pageMeta';
import BondsBrowser, { type BondRow } from '@/components/BondsBrowser';
import { PageHead } from '@/components/ui';
import { seasonKw } from '@/lib/keywords';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('盟约图鉴', ({ d }, name) => `${name}的 ${d.bonds.filter((b) => b.kind === 'core').length} 个核心盟约和 ${d.bonds.filter((b) => b.kind === 'additional').length} 个附加盟约：激活人数、效果、成员和叠层干员数。`);

const MS_LABEL: Record<string, string> = { people: '人数', every_layers: '每', reach_layers: '达到' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const kw = seasonKw(season);
  const rows: BondRow[] = d.bonds.map((b) => ({
    kw: kw(b.id, b.name), id: b.id, name: b.name, kind: b.kind, count: b.activation.count, phaseCounts: b.activation.phaseCounts, condition: b.activation.condition ?? null,
    members: b.memberIds.length, stackers: r.bondStackers.get(b.id)?.length ?? 0, strategies: r.bondStrategies.get(b.id)?.length ?? 0,
    milestones: b.effect.milestones.map((m) => m.type === 'people' ? m.value + '人' : (MS_LABEL[m.type] ?? '') + m.value + '层'),
    hasLayerMs: b.effect.milestones.some((m) => m.type !== 'people'),
    text: b.effect.text ?? b.effect.textGame ?? '',
  }));
  rows.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'core' ? -1 : 1));
  return (
    <div>
      <PageHead kicker="BOND INDEX" title="盟约图鉴" sub={'核心盟约 ' + d.bonds.filter((b) => b.kind === 'core').length + ' 个，附加盟约 ' + d.bonds.filter((b) => b.kind === 'additional').length + ' 个。“叠层数”是特质里点名给这个盟约叠层的干员有几名。'} />
      <BondsBrowser season={season} rows={rows} />
    </div>
  );
}