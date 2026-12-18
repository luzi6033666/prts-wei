import { seasonMeta } from '@/lib/pageMeta';
import { loadDerived } from '@/lib/derived';
import { seasonParams } from '@/lib/view';
import { PageHead, Missing } from '@/components/ui';
import BanPlanner from '@/components/BanPlanner';

export const generateMetadata = seasonMeta('挑指令', ({ d }, name) => loadDerived(d.season.id)
  ? `${name}开局怎么挑指令：勾上这局能用的盟约，按指令和这些盟约的关联排序。`
  : `${name}没有指令排序。`);
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) {
    return (
      <div>
        <PageHead kicker="开局" title="挑指令" />
        <Missing reason="历史赛季没有指令排序" />
      </div>
    );
  }
  return <BanPlanner season={season} />;
}
