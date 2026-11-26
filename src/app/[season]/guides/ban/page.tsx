import type { Metadata } from 'next';
import { loadDerived } from '@/lib/derived';
import { seasonParams } from '@/lib/view';
import { PageHead, Missing } from '@/components/ui';
import BanPlanner from '@/components/BanPlanner';

export const metadata: Metadata = { title: '挑指令' };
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
