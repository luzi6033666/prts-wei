import type { Metadata } from 'next';
import { loadDerived } from '@/lib/derived';
import { getView } from '@/lib/view';
import { PageHead, Section, Missing } from '@/components/ui';
import { EngineNote, BondLink } from '@/components/analysis/common';
import { StackerTable } from '@/components/analysis/blocks';
import { ASSUMPTION_LABELS } from '@/engine/assumptions';

export const metadata: Metadata = { title: '盟约叠层攻略' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  if (!der) return <div><PageHead kicker="STACKING" title="盟约叠层攻略" /><Missing reason="历史版本不提供攻略分析" /></div>;
  const { d } = getView(season);
  return (
    <div>
      <PageHead kicker="STACKING · 叠层研究" title="盟约叠层攻略" sub="每个盟约的全部叠层来源，按“典型每回合层数”排序。保底=文本确定触发的部分；上限=文本写明的每回合/每场上限；一次性=获得时/装备时。" />
      <EngineNote />
      <details className="mb-4 border border-line bg-panel p-3 text-xs text-muted">
        <summary className="cursor-pointer text-accent">本页使用的假设（非游戏数据，可在计算器中调整）</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(der.meta.assumptions).map(([k, v]) => <li key={k}>{ASSUMPTION_LABELS[k as keyof typeof ASSUMPTION_LABELS]}：<span className="num text-ink">{String(v)}</span></li>)}</ul>
      </details>
      {d.bonds.map((b) => (
        <Section key={b.id} id={b.id.slice(5)} title={b.name} note={b.kind === 'core' ? '核心盟约' : '附加盟约'}>
          <div className="mb-2"><BondLink season={season} id={b.id} /></div>
          <StackerTable season={season} rows={der.bonds[b.id]?.stackers ?? []} />
        </Section>
      ))}
    </div>
  );
}
