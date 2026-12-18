import { seasonMeta } from '@/lib/pageMeta';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { BondChip } from '@/components/BondChip';
import { Thumb } from '@/components/Thumb';
import { OpLink, names } from '@/components/analysis/common';
import { GameText, Missing, PageHead, Prov, Section, TechText } from '@/components/ui';
import { getSources } from '@/lib/data';
import { href } from '@/lib/format';
import { currentBlock } from '@/lib/versions';
import { getView, seasonParams } from '@/lib/view';
import { enemyHref } from '@/lib/enemies';

export const dynamicParams = false;
export const generateStaticParams = seasonParams;
export const generateMetadata = seasonMeta('版本变化', ({ d }, name) => loadChanges(d.season.id)
  ? `${name}赛季中途的更新调整改了什么：盟约、干员、装备、策略和领袖，调整前后逐项对比。`
  : `${name}没有赛季中途的调整存档，没有可对比的旧版本。`);

type Change = { id: string; name: string; fields: Record<string, { before: unknown; after: unknown }> };
type Kind = { added: { id: string; name: string }[]; removed: { id: string; name: string }[]; changed: Change[] };
interface Changes { old: string; new: string; archive?: { label: string; until: string | null }; kinds: Record<string, Kind> }

/** data/derived/<season>/changes.json: this season against its newest archive (scripts/build/season_diff.py --auto) */
function loadChanges(season: string): Changes | null {
  const p = path.join(process.cwd(), 'data', 'derived', season, 'changes.json');
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as Changes) : null;
}

/** 调整前 / 调整后, side by side on wide screens */
function BeforeAfter({ before, after }: { before: ReactNode; after: ReactNode }) {
  return (
    <div className="mt-2 grid gap-2 text-sm md:grid-cols-2">
      <div className="rounded-[var(--r-md)] bg-panel2 px-3 py-2 text-muted"><div className="mb-1 text-[11px] text-dim">调整前</div>{before}</div>
      <div className="rounded-[var(--r-md)] border border-line px-3 py-2"><div className="mb-1 text-[11px] text-accent">调整后</div>{after}</div>
    </div>
  );
}
const Card = ({ children }: { children: ReactNode }) => <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3">{children}</div>;
/** the game writes some numbers as display tags ({showtag_value_1}); fill them from the effect's parameters, as the build
 *  does for current data, so an archived text compares with the current one */
const fillTags = (t: unknown, params: Record<string, unknown> | undefined) => typeof t === 'string' && params
  ? t.replace(/\{showtag_([a-z_]+?)_\d+\}/g, (m, k: string) => (typeof params[k] === 'number' ? String(params[k]) : m)) : t;
