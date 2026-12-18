import { seasonMeta } from '@/lib/pageMeta';
import { loadDerived } from '@/lib/derived';
import { seasonParams } from '@/lib/view';
import { PageHead, Missing } from '@/components/ui';
import { EngineNote } from '@/components/analysis/common';
import CombosBrowser from '@/components/CombosBrowser';

export const generateMetadata = seasonMeta('盟约组合评分', ({ d }, name) => loadDerived(d.season.id)
  ? `${name}的核心盟约和其他盟约两两组合，按干员重合、交叉叠层、事件联动、叠层效率和成型难度评分。引擎按游戏数据算的，没实测过。`
  : `${name}只收录游戏数据，没有盟约组合评分。`);
export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) return <div><PageHead kicker="COMBOS" title="盟约组合评分" /><Missing reason="历史版本不提供攻略分析" /></div>;
  return (
    <div>
      <PageHead kicker="COMBOS · 组合分析" title="盟约组合评分" sub={'核心盟约和其他盟约两两组合，共 ' + der.pairs.length + ' 组。评分把干员重合、交叉叠层、事件联动、叠层效率和成型难度加在一起，每组都能展开看明细。'} />
      <EngineNote />
      <CombosBrowser season={season} />
    </div>
  );
}
