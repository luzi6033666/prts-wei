/**
 * Playbook compiled from community one-image guides & posts (data/curated/<season>/guides.json, grade D).
 * Layout: attribution line → the playbook itself → example videos (by play count) → credits with quoted sentences.
 * Credits are not collapsed so that [n] anchors work in every browser and the quotes are readable without hover.
 */
import ClampQuote from '@/components/ClampQuote';
import { Thumb } from '@/components/Thumb';
import { loadCurated } from '@/lib/data';
import { href } from '@/lib/format';
import { OpLink } from './common';
import { TechText } from '@/components/ui';

/** internal review ids that prefix some correction notes ("phase8-guides-1#建议-3: ", "G3：") */
const REVIEW_ID = /^\s*(?:phase\d+[\w-]*#[^:：]+|[A-Z]\d+(?:-\d+[a-z]?)?)\s*[:：]\s*/;

interface Cite { postId: string; quote: string }
interface GameRef { entityId: string; field: string; quote: string }
interface Issue { check: string; note?: string; short?: { bond: string; claimed: number; counted: number }[] }
interface Base { cites: Cite[]; oldSeasonNames?: string[]; unresolvedNames?: string[]; corrected?: boolean; gameRefs?: GameRef[]; issues?: Issue[] }
/** kind: strategy = 策略名/发起人被写成干员；strategy-unit = 策略赠送的特殊单位（entityId 为 strat.*） */
interface OpRef { name: string; id: string | null; diy?: boolean; entityId?: string | null; original?: string; kind?: 'strategy' | 'strategy-unit'; note?: string; unresolved?: boolean; offRoster?: boolean }
interface Correction { section: string; op: string; reason: string; evidence: string[] }
export interface Guide {
  id: string; archetypeId: string; name: string; summary: string | null; applicable: string | null;
  core_idea: (Base & { text: string })[];
  lineups: (Base & { stage: string; operators: OpRef[]; note: string | null; strategies?: OpRef[] })[];
  timeline: (Base & { when: string; do: string })[];
  key_operators: (Base & { name: string; role: string; op: OpRef; substitutes: OpRef[] })[];
  equipment: (Base & { text: string })[];
  placement: (Base & { text: string })[];
  variants: (Base & { name: string; difference: string })[];
  cautions: (Base & { text: string })[];
  videos: { bvid: string; title: string; author: string; date: string; play: number | null; url: string; variant?: string; branch?: string; cited?: boolean }[];
  credits: { postId: string; author: string | null; title: string | null; date: string; url: string; platform: string; kind: string }[];
  /** partial = clue-level write-up (too few sources or empty stages); absent on older files */
  completeness?: 'full' | 'partial';
  completenessReasons?: string[];
  /** manual corrections applied after generation (review findings) */
  corrections?: Correction[];
}

export const isPartial = (g: Pick<Guide, 'completeness'> | null | undefined) => g?.completeness === 'partial';
export const PartialTag = () => <span className="tg y" title="来源或章节不足，达不到成套攻略的标准，只能当作打法线索参考">线索 / 不完整</span>;

const SECTIONS = ['core_idea', 'lineups', 'timeline', 'key_operators', 'equipment', 'placement', 'variants', 'cautions'] as const;

export function loadGuide(season: string, archetypeId: string): Guide | null {
  const f = loadCurated<{ items: Guide[] } | null>(season, 'guides.json', null);
  return f?.items.find((g) => g.archetypeId === archetypeId) ?? null;
}

export function GuideArticle({ season, g }: { season: string; g: Guide }) {
  const num = new Map(g.credits.map((c, i) => [c.postId, i + 1]));
  const quotes = new Map<string, string[]>();
  for (const s of SECTIONS) for (const x of g[s] as Base[]) for (const c of x.cites) {
    const q = quotes.get(c.postId) ?? [];
    if (!q.includes(c.quote)) quotes.set(c.postId, [...q, c.quote]);
  }
  // Inline refs stay compact: only the [n] citation anchors. All other per-item annotations used to be
  // up to six 10px inline spans per list item ("badge soup"); they now live in one collapsed block per
  // section (see SectionNotes), readable at 11-12px instead of crammed into the sentence.
  const Refs = ({ x }: { x: Base }) => (
    <span className="ml-1 whitespace-nowrap">
      {[...new Set(x.cites.map((c) => c.postId))].map((p) => (
        <a key={p} href={'#cr-' + num.get(p)} className="num align-super text-[11px] text-accent" title={x.cites.filter((c) => c.postId === p).map((c) => '原文：“' + c.quote + '”').join(' ') + '（引句也列在文末出处中）'}>[{num.get(p)}]</a>
      ))}
    </span>
  );
  const noteLines = (x: Base): React.ReactNode[] => {
    const out: React.ReactNode[] = [];
    if (x.oldSeasonNames?.length) out.push('含非本赛季干员（可能是旧赛季遗留或识别错误）：' + x.oldSeasonNames.join('、'));
    if (x.unresolvedNames?.length) out.push('原文昵称未确认对应干员：' + x.unresolvedNames.join('、'));
    if (x.corrected) out.push(<a href="#corrections" className="lnk">复查后更正过，见文末更正记录</a>);
    for (const s of x.issues ?? []) out.push('注意：' + (s.note ?? s.check) + (s.short?.length ? '（' + s.short.map((b) => b.bond + ' 写 ' + b.claimed + ' 人，列出的只有 ' + b.counted + ' 人').join('；') + '）' : ''));
    for (const r of x.gameRefs ?? []) out.push('游戏数据原文：“' + r.quote + '”');
    return out;
  };
  const SectionNotes = ({ label, items }: { label: string; items: Base[] }) => {
    const annotated: { i: number; lines: React.ReactNode[] }[] = [];
    items.forEach((x, i) => { const n = noteLines(x); if (n.length) annotated.push({ i, lines: n }); });
    if (!annotated.length) return null;
    const total = annotated.reduce((a, b) => a + b.lines.length, 0);
    return (
      <details className="ref-note mt-2 border-l-2 border-line2 pl-2 text-dim">
        <summary className="cursor-pointer text-muted">注记与出处（{label} · {total} 条，点击展开）</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {annotated.map(({ i, lines }) => <li key={i}>第 {i + 1} 条：{lines.map((ln, k) => <span key={k}>{k > 0 ? '；' : ''}{ln}</span>)}</li>)}
        </ul>
      </details>
    );
  };
  const Op = ({ o }: { o: OpRef }) => (o.id ? (o.original ? <span title={'原文写作“' + o.original + '”（昵称或图片识别/笔误，已对应到正式名）'}><OpLink season={season} id={o.id} /></span> : <OpLink season={season} id={o.id} />)
    : o.diy ? <a className="chip" href={`/${season}/diy/`} title="自选干员：玩家自带的 5/6 星干员，见自选干员页">{o.name}<small>自选</small></a>
      : (o.kind === 'strategy' || o.kind === 'strategy-unit') && o.entityId?.startsWith('strat.') ? <a className="chip pl-0" href={href.strat(season, o.entityId)} title={o.note}><Thumb season={season} kind="strat" id={o.entityId} />{o.name}<small>{o.kind === 'strategy' ? '策略' : '策略单位'}</small></a>
      : <span className="chip" title={o.note ?? '未能对应到本赛季干员（可能是昵称或识别错误）'}>{o.name}<small>{o.unresolved ? '未确认' : o.offRoster ? '非本赛季' : '？'}</small></span>);
  const OpNote = ({ o }: { o: OpRef }) => (o.note && !o.id ? <span className="text-[11px] text-dim">（{o.note}）</span> : null);
  const H = ({ children }: { children: React.ReactNode }) => <h3 className="mb-1 mt-5 font-medium text-accent">{children}</h3>;
  const plays = (n: number | null) => (n == null ? '' : n >= 10000 ? (n / 10000).toFixed(1) + ' 万' : String(n));
  return (
    <article className="border border-line bg-panel p-4 text-[13px] leading-relaxed">
      <p className="mb-2 flex flex-wrap items-center gap-2 border-b border-line pb-2 text-[11px] text-muted">
        {isPartial(g) && <PartialTag />}
        <span>整理改写，版权归原作者，<a className="lnk" href="#credits">出处见文末</a></span>
        {(g.corrections?.length ?? 0) > 0 && <a className="lnk" href="#corrections">已人工更正 {g.corrections!.length} 处</a>}
      </p>
      {isPartial(g) && <p className="mb-2 text-xs text-warn">本条达不到成套攻略的标准{g.completenessReasons?.length ? '（' + g.completenessReasons.join('、') + '）' : '（来源或章节不足）'}，只能当作打法线索参考。</p>}
      {g.summary && <p className="text-sm text-ink">{g.summary}</p>}
      {g.applicable && <p className="mt-1 text-xs text-muted">适用：{g.applicable}</p>}

      {g.core_idea.length > 0 && <><H>核心思路</H><ul className="list-disc space-y-1 pl-5">{g.core_idea.map((x, i) => <li key={i}><TechText text={x.text} /><Refs x={x} /></li>)}</ul><SectionNotes label="核心思路" items={g.core_idea} /></>}

      {g.lineups.length > 0 && (
        <><H>阶段阵容</H>
          <div className="space-y-2">{g.lineups.map((l, i) => (
            <div key={i} className="grid gap-1 border-l-2 border-line2 pl-3 sm:grid-cols-[7rem_1fr]">
              <div className="text-xs text-accent2">{l.stage}</div>
              <div>{(l.strategies?.length ?? 0) > 0 && <div className="mb-1 flex flex-wrap items-center gap-1 text-xs"><span className="text-muted">策略：</span>{l.strategies!.map((o, j) => <span key={j}><Op o={o} /><OpNote o={o} /></span>)}</div>}
                <div className="flex flex-wrap gap-1">{l.operators.map((o, j) => <Op key={j} o={o} />)}</div>
                {l.operators.some((o) => !o.id && o.note) && <p className="mt-0.5 text-[11px] text-dim">{[...new Map(l.operators.filter((o) => !o.id && o.note).map((o) => [o.name, o.name + '：' + o.note])).values()].join('；')}</p>}{l.note && <p className="mt-1 text-xs text-muted"><TechText text={l.note} /><Refs x={l} /></p>}</div>
            </div>
          ))}</div>
          <SectionNotes label="阶段阵容" items={g.lineups} />
        </>
      )}

      {g.timeline.length > 0 && (
        <><H>运营时间线</H>
          <div className="overflow-x-auto"><table className="tbl tbl-stack sm:min-w-[520px]"><tbody>{g.timeline.map((t, i) => (
            <tr key={i}><td className="text-accent2 sm:w-36 sm:whitespace-nowrap">{t.when}</td><td>{t.do}<Refs x={t} /></td></tr>
          ))}</tbody></table></div>
          <SectionNotes label="运营时间线" items={g.timeline} />
        </>
      )}

      {g.key_operators.length > 0 && (
        <><H>关键干员与替代</H>
          <ul className="space-y-1">{g.key_operators.map((k, i) => (
            <li key={i} className="flex flex-wrap items-center gap-1"><Op o={k.op} /><OpNote o={k.op} /><span><TechText text={k.role} /></span>
              {k.substitutes.length > 0 && <span className="text-xs text-muted">替代：</span>}{k.substitutes.map((o, j) => <Op key={j} o={o} />)}<Refs x={k} /></li>
          ))}</ul>
          <SectionNotes label="关键干员与替代" items={g.key_operators} />
        </>
      )}

      {g.equipment.length > 0 && <><H>装备</H><ul className="list-disc space-y-1 pl-5">{g.equipment.map((x, i) => <li key={i}><TechText text={x.text} /><Refs x={x} /></li>)}</ul><SectionNotes label="装备" items={g.equipment} /></>}
      {g.placement.length > 0 && <><H>站位</H><ul className="list-disc space-y-1 pl-5">{g.placement.map((x, i) => <li key={i}><TechText text={x.text} /><Refs x={x} /></li>)}</ul><SectionNotes label="站位" items={g.placement} /></>}
      {g.variants.length > 0 && <><H>变种</H><ul className="list-disc space-y-1 pl-5">{g.variants.map((x, i) => <li key={i}><b>{x.name}</b>：{x.difference}<Refs x={x} /></li>)}</ul><SectionNotes label="变种" items={g.variants} /></>}
      {g.cautions.length > 0 && <><H>注意事项与分歧</H><ul className="list-disc space-y-1 pl-5 text-muted">{g.cautions.map((x, i) => <li key={i}><TechText text={x.text} /><Refs x={x} /></li>)}</ul><SectionNotes label="注意事项与分歧" items={g.cautions} /></>}

      {g.videos.length > 0 && (
        <><H>视频示例（按播放量）</H>
          <ul className="space-y-1 text-xs">{g.videos.map((v) => (
            <li key={v.bvid}>{v.branch && <span className="tg y mr-1" title={v.branch}>分支</span>}{v.variant && <span className="tg mr-1" title="该视频演示的是本打法的变种，不是主线">变种：{v.variant}</span>}{v.cited && <span className="tg a mr-1" title="正文引用过该视频的简介或置顶评论">正文引用</span>}<a className="lnk" href={v.url} target="_blank" rel="noopener noreferrer nofollow">{v.title}</a> <span className="text-dim">· {v.author} · {v.date} · 播放 {plays(v.play)}</span></li>
          ))}</ul>
          <p className="mt-1 text-[11px] text-dim">视频为原作者在 B 站发布的内容，这里仅提供链接。</p>
        </>
      )}

      <section id="credits" className="mt-5 border-t border-line pt-3 text-[11px] text-muted">
        <h3 className="font-medium text-ink">出处与整理说明（{g.credits.length} 篇原作）</h3>
        <p className="mt-1">本文由卫戍协议研究所依据下列作者公开发布的内容（以“一图流”攻略图片为主，图片文字经 AI 转录）理解后<b className="text-ink">整理改写</b>成套打法，不是原文转载。</p>
        <p className="mt-1">正文 [n] 指向对应原作，引句已核对。整理改写可能有偏差，玩法没实测过，属于玩家经验。</p>
        <p className="mt-1">攻略版权归原作者所有。不希望被收录的，请在 <a className="lnk" href="https://github.com/luzi6033666/prts-wei/issues/new/choose" target="_blank" rel="noopener noreferrer">GitHub 提 issue</a>，会尽快删除。</p>
        <ol className="mt-2 space-y-1.5">{g.credits.map((c, i) => (
          <li key={c.postId} id={'cr-' + (i + 1)} className="scroll-mt-16 target:bg-line/40">[{i + 1}] {c.author ?? '佚名'} · <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk">{c.platform}《{c.title || '无标题'}》</a> · {c.date} · {c.kind}
            {(quotes.get(c.postId)?.length ?? 0) > 0 && <ul className="mt-0.5 space-y-0.5 pl-5 text-dim">{quotes.get(c.postId)!.map((q, j) => <li key={j}><ClampQuote text={q} /></li>)}</ul>}
          </li>
        ))}</ol>
        {(g.corrections?.length ?? 0) > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer font-medium text-ink hover:text-accent">更正记录（{g.corrections!.length} 处）</summary>
            <div id="corrections" className="scroll-mt-16">
              <p className="mt-1">复查时发现的理解错误，已对照原文和游戏数据改过来。正文里改过的条目，注记中标了“复查后更正过”。</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5">{g.corrections!.map((c, i) => <li key={i}><TechText text={c.reason.replace(REVIEW_ID, '')} /><span className="text-dim">（依据：{c.evidence.join('、')}）</span></li>)}</ol>
            </div>
          </details>
        )}
      </section>
    </article>
  );
}