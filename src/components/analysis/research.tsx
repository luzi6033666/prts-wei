/**
 * Rendering for the community research layer (grade D): 大盟约适合叠层 and 道中运营.
 * Grade discipline (same contract as src/engine/banPlan.ts):
 *  - community statements are always marked D and always shown with their verbatim quotes and source links;
 *  - the mechanics block (CoreStacksMechanics) uses only data relations (shared members, parsed trait targets),
 *    never engine scores or grades, and lives in the data tab, apart from the D blocks;
 *  - anything the corpus does not say is shown as 未知, never filled in.
 */
import { Thumb } from '@/components/Thumb';
import ClampQuote from '@/components/ClampQuote';
import { loadDerived } from '@/lib/derived';
import { href } from '@/lib/format';
import { Missing, Prov } from '@/components/ui';
import { UpdateImpactLine } from '@/components/UpdateImpact';
import { VersionChip } from '@/components/VersionChip';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { names, OpLink, BondLink } from './common';
import { loadCoreBondStacks, orderedPairs, type Cite, type RunOpRef, type Sources, type StackPair, type AegirPositioning } from '@/lib/research';

/** Image transcripts keep table line breaks as "<br>"; show them as a break mark instead of markup text. */
const showQuote = (q: string) => q.replace(/<br\s*\/?>/g, ' ⏎ ');

export function SrcLink({ postId, sources }: { postId: string; sources: Sources }) {
  const s = sources[postId];
  const label = s ? s.platform + (s.author ? ' · ' + s.author : '') : postId;
  return s?.url
    ? <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="lnk" title={(s.title ?? '') + (s.date ? ' · ' + s.date : '')}>{label}</a>
    : <span>{label}</span>;
}

/** Verbatim quotes with their sources. `fold` = how many to show before folding the rest. */
export function Quotes({ cites, sources, fold = 99 }: { cites: Cite[]; sources: Sources; fold?: number }) {
  if (!cites.length) return null;
  const row = (c: Cite, i: number) => <li key={i} className="break-words"><ClampQuote text={showQuote(c.quote)}> —<SrcLink postId={c.postId} sources={sources} /></ClampQuote></li>;
  return (
    <div className="ref-note text-dim">
      <ul className="space-y-0.5">{cites.slice(0, fold).map(row)}</ul>
      {cites.length > fold && (
        <details className="mt-0.5"><summary className="cursor-pointer text-muted">其余 {cites.length - fold} 条原文引用</summary><ul className="mt-0.5 space-y-0.5">{cites.slice(fold).map(row)}</ul></details>
      )}
    </div>
  );
}

/** Folded quotes for dense tables: the summary line says how many, the body shows them all. */
export function QuotesFold({ cites, sources }: { cites: Cite[]; sources: Sources }) {
  if (!cites.length) return <span className="text-[11px] text-dim">无引文</span>;
  return (
    <details className="ref-note text-dim">
      <summary className="cursor-pointer text-muted">原文引用 {cites.length} 条</summary>
      <ul className="mt-0.5 space-y-0.5">{cites.map((c, i) => <li key={i} className="break-words"><ClampQuote text={showQuote(c.quote)}> —<SrcLink postId={c.postId} sources={sources} /></ClampQuote></li>)}</ul>
    </details>
  );
}

export const LEVEL_LABEL: Record<StackPair['evidenceLevel'], string> = { strong: '明确推荐', weak: '仅提及' };
export const LEVEL_TITLE: Record<StackPair['evidenceLevel'], string> = {
  strong: '原帖明确说要这样搭',
  weak: '原帖只是同时提到两者，没说要这样搭',
};

function PairRow({ season, p, sources }: { season: string; p: StackPair; sources: Sources }) {
  return (
    <div className="border border-line bg-panel p-2" data-stack-pair={p.additionalBondId} data-level={p.evidenceLevel}>
      <div className="flex flex-wrap items-center gap-2">
        <BondLink season={season} id={p.additionalBondId} />
        <span className={'tg ' + (p.evidenceLevel === 'strong' ? 'a' : '')} title={LEVEL_TITLE[p.evidenceLevel]}>{LEVEL_LABEL[p.evidenceLevel]}</span>
        <span className="num text-[11px] text-dim" title="同时提到这两个盟约的帖子数，不一定都在推荐">同帖提及 {p.postCount}</span>
        <VersionChip era={eraOfItem(season, p.quotes)} label={updateLabel(season)} />
      </div>
      <div className="mt-1"><Quotes cites={p.quotes} sources={sources} fold={2} /></div>
    </div>
  );
}

