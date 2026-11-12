import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHead } from '@/components/ui';
import Calculator from '@/components/calculator/Calculator';

export const metadata: Metadata = { title: '阵容计算器' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return (
    <div>
      <PageHead kicker="CALCULATOR · 阵容计算" title="阵容计算器" sub="选择目标盟约与已拥有的干员，引擎在你的条件下搜索可行阵容，并按不同目标给出方案与取舍。全部计算在浏览器本地完成。" />
      <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}><Calculator season={season} /></Suspense>
    </div>
  );
}
