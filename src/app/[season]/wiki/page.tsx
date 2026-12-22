import fs from 'node:fs';
import path from 'node:path';
import { seasonMeta } from '@/lib/pageMeta';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { getIndex, loadDiy } from '@/lib/data';
import { loadDerived } from '@/lib/derived';
import { getView, latestVerifiedAt, seasonParams, seasonUnpackSources } from '@/lib/view';
import { DATE_LABEL, DATE_ORDER, fmtDate, href } from '@/lib/format';
import { BondBlock, BondChip } from '@/components/BondChip';
import { DeviceIcon } from '@/components/MapGrid';
import { Thumb } from '@/components/Thumb';
import { assetIds, assetPath } from '@/lib/assets';
import { SourceList } from '@/components/Sources';
import { ConfidenceBadge, Missing, PageHead, Prov, Section } from '@/components/ui';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('卫戍协议 Wiki：干员、盟约、装备图鉴', ({ d }, name) => `明日方舟${name}图鉴 Wiki：${d.operators.length} 名干员、${d.bonds.length} 个盟约、${d.strategies.length} 个策略、${d.equipment.length} 件装备、${d.events.length} 条机变${d.maps?.length ? '，还有敌人和地图' : ''}。数据取自客户端解包和 PRTS。`);

const COUNT_LABEL: Record<string, string> = {
  coreBonds: '核心盟约', additionalBonds: '附加盟约', operators: '干员（含特殊单位）', recruitableOperators: '可招募干员',
  strategies: '策略', equipment: '装备', events: '机变条目', modes: '模式',
};

/** 游戏数据图鉴（B/C）；不依赖攻略引擎推导（D）。历史赛季 loadDerived===null 时只列数据链接。 */
export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const der = loadDerived(season);
  const s = d.season;
  const core = d.bonds.filter((b) => b.kind === 'core');
  const add = d.bonds.filter((b) => b.kind === 'additional');

  // every count is the length of the list the page itself shows; null = the season has no such list (the page says so)
  const diy = loadDiy(season);
  const areas: [string, string, number | null, string, string][] = [
    ['盟约', 'bonds', d.bonds.length, '个', '激活人数、效果和成员'],
    ['干员', 'operators', d.operators.length, '名', '特质、叠层和所属盟约'],
    ['自选干员', 'diy', diy?.candidates.length ?? null, '名候选', '能放进自选槽位的 6★'],
    ['策略', 'strategies', d.strategies.length, '个', '效果和关联的盟约'],
    ['装备', 'equipment', d.equipment.length, '件', '效果、融合和转职'],
    ['敌人', 'enemies', d.bosses?.length || null, '名领袖', '另有特训敌人和悬赏'],
    ['地图', 'maps', d.maps?.length || null, '张', '场地画面、装置和出怪'],
    ['机变', 'events', d.events.length, '条', '每条的选项和结果'],
    ['模式', 'modes', d.modes.length, '个', '盟约池、商店和回合'],
    // an in-season update with an archived earlier version: what changed (scripts/build/season_diff.py --auto)
    ...(fs.existsSync(path.join(process.cwd(), 'data', 'derived', season, 'changes.json')) ? [['版本变化', 'changes', null, '', '这次调整改了哪些数值'] as [string, string, number | null, string, string]] : []),
  ];

  // a few of the game's own pictures per area (none where the game has none: 机变, 模式, 自选)
  const firstWith = (kind: 'op' | 'strat' | 'equip', ids: string[]) => ids.filter((id) => assetPath(season, kind, id)).slice(0, 3);
  const thumbs = (kind: 'op' | 'strat' | 'equip' | 'enemy', ids: string[]) => ids.map((id) => <Thumb key={id} season={season} kind={kind} id={id} size={24} className="rounded-[4px] ring-2 ring-[var(--color-panel)]" />);
  const preview: Record<string, ReactNode> = {
    bonds: core.slice(0, 3).map((b) => <span key={b.id} className="rounded-[4px] ring-2 ring-[var(--color-panel)]"><BondBlock id={b.id} name={b.name} kind={b.kind} size={24} /></span>),
    operators: thumbs('op', firstWith('op', d.operators.map((o) => o.id))),
    strategies: thumbs('strat', firstWith('strat', d.strategies.map((x) => x.id))),
    equipment: thumbs('equip', firstWith('equip', d.equipment.map((x) => x.id))),
    enemies: thumbs('enemy', assetIds(season, 'enemy').slice(0, 3)),
    maps: [...new Set((d.maps ?? []).flatMap((m) => m.fields.flatMap((f) => f.units.map((u) => u.key))))].slice(0, 3).map((k) => <span key={k} className="inline-flex rounded-[4px] ring-2 ring-[var(--color-panel)]"><DeviceIcon k={k} size={24} /></span>),
  };

  const head = (
    <PageHead
      kicker="WIKI · 图鉴"
      title="图鉴"
      sub={<span className="zone-note" id="zone-wiki"><span>这里都是游戏数据，来自客户端解包和 PRTS，能对照的都逐条对过。只有一个来源或属于推测的会单独标出</span><span className="inline-flex gap-1"><Prov k="single" /><Prov k="guess" /></span></span>}
    />
  );

  const grid = (
    <Section title="全部图鉴" code="01" note="点开看每条的来源">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {areas.map(([label, key, count, unit, what]) => (
          <Link key={key} href={'/' + season + '/' + key + '/'} className="frame frame-hover cut block">
            <div className="cut flex h-full flex-col gap-1 bg-panel p-3">
              <div className="flex h-6 items-center justify-between gap-2">
                <span className="text-sm font-medium">{label}</span>
                {preview[key] && <span className="flex -space-x-1.5" aria-hidden="true">{preview[key]}</span>}
              </div>
              {count != null && <div className="text-xs text-muted"><b className="num text-[17px] font-semibold text-ink">{count}</b> {unit}</div>}
              <div className="mt-auto text-xs text-dim">{what}</div>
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
        <p className="mt-4 text-xs text-muted">该赛季仅列出可核实的游戏数据图鉴，不提供攻略分析。</p>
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
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3"><h2 className="text-[1.1875rem] font-semibold">盟约</h2><span className="text-xs text-muted">{core.length} 个核心盟约、{add.length} 个附加盟约</span></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {core.map((b) => (
            <a key={b.id} href={href.bond(season, b.id)} className="frame frame-hover cut block">
              <div className="cut flex h-full items-center gap-2 bg-panel p-2">
                <BondBlock id={b.id} name={b.name} kind={b.kind} size={32} />
                <div className="min-w-0"><div className="truncate text-sm">{b.name}</div><div className="num text-[11px] text-muted">{b.activation.count} 人激活，{b.memberIds.length} 名成员</div></div>
              </div>
            </a>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">{add.map((b) => <BondChip key={b.id} season={season} id={b.id} name={b.name} kind={b.kind} extra={b.activation.count + '人'} />)}</div>
      </section>

      <section className="mt-8 border border-line bg-panel/60 p-3 text-xs">
        <div className="mb-2 flex flex-wrap items-baseline gap-x-3"><h2 className="text-[1.1875rem] font-semibold">数据状态与来源</h2><span className="text-xs text-muted">每条数据的来源</span></div>
        <details className="mt-2">
          <summary className="cursor-pointer text-muted hover:text-ink">开放时间表、数据规模、数据来源</summary>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-1 text-muted">开放时间（计划与实际分列；标「单一来源」的只有一个非官方来源）</div>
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
