import type { Metadata } from 'next';
import { loadDerived } from '@/lib/derived';
import { seasonParams } from '@/lib/view';
import { PageHead, Missing } from '@/components/ui';
import { EngineNote } from '@/components/analysis/common';
import CombosBrowser from '@/components/CombosBrowser';

export const metadata: Metadata = { title: '盟约组合评分' };
export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) return <div><PageHead kicker="COMBOS" title="盟约组合评分" /><Missing reason="历史版本不提供攻略分析" /></div>;
  return (
    <div>
      <PageHead kicker="COMBOS · 组合分析" title="盟约组合评分" sub={'核心盟约 × 其他盟约，共 ' + der.pairs.length + ' 组。评分 = 干员重合 + 交叉叠层 + 事件联动 + 叠层效率 + 成型难度（明细在每组的折叠区）。可按分级或包含的盟约筛选；每个分级默认显示前 30 组。'} />
      <EngineNote />
      <CombosBrowser season={season} />
    </div>
  );
}
