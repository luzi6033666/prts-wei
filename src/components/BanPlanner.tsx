'use client';
import { useEffect, useMemo, useState } from 'react';
import { href, BAND_TYPE_LABEL } from '@/lib/format';
import { Prov } from './ui';
import { BondChip } from './BondChip';
import { rankStrategies, coreOutlook, type BanPlanData, type RankedStrategy, type BondEvidence, type ScanCard } from '@/engine/banPlan';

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

/** 速览卡: PURE extraction from a community playbook. Empty field -> 未知, never invented. */
function ScanCardView({ card, communityUrl, runUrl }: { card: ScanCard; communityUrl: string; runUrl?: string }) {
  return (
    <details data-scan-card className="mt-2 rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-xs">
      <summary className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
        <span>社区流派速览：<b className="font-medium text-ink">{card.guideName}</b></span>
        <Prov k="exp" title="摘自社区攻略，没实测过；没写的标未知" />
      </summary>
      <div className="mb-2 mt-2 flex flex-wrap gap-x-3">
        <a href={communityUrl} className="lnk text-xs">社区流派 →</a>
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
function StrategyCard({ r, rank, tied = false, season, bondName, kindOf, scan, communityUrl, runIds, img }: {
  img?: string;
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
    <li className="frame">
      <div className="p-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {rank !== null
            ? <span className="num min-w-[3.25rem] text-[15px] font-semibold text-accent" data-rank={rank} title={tied ? '和其他指令同分并列' : undefined}>#{rank}{tied && <small className="ml-1 text-[11px] font-normal text-dim">并列</small>}</span>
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
            {scan.map((c, i) => <ScanCardView key={i} card={c} communityUrl={communityUrl} runUrl={runIds.has(c.guideId) ? '/' + season + '/guides/run/' + encodeURIComponent(c.guideId.replace(/^community\./, '')) + '/' : undefined} />)}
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
              <label key={b.id} className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-[var(--r-md)] py-0.5 pl-1 pr-0.5 text-[13px] has-[:checked]:bg-accent/10 [&:not(:has(:checked))_.bchip]:opacity-50">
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
        // default: 全选 = 本局所有盟约均可用
        setChecked(new Set(j.bonds.map((b) => b.id)));
      })
      .catch((e: unknown) => { if (alive) setErr(String(e)); });
    return () => { alive = false; };
  }, [season]);

  const communityUrl = '/' + season + '/guides/community/';
  const bondName = useMemo(() => new Map((plan?.bonds ?? []).map((b) => [b.id, b.name])), [plan]);
  const ranked = useMemo(() => (plan ? rankStrategies(plan, new Set(checked)) : []), [plan, checked]);
  const outlook = useMemo(() => (plan ? coreOutlook(plan, checked) : []), [plan, checked]);
  const anyOut = outlook.some((o) => o.strongOut.length > 0);
  const kindMap = useMemo(() => new Map((plan?.bonds ?? []).map((b) => [b.id, b.kind as string])), [plan]);
  const kindOf = (id: string) => kindMap.get(id) ?? 'additional';
  const runIds = useMemo(() => new Set(plan?.runGuideIds ?? []), [plan]);
  const bondUrl = (id: string) => '/' + season + '/guides/bonds/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/#core-stacks';
  const scored = ranked.filter((r) => r.score > 0);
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
      <header className="scan mb-8 mt-8 md:mt-10">
        <div className="eyebrow">攻略 / 模拟 ban 位</div>
        <h1 className="mt-2 text-[26px] leading-tight md:text-[28px]">模拟 ban 位，挑指令</h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-muted">勾上这局还能用的盟约，下面按指令和这些盟约的关联排好序，点进去看流派怎么打。</p>
      </header>

      {err && (
        <div className="frame cut mb-3">
          <div className="cut bg-panel p-3 text-sm text-warn">ban 位数据加载失败：{err}。未伪造或填充任何数据，请稍后重试。</div>
        </div>
      )}
      {!plan && !err && (
        <div className="frame cut mb-3">
          <div className="cut bg-panel p-3 text-sm text-muted">正在加载 ban 位数据…</div>
        </div>
      )}

      {plan && (
        <>
          <p className="mb-8 flex flex-wrap items-start gap-2 rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-xs leading-relaxed text-muted">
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

          {/* ② 大盟约可行性：D 级社区共识的集合对照，不是评分，不参与 ③ 的排序 */}
          {outlook.length > 0 && (
            <section className="sec" id="ban-core-outlook">
              <div className="sec-h"><code>2</code><h2>哪些大盟约还好打</h2><small><Prov k="exp" className="mr-1" />看它常叠的小盟约还剩几个能用，不参与下面的排序</small></div>
              <div className="overflow-x-auto">
                <table className="tbl tbl-stack sm:min-w-[560px]">
                  <thead><tr><th>大盟约</th><th>常叠的小盟约 · 可用</th>{anyOut && <th>已被排除</th>}<th /></tr></thead>
                  <tbody>
                    {outlook.map((o) => (
                      <tr key={o.coreId} data-outlook={o.coreId} data-core-available={o.coreAvailable ? '1' : '0'} className={o.coreAvailable ? '' : 'opacity-50'}>
                        <td className="sm:whitespace-nowrap"><BondChip season={season} id={o.coreId} name={bondName.get(o.coreId) ?? o.coreId} kind="core" off={!o.coreAvailable} />{!o.coreAvailable && <span className="ml-1 text-[11px] text-warn">本局不可用</span>}</td>
                        <td data-label="可用"><div className="flex flex-wrap gap-1">{o.strongOk.length ? o.strongOk.map((x) => <BondChip key={x} season={season} id={x} name={bondName.get(x) ?? x} kind={kindOf(x)} small />) : <span className="text-xs text-warn">一个都不剩</span>}</div></td>
                        {anyOut && <td data-label="已被排除"><div className="flex flex-wrap gap-1">{o.strongOut.length ? o.strongOut.map((x) => <BondChip key={x} season={season} id={x} name={bondName.get(x) ?? x} kind={kindOf(x)} small off />) : <span className="text-xs text-dim">—</span>}</div></td>}
                        <td className="sm:whitespace-nowrap"><a className="lnk text-xs" href={bondUrl(o.coreId)}>看原帖引文 →</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1 text-[11px] text-dim">“常叠”只取原帖明确主张搭配的小盟约；排在前面的 = 被排除的更少。没列出的小盟约不代表不能搭。</p>
            </section>
          )}

          {/* ③ 指令亲和度排序 */}
          <section className="sec">
            <div className="sec-h"><code>3</code><h2>指令排序</h2><small>同分的并列，组内按名称排，先后不代表优劣</small></div>
            <div id="ban-ranking">
              {scored.length > 0 ? (
                <ol className="space-y-2">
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
                  <ul className="mt-3 space-y-2">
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
                      />
                    ))}
                  </ul>
                ) : <Unknown />}
              </details>
            </div>
          </section>

          {/* 社区 ban 位说法（D 级，默认折叠，不参与排序） */}
          <details id="ban-community-notes" className="mb-6 rounded-[var(--r-lg)] border border-line bg-panel p-3">
            <summary className="cursor-pointer text-sm text-muted hover:text-ink">
              社区里关于 ban 位的说法（玩家经验，不参与排序 · {plan.communityNotes.length} 条）
            </summary>
            {plan.communityNotes.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {plan.communityNotes.map((n, i) => (
                  <li key={i} className="border-l-2 border-line2 pl-2 text-xs">
                    <a href={communityUrl} className="lnk">{n.guideName}</a>
                    <p className="mt-0.5 break-words text-muted">{n.quote}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-dim">未收录社区 ban 位说法。</p>}
          </details>
        </>
      )}
    </div>
  );
}
