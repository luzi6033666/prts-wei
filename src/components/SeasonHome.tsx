import Link from 'next/link';
import { getIndex } from '@/lib/data';
import { getView, latestVerifiedAt, opDegree, seasonUnpackSources, seasonValidation, stratDegree } from '@/lib/view';
import { DATE_LABEL, DATE_ORDER, PHASE_LABEL, fmtDate, href } from '@/lib/format';
import { ConfidenceBadge, GameText, Missing, PageHead, Panel, ProfBadge, Section, Stat, TableWrap, Tag, TierBadge } from './ui';
import { BondBlock, BondChip } from './BondChip';
import { SourceList } from './Sources';

const COUNT_LABEL: Record<string, string> = {
  coreBonds: '核心盟约', additionalBonds: '附加盟约', operators: '干员（含特殊单位）', recruitableOperators: '可招募干员',
  strategies: '策略', equipment: '装备', events: '机变条目', modes: '模式',
};

export default function SeasonHome({ season }: { season: string }) {
  const v = getView(season);
  const { d, r } = v;
  const s = d.season;
  const core = d.bonds.filter((b) => b.kind === 'core');
  const add = d.bonds.filter((b) => b.kind === 'additional');
  const val = seasonValidation(season);
  const unpack = seasonUnpackSources(season);
  const verified = latestVerifiedAt(d);
  const topOps = [...d.operators].map((o) => ({ o, n: opDegree(v, o) })).sort((a, b) => b.n - a.n || a.o.tier - b.o.tier).slice(0, 10);
  const topStrats = [...d.strategies].map((x) => ({ x, n: stratDegree(x) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 8);
  const dateKeys = [...DATE_ORDER.filter((k) => k in s.dates), ...Object.keys(s.dates).filter((k) => !DATE_ORDER.includes(k))];

  return (
    <div>
      <PageHead
        kicker={s.subtitle}
        title={<>{s.name}{s.sequence && <span className="ml-3 text-accent">序列{s.sequence}</span>}</>}
        sub={<span className="flex flex-wrap gap-2"><Tag tone={s.phase === 'open' ? 'accent' : 'warn'}>{PHASE_LABEL[s.phase] ?? s.phase}</Tag><Tag>服务器 {s.server}</Tag><Tag>活动 ID {s.actId}{s.versionId ? ' / ' + s.versionId : ''}</Tag>{s.isCurrent ? <Tag tone="accent">当前赛季</Tag> : <Tag tone="warn">历史赛季</Tag>}</span>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="开放时间" code="T-01" className="lg:col-span-2">
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>节点</th><th>时间</th><th>可信度</th><th>备注 / 来源</th></tr></thead>
              <tbody>
                {dateKeys.map((k) => {
                  const dv = s.dates[k];
                  return (
                    <tr key={k}>
                      <td className="whitespace-nowrap text-muted">{DATE_LABEL[k] ?? k}</td>
                      <td className="num whitespace-nowrap">{dv.value ? fmtDate(dv.value) : <Missing reason="未公布" />}</td>
                      <td><ConfidenceBadge c={dv.confidence} /></td>
                      <td className="min-w-[12rem] text-xs text-muted">{dv.note && <div>{dv.note}</div>}{dv.sources.length > 0 && <div className="num text-dim">{dv.sources.join(' · ')}</div>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
          <p className="mt-2 text-[11px] text-dim">计划时间与实际时间分别记录；C 级时间仅单一非官方来源，不应视为确定日期。</p>
        </Panel>
        <Panel title="数据规模" code="T-02">
          <div className="grid grid-cols-2 gap-4">
            {Object.entries(s.counts).map(([k, n]) => <Stat key={k} label={COUNT_LABEL[k] ?? k} value={n} />)}
          </div>
        </Panel>
      </div>

      <Section title="核心盟约" code="B-01" note={core.length + ' 个 · 点击查看激活条件、数值与成员'}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {core.map((b) => (
            <Link key={b.id} href={href.bond(season, b.id)} className="frame frame-hover cut block">
              <div className="cut flex h-full gap-3 bg-panel p-3">
                <BondBlock id={b.id} name={b.name} kind={b.kind} />
                <div className="min-w-0">
                  <div className="font-medium">{b.name}</div>
                  <div className="num text-[11px] text-muted">{b.activation.count} 人激活 · {b.memberIds.length} 名成员</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="附加盟约" code="B-02" note={add.length + ' 个'}>
        <div className="flex flex-wrap gap-2">
          {add.map((b) => <BondChip key={b.id} season={season} id={b.id} name={b.name} kind={b.kind} extra={b.activation.count + '人'} />)}
        </div>
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="当前版本推荐体系" code="G-01">
          <Link href={'/' + season + '/guides/'} className="frame frame-hover cut block">
            <div className="cut bg-panel p-4 text-sm">
              <div className="font-medium text-accent">进入攻略与体系分析 →</div>
              <p className="mt-1 text-muted">推荐体系由攻略引擎基于 B 级数据推导，评分不是游戏内属性。本区块不直接展示推荐结论。</p>
            </div>
          </Link>
        </Section>
        <Section title="数据完整性" code="Q-01">
          <Panel>
            <div className="p-4 text-sm">
              {val ? (
                <div className="flex flex-wrap gap-4">
                  <Stat label="错误" value={<span className={val.byLevel.error ? 'text-warn' : ''}>{val.byLevel.error ?? 0}</span>} />
                  <Stat label="警告" value={val.byLevel.warn ?? 0} />
                  <Stat label="提示" value={val.byLevel.info ?? 0} />
                </div>
              ) : <Missing reason="校验报告未生成" />}
              <div className="mt-3 text-xs text-muted">构建问题：{s.buildIssues.length ? <ul className="list-disc pl-5 text-warn">{s.buildIssues.map((x, i) => <li key={i}>{x}</li>)}</ul> : '无'}</div>
              <Link href="/data-status/" className="mt-2 inline-block text-xs text-accent hover:underline">查看数据状态与缺口 →</Link>
            </div>
          </Panel>
        </Section>
      </div>

      <Section title="最近更新" code="U-01">
        <Panel>
          <div className="grid gap-4 p-4 text-sm md:grid-cols-2">
            <div className="space-y-1">
              <div><span className="text-muted">数据版本 </span><span className="num">{s.dataVersion}</span></div>
              <div><span className="text-muted">客户端版本 </span><span className="num">{s.clientVersion}</span><span className="text-[11px] text-dim">（非官方，取自解包仓库提交信息）</span></div>
              <div><span className="text-muted">最近核实 </span>{verified ? <span className="num">{verified}</span> : <Missing />}</div>
              <div><span className="text-muted">数据库生成 </span><span className="num">{getIndex().generatedAt}</span></div>
            </div>
            <div><div className="mb-1 text-muted">赛季数据来源（含解包提交）</div><SourceList refs={unpack.map((x) => x.id)} /></div>
          </div>
        </Panel>
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="高关联度干员" code="R-01" note="排序依据：所属盟约数 + 特质点名叠层的盟约数 + 点名该干员的策略数 + 特质涉及装备数（不是使用率）">
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>干员</th><th>阶级</th><th>职业</th><th>盟约</th><th className="text-right">关联数</th></tr></thead>
              <tbody>
                {topOps.map(({ o, n }) => (
                  <tr key={o.id}>
                    <td><Link href={href.op(season, o.id)} className="hover:text-accent">{o.name}</Link></td>
                    <td><TierBadge tier={o.tier} /></td>
                    <td><ProfBadge prof={o.profession} name={o.professionName} /></td>
                    <td><div className="flex flex-wrap gap-1">{o.bondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : null; })}</div></td>
                    <td className="num text-right">{n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Section>
        <Section title="高关联度策略" code="R-02" note="排序依据：关联盟约数 + 点名干员数 + 涉及装备数（不是使用率）">
          {topStrats.length ? (
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>策略</th><th>发起人</th><th>效果</th><th className="text-right">关联数</th></tr></thead>
                <tbody>
                  {topStrats.map(({ x, n }) => (
                    <tr key={x.id}>
                      <td className="whitespace-nowrap"><Link href={href.strat(season, x.id)} className="hover:text-accent">{x.name}</Link></td>
                      <td className="whitespace-nowrap text-muted">{x.initiator ?? '—'}</td>
                      <td className="text-xs text-muted"><GameText text={x.effect.length > 60 ? x.effect.slice(0, 60) + '…' : x.effect} /></td>
                      <td className="num text-right">{n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : <Missing reason="无关联数据" />}
          <p className="mt-2 text-[11px] text-dim">本站没有任何玩家使用率数据，因此不提供“热门”排行。</p>
        </Section>
      </div>
    </div>
  );
}