/** D layer: which additional bonds the community stacks with this core bond. Renders nothing for non-core bonds. */
export function CoreStacksCommunity({ season, id }: { season: string; id: string }) {
  const f = loadCoreBondStacks(season);
  const b = f?.bonds[id];
  if (!f || !b) return null;
  const pairs = orderedPairs(b.pairs);
  const strong = pairs.filter((p) => p.evidenceLevel === 'strong');
  const weak = pairs.filter((p) => p.evidenceLevel !== 'strong');
  return (
    <div id="core-stacks" className="mt-5 scroll-mt-20">
      <h3 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
        大盟约适合叠什么小盟约（社区共识）<Prov k="exp" />
        <span className="text-[11px] font-normal text-muted">每条都附原帖逐字引文，和下方的引擎评分互不影响</span>
      </h3>
      <UpdateImpactLine season={season} x={[id, strong.map((p) => p.additionalBondId)]} era={eraOfItem(season, b)} />
      {strong.length > 0
        ? <div className="grid gap-2 md:grid-cols-2">{strong.map((p) => <PairRow key={p.additionalBondId} season={season} p={p} sources={f.sources} />)}</div>
        : <Missing reason="语料中没有明确推荐的小盟约搭配" />}
      {weak.length > 0 && (
        <details className="mt-2 border-l-2 border-line2 pl-2 text-xs">
          <summary className="cursor-pointer text-muted">只是被一起提到的小盟约（{weak.length}）</summary>
          <div className="mt-2 grid gap-2 md:grid-cols-2">{weak.map((p) => <PairRow key={p.additionalBondId} season={season} p={p} sources={f.sources} />)}</div>
        </details>
      )}
      <p className="mt-2 text-[11px] text-dim">没列出的小盟约是帖子里没提到，不代表不能搭。全部大盟约的对照见 <a className="lnk" href={`/${season}/guides/core-stacks/`}>大盟约 × 小盟约总览 →</a></p>
    </div>
  );
}

/**
 * B/C layer for the data tab: per additional bond, the operators that tie it to this core bond.
 * Only data relations are shown — shared membership (解包 bondIds, B) and trait targets parsed from the
 * unpacked trait text (C). No score, no grade, no "recommended" wording.
 */
