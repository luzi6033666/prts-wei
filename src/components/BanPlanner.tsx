'use client';
import { readRun } from '@/lib/run';
import { useEffect, useMemo, useState } from 'react';
import { href, BAND_TYPE_LABEL } from '@/lib/format';
import { Prov } from './ui';
import { BondChip } from './BondChip';
import { Skeleton } from './feedback';
import { useReorder } from '@/lib/motion';
import { ImpactLine, VersionChip } from './VersionChip';
import { rankStrategies, type BanPlanData, type RankedStrategy, type BondEvidence, type ScanCard } from '@/engine/banPlan';

/** Evidence kinds (from unpacked fields), said the way a player would read them. */
const EVIDENCE_KIND_LABEL: Record<string, string> = {
  declared: '策略数据直接关联这个盟约', component: '策略效果作用于这个盟约', replacement: '策略替换这个盟约的阶段效果', text: '只是策略效果文本里提到（推测）',
};

/** ranked strategies shown before “显示全部” */
const FOLD = 8;

function Unknown() {
  return <span className="text-xs text-dim">未知</span>;
}

/** The bonds a strategy is tied to: one chip per bond. Solid = game data; dashed = only named in the effect text
 *  (推测). Hover shows how each tie was found. */
function EvidenceList({ ev, bondName, season, kindOf }: { ev: BondEvidence[]; bondName: Map<string, string>; season: string; kindOf: (id: string) => string }) {
  if (!ev.length) return null;
  const by = new Map<string, BondEvidence[]>();
  for (const e of ev) by.set(e.bondId, [...(by.get(e.bondId) ?? []), e]);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-dim">关联</span>
      {[...by].map(([id, es]) => {
        const data = es.some((e) => e.grade === 'B');
        return (
          <span key={id} data-evidence={id} className="inline-flex">
            <BondChip season={season} id={id} name={bondName.get(id) ?? id} kind={kindOf(id)} small extra={data ? undefined : '推测'}
              title={[...new Set(es.map((e) => EVIDENCE_KIND_LABEL[e.kind] ?? e.kind))].join('；')} />
          </span>
        );
      })}
    </div>
  );
}

type Impact = NonNullable<BanPlanData['impact']>;
/** an archetype's own page under the community list */
const archetypeUrl = (communityUrl: string, guideId: string) => communityUrl + encodeURIComponent(guideId.replace(/^community\./, '')) + '/';

/** 速览卡: PURE extraction from a community playbook. Empty field -> 未知, never invented. */
function ScanCardView({ card, communityUrl, runUrl, impact }: { card: ScanCard; communityUrl: string; runUrl?: string; impact?: Impact }) {
  const note = impact?.guides[card.guideId];
  return (
    <details data-scan-card className="mt-2 rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-xs">
      <summary className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
        <span>社区流派速览：<b className="font-medium text-ink">{card.guideName}</b></span>
        <Prov k="exp" title="摘自社区攻略，没实测过；没写的标未知" />
        {note && <VersionChip era={note.era} label={impact!.label} />}
      </summary>
      {note && <ImpactLine label={impact!.label} names={note.impact} max={6} />}
      <div className="mb-2 mt-2 flex flex-wrap gap-x-3">
        <a href={archetypeUrl(communityUrl, card.guideId)} className="lnk text-xs">社区流派 →</a>
        {runUrl && <a href={runUrl} className="lnk text-xs" data-run-link>道中运营 →</a>}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="min-w-0">
          <div className="text-xs text-dim">重点抓位</div>
          {card.grabs.length
            ? <ul className="mt-0.5 space-y-0.5">{card.grabs.map((g, i) => <li key={i} className="break-words">{g.name}<span className="text-dim"> · {g.role}</span></li>)}</ul>
            : <Unknown />}
        </div>
        <div className="min-w-0">
          <div className="text-xs text-dim">多少回合升什么本</div>
          {card.tempo.length
            ? <ul className="mt-0.5 space-y-0.5">{card.tempo.map((t, i) => <li key={i} className="break-words"><span className="num text-muted">{t.when}</span> {t.do}</li>)}</ul>
            : <Unknown />}
        </div>
        <div className="min-w-0">
          <div className="text-xs text-dim">靠谁核心叠层</div>
          {card.stackers.length
            ? <ul className="mt-0.5 space-y-0.5">{card.stackers.map((s, i) => <li key={i} className="break-words">{s.name}<span className="text-dim"> · {s.role}</span></li>)}</ul>
            : <Unknown />}
        </div>
      </div>
    </details>
  );
}