const text = (x: unknown) => (typeof x === 'string' && x ? <GameText text={x} /> : <span className="text-dim">—</span>);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const c = loadChanges(season);
  if (!c) return (<div><PageHead kicker="WIKI · 版本变化" title="版本变化" /><Missing reason="这一季没有赛季中途的调整存档，没有可对比的旧版本" /></div>);
  const old = c.old;
  const cur = names(season);
  const prev = names(old);
  const k = (x: string): Kind => c.kinds[x] ?? { added: [], removed: [], changed: [] };
  const bondChip = (id: string, s = season) => { const b = (s === season ? cur : prev).bond.get(id); return b ? <BondChip key={id} season={s} id={id} name={b.name} kind={b.kind} small /> : null; };
  const modeName = new Map(d.modes.map((m) => [m.id, m.name]));
  const bonds = k('bonds').changed;
  const ops = k('operators');
  const label = c.archive?.label ?? '旧版本';
  // the announcement of the block in force (data/version-notes.json → season.versions[].sources), not a hard-coded post
  const blockSources = currentBlock(d.season)?.sources ?? d.season.dates.balanceUpdate?.sources ?? [];
  const official = getSources().find((x) => x.id.startsWith('src-official') && blockSources.includes(x.id))?.url ?? null;
  return (
    <div>
      <PageHead kicker="WIKI · 版本变化" title={(c.archive?.label.match(/（(.+?)调整前）/)?.[1].trim() ?? '') + ' 更新调整：改了什么'}
        sub={<>把调整前的存档（<a className="lnk" href={'/' + old + '/'}>{d.season.name} {label}</a>）和现在的游戏数据逐项对比得出，只列游戏数据里看得到的变化。<Prov k="data" className="ml-1" />{official && <> <a className="lnk" href={official} target="_blank" rel="noopener noreferrer">官方更新公告</a></>}</>} />

      <Section id="bonds" title="盟约" note={`${bonds.filter((b) => b.fields.effect).length} 个盟约效果变了，${bonds.filter((b) => b.fields.memberIds).length} 个盟约成员变了`}>
        <div className="space-y-3">
          {bonds.filter((b) => b.fields.effect).map((b) => {
            const e = b.fields.effect as { before: { textGame: string; blackboard: Record<string, unknown> }; after: { textGame: string; blackboard: Record<string, unknown> } };
            const keys = [...new Set([...Object.keys(e.before.blackboard ?? {}), ...Object.keys(e.after.blackboard ?? {})])].filter((x) => JSON.stringify(e.before.blackboard?.[x]) !== JSON.stringify(e.after.blackboard?.[x]));
            // numbers are shown; internal template references (strings) only counted: they mean nothing to a reader
            const isNum = (v: unknown) => v === undefined || typeof v === 'number';
            const nums = keys.filter((x) => isNum(e.before.blackboard?.[x]) && isNum(e.after.blackboard?.[x]));
            const refs = keys.length - nums.length;
            return (
              <Card key={b.id}>
                <div className="flex flex-wrap items-center gap-2">{bondChip(b.id)}<a className="lnk ml-auto text-xs" href={href.bond(season, b.id)}>盟约页 →</a></div>
                {e.before.textGame !== e.after.textGame ? <BeforeAfter before={text(e.before.textGame)} after={text(e.after.textGame)} /> : <p className="mt-2 text-sm text-muted">文字没变，数值变了。</p>}
                {nums.length > 0 && (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-muted hover:text-ink">数值变化（{nums.length} 项）</summary>
                    <ul className="mt-1 space-y-0.5 text-muted">{nums.map((x) => <li key={x}><TechText text={x} />：<span className="num">{String(e.before.blackboard?.[x] ?? '—')} → {String(e.after.blackboard?.[x] ?? '—')}</span></li>)}</ul>
                  </details>
                )}
                {refs > 0 && <p className="mt-1 text-xs text-dim">另有 {refs} 处效果模板换了。</p>}
              </Card>
            );
          })}
        </div>
        {bonds.some((b) => b.fields.memberIds) && (
          <div className="mt-4 overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel">
            <table className="tbl tbl-stack">
              <thead><tr><th>盟约</th><th>新加入</th><th>离开</th></tr></thead>
              <tbody>{bonds.filter((b) => b.fields.memberIds).map((b) => {
                const m = b.fields.memberIds as { before: string[]; after: string[] };
                const inn = m.after.filter((x) => !m.before.includes(x)); const out = m.before.filter((x) => !m.after.includes(x));
                return (<tr key={b.id}><td>{bondChip(b.id)}</td>
                  <td data-label="加入"><span className="flex flex-wrap gap-1">{inn.length ? inn.map((x) => <OpLink key={x} season={season} id={x} />) : <span className="text-dim">—</span>}</span></td>
                  <td data-label="离开"><span className="flex flex-wrap gap-1">{out.length ? out.map((x) => <OpLink key={x} season={season} id={x} />) : <span className="text-dim">—</span>}</span></td></tr>);
              })}</tbody>
            </table>
          </div>
        )}
      </Section>

      <Section id="operators" title="干员" note={`新加入 ${ops.added.length} 名，暂离 ${ops.removed.length} 名，${ops.changed.filter((x) => x.fields.bondIds).length} 名换了盟约，${ops.changed.filter((x) => x.fields.trait).length} 名改了特质`}>
        {(ops.added.length > 0 || ops.removed.length > 0) && (
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {ops.added.length > 0 && <span className="flex flex-wrap items-center gap-1"><span className="text-dim">新加入</span>{ops.added.map((x) => <OpLink key={x.id} season={season} id={x.id} />)}</span>}
            {ops.removed.length > 0 && <span className="flex flex-wrap items-center gap-1"><span className="text-dim">暂离</span>{ops.removed.map((x) => <OpLink key={x.id} season={season} id={x.id} />)}</span>}
          </div>
        )}
        {ops.changed.some((x) => x.fields.bondIds) && (
          <div className="mb-4 overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel">
            <table className="tbl tbl-stack tbl-stack-row">
              <thead><tr><th>干员</th><th>调整前</th><th>调整后</th></tr></thead>
              <tbody>{ops.changed.filter((x) => x.fields.bondIds).map((x) => {
                const f = x.fields.bondIds as { before: string[]; after: string[] };
                return (<tr key={x.id}><td><OpLink season={season} id={x.id} /></td>
                  <td><span className="flex flex-wrap gap-1 opacity-70">{f.before.map((b) => bondChip(b, old))}</span></td>
                  <td><span className="flex flex-wrap items-center gap-1"><span className="text-dim max-sm:inline sm:hidden">→</span>{f.after.map((b) => bondChip(b))}</span></td></tr>);
              })}</tbody>
            </table>
          </div>
        )}
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {ops.changed.filter((x) => x.fields.trait).map((x) => {
            const f = x.fields.trait as { before: { base: string; elite: string }; after: { base: string; elite: string } };
            const eliteChanged = f.before.elite !== f.after.elite && f.after.elite !== f.after.base;
            return (
              <Card key={x.id}>
                <OpLink season={season} id={x.id} />
                <BeforeAfter before={<>{text(f.before.base)}{eliteChanged && <div className="mt-1 text-xs">精锐：{text(f.before.elite)}</div>}</>}
                  after={<>{text(f.after.base)}{eliteChanged && <div className="mt-1 text-xs">精锐：{text(f.after.elite)}</div>}</>} />
              </Card>
            );
          })}
        </div>
      </Section>

      {(k('strategies').changed.length > 0 || k('equipment').changed.length > 0) && (
        <Section id="strategies" title="策略和装备">
          <div className="space-y-3">
            {k('strategies').changed.map((x) => {
              const hp = x.fields.initialHp as { before: number; after: number } | undefined;
              const ef = x.fields.effect as { before: string; after: string } | undefined;
              return (
                <Card key={x.id}>
                  <div className="flex flex-wrap items-center gap-2"><a className="inline-flex items-center gap-1 lnk font-medium" href={href.strat(season, x.id)}><Thumb season={season} kind="strat" id={x.id} />{x.name}</a>
                    {hp && <span className="num text-sm">初始生命 {hp.before} → <b>{hp.after}</b></span>}
                    {x.fields.skill && <span className="text-xs text-muted">使用方式也变了</span>}</div>
                  {ef && <BeforeAfter before={text(ef.before)} after={text(ef.after)} />}
                </Card>
              );
            })}
            {k('equipment').changed.map((x) => {
              const ef = x.fields.effect as { before: { base: string; advanced: string }; after: { base: string; advanced: string } } | undefined;
              const pa = x.fields.params as { before: Record<string, unknown>; after: Record<string, unknown> } | undefined;
              if (ef && pa) { ef.before.base = fillTags(ef.before.base, pa.before) as string; ef.after.base = fillTags(ef.after.base, pa.after) as string; }
              return (
                <Card key={x.id}>
                  <a className="inline-flex items-center gap-1 lnk font-medium" href={href.equip(season, x.id)}><Thumb season={season} kind="equip" id={x.id} />{x.name}</a>
                  {ef && <BeforeAfter before={<>{text(ef.before.base)}{ef.before.advanced && <div className="mt-1 text-xs">进阶：{text(ef.before.advanced)}</div>}</>}
                    after={<>{text(ef.after.base)}{ef.after.advanced && <div className="mt-1 text-xs">进阶：{text(ef.after.advanced)}</div>}</>} />}
                </Card>
              );
            })}
          </div>
        </Section>
      )}

      {k('bosses').changed.length > 0 && (
        <Section id="bosses" title="领袖生命值" note="各领袖在每个模式的生命值变成原来的几倍；括号里是倍数不同的模式">
          <div className="overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel">
            <table className="tbl tbl-stack tbl-stack-row">
              <thead><tr><th>领袖</th><th>倍数</th><th className="text-right">险境模拟</th></tr></thead>
              <tbody>{k('bosses').changed.map((x) => {
                const h = x.fields.hp as { before: Record<string, number>; after: Record<string, number> };
                const groups = new Map<number, string[]>();
                for (const [m, v] of Object.entries(h.before)) if (v && h.after[m]) { const r = Math.round((h.after[m] / v) * 1000) / 1000; groups.set(r, [...(groups.get(r) ?? []), m]); }
                const sorted = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
                const boss = d.bosses?.find((b) => b.id === x.id);
                const nm = 'mode.mode_multi_normal';
                return (<tr key={x.id}>
                  <td><a className="lnk" href={enemyHref(season, x.id.replace(/^boss\./, ''))}>{x.name}</a>{boss?.isHidingBoss && <span className="ml-1 text-xs text-dim">隐秘核心</span>}</td>
                  <td className="num"><b>×{sorted[0]?.[0]}</b>{sorted.slice(1).map(([r, ms]) => <span key={r} className="ml-1 text-xs text-muted">（{ms.length > 3 ? ms.length + ' 个模式' : ms.map((m) => modeName.get(m) ?? m).join('、')} ×{r}）</span>)}</td>
                  <td className="num sm:text-right" data-label="险境模拟">{h.before[nm]?.toLocaleString() ?? '—'} → {h.after[nm]?.toLocaleString() ?? '—'}</td>
                </tr>);
              })}</tbody>
            </table>
          </div>
        </Section>
      )}

      {(k('enemies').added.length + k('enemies').removed.length + k('enemies').changed.length + k('maps').changed.length) > 0 && (
        <Section id="enemies" title="敌人和地图">
          <ul className="space-y-1.5 text-sm">
            {k('enemies').added.length > 0 && <li><span className="text-dim">新出现：</span>{k('enemies').added.map((x) => x.name).join('、')}</li>}
            {k('enemies').removed.length > 0 && <li><span className="text-dim">不再出现：</span>{k('enemies').removed.map((x) => x.name).join('、')}</li>}
            {k('enemies').changed.map((x) => {
              const sp = x.fields.special as { before: { type: string; typeName: string; randomWeight: number }[]; after: { type: string; typeName: string; randomWeight: number }[] } | undefined;
              const w = sp?.before.map((b) => ({ b, a: sp.after.find((y) => y.type === b.type) })).filter((p) => p.a && p.a.randomWeight !== p.b.randomWeight) ?? [];
              if (!w.length) return <li key={x.id}>{x.name}：特训设置变了</li>;
              return <li key={x.id}>{x.name}：{w.map(({ b, a }) => `${b.typeName.replace('特训敌人·', '')}特训的随机权重 ${b.randomWeight} → ${a!.randomWeight}${a!.randomWeight === 0 ? '（不再被抽到）' : ''}`).join('；')}</li>;
            })}
            {k('maps').changed.filter((x) => x.fields.weight).map((x) => {
              const w = x.fields.weight as { before: number; after: number };
              return <li key={x.id}>{x.name}：出现权重 {w.before} → {w.after}</li>;
            })}
          </ul>
        </Section>
      )}

      {(k('diy').added.length + k('diy').removed.length) > 0 && (
        <Section id="diy" title="自选候选">
          <ul className="space-y-1 text-sm">
            {k('diy').added.length > 0 && <li><span className="text-dim">新增：</span>{k('diy').added.map((x) => x.name).join('、')}</li>}
            {k('diy').removed.length > 0 && <li><span className="text-dim">移除：</span>{k('diy').removed.map((x) => x.name).join('、')}</li>}
          </ul>
        </Section>
      )}
    </div>
  );
}
