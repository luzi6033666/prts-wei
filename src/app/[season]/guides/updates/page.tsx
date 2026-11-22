import type { Metadata } from 'next';
import { GuideZoneNote, Missing, PageHead, Section } from '@/components/ui';
import { communityHref, loadCommunity } from '@/components/analysis/community';
import { loadUpdates } from '@/lib/research';
import { seasonParams } from '@/lib/view';

export const metadata: Metadata = { title: '攻略动态' };
export const dynamicParams = false;
export const generateStaticParams = seasonParams;

const TYPE_LABEL: Record<string, string> = { archetype: '流派', timeline: '运营', operator_value: '干员', strategy_opinion: '策略', bond_opinion: '盟约', mechanic: '机制', ban: 'ban 位', economy: '经济' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const f = loadUpdates(season);
  if (!f) return (<div><PageHead kicker="GUIDES" title="攻略动态" /><Missing reason="该赛季没有定期检索" /></div>);
  const known = new Map((loadCommunity(season)?.items ?? []).map((it) => [it.id, it.name]));
  const last = f._meta.runs?.[f._meta.runs.length - 1];
  return (
    <div>
      <PageHead
        kicker="GUIDES · 攻略动态"
        title="攻略动态"
        sub={<GuideZoneNote kinds={['exp']}>玩家经验。定期检索森空岛与 B 站的新帖，自动抽取结论并逐字核对引文。<b className="text-warn">未经人工复查，尚未并入成套攻略</b>{f._meta.lastRun && <> · 最近检索 <span className="num">{f._meta.lastRun.slice(0, 16).replace('T', ' ')}</span></>}</GuideZoneNote>}
      />
      <div className="mb-4 border-l-2 border-warn/60 bg-panel px-3 py-2 text-xs text-muted">
        每条先列原帖正文的原句，其下的小字是模型的概括，可能有理解偏差，以原句和原帖为准。引文对不上、或概括里出现引文没有的数字的结论已丢弃{last ? `（最近一次：抽取 ${last.claims} 条，丢弃 ${last.rejectedClaims} 条）` : ''}。视频读标题、简介和语音的 AI 转写：来源标「视频语音 AI 转写」的，原句是转写稿里的句子，可能有同音错字或断句不准，以视频为准；视频画面不读。森空岛攻略图片：图中头像由程序与游戏立绘比对认出（认不出的标“未识别头像”），文字由 AI 转录后逐行与 OCR 核对，没通过的不用。
      </div>
      {f.posts.length === 0 ? <Missing reason="暂无新帖" /> : (
        <Section title={`新帖（${f.posts.length}）`} note="按发帖日期从新到旧">
          <div className="space-y-3">
            {f.posts.map((p) => (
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
                        : c.archetype ? <span className="tg mr-1" title="原帖里的打法名，未对应到已收录的流派">{c.archetype}</span> : null}
                      <div className="mt-1 border-l-2 border-line2 pl-2 text-ink">{c.quotes.slice(0, 2).map((q, k) => <p key={k} className="break-words">“{q.quote}”</p>)}</div>
                      <p className="mt-0.5 pl-2 text-xs text-muted"><span className="text-dim">模型概括：</span>{c.statement}{c.quotes.length > 2 && <span className="text-dim"> · 另有 {c.quotes.length - 2} 条引文见原帖</span>}</p>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
