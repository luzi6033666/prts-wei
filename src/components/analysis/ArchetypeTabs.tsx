/**
 * One archetype, three views. They live on separate URLs (kept, so no link breaks) but read as tabs:
 * 道中速查 (structured run guide) · 完整攻略 (the compiled playbook) · 逐条引文 (every claim with its quote).
 */
import { loadRunGuides } from '@/lib/research';
import { RunFit, RunPinButton } from '@/components/RunPinButton';
import { archetypeCalc } from '@/lib/calcLink';
import { communityPin } from '@/lib/runPin';
import { loadGuide } from './GuideArticle';

export function ArchetypeTabs({ season, id, active }: { season: string; id: string; active: 'run' | 'guide' | 'claims' }) {
  const slug = encodeURIComponent(id.replace(/^community\./, ''));
  const hasRun = !!loadRunGuides(season)?.archetypes.some((a) => a.archetypeId === id);
  const hasGuide = !!loadGuide(season, id);
  const tabs: { key: typeof active; label: string; hint: string; to: string; show: boolean }[] = [
    { key: 'run', label: '道中速查', hint: '几本停几回合 · 抓谁 · 阵容 · 站位', to: `/${season}/guides/run/${slug}/`, show: hasRun },
    { key: 'guide', label: '完整攻略', hint: '思路 · 装备 · 变种 · 视频', to: `/${season}/guides/community/${slug}/`, show: hasGuide || active === 'guide' },
    { key: 'claims', label: '逐条引文', hint: '每条结论与原帖原句', to: `/${season}/guides/community/${slug}/claims/`, show: true },
  ];
  const calc = archetypeCalc(season, id);
  const pin = communityPin(season, id);
  return (
    <>
    <div className="mb-5 flex flex-wrap border-b border-line2" data-archetype-tabs>
      {tabs.filter((t) => t.show).map((t) => (
        <a key={t.key} href={t.to} aria-current={t.key === active ? 'page' : undefined}
          className={'px-3 py-2 text-sm transition-colors ' + (t.key === active ? 'font-medium text-ink shadow-[inset_0_-2px_0_var(--color-accent)]' : 'text-muted hover:text-ink')}>
          <span className="font-medium">{t.label}</span>
          <span className="ml-2 hidden text-[11px] opacity-60 sm:inline">{t.hint}</span>
        </a>
      ))}
      <span className="ml-auto flex items-center gap-x-3 self-center py-1.5 pl-2 text-xs">
        {pin && <RunPinButton season={season} pin={pin} />}
        {calc && <a href={calc.href} data-calc-link={calc.roster ? 'roster' : 'bonds'} className="lnk" title={calc.roster ? '把最终阵容的名单和盟约带进计算器' : '这份名单按现在的数据激活不了全部盟约，只带盟约过去'}>{calc.roster ? '用这份名单算阵容 →' : '算这几个盟约的阵容 →'}</a>}
        <a href={`/${season}/guides/community/`} className="text-muted hover:text-accent">全部流派 →</a>
      </span>
    </div>
    {pin && <RunFit season={season} pin={pin} />}
    </>
  );
}
