import Link from 'next/link';
import { getIndex } from '@/lib/data';
import { loadDerived } from '@/lib/derived';
import { getView, latestVerifiedAt, seasonUnpackSources, seasonValidation } from '@/lib/view';
import { BAND_TYPE_LABEL, DATE_LABEL, DATE_ORDER, PHASE_LABEL, fmtDate, href } from '@/lib/format';
import { ConfidenceBadge, Missing, Tag } from './ui';
import { BondBlock, BondChip } from './BondChip';
import { SourceList } from './Sources';
import { Picker, type PickOption } from './DecisionPickers';

const COUNT_LABEL: Record<string, string> = {
  coreBonds: '核心盟约', additionalBonds: '附加盟约', operators: '干员（含特殊单位）', recruitableOperators: '可招募干员',
  strategies: '策略', equipment: '装备', events: '机变条目', modes: '模式',
};

function Entry({ n, title, desc, children }: { n: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="frame cut">
      <div className="cut flex h-full flex-col gap-3 bg-panel p-4">
        <div>
          <div className="num text-[11px] tracking-[0.2em] text-accent">{n}</div>
          <h2 className="mt-1 text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-xs text-muted">{desc}</p>
        </div>
        <div className="mt-auto">{children}</div>
      </div>
    </div>
  );
}

