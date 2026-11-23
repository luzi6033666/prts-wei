import ClampQuote from '@/components/ClampQuote';
import type { Metadata } from 'next';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { communityHref, loadCommunity } from '@/components/analysis/community';
import { loadUpdates } from '@/lib/research';
import { seasonParams } from '@/lib/view';

export const metadata: Metadata = { title: '攻略动态' };
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

/** posts shown before “更早的 N 篇” */
const RECENT = 30;

const TYPE_LABEL: Record<string, string> = { archetype: '流派', timeline: '运营', operator_value: '干员', strategy_opinion: '策略', bond_opinion: '盟约', mechanic: '机制', ban: 'ban 位', economy: '经济' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const f = loadUpdates(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="攻略动态" /><Missing reason="该赛季没有定期检索" /></div>);
  const known = new Map((loadCommunity(season)?.items ?? []).map((it) => [it.id, it.name]));
  const last = f._meta.runs?.[f._meta.runs.length - 1];
  // the newest posts in full; the long tail (up to 300) folded, which kept this page at ~90,000px
  const recent = f.posts.slice(0, RECENT);
  const older = f.posts.slice(RECENT);
  const post = (p: (typeof f.posts)[number]) => (
    <article key={p.postId} id={p.postId} className="scroll-mt-28 rounded-[var(--r-lg)] border border-line bg-panel p-4" data-update-post={p.postId}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a className="lnk text-sm font-medium" href={p.url ?? undefined} target="_blank" rel="noopener noreferrer nofollow">{p.title || '（无标题）'}</a>
        <span className="text-xs text-dim">{p.platform}{p.author ? ' · ' + p.author : ''} · <span className="num">{p.date}</span></span>
      </div>
      <ul className="mt-2 space-y-2">
        {p.claims.map((c, i) => (
          <li key={i} className="text-sm">
            <span className="tg mr-1">{TYPE_LABEL[c.type] ?? c.type}{c.phase ? ' · ' + c.phase : ''}</span>
            {c.archetypeId && known.has(c.archetypeId)
              ? <a className="tg a mr-1" href={communityHref(season, c.archetypeId)}>{known.get(c.archetypeId)}</a>
              : c.archetype ? <span className="tg mr-1" title="原帖里的打法名，还没对上已收录的流派">{c.archetype}</span> : null}
            <div className="mt-1 border-l-2 border-line2 pl-2 text-ink">{c.quotes.slice(0, 2).map((q, k) => <p key={k} className="break-words"><ClampQuote text={q.quote} /></p>)}</div>
            <p className="mt-0.5 pl-2 text-xs text-muted"><span className="text-dim">AI 概括：</span>{c.statement}{c.quotes.length > 2 && <span className="text-dim"> · 另有 {c.quotes.length - 2} 条引文见原帖</span>}</p>
          </li>
        ))}
      </ul>
    </article>
  );
  return (
    <div>
      <PageHead
        kicker="GUIDES · 攻略动态"
        title="攻略动态"
        sub={<GuideZoneNote kinds={['exp']}>每天抓取森空岛和 B 站的新帖，自动摘出结论，引文逐字对过原帖。<b className="text-warn">没人工复查过，也还没并进整理好的攻略</b>{f._meta.lastRun && <> · 最近检索 <span className="num">{f._meta.lastRun.slice(0, 16).replace('T', ' ')}</span></>}</GuideZoneNote>}
      />
      <div className="mb-4 border-l-2 border-line2 bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted">
        引号里是原帖原话，下面的小字是 AI 的概括，可能理解有偏差，以原帖为准。原话对不上、或概括里多出原话没有的数字的，都已删掉{last ? `（最近一次摘出 ${last.claims} 条，删掉 ${last.rejectedClaims} 条）` : ''}。
        标「视频语音 AI 转写」的，原话来自视频语音的自动转写，可能有同音错字。一图流里的头像由程序比对立绘认出，认不出的写“未识别头像”，文字转录后逐行对过 OCR。
      </div>
      {f.posts.length === 0 ? <Missing reason="暂无新帖" /> : (
        <Section title={`新帖（${f.posts.length}）`} note="按发帖日期从新到旧">
          <div className="space-y-3">{recent.map(post)}</div>
          {older.length > 0 && (
            <details className="mt-4 rounded-[var(--r-lg)] border border-line bg-panel p-3" id="updates-older">
              <summary className="text-sm text-muted hover:text-ink">更早的 <span className="num">{older.length}</span> 篇（<span className="num">{older[older.length - 1].date}</span> 至 <span className="num">{older[0].date}</span>）</summary>
              <div className="mt-3 space-y-3">{older.map(post)}</div>
            </details>
          )}
        </Section>
      )}
    </div>
  );
}
