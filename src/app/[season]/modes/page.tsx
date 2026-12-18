import { BondChip } from '@/components/BondChip';
import { seasonMeta } from '@/lib/pageMeta';
import { SourceList } from '@/components/Sources';
import { Fragment } from 'react';
import { Missing, PageHead, Panel, Prov, Section, TableWrap } from '@/components/ui';
import { trophyIcons } from '@/lib/assets';
import { MODE_TYPE_LABEL, href } from '@/lib/format';
import { getView, seasonParams } from '@/lib/view';

// the trophy icons are drawn for the game's dark UI (white with a glow), so they sit on a dark tile in both themes
const TROPHY_TILE = '#1d1f23';
const RATE: Record<string, number> = { 低: 1, 中: 2, 高: 3 };

/** three rising bars, the first n filled: how fast a mode earns trophies */
function RateBars({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 14 12" width={14} height={12} aria-hidden="true" className="shrink-0">
      {[0, 1, 2].map((i) => <rect key={i} x={i * 5} y={8 - i * 4} width={3.5} height={4 + i * 4} rx={0.8} fill="currentColor" opacity={i < n ? 1 : 0.22} />)}
    </svg>
  );
}

type ModeT = ReturnType<typeof getView>['d']['modes'][number];
const NUMBERED = /^(.*?)(\d+)$/;
/** "1–4、7" from sorted level numbers */
function ranges(ns: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < ns.length; i++) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    out.push(j > i ? ns[i] + '–' + ns[j] : String(ns[i]));
    i = j;
  }
  return out.join('、');
}
/** consecutive numbered modes (规程等级1, 规程等级2 …) of the same type (and, for table rows, the same bonds) become one entry */
function groupModes(modes: ModeT[], sameBonds = true): { modes: ModeT[]; label: string; prefix: string | null }[] {
  const out: { modes: ModeT[]; label: string; prefix: string | null }[] = [];
  const bondKey = (m: ModeT) => [...m.activeBondIds].sort().join();
  for (const m of modes) {
    const k = NUMBERED.exec(m.name);
    const last = out[out.length - 1];
    const lm = last?.modes[last.modes.length - 1];
    const lk = lm ? NUMBERED.exec(lm.name) : null;
    if (k && lk && last.prefix === k[1] && +k[2] === +lk[2] + 1 && lm!.type === m.type && (!sameBonds || bondKey(lm!) === bondKey(m))) last.modes.push(m);
    else out.push({ modes: [m], label: m.name, prefix: k ? k[1] : null });
  }
  for (const g of out) if (g.modes.length > 1) g.label = g.prefix + ' ' + NUMBERED.exec(g.modes[0].name)![2] + '–' + NUMBERED.exec(g.modes[g.modes.length - 1].name)![2];
  return out;
}
/** mode names for a caption, numbered runs shortened: “险境模拟、绝境模拟、规程等级 5–20” */
const modeNames = (modes: ModeT[]) => groupModes(modes, false).map((g) => g.label).join('、');

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('模式一览', ({ d }, name) => `${name}的 ${d.modes.length} 个模式：代码、类型、解锁条件和启用的盟约。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const allBondIds = d.bonds.map((b) => b.id);
  const bondLinks = (ids: string[]) => <span className="inline-flex flex-wrap gap-1">{ids.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} small /> : <span key={b} className="num">{b}</span>; })}</span>;
  // modes whose shop level tables are identical are shown once
  const shopGroups = new Map<string, { modes: typeof d.modes; levels: NonNullable<(typeof d.modes)[number]['shopLevels']>[string][] }>();
  for (const m of d.modes) {
    if (!m.shopLevels || !Object.keys(m.shopLevels).length) continue;
    const levels = Object.values(m.shopLevels).sort((a, b) => a.shopLevel - b.shopLevel);
    const key = JSON.stringify(levels.map((l) => [l.shopLevel, l.initialUpgradePrice, l.charChessCount, l.itemCount]));
    const g = shopGroups.get(key) ?? { modes: [], levels };
    g.modes.push(m);
    shopGroups.set(key, g);
  }
  // 规程等级 ladder: the longest run of numbered modes; what changes from level to level is the leaders' HP
  const runs = groupModes(d.modes, false).filter((g) => g.modes.length >= 5).sort((a, b) => b.modes.length - a.modes.length);
  const lv = runs[0]?.modes ?? [];
  const num = (m: ModeT) => +NUMBERED.exec(m.name)![2];
  const bosses = (d.bosses ?? []).filter((b) => !b.isHidingBoss && lv[0] && b.hp[lv[0].id]);
  const ratio = (b: (typeof bosses)[number], id: string) => (b.hp[id] ?? 0) / b.hp[lv[0].id];
  // one multiple per mode, only if every leader agrees on it
  const mult = (id: string) => { const r = bosses.map((b) => ratio(b, id)); return r.length && r.every((x) => Math.abs(x - r[0]) < 0.001) ? r[0] : null; };
  const others = d.modes.filter((m) => !lv.includes(m) && m.type === 'MULTI');
  const ladder = lv.map((m) => {
    const x = mult(m.id);
    const same = x === null ? undefined : others.find((o) => { const y = mult(o.id); return y !== null && Math.abs(y - x) < 0.001; });
    const alt = /或解锁【(.+?)】/.exec(m.unlockText ?? '')?.[1] ?? null;
    const hidden = (d.bosses ?? []).filter((b) => b.isHidingBoss).some((b) => b.appearances.some((a) => a.modeId === m.id) && !b.hpUnusedModeIds.includes(m.id));
    return { m, n: num(m), x, same: same?.name ?? null, alt, bonds: m.activeBondIds.length, hidden };
  });
  const byBonds = [...new Set(ladder.map((l) => l.bonds))].map((k) => ({ k, ns: ladder.filter((l) => l.bonds === k).map((l) => l.n) }));
  const alts = [...new Set(ladder.map((l) => l.alt).filter((x): x is string => !!x))].map((a) => ({ a, ns: ladder.filter((l) => l.alt === a).map((l) => l.n) }));
  const onlyStep = ladder.filter((l) => !l.alt && l.n > 1).map((l) => l.n);
  const noHidden = ladder.filter((l) => !l.hidden).map((l) => l.n);
  const lvPrefix = runs[0]?.prefix ?? '';
  const trophy = d.season.trophyLevels ?? [];
  const icons = trophyIcons(season);
  const trophyModes = d.modes.filter((m) => m.trophyDesc);
  return (
    <div>
      <PageHead kicker="MODE INDEX" title="模式一览" sub={'共 ' + d.modes.length + ' 个模式。“未启用的盟约”是和本赛季全部 ' + allBondIds.length + ' 个盟约比出来的。'} />
      <TableWrap>
        <table className="tbl tbl-stack tbl-stack-row sm:min-w-[760px]" id="mode-table">
          <thead><tr><th>模式</th><th>代码</th><th>类型</th><th>解锁</th><th className="text-right">启用盟约</th><th>未启用的盟约</th></tr></thead>
          <tbody>
            {groupModes(d.modes).map(({ modes: g, label }) => {
              const m = g[0];
              const off = allBondIds.filter((b) => !m.activeBondIds.includes(b));
              const extra = m.activeBondIds.filter((b) => !allBondIds.includes(b));
              const code = g.length > 1 && m.code ? m.code + ' ~ ' + (g[g.length - 1].code ?? '').split('-').pop() : m.code;
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{label}</td>
                  <td className="num whitespace-nowrap text-accent">{code ?? '—'}</td>
                  <td className="whitespace-nowrap text-xs">{m.type ? (MODE_TYPE_LABEL[m.type] ?? m.type) : '—'}</td>
                  <td className={'text-xs text-muted max-sm:!block max-sm:!pr-3' + (g.length > 1 || m.unlockText ? '' : ' max-sm:!hidden')}>{g.length > 1 ? <a href="#levels" className="lnk">逐级通关，见下方</a> : m.unlockText ?? <span className="text-dim" title="游戏数据里没写解锁条件">—</span>}</td>
                  <td className="num sm:text-right" data-label="启用盟约">{m.activeBondIds.length}{off.length === 0 && extra.length === 0 && <span className="ml-1 text-[11px] text-muted">全部</span>}</td>
                  <td className={'text-xs max-sm:!block max-sm:!pr-3' + (off.length || extra.length ? '' : ' max-sm:!hidden')} data-label="未启用">{off.length ? bondLinks(off) : <span className="text-dim">—</span>}{extra.length > 0 && <div className="text-muted">另含：{bondLinks(extra)}</div>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>

      {ladder.length > 0 && (
        <Section id="levels" title={lvPrefix + ' 1–' + ladder[ladder.length - 1].n} note={<>每升一级，领袖生命值按同一个倍数放大，所有领袖都一样（以 1 级为 ×1）<Prov k="data" className="ml-1" /></>}>
          <ol className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" id="level-ladder">
            {ladder.map((l) => (
              <li key={l.m.id} className="rounded-[var(--r-md)] border border-line bg-panel px-1 py-2 text-center" title={l.m.name + '：' + (l.m.unlockText || '一开始就开放')}>
                <div className="num text-base font-semibold leading-none">{l.n}</div>
                <div className="num mt-1 text-xs text-muted">{l.x === null ? '—' : '×' + (Math.round(l.x * 100) / 100)}</div>
                {l.same && <div className="mt-0.5 truncate text-[10px] text-accent">同{l.same.replace(/模拟$/, '')}</div>}
              </li>
            ))}
          </ol>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            {ladder.some((l) => l.same) && <li>生命值和联合模拟对得上的：{ladder.filter((l) => l.same).map((l) => l.n + ' 级 = ' + l.same).join('，')}。</li>}
            {byBonds.length > 1 && <li>盟约：{byBonds.map((b) => ranges(b.ns) + ' 级启用 ' + b.k + ' 个').join('，')}。</li>}
            {noHidden.length > 0 && noHidden.length < ladder.length && <li>隐秘核心：{ranges(noHidden)} 级不出场。</li>}
            <li>解锁：每级通关上一级后开放{alts.length > 0 && <>；{alts.map((x) => ranges(x.ns) + ' 级也能靠解锁【' + x.a + '】开放').join('，')}</>}{onlyStep.length > 0 && alts.length > 0 && <>；{ranges(onlyStep)} 级只能逐级通关</>}。</li>
          </ul>
        </Section>
      )}

      {trophy.length > 0 && (
        <Section id="trophy" title="联合模拟奖杯" note="只有联合模拟结算时拿得到。累计数量决定奖杯等级，联合模拟里其他玩家能看到你的等级">
          <Panel inner="p-4 sm:p-5">
            <ol className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-8">
              {trophy.map((t, i) => {
                const icon = icons[t.iconId];
                const last = i === trophy.length - 1;
                return (
                  <li key={t.level} className="flex flex-col items-center gap-1.5" title={'第 ' + t.level + ' 级：累计 ' + t.count + ' 个奖杯' + (last ? '以上' : '起')}>
                    <span className="grid size-16 place-items-center rounded-lg" style={{ background: TROPHY_TILE }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {icon && <img src={icon.path} alt={'第 ' + t.level + ' 级奖杯'} width={56} height={56} loading="lazy" decoding="async" />}
                    </span>
                    <span className="num text-[15px] font-semibold leading-none">{t.count}{last && '+'}</span>
                    <span className="text-xs text-dim">第 {t.level} 级</span>
                  </li>
                );
              })}
            </ol>
            {trophyModes.length > 0 && (
              <div className="mt-5 border-t border-line pt-4 text-sm sm:flex sm:items-center sm:gap-x-5">
                <div className="mb-2 text-dim sm:mb-0">获取效率</div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:flex sm:gap-x-5">
                  {trophyModes.map((m) => (
                    <span key={m.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {m.name}
                      <span className="inline-flex items-center gap-1 text-muted"><RateBars n={RATE[m.trophyDesc!] ?? 0} />{m.trophyDesc}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Panel>
          <div className="mt-2">
            <SourceList refs={[
              { sourceId: 'src-gd-kengxxiao', ref: 'activity_table autoChessData.medalDataList' },
              { sourceId: 'src-gd-kengxxiao', ref: 'activity_table ' + d.season.actId + '.' + (d.season.versionId ?? '') + '.modeDataDict[].trophyDesc' },
              { sourceId: 'src-prts-main', ref: '联合成就奖杯与成就（规则说明）' },
            ]} />
          </div>
        </Section>
      )}

      <Section title="商店等级表" note="列名按游戏数据直译，含义没逐项核对。数值相同的模式合成一列">
        {shopGroups.size ? (() => {
          const gs = [...shopGroups.values()];
          const lvls = [...new Set(gs.flatMap((g) => g.levels.map((l) => l.shopLevel)))].sort((a, b) => a - b);
          const items = new Set(gs.flatMap((g) => g.levels.map((l) => l.itemCount)));
          const at = (g: (typeof gs)[number], n: number) => g.levels.find((l) => l.shopLevel === n);
          const noShop = d.modes.filter((m) => !m.shopLevels || !Object.keys(m.shopLevels).length);
          return (
            <>
              <div className="overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel">
                <table className="tbl max-sm:text-xs max-sm:[&_td]:px-2 max-sm:[&_th]:px-2" id="shop-table">
                  <thead>
                    <tr><th rowSpan={2}>等级</th>{gs.map((g, i) => <th key={i} colSpan={items.size > 1 ? 3 : 2} className="whitespace-normal text-center font-normal"><span className="font-semibold text-ink">{g.modes.length > 3 ? '其余 ' + g.modes.length + ' 个模式' : modeNames(g.modes)}</span></th>)}</tr>
                    <tr>{gs.map((g, i) => <Fragment key={i}><th className="text-right"><span className="sm:hidden">价格</span><span className="max-sm:hidden">升级价格</span></th><th className="text-right"><span className="sm:hidden">栏位</span><span className="max-sm:hidden">干员栏位</span></th>{items.size > 1 && <th className="text-right">装备栏位</th>}</Fragment>)}</tr>
                  </thead>
                  <tbody>
                    {lvls.map((n) => (
                      <tr key={n}>
                        <td className="num">{n}</td>
                        {gs.map((g, i) => { const l = at(g, n); return <Fragment key={i}><td className="num text-right">{l?.initialUpgradePrice ?? '—'}</td><td className="num text-right">{l?.charChessCount ?? '—'}</td>{items.size > 1 && <td className="num text-right">{l?.itemCount ?? '—'}</td>}</Fragment>; })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-dim">{gs.filter((g) => g.modes.length > 3).map((g, i) => <span key={i}>其余 {g.modes.length} 个模式：{modeNames(g.modes)}。</span>)}<span className="sm:hidden">“价格”即升级价格，“栏位”即干员栏位。</span>{items.size === 1 && <>装备栏位每级都是 {[...items][0]}。</>}{noShop.length > 0 && <>{modeNames(noShop)}没有商店等级表。</>}</p>
            </>
          );
        })() : <Missing reason="该赛季未收录商店等级表" />}
      </Section>
    </div>
  );
}
