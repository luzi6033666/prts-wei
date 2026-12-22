import { NoIcon } from '@/components/NoIcon';
import { Thumb } from '@/components/Thumb';
import { seasonMeta } from '@/lib/pageMeta';
import type { ReactNode } from 'react';
import BossHpTable, { type HpRow } from '@/components/BossHpTable';
import { SourceList } from '@/components/Sources';
import { Missing, PageHead, Section, Tag } from '@/components/ui';
import { assetPath } from '@/lib/assets';
import { DAMAGE_LABEL, bossSlug, enemyHref, enemySlug, leaderRows } from '@/lib/enemies';
import { href } from '@/lib/format';
import type { Enemy } from '@/lib/schema';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('领袖与敌人', ({ d }, name) => d.bosses?.length || d.enemies?.length
  ? `${name}的领袖在各模式的生命值，以及特训敌人和悬赏敌人的名单。`
  : `${name}没有收录领袖与敌人数据。`);

function Icon({ src, name, size = 28 }: { src: string | null; name: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 rounded-[4px] bg-panel2" style={{ width: size, height: size }} title={name} />
    : <NoIcon size={size} />;
}

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const bosses = d.bosses ?? [];
  const enemies = d.enemies ?? [];
  const types = d.enemyTypes ?? [];
  if (!bosses.length && !enemies.length) {
    return <div><PageHead kicker="ENEMY INDEX" title="领袖与敌人" /><Missing reason="该赛季未收录领袖与敌人数据" /></div>;
  }
  const hpModes = d.modes.filter((m) => bosses.some((b) => m.id in b.hp));
  const leaders = leaderRows(bosses);
  const rows: HpRow[] = leaders.map(({ base, hidden }) => ({
    href: enemyHref(season, bossSlug(base)), name: base.name, icon: assetPath(season, 'enemy', base.enemyId),
    hp: hpModes.map((m) => (m.id in base.hp && !base.hpUnusedModeIds.includes(m.id) ? base.hp[m.id] : null)),
    hidden: hidden ? { href: enemyHref(season, bossSlug(hidden)), hp: hpModes.map((m) => (m.id in hidden.hp && !hidden.hpUnusedModeIds.includes(m.id) ? hidden.hp[m.id] : null)) } : null,
  }));
  const init = Math.max(0, hpModes.findIndex((m) => m.id === 'mode.mode_multi_normal'));
  const bounty = enemies.filter((e) => !e.categories.includes('special') && e.categories.includes('bounty'));
  const byStrategy = enemies.filter((e) => e.categories.every((c) => c === 'strategy'));
  const strategies = d.strategies.filter((s) => byStrategy.some((e) => e.strategies?.some((x) => x.strategyId === s.id)));
  const srcIds = [...new Set([...bosses, ...enemies].flatMap((e) => e.sources.map((s) => s.sourceId)))];
  const allCross = [...bosses, ...enemies].every((e) => e.crossVerified);
  const lnk = (e: Enemy) => <a href={enemyHref(season, enemySlug(e))} className="inline-flex items-center gap-1 align-middle hover:text-accent"><Thumb season={season} kind="enemy" id={e.enemyId} />{e.name}</a>;
  const chip = (e: Enemy, extra?: ReactNode) => (
    <a key={e.id} href={enemyHref(season, enemySlug(e))} className="flex min-w-0 items-center gap-2 rounded-[var(--r-md)] border border-line bg-panel px-2 py-1 hover:border-accent">
      <Icon src={assetPath(season, 'enemy', e.enemyId)} name={e.name} />
      <span className="min-w-0">
        <span className="block truncate text-sm">{e.name}</span>
        <span className="block truncate text-[11px] text-dim">{e.damageType.map((x) => DAMAGE_LABEL[x] ?? x).join('/')}{extra}</span>
      </span>
    </a>
  );
  return (
    <div>
      <PageHead kicker="ENEMY INDEX" title="领袖与敌人"
        sub={<span>领袖 {leaders.length} 名（另有 {bosses.length - leaders.length} 个“隐秘核心”形态）· 特训敌人 {enemies.length - bounty.length - byStrategy.length} 种 · 仅出现在悬赏中的敌人 {bounty.length} 种{byStrategy.length > 0 && ` · 策略带来的敌人 ${byStrategy.length} 种`}。{allCross && <span className="ml-1">名单与生命值已与 PRTS 逐条比对一致。</span>}</span>} />
      <div className="mb-4 text-xs"><SourceList refs={srcIds} /></div>

      <Section title="领袖生命值" code="L-01" note="“隐秘核心”是领袖的另一种形态，只在隐秘核心回合出场">
        <BossHpTable modes={hpModes.map((m) => ({ id: m.id, name: m.name }))} rows={rows} initial={init} />
        <p className="mt-2 text-xs text-dim">“—”表示该领袖不在这个模式出场（游戏数据里仍有数值）。入门协议的领袖生命值游戏数据里没有。攻击、防御等属性见各领袖详情页。</p>
      </Section>

      <Section title="特训敌人" code="L-02" note="按游戏里的特训类型分组。“主”是会被随机抽中的特训敌人，“随行”是跟着它一起出现的普通或精英敌人">
        <nav aria-label="特训类型" className="mb-4 flex flex-wrap gap-1.5" id="enemy-types">
          {types.map((t) => <a key={t.type} href={'#type-' + t.type} className="rounded-[var(--r-md)] border border-line bg-panel px-2 py-1 text-xs text-muted hover:border-line2 hover:text-ink">{t.name.replace('特训敌人·', '')}</a>)}
        </nav>
        <div className="space-y-5">
          {types.map((t) => {
            const list = enemies.filter((e) => e.special.some((x) => x.type === t.type));
            const main = list.filter((e) => e.special.some((x) => x.type === t.type && x.role === 'main'));
            const att = list.filter((e) => !main.includes(e));
            const half = (e: Enemy) => e.special.find((x) => x.type === t.type && x.role === 'main')?.isInFirstHalf;
            return (
              <div key={t.type} id={'type-' + t.type} className="scroll-mt-[calc(var(--nav-h)+12px)]">
                <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="font-semibold">{t.name.replace('特训敌人·', '')}</h3>
                  <span className="text-xs text-muted">{t.description}</span>
                  <span className="num text-[11px] text-dim">主 {main.length} · 随行 {att.length}</span>{t.random && t.random.count > 0 && <span className="num cursor-help text-[11px] text-dim underline decoration-dotted underline-offset-2" title={'游戏数据 specialEnemyRandomTypeDict：count = ' + t.random.count + '，countSingle = ' + t.random.countSingle + '。含义没核实，可能是联合与个人模式每次抽几个。'}>抽取数 {t.random.count} / {t.random.countSingle}</span>}
                </div>
                <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
                  {main.map((e) => chip(e, <> · {half(e) ? '前半' : '后半'}</>))}
                </div>
                {att.length > 0 && <p className="mt-1.5 text-xs leading-6 text-muted">随行：{att.map((e, i) => <span key={e.id}>{i > 0 && '、'}{lnk(e)}</span>)}</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-dim">“前半 / 后半”按游戏数据直译，推测指前半段和后半段回合，具体怎么划分没核实。“抽取数”两个数字是游戏数据原值，含义没核实。</p>
      </Section>

      <Section title="仅在悬赏中出现的敌人" code="L-03" note="机变阶段“敌人轮选”里由悬赏效果加进来的敌人">
        <p className="text-sm leading-7">{bounty.map((e, i) => <span key={e.id}>{i > 0 && '、'}{lnk(e)}</span>)}</p>
        <p className="mt-2 text-xs text-dim">悬赏效果的完整列表见 <a className="lnk" href={href.season(season) + 'events/'}>机变阶段</a>。</p>
      </Section>
      {byStrategy.length > 0 && (
        <Section title="策略带来的敌人" code="L-04">
          <p className="text-sm leading-7">{byStrategy.map((e, i) => <span key={e.id}>{i > 0 && '、'}{lnk(e)}</span>)}</p>
          <p className="mt-2 text-xs text-dim">你或队友选了{strategies.map((s, i) => <span key={s.id}>{i > 0 && '、'}<a className="lnk" href={href.strat(season, s.id)}>{s.name}</a></span>)}才会遇到。</p>
        </Section>
      )}
    </div>
  );
}