export default function SeasonHome({ season }: { season: string }) {
  const v = getView(season);
  const { d } = v;
  const s = d.season;
  const hasGuides = !!loadDerived(season);
  const core = d.bonds.filter((b) => b.kind === 'core');
  const add = d.bonds.filter((b) => b.kind === 'additional');
  const val = seasonValidation(season);
  const unpack = seasonUnpackSources(season);
  const verified = latestVerifiedAt(d);
  const dateKeys = [...DATE_ORDER.filter((k) => k in s.dates), ...Object.keys(s.dates).filter((k) => !DATE_ORDER.includes(k))];
  const keyDates = dateKeys.filter((k) => s.dates[k].value).slice(0, 2);

  const stratOpts: PickOption[] = [...d.strategies]
    .sort((a, b) => (a.bandType ?? '').localeCompare(b.bandType ?? '') || a.name.localeCompare(b.name, 'zh'))
    .map((x) => ({ v: href.strat(season, x.id) + (hasGuides ? '#analysis' : ''), label: x.name + (x.initiator ? '（' + x.initiator + '）' : ''), group: x.bandType ? BAND_TYPE_LABEL[x.bandType] ?? x.bandType : '其他' }));
  const bondUrl = (id: string) => (hasGuides ? '/' + season + '/guides/bonds/' + encodeURIComponent(id.slice(id.indexOf('.') + 1)) + '/' : href.bond(season, id));
  const bondOpts: PickOption[] = [...core, ...add].map((b) => ({ v: bondUrl(b.id), label: b.name + '（' + b.activation.count + ' 人激活）', group: b.kind === 'core' ? '核心盟约' : '附加盟约' }));

  return (
    <div>
      <header className="scan mb-5 border-b border-line pb-3 pt-4">
        <div className="num text-[11px] uppercase tracking-[0.2em] text-accent">{s.subtitle}</div>
        <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xl font-semibold tracking-wide md:text-3xl">
          {s.name}{s.sequence && <span className="text-accent">序列{s.sequence}</span>}
          <span className="flex flex-wrap gap-2 text-sm font-normal"><Tag tone={s.phase === 'open' ? 'accent' : 'warn'}>{PHASE_LABEL[s.phase] ?? s.phase}</Tag>{s.isCurrent ? <Tag tone="accent">当前赛季</Tag> : <Tag tone="warn">历史赛季</Tag>}</span>
        </h1>
      </header>

      {!hasGuides && <p className="mb-3 border border-warn/60 bg-warn/10 p-2 text-xs text-warn">该赛季不提供攻略引擎分析，以下入口跳转到数据页。</p>}

      <div className="grid gap-3 md:grid-cols-3">
        <Entry n="01" title="我选了一个策略" desc="选出开局策略后，看首选/次选核心盟约、附加盟约、阵容路线与装备。">
          <Picker id="pick-strategy" options={stratOpts} placeholder={'选择策略（共 ' + d.strategies.length + ' 个）'} action="怎么玩 →" />
        </Entry>
        <Entry n="02" title="我想玩某个盟约" desc="看这个盟约的成型条件、叠层干员排行、推荐阵容、联动策略与装备。">
          <Picker id="pick-bond" options={bondOpts} placeholder={'选择盟约（共 ' + d.bonds.length + ' 个）'} action="怎么玩 →" />
          <div className="mt-2 flex flex-wrap gap-1">{core.map((b) => <a key={b.id} href={bondUrl(b.id)} className="chip">{b.name}</a>)}</div>
        </Entry>
        <Entry n="03" title="我手上有这些干员" desc="勾选已有干员（可锁定核心、指定盟约），计算可激活的盟约与层数，给出阵容方案。">
          <Link href={'/' + season + '/calculator/'} className="block border border-accent bg-accent/10 px-3 py-2 text-center text-sm text-accent hover:bg-accent/20">打开阵容计算器 →</Link>
        </Entry>
      </div>
      <p className="mt-2 text-[11px] text-dim">攻略内容由攻略引擎根据 B 级数据推导（D 级），未经游戏内实测。本站没有玩家使用率数据，不提供“热门”排行。</p>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2"><span className="num text-xs text-accent">B</span><h2 className="text-base font-semibold">盟约</h2><span className="text-xs text-muted">{core.length} 核心 · {add.length} 附加 · 点击查看数据与玩法</span></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {core.map((b) => (
            <a key={b.id} href={href.bond(season, b.id)} className="frame frame-hover cut block">
              <div className="cut flex h-full items-center gap-2 bg-panel p-2">
                <BondBlock id={b.id} name={b.name} kind={b.kind} size={32} />
                <div className="min-w-0"><div className="truncate text-sm">{b.name}</div><div className="num text-[11px] text-muted">{b.activation.count} 人 · {b.memberIds.length} 成员</div></div>
              </div>
            </a>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">{add.map((b) => <BondChip key={b.id} season={season} id={b.id} name={b.name} kind={b.kind} extra={b.activation.count + '人'} />)}</div>
      </section>

      <section className="mt-8 border border-line bg-panel/60 p-3 text-xs">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-muted">
          {keyDates.map((k) => <span key={k}>{DATE_LABEL[k] ?? k} <span className="num text-ink">{fmtDate(s.dates[k].value as string)}</span> <ConfidenceBadge c={s.dates[k].confidence} /></span>)}
          <span>数据版本 <span className="num text-ink">{s.dataVersion}</span></span>
          {val && <span>校验 错误 <span className={'num ' + (val.byLevel.error ? 'text-warn' : 'text-ink')}>{val.byLevel.error ?? 0}</span> · 警告 <span className="num text-ink">{val.byLevel.warn ?? 0}</span> · 提示 <span className="num text-ink">{val.byLevel.info ?? 0}</span></span>}
          <Link href="/data-status/" className="lnk">数据状态与缺口 →</Link>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-muted hover:text-ink">开放时间表、数据规模、数据来源</summary>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-1 text-muted">开放时间（计划与实际分列；C 级仅单一非官方来源）</div>
              <div className="overflow-x-auto">
              <table className="tbl">
                <tbody>
                  {dateKeys.map((k) => {
                    const dv = s.dates[k];
                    return (
                      <tr key={k}>
                        <td className="whitespace-nowrap text-muted">{DATE_LABEL[k] ?? k}</td>
                        <td className="num whitespace-nowrap">{dv.value ? fmtDate(dv.value) : <Missing reason="未公布" />}</td>
                        <td><ConfidenceBadge c={dv.confidence} /></td>
                        <td className="text-muted">{dv.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1 text-muted">数据规模</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">{Object.entries(s.counts).map(([k, n]) => <span key={k}>{COUNT_LABEL[k] ?? k} <span className="num text-ink">{n}</span></span>)}</div>
              </div>
              <div className="space-y-0.5 text-muted">
                <div>服务器 {s.server} · 客户端版本 <span className="num">{s.clientVersion}</span>（非官方，取自解包仓库提交信息）</div>
                <div>最近核实 {verified ? <span className="num">{verified}</span> : <Missing />} · 数据库生成 <span className="num">{getIndex().generatedAt}</span></div>
                {s.buildIssues.length > 0 && <ul className="list-disc pl-5 text-warn">{s.buildIssues.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              </div>
              <SourceList refs={unpack.map((x) => x.id)} />
            </div>
          </div>
        </details>
      </section>
    </div>
  );
}