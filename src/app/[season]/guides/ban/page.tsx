import type { Metadata } from 'next';
import { loadDerived } from '@/lib/derived';
import { seasonParams } from '@/lib/view';
import { PageHead, Missing } from '@/components/ui';
import BanPlanner from '@/components/BanPlanner';

export const metadata: Metadata = { title: '模拟 ban 位 · 指令决策' };
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) {
    return (
      <div>
        <PageHead kicker="GUIDES" title="模拟 ban 位" />
        <Missing reason="历史版本不提供 ban 位决策" />
      </div>
    );
  }
  return <BanPlanner season={season} />;
}
