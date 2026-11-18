'use client';
import { useEffect, useMemo, useState } from 'react';
import { href, BAND_TYPE_LABEL } from '@/lib/format';
import { Prov } from './ui';
import { rankStrategies, coreOutlook, type BanPlanData, type RankedStrategy, type BondEvidence, type ScanCard } from '@/engine/banPlan';

/** Evidence kind codes (from unpacked fields) -> short Chinese label. */
const EVIDENCE_KIND_LABEL: Record<string, string> = {
  declared: '解包声明', component: '效果组件', replacement: '效果替换', text: '文本点名',
};

function Unknown() {
  return <span className="text-xs text-dim">未知</span>;
}

/** A single evidence row: provenance (game data / text mention) + kind + verbatim text. */
function EvidenceList({ ev }: { ev: BondEvidence[] }) {
  if (!ev.length) return null;
  return (
    <ul className="mt-1 space-y-0.5">
      {ev.map((e, i) => (
        <li key={i} className="flex flex-wrap items-start gap-1 text-[11px] text-muted">
          {e.grade === 'B' ? <Prov k="data" title="游戏数据：解包字段直接给出" /> : <Prov k="guess" title="推测：策略效果文本里提到了这个盟约名，由此推断相关" />}
          <span className="tg" title={e.kind}>{EVIDENCE_KIND_LABEL[e.kind] ?? e.kind}</span>
          <span className="min-w-0 break-words">{e.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** 速览卡: PURE extraction from a community playbook. Empty field -> 未知, never invented. */
function ScanCardView({ card, communityUrl, runUrl }: { card: ScanCard; communityUrl: string; runUrl?: string }) {
  return (
    <div data-scan-card className="mt-2 border border-line2 bg-panel2 p-2 text-xs">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <a href={communityUrl} className="lnk text-xs">{card.guideName} → 社区流派</a>
        {runUrl && <a href={runUrl} className="lnk text-xs" data-run-link>道中运营（几本停几回合 / 抓谁）→</a>}
        <Prov k="exp" />
      </div>
      <p className="mb-2 text-[11px] text-dim">纯摘录自社区攻略，未经核实；缺失项标未知</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="min-w-0">
          <div className="text-[11px] tracking-wider text-muted">重点抓位</div>
          {card.grabs.length
            ? <ul className="mt-0.5 space-y-0.5">{card.grabs.map((g, i) => <li key={i} className="break-words">{g.name}<span className="text-dim"> · {g.role}</span></li>)}</ul>
            : <Unknown />}
        </div>
        <div className="min-w-0">
          <div className="text-[11px] tracking-wider text-muted">多少回合升什么本</div>
          {card.tempo.length
            ? <ul className="mt-0.5 space-y-0.5">{card.tempo.map((t, i) => <li key={i} className="break-words"><span className="num text-muted">{t.when}</span> {t.do}</li>)}</ul>
            : <Unknown />}
        </div>
        <div className="min-w-0">
          <div className="text-[11px] tracking-wider text-muted">靠谁核心叠层</div>
          {card.stackers.length
            ? <ul className="mt-0.5 space-y-0.5">{card.stackers.map((s, i) => <li key={i} className="break-words">{s.name}<span className="text-dim"> · {s.role}</span></li>)}</ul>
            : <Unknown />}
        </div>
      </div>
    </div>
  );
}

/** One ranked strategy (and, when rank=null, one of the 通用 score=0 strategies). */
function StrategyCard({ r, rank, tied = false, season, bondName, scan, communityUrl, runIds, img }: {
  img?: string;
  r: RankedStrategy;
  rank: number | null;
  tied?: boolean;
  season: string;
  bondName: Map<string, string>;
  scan: ScanCard[];
  communityUrl: string;
  runIds: Set<string>;
}) {
  const s = r.s;
  const missingNames = [...new Set(r.missing.map((e) => bondName.get(e.bondId) ?? e.bondId))];
  return (
    <li className="frame cut">
      <div className="cut bg-panel p-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {rank !== null ? <span className="num text-lg text-accent" data-rank={rank}>#{rank}{tied && <small className="ml-1 text-[11px] text-muted">并列</small>}</span> : <span className="tg">通用</span>}
          <a href={href.strat(season, s.strategyId)} className="lnk inline-flex items-center gap-1.5 self-center text-base font-medium">{/* eslint-disable-next-line @next/next/no-img-element */}{img && <img src={img} alt="" width={24} height={24} loading="lazy" className="th h-6 w-6" />}{s.name}</a>
          <span className="text-xs text-muted">发起：{s.initiator ?? '未知'}</span>
          <span className="tg">{s.bandType ? (BAND_TYPE_LABEL[s.bandType] ?? s.bandType) : '未知'}</span>
          <span className="num ml-auto text-xs text-muted">评分 <b className="text-ink">{r.score}</b></span>
          <Prov k="calc" />
        </div>
        {r.matched.length > 0 && (
          <div className="mt-2">
            <div className="text-[11px] text-dim">游戏数据证据（与所勾选的本局可用盟约关联）</div>
            <EvidenceList ev={r.matched} />
          </div>
        )}
        {missingNames.length > 0 && (
          <p className="mt-2 text-[11px] text-warn">本局不可用：{missingNames.join('、')}（该指令想要但已排除）</p>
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

function BondGroup({ title, bonds, checked, onToggle }: {
  title: string;
  bonds: BanPlanData['bonds'];
  checked: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="frame cut">
      <div className="cut bg-panel p-3">
        <div className="mb-2 text-xs font-medium text-muted">{title} <span className="num text-dim">（{bonds.length}）</span></div>
        {bonds.length ? (
          <div className="flex flex-wrap gap-1.5">
            {bonds.map((b) => (
              <label key={b.id} className="inline-flex min-w-0 cursor-pointer items-center gap-1 border border-line2 bg-panel2 px-2 py-1 text-xs text-muted">
                <input
                  type="checkbox"
                  data-bond-id={b.id}
                  checked={checked.has(b.id)}
                  onChange={() => onToggle(b.id)}
                  className="shrink-0"
                />
                <span className="break-words">{b.name}</span>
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
      <header className="scan mb-6 border-b border-line pb-4 pt-2">
        <span className="ghost" aria-hidden="true">Ban</span>
        <div className="disp mt-2 text-xs font-bold uppercase tracking-[0.22em] text-accent">GUIDES // BAN</div>
        <h1 className="mt-1 text-3xl font-extrabold tracking-wide md:text-4xl">模拟 ban 位 · 指令决策</h1>
        <p className="mt-2 text-sm text-muted">自选多个大盟约 + 小盟约模拟本局可用池 → 快速推荐指令 → 后续攻略速览</p>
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
          {/* 顶部醒目原样展示 disclaimer 全文（含「不模拟 ban 规则」） */}
          <div className="frame cut mb-3">
            <div className="cut bg-panel p-3">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="tg w">数据准确性声明</span>
              </div>
              <p className="text-xs leading-relaxed text-muted">{plan.disclaimer}</p>
            </div>
          </div>

          {/* 排序依据（本站推算） */}
          <div className="mb-3 flex flex-wrap items-center gap-2 border-l-2 border-conf-d bg-conf-d/5 px-3 py-1.5 text-[11px] text-muted">
            <Prov k="calc" />
            <span>排序依据只用游戏数据（解包字段{plan.strategies.some((s) => s.evidence.some((e) => e.grade === 'C')) ? '，以及策略文本里提到的盟约名' : ''}），评分是本站推算，可逐条展开看依据；玩家经验不参与排序</span>
          </div>

          {/* ① 设定本局可用盟约 */}
          <section className="mb-4">
            <div className="sec-h mb-2"><h2 className="text-base font-semibold">① 设定本局可用盟约</h2></div>
            <p className="mb-2 text-xs text-muted">语义：勾选 = <b className="text-ink">本局可用盟约</b>，不是「被 ban 的盟约」。本站不模拟 ban 规则，由你声明本局可用池。</p>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="ban-mode" className="text-xs text-muted">模式预设</label>
              <select
                id="ban-mode"
                value={mode}
                onChange={(e) => onMode(e.target.value)}
                className="min-w-0 max-w-full border border-line2 bg-bg px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
              >
                <option value="">按本局实际可用盟约勾选，模式池不是 ban 规则</option>
                {plan.modes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <button type="button" id="ban-all" onClick={all} className="border border-line2 px-3 py-1.5 text-xs text-accent hover:border-accent">全选</button>
              <button type="button" id="ban-none" onClick={none} className="border border-line2 px-3 py-1.5 text-xs text-muted hover:border-accent">清空</button>
              <span className="num ml-auto text-xs text-muted">已勾选 {checked.size} / {plan.bonds.length}</span>
            </div>
            <p className="mt-1 text-[11px] text-dim">按本局实际可用盟约勾选，模式池不是 ban 规则（仅作预设）。</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <BondGroup title="核心盟约" bonds={core} checked={checked} onToggle={toggle} />
              <BondGroup title="附加盟约" bonds={add} checked={checked} onToggle={toggle} />
            </div>
          </section>

          {/* ② 大盟约可行性：D 级社区共识的集合对照，不是评分，不参与 ③ 的排序 */}
          {outlook.length > 0 && (
            <section className="mb-4" id="ban-core-outlook">
              <div className="sec-h mb-2"><h2 className="text-base font-semibold">② 哪些大盟约还好打</h2><small><Prov k="exp" className="mr-1" />社区共识：该大盟约常叠的小盟约还剩几个可用 · 不是评分，不参与下方指令排序</small></div>
              <div className="overflow-x-auto">
                <table className="tbl tbl-stack sm:min-w-[560px]">
                  <thead><tr><th>大盟约</th><th>常叠的小盟约 · 可用</th><th>已被排除</th><th /></tr></thead>
                  <tbody>
                    {outlook.map((o) => (
                      <tr key={o.coreId} data-outlook={o.coreId} data-core-available={o.coreAvailable ? '1' : '0'} className={o.coreAvailable ? '' : 'opacity-50'}>
                        <td className="sm:whitespace-nowrap"><span className={o.coreAvailable ? 'text-ink' : 'text-dim line-through'}>{bondName.get(o.coreId) ?? o.coreId}</span>{!o.coreAvailable && <span className="ml-1 text-[11px] text-warn">本局不可用</span>}</td>
                        <td data-label="可用"><div className="flex flex-wrap gap-1">{o.strongOk.length ? o.strongOk.map((x) => <span key={x} className="chip">{bondName.get(x) ?? x}</span>) : <span className="text-xs text-warn">一个都不剩</span>}</div></td>
                        <td data-label="已被排除"><div className="flex flex-wrap gap-1">{o.strongOut.length ? o.strongOut.map((x) => <span key={x} className="chip text-warn line-through">{bondName.get(x) ?? x}</span>) : <span className="text-xs text-dim">—</span>}</div></td>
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
          <section className="mb-4">
            <div className="sec-h mb-2"><h2 className="text-base font-semibold">③ 指令亲和度排序</h2></div>
            <p className="mb-2 text-xs text-muted">评分相同的指令并列同一名次，组内按名称排列，先后不代表优劣。</p>
            <div id="ban-ranking">
              {scored.length > 0 ? (
                <ol className="space-y-3">
                  {scored.map((r) => (
                    <StrategyCard
                      key={r.s.strategyId}
                      r={r}
                      rank={1 + scored.filter((x) => x.score > r.score).length}
                      tied={scored.filter((x) => x.score === r.score).length > 1}
                      season={season}
                      bondName={bondName}
                      scan={plan.scanByStrategy[r.s.strategyId] ?? []}
                      img={plan.stratImg?.[r.s.strategyId]}
                      communityUrl={communityUrl}
                      runIds={runIds}
                    />
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-dim">当前勾选下没有在游戏数据里与可用盟约关联的指令；全部指令见下方「通用」区（诚实列出，不隐藏）。</p>
              )}

              {/* score=0 单列「通用」区，不隐藏 */}
              <div className="mt-4 border border-dashed border-line2 p-3">
                <h3 className="mb-2 border-b border-line pb-1 text-sm font-medium text-muted">
                  通用 · 游戏数据里与所勾选盟约无关联 <span className="num text-xs">（{generic.length}）</span>
                </h3>
                {generic.length > 0 ? (
                  <ul className="space-y-3">
                    {generic.map((r) => (
                      <StrategyCard
                        key={r.s.strategyId}
                        r={r}
                        rank={null}
                        season={season}
                        bondName={bondName}
                        scan={plan.scanByStrategy[r.s.strategyId] ?? []}
                      img={plan.stratImg?.[r.s.strategyId]}
                        communityUrl={communityUrl}
                      runIds={runIds}
                      />
                    ))}
                  </ul>
                ) : <Unknown />}
              </div>
            </div>
          </section>

          {/* 社区 ban 位说法（D 级，默认折叠，仅供参考，不参与排序） */}
          <details id="ban-community-notes" className="mb-6 border border-line bg-panel p-3">
            <summary className="cursor-pointer text-sm text-muted hover:text-ink">
              社区里关于 ban 位的说法（玩家经验，仅供参考，不参与排序 · {plan.communityNotes.length} 条）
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