export function CoreStacksMechanics({ season, id }: { season: string; id: string }) {
  const der = loadDerived(season);
  const { bond } = names(season);
  if (!der || bond.get(id)?.kind !== 'core') return null;
  const rows = der.pairs
    .filter((p) => (p.a === id && bond.get(p.b)?.kind === 'additional') || (p.b === id && bond.get(p.a)?.kind === 'additional'))
    .map((p) => {
      const other = p.a === id ? p.b : p.a;
      const toOther = p.a === id ? 'a->b' : 'b->a';
      return {
        other, shared: p.sharedOpIds,
        // members of this core bond whose trait adds layers to the additional bond, and the reverse
        feedOther: p.crossStackers.filter((c) => c.direction === toOther).map((c) => c.opId),
        feedCore: p.crossStackers.filter((c) => c.direction !== toOther && c.direction !== 'both').map((c) => c.opId),
        both: p.crossStackers.filter((c) => c.direction === 'both' && !p.sharedOpIds.includes(c.opId)).map((c) => c.opId),
      };
    })
    .filter((x) => x.shared.length || x.feedOther.length || x.feedCore.length || x.both.length)
    .sort((x, y) => (y.shared.length - x.shared.length) || ((y.feedOther.length + y.feedCore.length + y.both.length) - (x.feedOther.length + x.feedCore.length + x.both.length)) || x.other.localeCompare(y.other));
  if (!rows.length) return <Missing reason="没有与任何附加盟约共享干员或互相叠层" />;
  const ops = (ids: string[]) => <span className="inline-flex flex-wrap gap-1">{ids.map((x) => <OpLink key={x} season={season} id={x} />)}</span>;
  const name = bond.get(id)?.name;
  return (
    <div>
      <div className="grid gap-2 md:grid-cols-2">
        {rows.map((x) => (
          <div key={x.other} className="border border-line bg-panel p-2 text-xs" data-mech-pair={x.other}>
            <div className="mb-1"><BondLink season={season} id={x.other} /></div>
            {x.shared.length > 0 && <div className="mt-1 flex flex-wrap items-center gap-1"><span className="text-muted">同时属于两边：</span>{ops(x.shared)}</div>}
            {x.feedOther.length > 0 && <div className="mt-1 flex flex-wrap items-center gap-1"><Prov k="single" title="单一来源：由解包特质文本解析，未与 PRTS 交叉核对。" /><span className="text-muted">【{name}】成员，特质给它叠层：</span>{ops(x.feedOther)}</div>}
            {x.feedCore.length > 0 && <div className="mt-1 flex flex-wrap items-center gap-1"><Prov k="single" title="单一来源：由解包特质文本解析，未与 PRTS 交叉核对。" /><span className="text-muted">它的成员，特质给【{name}】叠层：</span>{ops(x.feedCore)}</div>}
            {x.both.length > 0 && <div className="mt-1 flex flex-wrap items-center gap-1"><Prov k="single" title="单一来源：由解包特质文本解析，未与 PRTS 交叉核对。" /><span className="text-muted">特质同时给两边叠层：</span>{ops(x.both)}</div>}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">玩家怎么搭、引擎怎么评分，见 <a href="#core-stacks" className="lnk">「玩法」中的社区共识与引擎评分</a>。</p>
    </div>
  );
}

/** Operator names from a run guide, linked when the build resolved them; never guessed. */
export function RunOps({ season, list, refs }: { season: string; list: string[]; refs: Record<string, RunOpRef> }) {
  if (!list.length) return <Missing reason="原文未列出干员" />;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {list.map((n, i) => {
        const r = refs[n];
        if (r?.id) return <OpLink key={i} season={season} id={r.id} />;
        if (r?.diy) return <a key={i} className="chip" href={`/${season}/diy/`} title="自选干员：玩家自带的 5/6 星干员">{n}<small>自选</small></a>;
        if (r?.kind && r.entityId?.startsWith('strat.')) return <a key={i} className="chip pl-0" href={href.strat(season, r.entityId)}><Thumb season={season} kind="strat" id={r.entityId} />{n}<small>{r.kind === 'strategy' ? '策略' : '策略单位'}</small></a>;
        return <span key={i} className="chip" title="未能对应到本赛季干员（可能是昵称或识别错误），保留原文写法">{n}<small>未确认</small></span>;
      })}
    </span>
  );
}

/** 阿戈尔 positioning: the game rule (B/PRTS text) first, then community rules (D) with quotes. No coordinates are drawn. */
export function AegirRules({ season, ap, sources, ruleText }: { season: string; ap: AegirPositioning; sources: Sources; ruleText: string | null }) {
  const special = Object.entries(ap.specialPosts);
  return (
    <div id="aegir" className="scroll-mt-20">
      {ruleText && (
        <div className="mb-3 border-l-2 border-conf-b bg-panel px-3 py-2 text-xs">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-muted"><Prov k="text" title="游戏原文：PRTS 盟约效果原文，数值对应解包参数。" />游戏规则（<BondLink season={season} id="bond.egirShip" /> 盟约效果）</div>
          <p className="whitespace-pre-line text-ink">{ruleText}</p>
        </div>
      )}
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted"><Prov k="exp" />社区站位规则（{ap.rules.length} 条，逐字引文）</div>
      <ol className="space-y-2">
        {ap.rules.map((r, i) => (
          <li key={i} className="border border-line bg-panel p-2 text-sm" data-aegir-rule>
            <p className="text-ink"><span className="num mr-1 text-accent">{i + 1}</span>{r.text}</p>
            <div className="mt-1"><QuotesFold cites={r.cites} sources={sources} /></div>
          </li>
        ))}
      </ol>
      <p className="mt-3 border-l-2 border-warn/60 pl-2 text-xs text-muted">
        <b className="text-ink">不绘制阿戈尔的逐格站位图。</b>原帖只有文字规则和图片，没有具体坐标与朝向，吞噬先后还取决于地形，这里不画坐标图。各地图格子和地形见 <a className="lnk" href={`/${season}/maps/`}>战场地图</a>带图的站位见下列原帖。
      </p>
      {special.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs">
          {special.map(([pid, sp]) => <li key={pid}>{sources[pid]?.url ? <a className="lnk" href={sources[pid]!.url!} target="_blank" rel="noopener noreferrer nofollow">{sp.title}</a> : sp.title}<span className="ml-2 text-dim">{sources[pid]?.platform}{sources[pid]?.author ? ' · ' + sources[pid]!.author : ''}</span></li>)}
        </ul>
      )}
    </div>
  );
}
