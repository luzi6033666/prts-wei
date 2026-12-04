import { Fragment } from 'react';
import ClampQuote from '@/components/ClampQuote';
import { communityHref, loadCommunity } from '@/components/analysis/community';
import type { UpdatePost } from '@/lib/research';

export const TYPE_LABEL: Record<string, string> = { archetype: '流派', timeline: '运营', operator_value: '干员', strategy_opinion: '策略', bond_opinion: '盟约', mechanic: '机制', ban: 'ban 位', economy: '经济' };

/** claims shown per post before “另有 N 条结论” */
const SHOW = 3;

/** One 攻略动态 post: title and source, then each claim: the verbatim quote first, then its kind and the AI summary on one small line. */
export function UpdatePostCard({ season, p, known }: { season: string; p: UpdatePost; known: Map<string, string> }) {
  const claim = (c: UpdatePost['claims'][number], i: number) => (
    <li key={i} className="text-sm" data-claim-type={c.type}>
      <div className="border-l-2 border-line2 pl-2 text-ink">{c.quotes.slice(0, 2).map((q, k) => <p key={k} className="break-words"><ClampQuote text={q.quote} /></p>)}</div>
      <p className="mt-1 pl-2 text-xs leading-relaxed text-muted">
        <span className="tg mr-1">{TYPE_LABEL[c.type] ?? c.type}{c.phase ? ' · ' + c.phase : ''}</span>
        {c.archetypeId && known.has(c.archetypeId)
          ? <a className="tg a mr-1" href={communityHref(season, c.archetypeId)}>{known.get(c.archetypeId)}</a>
          : c.archetype ? <span className="tg mr-1" title="原帖里的打法名，还没对上已收录的流派">{c.archetype}</span> : null}
        <span className="text-dim">AI 概括：</span>{c.statement}{c.quotes.length > 2 && <span className="text-dim"> · 另有 {c.quotes.length - 2} 条引文见原帖</span>}
      </p>
    </li>
  );
  const rest = p.claims.slice(SHOW);
  return (
    <article id={p.postId} className="scroll-mt-28 rounded-[var(--r-lg)] border border-line bg-panel p-4" data-update-post={p.postId}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a className="lnk text-sm font-medium" href={p.url ?? undefined} target="_blank" rel="noopener noreferrer nofollow">{p.title || '（无标题）'}</a>
        <span className="text-xs text-dim">{p.platform}{p.author ? ' · ' + p.author : ''} · <span className="num">{p.date}</span></span>
      </div>
      <ul className="mt-2 space-y-2.5">{p.claims.slice(0, SHOW).map(claim)}</ul>
      {rest.length > 0 && (
        <details className="mt-2.5" data-more>
          <summary className="cursor-pointer text-xs text-accent">另有 {rest.length} 条结论</summary>
          <ul className="mt-2 space-y-2.5">{rest.map((c, i) => claim(c, i + SHOW))}</ul>
        </details>
      )}
    </article>
  );
}

export const knownArchetypes = (season: string) => new Map((loadCommunity(season)?.items ?? []).map((it) => [it.id, it.name]));

const dayLabel = (day: string) => (day === 'undated' ? '日期未知' : day.slice(5).replace('-', '月') + '日');
export { dayLabel };

/** Date strip: every day that has posts, with how many; the current one marked. After an in-season balance update,
 *  `update` (the block in force) puts a marker after the day it started, so the days before it read as the old game. */
export function DayStrip({ season, days, current, update }: { season: string; days: { day: string; n: number }[]; current?: string; update?: { label: string; from: string } | null }) {
  const cut = update ? days.findIndex((d) => d.day !== 'undated' && d.day < update.from.slice(0, 10)) : -1;
  return (
    <nav aria-label="按日期看" className="flex flex-wrap gap-1.5" id="updates-days">
      {days.map(({ day, n }, i) => (
        <Fragment key={day}>
        {i === cut && update && i > 0 && (
          <span className="self-center px-1 text-xs text-warn" id="updates-version-mark" title={`${update.label}从 ${update.from.slice(5, 16).replace('T', ' ')} 起生效，左边是调整后，右边是调整前`}>
            ◀ {update.label}后 · 调整前 ▶
          </span>
        )}
        <a href={`/${season}/guides/updates/${day}/`} aria-current={day === current ? 'page' : undefined}
          className={'rounded-[var(--r-md)] border px-2 py-1 text-xs ' + (day === current ? 'border-accent bg-panel font-medium text-ink' : 'border-line bg-panel text-muted hover:border-line2 hover:text-ink')}>
          {dayLabel(day)} <span className="num text-dim">{n}</span>
        </a>
        </Fragment>
      ))}
    </nav>
  );
}

/** the gray note under the page head, shared by the digest and the day pages */
export function UpdatesNote({ last }: { last?: { claims: number; rejectedClaims: number } }) {
  return (
    <div className="mb-4 border-l-2 border-line2 bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted">
      引号里是原帖原话，下面的小字是 AI 的概括，可能理解有偏差，以原帖为准。原话对不上、或概括里多出原话没有的数字的，都已删掉{last ? `（最近一次摘出 ${last.claims} 条，删掉 ${last.rejectedClaims} 条）` : ''}。
      标「视频语音 AI 转写」的，原话来自视频语音的自动转写，可能有同音错字。一图流里的头像由程序比对立绘认出，认不出的写“未识别头像”，文字转录后逐行对过 OCR。
    </div>
  );
}

/** claim kinds in these posts with how many claims each, most first, for the “只看” filter */
export function claimTypes(posts: UpdatePost[]) {
  const n = new Map<string, number>();
  for (const p of posts) for (const c of p.claims) n.set(c.type, (n.get(c.type) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([v, k]) => ({ v, label: TYPE_LABEL[v] ?? v, n: k }));
}
