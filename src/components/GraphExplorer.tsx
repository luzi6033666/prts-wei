'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { bondColor, href, tierLabel } from '@/lib/format';

export type GType = 'bond' | 'op' | 'strat' | 'equip';
export interface GNode { n: string; t: GType; k?: string; tier?: number }
export interface GGroup { label: string; ids: string[]; w?: number[] }
export interface GraphData { nodes: Record<string, GNode>; adj: Record<string, GGroup[]>; defaultFocus: string }

const TYPE_LABEL: Record<GType, string> = { bond: '盟约', op: '干员', strat: '策略', equip: '装备' };
const TYPE_COLOR: Record<GType, string> = { bond: 'var(--color-accent)', op: 'var(--color-dim)', strat: 'var(--color-accent2)', equip: 'var(--color-conf-d)' };
const nodeColor = (id: string, nd: GNode) => (nd.t === 'bond' ? bondColor(id, nd.k ?? 'additional') : TYPE_COLOR[nd.t]);
const linkFor = (season: string, id: string, t: GType) => (t === 'bond' ? href.bond(season, id) : t === 'op' ? href.op(season, id) : t === 'strat' ? href.strat(season, id) : href.equip(season, id));

const W = 1000, H = 720, CX = 500, CY = 360;

export default function GraphExplorer({ season, data }: { season: string; data: GraphData }) {
  const [focus, setFocus] = useState(data.defaultFocus);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get('focus');
    if (f && data.nodes[f]) setFocus(f);
  }, [data.nodes]);
  const go = (id: string) => {
    if (!data.nodes[id]) return;
    setFocus(id);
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
        const rr = 180 + (i % rings) * 85;
        placed.push({ gi, id, x: CX + Math.cos(a) * rr * 1.3, y: CY + Math.sin(a) * rr, w: g.w?.[i] });
      });
      const am = a0 + span / 2;
      labels.push({ gi, x: CX + Math.cos(am) * 120 * 1.25, y: CY + Math.sin(am) * 105, text: g.label + ' ' + n });
      a0 += span + gap;
    });
    return { placed, labels, nonEmpty };
  }, [groups]);

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 border border-line bg-panel/80 p-3 md:flex-row md:flex-wrap md:items-center md:gap-4">
        {(['bond', 'op', 'strat', 'equip'] as GType[]).map((t) => (
          <label key={t} className="flex items-center gap-1 text-[11px] text-muted">
            {TYPE_LABEL[t]}
            <select aria-label="选择关系图中心" value={center?.t === t ? focus : ''} onChange={(e) => e.target.value && go(e.target.value)} className="max-w-[12rem] border border-line2 bg-panel px-1.5 py-0.5 text-xs text-ink outline-none focus:border-accent">
              <option value="">选择{TYPE_LABEL[t]}…</option>
              {options[t].map(([id, nd]) => <option key={id} value={id}>{nd.tier ? tierLabel(nd.tier) + ' ' : ''}{nd.n}</option>)}
            </select>
          </label>
        ))}
        <span className="text-[11px] text-dim">点击外围节点可切换中心；关系全部来自数据 ID 关联，不做文本模糊匹配。</span>
      </div>

      {center && (
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <div className="overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel">
            <svg viewBox={'0 0 ' + W + ' ' + H} className="block h-auto w-full min-w-[640px]" role="img" aria-label={'以' + center.n + '为中心的关系图'}>
              <defs>
                <pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="var(--color-line)" strokeOpacity="0.55" strokeWidth="1" /></pattern>
              </defs>
              <rect width={W} height={H} fill="url(#g)" />
              <ellipse cx={CX} cy={CY} rx={175 * 1.3} ry={175} fill="none" stroke="var(--color-line2)" strokeDasharray="3 6" />
              <ellipse cx={CX} cy={CY} rx={335 * 1.3} ry={335} fill="none" stroke="var(--color-line)" strokeDasharray="3 6" />
              {layout.placed.map((p) => {
                const nd = data.nodes[p.id];
                const active = hover === p.id;
                return <line key={'l' + p.gi + p.id} x1={CX} y1={CY} x2={p.x} y2={p.y} stroke={active ? nodeColor(p.id, nd) : 'var(--color-line2)'} strokeWidth={active ? 1.6 : 1} />;
              })}
              {layout.labels.map((l) => (
                <text key={'gl' + l.gi} x={l.x} y={l.y} textAnchor="middle" fontSize="12" fill="var(--color-dim)">{l.text}</text>
              ))}
              {layout.placed.map((p) => {
                const nd = data.nodes[p.id];
                const c = nodeColor(p.id, nd);
                const right = p.x >= CX;
                return (
                  <g key={'n' + p.gi + p.id} className="cursor-pointer" onClick={() => go(p.id)} onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(null)}>
                    <title>{TYPE_LABEL[nd.t] + '：' + nd.n + (p.w ? '（共享 ' + p.w + '）' : '')}</title>
                    {nd.t === 'bond' ? <rect x={p.x - 7} y={p.y - 7} width={14} height={14} rx={3} fill={c} fillOpacity={0.28} stroke={c} /> : nd.t === 'op' ? <circle cx={p.x} cy={p.y} r={6} fill="var(--color-panel)" stroke={c} strokeWidth={1.5} /> : <polygon points={(p.x) + ',' + (p.y - 7) + ' ' + (p.x + 7) + ',' + p.y + ' ' + p.x + ',' + (p.y + 7) + ' ' + (p.x - 7) + ',' + p.y} fill="var(--color-panel)" stroke={c} strokeWidth={1.5} />}
                    <text x={p.x + (right ? 11 : -11)} y={p.y + 4} textAnchor={right ? 'start' : 'end'} fontSize="13" fill={hover === p.id ? c : 'var(--color-ink)'}>{nd.n}{p.w ? ' ×' + p.w : ''}</text>
                  </g>
                );
              })}
              <g>
                <polygon points={(CX - 70) + ',' + (CY - 26) + ' ' + (CX + 62) + ',' + (CY - 26) + ' ' + (CX + 70) + ',' + (CY - 18) + ' ' + (CX + 70) + ',' + (CY + 26) + ' ' + (CX - 62) + ',' + (CY + 26) + ' ' + (CX - 70) + ',' + (CY + 18)} fill="var(--color-panel)" stroke={nodeColor(focus, center)} strokeWidth={1.5} />
                <text x={CX} y={CY - 6} textAnchor="middle" fontSize="11" fill="var(--color-dim)">{TYPE_LABEL[center.t]}</text>
                <text x={CX} y={CY + 14} textAnchor="middle" fontSize="16" fontWeight={600} fill={nodeColor(focus, center)}>{center.n}</text>
              </g>
            </svg>
          </div>
          <div className="space-y-3">
            <div className="border border-line bg-panel p-3 text-sm">
              <div className="text-[11px] text-muted">中心节点</div>
              <Link href={linkFor(season, focus, center.t)} className="text-accent hover:underline">{center.n} 详情 →</Link>
            </div>
            {groups.map((g) => (
              <div key={g.label} className="border border-line bg-panel p-3">
                <div className="mb-1 text-[11px] text-muted">{g.label}（{g.ids.length}）</div>
                {g.ids.length ? (
                  <div className="flex flex-wrap gap-1">
                    {g.ids.map((id, i) => { const nd = data.nodes[id]; return nd ? (
                      <button key={id} type="button" onClick={() => go(id)} className="border border-line2 px-1.5 text-xs leading-5 hover:border-accent hover:text-accent" style={{ borderLeftColor: nodeColor(id, nd), borderLeftWidth: 3 }}>
                        {nd.n}{g.w?.[i] ? <span className="num ml-1 text-muted">×{g.w[i]}</span> : null}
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