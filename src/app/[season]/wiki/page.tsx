import type { Metadata } from 'next';
import Link from 'next/link';
import { getIndex } from '@/lib/data';
import { loadDerived } from '@/lib/derived';
import { getView, latestVerifiedAt, seasonParams, seasonUnpackSources } from '@/lib/view';
import { DATE_LABEL, DATE_ORDER, fmtDate, href } from '@/lib/format';
import { BondBlock, BondChip } from '@/components/BondChip';
import { SourceList } from '@/components/Sources';
import { ConfidenceBadge, Missing, PageHead, Section, Tag } from '@/components/ui';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '图鉴 · WIKI' };

const COUNT_LABEL: Record<string, string> = {
  coreBonds: '核心盟约', additionalBonds: '附加盟约', operators: '干员（含特殊单位）', recruitableOperators: '可招募干员',
  strategies: '策略', equipment: '装备', events: '机变条目', modes: '模式',
};

/** B/C 级解包数据图鉴；不依赖攻略引擎推导（D 级）。历史赛季 loadDerived===null 时只列数据链接。 */
export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const der = loadDerived(season);
  const s = d.season;
  const core = d.bonds.filter((b) => b.kind === 'core');
  const add = d.bonds.filter((b) => b.kind === 'additional');

  // 计数只取 getView().d 中可核实、口径唯一的数组长度，与既有 6 项一致（不猜测数字）：
  // 地图 = d.maps.length，仅收录 maps.json 的赛季有值，否则回退 null →「数据页」，避免误显示「0 项」。
  // 自选（d 无 diy 字段，另由 loadDiy 加载且落地页含 D 级社区语料）、敌人（领袖/特训/悬赏多种口径，无单一条目数）、
  // 关系图（派生关系视图，无条目数）保持「数据页」。
  const areas: [string, string, number | null][] = [
    ['盟约', 'bonds', d.bonds.length],
    ['干员', 'operators', d.operators.length],
    ['自选', 'diy', null],
    ['策略', 'strategies', d.strategies.length],
    ['装备', 'equipment', d.equipment.length],
    ['机变', 'events', d.events.length],
    ['敌人', 'enemies', null],
    ['地图', 'maps', d.maps?.length || null],
    ['模式', 'modes', d.modes.length],
    ['关系图', 'graph', null],
  ];

  const head = (
    <PageHead
      kicker="WIKI · 图鉴"
      title="图鉴"
      sub={<span className="flex flex-wrap items-center gap-2"><Tag tone="accent">B / C 级</Tag><span>解包数据 / PRTS 原文 · 逐字段标注来源与可信度 · 可核实</span></span>}
    />
  );

  const grid = (
    <Section title="全部图鉴" code="01" note="B/C 级解包数据；点开可逐字段核对来源与可信度">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {areas.map(([label, key, count]) => (
          <Link key={key} href={'/' + season + '/' + key + '/'} className="frame frame-hover cut block">
            <div className="cut flex h-full flex-col gap-1 bg-panel p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{label}</span>
                <Tag tone="accent">B/C</Tag>
              </div>
              <div className="text-xs text-muted">{count != null ? <><span className="num text-ink">{count}</span> 项</> : <span className="text-dim">数据页</span>}</div>
            </div>
          </Link>
        ))}
      </div>
    </Section>
  );

  // 历史赛季无攻略引擎数据：只列数据链接（本页所有内容本就是 B/C 数据，无 D 级依赖）。
  if (!der) {
    return (
      <div>
        {head}
        {grid}
        <p className="mt-4 text-xs text-muted">该赛季仅列出可核实的 B/C 级解包数据图鉴；不提供攻略引擎分析（D 级）。</p>
      </div>
    );
  }

  const verified = latestVerifiedAt(d);
  const unpack = seasonUnpackSources(season);
  const dateKeys = [...DATE_ORDER.filter((k) => k in s.dates), ...Object.keys(s.dates).filter((k) => !DATE_ORDER.includes(k))];

  return (
    <div>
      {head}
      {grid}

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2"><span className="num text-xs text-accent">B</span><h2 className="text-base font-semibold">核心盟约</h2><span className="text-xs text-muted">{core.length} 核心 · {add.length} 附加 · 点击查看数据</span></div>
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
        <div className="mb-2 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2"><span className="num text-xs text-accent">B/C</span><h2 className="text-base font-semibold">数据状态与来源</h2><span className="text-xs text-muted">解包 / PRTS · 逐字段来源与可信度</span></div>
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
