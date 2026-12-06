'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { bondColor, href, tierLabel } from '@/lib/format';
import { BondBlock } from './BondChip';

export type GType = 'bond' | 'op' | 'strat' | 'equip';
/** img: thumbnail path for operators, strategies and equipment (set on the server from the asset manifest) */
export interface GNode { n: string; t: GType; k?: string; tier?: number; img?: string }
export interface GGroup { label: string; ids: string[]; w?: number[] }
export interface GraphData {
  nodes: Record<string, GNode>; adj: Record<string, GGroup[]>; defaultFocus: string;
  /** what the latest update removed, for a shared ?focus= that no longer resolves: id -> name, kind; with the update's
   *  label and the version before it (whose graph still has them) */
  gone?: { label: string; prev: string; ids: Record<string, { name: string; kind: GType }> };
}

const TYPE_LABEL: Record<GType, string> = { bond: '盟约', op: '干员', strat: '策略', equip: '装备' };
const TYPE_COLOR: Record<GType, string> = { bond: 'var(--color-accent)', op: 'var(--color-dim)', strat: 'var(--color-accent2)', equip: 'var(--color-conf-d)' };
const nodeColor = (id: string, nd: GNode) => (nd.t === 'bond' ? bondColor(id, nd.k ?? 'additional') : TYPE_COLOR[nd.t]);
const linkFor = (season: string, id: string, t: GType) => (t === 'bond' ? href.bond(season, id) : t === 'op' ? href.op(season, id) : t === 'strat' ? href.strat(season, id) : href.equip(season, id));

const W = 1000, H = 720, CX = 500, CY = 360;