/** One ranked strategy (and, when rank=null, one of the 通用 score=0 strategies). */
function StrategyCard({ r, rank, tied = false, season, bondName, kindOf, scan, communityUrl, runIds, img, impact }: {
  img?: string;
  impact?: Impact;
  r: RankedStrategy;
  rank: number | null;
  tied?: boolean;
  season: string;
  bondName: Map<string, string>;
  kindOf: (id: string) => string;
  scan: ScanCard[];
  communityUrl: string;
  runIds: Set<string>;
}) {
  const s = r.s;
  const missingIds = [...new Set(r.missing.map((e) => e.bondId))];
  return (
    <li className="frame" data-k={r.s.strategyId}>
      <div className="p-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {rank !== null
            ? <span className="num text-[15px] font-semibold text-accent" data-rank={rank} title={tied ? '和其他指令同分并列' : undefined}>{tied && <small className="mr-0.5 text-[11px] font-normal text-dim">并列</small>}#{rank}</span>
            : <span className="tg">通用</span>}
          <a href={href.strat(season, s.strategyId)} className="inline-flex items-center gap-1.5 text-[15px] font-medium text-ink hover:text-accent">{/* eslint-disable-next-line @next/next/no-img-element */}{img && <img src={img} alt="" width={24} height={24} loading="lazy" className="th h-6 w-6" />}{s.name}</a>
          <span className="text-xs text-dim">{s.initiator ?? '发起人未知'} · {s.bandType ? (BAND_TYPE_LABEL[s.bandType] ?? s.bandType) : '类型未知'}</span>
          <span className="num ml-auto text-xs text-dim">评分 <b className="text-sm text-ink">{r.score}</b></span>
        </div>
        <EvidenceList ev={r.matched} bondName={bondName} season={season} kindOf={kindOf} />
        {missingIds.length > 0 && (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-warn">想要但这局不能用：{missingIds.map((id) => <BondChip key={id} season={season} id={id} name={bondName.get(id) ?? id} kind={kindOf(id)} small off />)}</p>
        )}
        {scan.length > 0 && (
          <div className="mt-2 space-y-2">
            {scan.map((c, i) => <ScanCardView key={i} card={c} communityUrl={communityUrl} impact={impact} runUrl={runIds.has(c.guideId) ? '/' + season + '/guides/run/' + encodeURIComponent(c.guideId.replace(/^community\./, '')) + '/' : undefined} />)}
          </div>
        )}
      </div>
    </li>
  );
}

function BondGroup({ title, bonds, checked, onToggle, season }: {
  season: string;
  title: string;
  bonds: BanPlanData['bonds'];
  checked: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="frame">
      <div className="p-3">
        <div className="mb-2 text-xs font-medium text-muted">{title} <span className="num text-dim">{bonds.length}</span></div>
        {bonds.length ? (
          <div className="flex flex-wrap gap-1.5">
            {bonds.map((b) => (
              <label key={b.id} className="inline-flex min-w-0 cursor-pointer select-none items-center gap-1.5 rounded-[var(--r-md)] border border-line2 py-1 pl-2 pr-1 text-[13px] transition-colors hover:border-field has-[:checked]:border-accent/60 has-[:checked]:bg-accent/8 [&:not(:has(:checked))_.bchip]:opacity-45 [&:not(:has(:checked))_.bchip]:line-through">
                <input
                  type="checkbox"
                  data-bond-id={b.id}
                  checked={checked.has(b.id)}
                  onChange={() => onToggle(b.id)}
                  className="shrink-0"
                />
                <BondChip season={season} id={b.id} name={b.name} kind={b.kind} link={false} />
              </label>
            ))}
          </div>
        ) : <Unknown />}
      </div>
    </div>
  );
}

