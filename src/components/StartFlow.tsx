'use client';
import { useEffect, useMemo, useState } from 'react';
import { BondChip } from './BondChip';
import { Prov } from './ui';
import type { StartData, StartArchetype } from '@/lib/start';

/**
 * 开局 decision flow: ① mark the bonds banned this match → ② pick a core bond → ③ see how the community plays it.
 * Honesty rules (same as the ban planner):
 *  - the site does not model ban rules; the visitor declares what is banned;
 *  - step ② only compares sets (which community-stacked additional bonds are still available): no score;
 *  - step ③ lists community archetypes (D) and strategies whose unpacked data names the bond (B), labelled as such.
 * State is mirrored into the URL (?ban=…&core=…) so a setup can be shared or bookmarked.
 */
/** a member's thumbnail for the 大盟约 cards (path resolved on the server) */
export interface Face { id: string; name: string; img: string }

export default function StartFlow({ season, data, faces = {} }: { season: string; data: StartData; faces?: Record<string, Face[]> }) {
  const [banned, setBanned] = useState<Set<string>>(() => new Set());
  const [core, setCore] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const bond = useMemo(() => new Map(data.bonds.map((b) => [b.id, b])), [data]);
  const bySlug = useMemo(() => new Map(data.bonds.map((b) => [b.slug, b.id])), [data]);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ids = (sp.get('ban') ?? '').split(',').map((s) => bySlug.get(s)).filter((x): x is string => !!x);
    if (ids.length) setBanned(new Set(ids));
    const c = bySlug.get(sp.get('core') ?? '');
    if (c && bond.get(c)?.kind === 'core') setCore(c);
    setReady(true);
  }, [bySlug, bond]);
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams();
    if (banned.size) q.set('ban', [...banned].map((id) => bond.get(id)!.slug).join(','));
    if (core) q.set('core', bond.get(core)!.slug);
    const s = q.toString();
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''));
  }, [banned, core, ready, bond]);

  const toggle = (id: string) => setBanned((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const cores = data.bonds.filter((b) => b.kind === 'core');
  const adds = data.bonds.filter((b) => b.kind === 'additional');
  // archetypes of a core bond: those not touched by a ban first, then by number of sources
  const ofCore = (id: string) => data.archetypes.filter((a) => a.bondIds.includes(id))
    .map((a) => ({ a, hit: a.bondIds.some((b) => b !== id && banned.has(b)) }))
    .sort((x, y) => Number(x.hit) - Number(y.hit) || y.a.sources - x.a.sources).map((x) => x.a);
  const outlook = cores.map((b, i) => {
    const strong = data.stacks[b.id] ?? [];
    return { b, i, strong, ok: strong.filter((x) => !banned.has(x)), out: strong.filter((x) => banned.has(x)), available: !banned.has(b.id), n: ofCore(b.id).length };
  }).sort((x, y) => Number(y.available) - Number(x.available) || x.out.length - y.out.length || x.i - y.i);
  const sel = core ? outlook.find((o) => o.b.id === core) ?? null : null;
  const name = (id: string) => bond.get(id)?.name ?? id;
  const bondHref = (id: string) => `/${season}/guides/bonds/${encodeURIComponent(bond.get(id)!.slug)}/`;

  const chipBtn = (id: string) => {
    const b = bond.get(id)!; const off = banned.has(id);
    return (
      <button key={id} type="button" data-ban={id} aria-pressed={off} onClick={() => toggle(id)} title={off ? '已标为被 ban，再点一下取消' : '点一下标为被 ban'}
        className={'rounded-[var(--r-sm)] text-[13px] transition-opacity ' + (off ? 'outline outline-1 outline-offset-1 outline-warn/70' : 'hover:opacity-80')}>
        <BondChip season={season} id={id} name={b.name} kind={b.kind} link={false} off={off} />
      </button>
    );
  };

  return (
    <div id="start-flow">
      {/* ① */}
      <section className="sec" aria-labelledby="sf-1">
        <div className="sec-h"><code>1</code><h2 id="sf-1">这一局 ban 了什么</h2><small>点一下标记为被 ban；没有 ban 或不确定就跳过</small></div>
        <div className="grid gap-3 md:grid-cols-[2fr_3fr]">
          <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3">
            <div className="mb-2 text-xs text-muted">大盟约</div>
            <div className="flex flex-wrap gap-1.5">{cores.map((b) => chipBtn(b.id))}</div>
          </div>
          <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3">
            <div className="mb-2 text-xs text-muted">小盟约</div>
            <div className="flex flex-wrap gap-1.5">{adds.map((b) => chipBtn(b.id))}</div>
          </div>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-dim">
          <span>已标记 <b className="num text-ink" id="sf-ban-count">{banned.size}</b> 个</span>
          {banned.size > 0 && <button type="button" id="sf-reset" className="text-accent hover:underline" onClick={() => setBanned(new Set())}>清空</button>}
          <span>解包数据里没有每局禁用哪些盟约的信息，不模拟 ban 规则。按实际可用的盟约勾选。</span>
        </p>
      </section>

      {/* ② */}
      <section className="sec" aria-labelledby="sf-2">
        <div className="sec-h"><code>2</code><h2 id="sf-2">选一个大盟约</h2><small><Prov k="exp" className="mr-1" />卡片上是社区常配的小盟约，被 ban 的越少越靠前</small></div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5">
          {outlook.map((o) => (
            <button key={o.b.id} type="button" data-core={o.b.id} aria-pressed={core === o.b.id} disabled={!o.available}
              onClick={() => setCore(core === o.b.id ? null : o.b.id)}
              className={'flex min-w-0 flex-col gap-2 rounded-[var(--r-lg)] border p-3 text-left transition-colors ' + (!o.available ? 'cursor-not-allowed border-line opacity-40' : core === o.b.id ? 'border-accent bg-accent/10 shadow-[inset_0_3px_0_var(--color-accent)]' : 'border-line bg-panel hover:border-ink')}>
              <span className="flex items-center justify-between gap-2">
                <BondChip season={season} id={o.b.id} name={o.b.name} kind="core" link={false} />
                <span className="num shrink-0 text-[11px] text-dim">{o.available ? o.n + ' 流派' : '已被 ban'}</span>
              </span>
              <span className="flex flex-wrap gap-1 text-xs">
                {o.strong.length === 0 && <span className="text-dim">语料中没有明确推荐</span>}
                {o.ok.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" link={false} small />)}
                {o.out.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" link={false} small off title="本局被 ban" />)}
              </span>
              {(faces[o.b.id]?.length ?? 0) > 0 && (
                <span className="mt-auto flex items-center gap-2 pt-1" title={'成员：' + faces[o.b.id].map((f) => f.name).join('、') + ' 等'}>
                  <span className="flex -space-x-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {faces[o.b.id].map((f) => <img key={f.id} src={f.img} alt="" loading="lazy" width={24} height={24} className="h-6 w-6 rounded-full bg-panel2 object-cover ring-2 ring-[var(--color-panel)]" />)}
                  </span>
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* ③ */}
      <section className="sec" aria-labelledby="sf-3" id="sf-result">
        <div className="sec-h"><code>3</code><h2 id="sf-3">{sel ? `【${sel.b.name}】怎么打` : '怎么打'}</h2>{sel && <small><Prov k="exp" className="mr-1" />社区流派，没实测过</small>}</div>
        {!sel ? (
          <p className="rounded-[var(--r-lg)] bg-panel2 px-4 py-3 text-sm text-muted">选好大盟约后，这里列出它的流派、几本停几回合、最终阵容和相关指令。</p>
        ) : (
          <div className="rise space-y-4" key={sel.b.id}>
            <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-muted">一般叠：</span>
                {sel.strong.length === 0 && <span className="text-dim">语料中没有明确推荐</span>}
                {sel.ok.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" />)}
                {sel.out.map((x) => <BondChip key={x} season={season} id={x} name={name(x)} kind="additional" off title="本局被 ban" />)}
                <a className="lnk ml-auto text-xs" href={bondHref(sel.b.id) + '#core-stacks'}>原帖引文 →</a>
              </div>
              {sel.out.length > 0 && <p className="mt-2 text-xs text-warn">常叠的 {sel.out.map(name).join('、')} 被 ban 了。{sel.ok.length === 0 ? '社区常用的搭配一个都不剩，建议换一个大盟约。' : '可以改叠剩下的，或换一个大盟约。'}</p>}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-medium text-ink">流派<span className="ml-2 text-[11px] font-normal text-muted">用到【{sel.b.name}】的社区打法 · 节奏为各阶段的回合与本数</span></h3>
              {ofCore(sel.b.id).length === 0 ? <p className="text-sm text-dim">没有收录以它为核心的社区流派。</p> : (
                <ul className="space-y-2" id="sf-archetypes">
                  {ofCore(sel.b.id).map((a) => <ArchetypeRow key={a.id} a={a} season={season} banned={banned} name={name} coreId={sel.b.id} />)}
                </ul>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-muted"><Prov k="data" title="游戏数据：解包 relateBondList" />点名这个盟约的指令</div>
                {(data.declared[sel.b.id] ?? []).length
                  ? <div className="flex flex-wrap gap-1">{data.declared[sel.b.id].map((s) => <a key={s.id} className="chip" href={`/${season}/strategies/${encodeURIComponent(s.slug)}/#analysis`}>{s.name}</a>)}</div>
                  : <span className="text-xs text-dim">游戏数据里没有指令点名它；上面流派里列的是玩家实际在用的指令。</span>}
              </div>
              <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
                <div className="mb-2 text-muted">继续</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <a className="lnk" href={bondHref(sel.b.id)}>引擎攻略与阵容 →</a>
                  <a className="lnk" href={`/${season}/calculator/?bonds=${encodeURIComponent(sel.b.id)}`}>用我的干员算阵容 →</a>
                  <a className="lnk" href={`/${season}/bonds/${encodeURIComponent(sel.b.slug)}/`}>图鉴数据 →</a>
                  <a className="lnk" href={`/${season}/guides/ban/`}>全部指令的证据链 →</a>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function ArchetypeRow({ a, season, banned, name, coreId }: { a: StartArchetype; season: string; banned: Set<string>; name: (id: string) => string; coreId: string }) {
  const others = a.bondIds.filter((b) => b !== coreId);
  const hit = others.filter((b) => banned.has(b));
  const base = `/${season}/guides/`;
  const primary = a.hasRun ? base + 'run/' + encodeURIComponent(a.slug) + '/' : base + 'community/' + encodeURIComponent(a.slug) + '/';
  return (
    <li className={'border bg-panel p-3 ' + (hit.length ? 'border-warn/40' : 'border-line')} data-archetype={a.id}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a className="lnk text-[15px] font-medium" href={primary}>{a.name}</a>
        {a.partial && <span className="tg y" title="来源或章节不足，只能当线索">线索</span>}
        <span className="flex flex-wrap gap-1 text-xs">{others.map((b) => <span key={b} className={'border px-1.5 ' + (banned.has(b) ? 'border-warn/50 text-warn line-through' : 'border-line2 text-muted')}>{name(b)}</span>)}</span>
        <span className="num ml-auto text-[11px] text-dim">{a.sources} 个来源</span>
      </div>
      {hit.length > 0 && <p className="mt-1 text-xs text-warn">这套打法用到的 {hit.map(name).join('、')} 本局被 ban。</p>}
      <dl className="mt-2 grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[4.5rem_1fr]">
        <dt className="text-xs text-muted sm:pt-0.5">节奏</dt>
        <dd className="min-w-0 break-words text-ink">{a.tempo.length ? a.tempo.join(' → ') : <span className="text-dim">未知</span>}</dd>
        <dt className="text-xs text-muted sm:pt-0.5">最终阵容</dt>
        <dd className="min-w-0 break-words text-ink">{a.lineup.length ? a.lineup.join('、') : <span className="text-dim">未知</span>}</dd>
        {a.strategies.length > 0 && <><dt className="text-xs text-muted sm:pt-0.5">指令</dt><dd className="flex min-w-0 flex-wrap gap-1">{a.strategies.map((s) => <a key={s.id} className="chip" href={`/${season}/strategies/${encodeURIComponent(s.slug)}/#analysis`}>{s.name}</a>)}</dd></>}
      </dl>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {a.hasRun && <a className="lnk" href={base + 'run/' + encodeURIComponent(a.slug) + '/'}>道中速查 →</a>}
        <a className="lnk" href={base + 'community/' + encodeURIComponent(a.slug) + '/'}>完整攻略 →</a>
      </div>
    </li>
  );
}
