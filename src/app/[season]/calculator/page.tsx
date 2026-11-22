import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHead } from '@/components/ui';
import Calculator from '@/components/calculator/Calculator';

export const metadata: Metadata = { title: '阵容计算器' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return (
    <div>
      <PageHead kicker="CALCULATOR · 阵容计算" title="阵容计算器" sub="选好想玩的盟约和手上的干员，算出能凑成的阵容，按不同侧重给几套方案。计算都在你的浏览器里完成。" />
      <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}><Calculator season={season} /></Suspense>
    </div>
  );
}
