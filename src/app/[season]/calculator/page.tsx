import { seasonMeta } from '@/lib/pageMeta';
import { Suspense } from 'react';
import { PageHead } from '@/components/ui';
import Calculator from '@/components/calculator/Calculator';

export const generateMetadata = seasonMeta('卫戍协议计算器：阵容搭配', (_, name) => `明日方舟卫戍协议计算器：选好想玩的盟约和手上的干员，算出能凑成的阵容，按不同侧重给几套方案。打开网页就能用，数据是${name}的。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return (
    <div>
      <PageHead kicker="CALCULATOR · 阵容计算" title="阵容计算器" sub="选好想玩的盟约和手上的干员，算出能凑成的阵容，按不同侧重给几套方案。计算都在你的浏览器里完成。" />
      <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}><Calculator season={season} /></Suspense>
    </div>
  );
}