export default function BanPlanner({ season }: { season: string }) {
  const [plan, setPlan] = useState<BanPlanData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(() => new Set<string>());
  const [mode, setMode] = useState('');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/ban-data/' + season + '/strategy-affinity.json')
      .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json() as Promise<BanPlanData>; })
      .then((j) => {
        if (!alive) return;
        setPlan(j);
        // default: 全选 = 本局所有盟约均可用. Coming from the 开局 flow, ?mode=…&ban=… carries its briefing over; without
        // them the current run's applies (本局, lib/run.ts). Ticking here is a what-if and does not change the run.
        const here = new URLSearchParams(window.location.search);
        const sp = here.has('mode') || here.has('ban') ? here : new URLSearchParams(readRun(season)?.q ?? '');
        const m = j.modes.find((x) => x.id.slice(x.id.indexOf('.') + 1) === sp.get('mode'));
        const out = new Set((sp.get('ban') ?? '').split(',').filter(Boolean).map((slug) => 'bond.' + slug));
        if (m) setMode(m.id);
        setChecked(new Set((m ? m.activeBondIds : j.bonds.map((b) => b.id)).filter((id) => !out.has(id))));
      })
      .catch((e: unknown) => { if (alive) setErr(String(e)); });
    return () => { alive = false; };
  }, [season]);

  const communityUrl = '/' + season + '/guides/community/';
  const bondName = useMemo(() => new Map((plan?.bonds ?? []).map((b) => [b.id, b.name])), [plan]);
  const ranked = useMemo(() => (plan ? rankStrategies(plan, new Set(checked)) : []), [plan, checked]);
  const kindMap = useMemo(() => new Map((plan?.bonds ?? []).map((b) => [b.id, b.kind as string])), [plan]);
  const kindOf = (id: string) => kindMap.get(id) ?? 'additional';
  const runIds = useMemo(() => new Set(plan?.runGuideIds ?? []), [plan]);
  const scored = ranked.filter((r) => r.score > 0);
  const listRef = useReorder<HTMLOListElement>(scored.map((r) => r.s.strategyId).join() + showAll);
  const generic = ranked.filter((r) => r.score === 0);
  const core = plan?.bonds.filter((b) => b.kind === 'core') ?? [];
  const add = plan?.bonds.filter((b) => b.kind === 'additional') ?? [];

  const toggle = (id: string) => setChecked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const all = () => { if (plan) { setChecked(new Set(plan.bonds.map((b) => b.id))); setMode(''); } };
  const none = () => { setChecked(new Set<string>()); setMode(''); };
  const onMode = (v: string) => {
    setMode(v);
    const m = plan?.modes.find((x) => x.id === v);
    if (m) setChecked(new Set(m.activeBondIds));
  };

  return (
    <div id="ban-planner">
      <header className="scan mb-6 mt-6 md:mt-7">
        <div className="eyebrow">开局 / 挑指令</div>
        <h1 className="mt-2 text-[26px] leading-tight md:text-[28px]">这局给的指令怎么挑</h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-muted">勾上这局能用的盟约，下面按指令和这些盟约的关联排好序，点进去看流派怎么打。从<a href={'/' + season + '/'} className="lnk">开局流程</a>跳过来时，模式和缺席的盟约已经带上了。</p>
      </header>

      {err && (
        <div className="frame cut mb-3">
          <div className="cut bg-panel p-3 text-sm text-warn">指令数据加载失败：{err}。刷新再试一次。</div>
        </div>
      )}
      {!plan && !err && (
        <Skeleton rows={6} h={92} cols="lg:grid-cols-2" label="正在加载指令数据" />
      )}

      {plan && (
        <>
          <p className="mb-6 flex flex-wrap items-start gap-2 rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted">
            <Prov k="calc" />
            <span className="min-w-0 flex-1">游戏数据里没有每局 ban 哪些盟约的规则（只有各模式固定的盟约池），所以这里不模拟 ban 规则。排序只看指令和你勾的盟约在游戏数据里的关联，不代表游戏推荐，玩家经验也不参与。</span>
          </p>

          {/* ① 设定本局可用盟约 */}
          <section className="mb-4">
            <div className="sec-h"><code>1</code><h2>这局能用哪些盟约</h2><small>勾上的是能用的，不是被 ban 的</small></div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="ban-mode" className="text-xs text-muted">模式预设</label>
              <select
                id="ban-mode"
                value={mode}
                onChange={(e) => onMode(e.target.value)}
                className="h-8 min-w-0 max-w-full border border-line2 bg-panel px-2 text-sm text-ink outline-none focus:border-accent"
              >
                <option value="">手动勾选</option>
                {plan.modes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <button type="button" id="ban-all" onClick={all} className="btn h-8 min-h-0 text-xs">全选</button>
              <button type="button" id="ban-none" onClick={none} className="btn h-8 min-h-0 text-xs">清空</button>
              <span className="num ml-auto text-xs text-muted">已勾选 {checked.size} / {plan.bonds.length}</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <BondGroup title="核心盟约" bonds={core} checked={checked} onToggle={toggle} season={season} />
              <BondGroup title="附加盟约" bonds={add} checked={checked} onToggle={toggle} season={season} />
            </div>
          </section>

          {/* ② 指令亲和度排序 */}
          <section className="sec">
            <div className="sec-h"><code>2</code><h2>指令排序</h2><small>同分的并列，组内按名称排，先后不代表优劣</small></div>
            <div id="ban-ranking">
              {scored.length > 0 ? (
                <ol ref={listRef} className="stag grid items-start gap-2 lg:grid-cols-2">
                  {(showAll ? scored : scored.slice(0, FOLD)).map((r) => (
                    <StrategyCard
                      key={r.s.strategyId}
                      r={r}
                      rank={1 + scored.filter((x) => x.score > r.score).length}
                      tied={scored.filter((x) => x.score === r.score).length > 1}
                      season={season}
                      bondName={bondName}
                      kindOf={kindOf}
                      scan={plan.scanByStrategy[r.s.strategyId] ?? []}
                      img={plan.stratImg?.[r.s.strategyId]}
                      communityUrl={communityUrl}
                      runIds={runIds}
                      impact={plan.impact}
                    />
                  ))}
                </ol>
              ) : null}
              {scored.length > FOLD && (
                <button type="button" id="ban-more" className="btn mt-3 w-full" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? '只看前 ' + FOLD + ' 个' : '显示全部 ' + scored.length + ' 个指令'}
                </button>
              )}
              {scored.length === 0 && (
                <p className="text-xs text-dim">当前勾选下没有在游戏数据里与可用盟约关联的指令，见下方「通用」区。</p>
              )}

              {/* score=0 单列「通用」区，不隐藏 */}
              <details className="mt-4 rounded-[var(--r-lg)] border border-line bg-panel p-3" id="ban-generic">
                <summary className="text-sm text-muted hover:text-ink">
                  通用指令：游戏数据里和勾选的盟约没关联 <span className="num text-xs">（{generic.length}）</span>
                </summary>
                {generic.length > 0 ? (
                  <ul className="mt-3 grid items-start gap-2 lg:grid-cols-2">
                    {generic.map((r) => (
                      <StrategyCard
                        key={r.s.strategyId}
                        r={r}
                        rank={null}
                        season={season}
                        bondName={bondName}
                        kindOf={kindOf}
                        scan={plan.scanByStrategy[r.s.strategyId] ?? []}
                      img={plan.stratImg?.[r.s.strategyId]}
                        communityUrl={communityUrl}
                      runIds={runIds}
                      impact={plan.impact}
                      />
                    ))}
                  </ul>
                ) : <Unknown />}
              </details>
            </div>
          </section>

          {/* 社区 ban 位说法（D 级，默认折叠，不参与排序） */}
          <details id="ban-community-notes" className="mb-6 mt-2 rounded-[var(--r-lg)] border border-line bg-panel p-3">
            <summary className="cursor-pointer text-sm text-muted hover:text-ink">
              玩家对 ban 位的说法（{plan.communityNotes.length} 条，不参与排序）
            </summary>
            {plan.communityNotes.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {plan.communityNotes.map((n, i) => {
                  const note = plan.impact?.guides[n.guideId];
                  return (
                    <li key={i} className="border-l-2 border-line2 pl-2 text-xs" data-ban-note={n.guideId}>
                      <a href={archetypeUrl(communityUrl, n.guideId)} className="lnk">{n.guideName}</a>
                      {note && <span className="ml-1.5"><VersionChip era={note.era} label={plan.impact!.label} /></span>}
                      <p className="mt-0.5 break-words text-muted">{n.quote}</p>
                      {note && <ImpactLine label={plan.impact!.label} names={note.impact} max={6} />}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-2 text-xs text-dim">未收录社区 ban 位说法。</p>}
          </details>
        </>
      )}
    </div>
  );
}