export default function GraphExplorer({ season, data }: { season: string; data: GraphData }) {
  const [focus, setFocus] = useState(data.defaultFocus);
  const [hover, setHover] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);   // a ?focus= the latest update removed
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get('focus');
    if (f && data.nodes[f]) setFocus(f);
    else if (f && data.gone?.ids[f]) setMissing(f);
  }, [data.nodes, data.gone]);
  const go = (id: string) => {
    if (!data.nodes[id]) return;
    setFocus(id);
    setMissing(null);
    const u = new URL(window.location.href);
    u.searchParams.set('focus', id);
    window.history.replaceState(null, '', u.toString());
  };

  const groups = data.adj[focus] ?? [];
  const center = data.nodes[focus];
  const options = useMemo(() => {
    const by: Record<GType, [string, GNode][]> = { bond: [], op: [], strat: [], equip: [] };
    for (const [id, nd] of Object.entries(data.nodes)) by[nd.t].push([id, nd]);
    for (const k of Object.keys(by) as GType[]) by[k].sort((a, b) => (a[1].tier ?? 0) - (b[1].tier ?? 0) || a[1].n.localeCompare(b[1].n, 'zh'));
    return by;
  }, [data.nodes]);

  const layout = useMemo(() => {
    const nonEmpty = groups.filter((g) => g.ids.length);
    const weights = nonEmpty.map((g) => Math.max(g.ids.length, 2));
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    const gap = nonEmpty.length > 1 ? 0.18 : 0;
    const usable = Math.PI * 2 - gap * nonEmpty.length;
    let a0 = -Math.PI / 2;
    const placed: { gi: number; id: string; x: number; y: number; w?: number }[] = [];
    const labels: { gi: number; x: number; y: number; text: string }[] = [];
    nonEmpty.forEach((g, gi) => {
      const span = (usable * weights[gi]) / total;
      const n = g.ids.length;
      const rings = n > 14 ? 3 : n >= 2 ? 2 : 1;
      g.ids.forEach((id, i) => {
        const a = a0 + (span * (i + 0.5)) / n;
        const rr = 165 + (i % rings) * 82;   // chips are wider than the old dots: keep them inside the frame
        placed.push({ gi, id, x: CX + Math.cos(a) * rr * 1.15, y: CY + Math.sin(a) * rr, w: g.w?.[i] });
      });
      const am = a0 + span / 2;
      labels.push({ gi, x: CX + Math.cos(am) * 112 * 1.2, y: CY + Math.sin(am) * 96, text: g.label + ' ' + n });
      a0 += span + gap;
    });
    return { placed, labels, nonEmpty };
  }, [groups]);

  // a node: the same icon chip as everywhere else on the site (game thumbnail, bond icon), positioned over the SVG lines
  const icon = (id: string, nd: GNode, size = 20) => (nd.t === 'bond'
    ? <BondBlock id={id} name={nd.n} kind={nd.k ?? 'additional'} size={size} />
    // eslint-disable-next-line @next/next/no-img-element
    : nd.img ? <img src={nd.img} alt="" loading="lazy" className="th" style={size !== 20 ? { width: size, height: size } : undefined} /> : null);
  const pct = (v: number, of: number) => (v / of) * 100 + '%';

  const gone = missing && data.gone ? data.gone.ids[missing] : null;
  return (
    <div>
      {gone && (
        <p id="graph-gone" className="mb-3 rounded-[var(--r-lg)] border-l-2 border-warn bg-warn/5 px-3 py-2 text-sm text-ink">
          {TYPE_LABEL[gone.kind]}{gone.name}在 {data.gone!.label}后{gone.kind === 'op' ? '暂离' : '移除'}了，现在的关系图里没有。下面显示的是默认中心。
          <a className="lnk ml-1" href={`/${data.gone!.prev}/graph/?focus=${encodeURIComponent(missing!)}`}>看调整前的关系图 →</a>
        </p>
      )}
      <div className="mb-3 flex flex-col gap-2 rounded-[var(--r-lg)] border border-line bg-panel p-3 md:flex-row md:flex-wrap md:items-center md:gap-4">
        {(['bond', 'op', 'strat', 'equip'] as GType[]).map((t) => (
          <label key={t} className="flex items-center gap-1.5 text-xs text-muted">
            {TYPE_LABEL[t]}
            <select aria-label={'选择' + TYPE_LABEL[t] + '作为关系图中心'} value={center?.t === t ? focus : ''} onChange={(e) => e.target.value && go(e.target.value)} className="max-w-[12rem] rounded-[var(--r-sm)] border border-field bg-panel px-1.5 py-1 text-xs text-ink outline-none focus:border-accent">
              <option value="">选择{TYPE_LABEL[t]}…</option>
              {options[t].map(([id, nd]) => <option key={id} value={id}>{nd.tier ? tierLabel(nd.tier) + ' ' : ''}{nd.n}</option>)}
            </select>
          </label>
        ))}
        <span className="text-xs text-dim">点外围的节点，就换成以它为中心。</span>
      </div>

      {center && (
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <div className="overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel">
            <div className="relative min-w-[760px]" style={{ aspectRatio: W + ' / ' + H }}>
              <svg viewBox={'0 0 ' + W + ' ' + H} className="absolute inset-0 h-full w-full" aria-hidden="true">
                {layout.placed.map((p) => {
                  const nd = data.nodes[p.id];
                  const on = hover === p.id;
                  return <line key={'l' + p.gi + p.id} x1={CX} y1={CY} x2={p.x} y2={p.y} stroke={on ? nodeColor(p.id, nd) : 'var(--color-line2)'} strokeWidth={on ? 2 : 1} />;
                })}
                {layout.labels.map((l) => (
                  <text key={'gl' + l.gi} x={l.x} y={l.y} textAnchor="middle" fontSize="13" fill="var(--color-dim)" paintOrder="stroke" stroke="var(--color-panel)" strokeWidth={4}>{l.text}</text>
                ))}
              </svg>
              {layout.placed.map((p) => {
                const nd = data.nodes[p.id];
                return (
                  <button key={'n' + p.gi + p.id} type="button" onClick={() => go(p.id)} onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.id)} onBlur={() => setHover(null)}
                    title={TYPE_LABEL[nd.t] + '：' + nd.n + (p.w ? '（共有 ' + p.w + ' 名干员）' : '')}
                    className={'chip absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-panel shadow-sm hover:border-accent hover:text-accent' + (nd.t === 'bond' || nd.img ? ' pl-0.5' : '')}
                    style={{ left: pct(p.x, W), top: pct(p.y, H) }}>
                    {icon(p.id, nd)}{nd.n}{p.w ? <small className="num">×{p.w}</small> : null}
                  </button>
                );
              })}
              <Link href={linkFor(season, focus, center.t)} title={'打开' + center.n + '的详情页'}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-[var(--r-md)] border-2 bg-panel px-3 py-2 shadow-sm hover:text-accent"
                style={{ left: pct(CX, W), top: pct(CY, H), borderColor: nodeColor(focus, center) }}>
                {icon(focus, center, 32)}
                <span className="flex flex-col leading-tight"><span className="text-[11px] text-dim">{TYPE_LABEL[center.t]}</span><span className="text-base font-semibold">{center.n}</span></span>
              </Link>
            </div>
          </div>
          <div className="space-y-3">
            <div className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
              <div className="text-xs text-dim">中心</div>
              <Link href={linkFor(season, focus, center.t)} className="mt-1 inline-flex items-center gap-1.5 text-accent hover:underline">{icon(focus, center)}{center.n} 详情 →</Link>
            </div>
            {groups.some((g) => !g.ids.length) && (
              <p className="px-1 text-xs text-dim">没有{groups.filter((g) => !g.ids.length).map((g) => g.label).join('、')}。</p>
            )}
            {groups.filter((g) => g.ids.length).map((g) => (
              <div key={g.label} className="rounded-[var(--r-lg)] border border-line bg-panel p-3">
                <div className="mb-1.5 text-xs text-dim">{g.label}（{g.ids.length}）</div>
                {g.ids.length ? (
                  <div className="flex flex-wrap gap-1">
                    {g.ids.map((id, i) => { const nd = data.nodes[id]; return nd ? (
                      <button key={id} type="button" onClick={() => go(id)} className={'chip hover:border-accent hover:text-accent' + (nd.t === 'bond' || nd.img ? ' pl-0.5' : '')} title={'以' + nd.n + '为中心'}>
                        {icon(id, nd)}{nd.n}{g.w?.[i] ? <small className="num">×{g.w[i]}</small> : null}
                      </button>
                    ) : null; })}
                  </div>
                ) : <span className="text-xs text-dim">无</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
