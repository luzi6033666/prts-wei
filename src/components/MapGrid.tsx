import type { MapField, TileKind } from '@/lib/schema';

/** Fill colours per tile kind (legend order). */
export const TILE_STYLE: { kind: TileKind; fill: string; label: string; note?: string }[] = [
  { kind: 'road', fill: '#3f6f8f', label: '通路格', note: '可部署（近战/远程均可），地面敌人经过' },
  { kind: 'fence', fill: '#4c6b48', label: '路旁地面格', note: '可部署（近战/远程均可），地面敌人不可通行' },
  { kind: 'wall', fill: '#8a6a32', label: '高台', note: '仅远程可部署' },
  { kind: 'terrain', fill: '#7a4aa0', label: '特殊地形', note: '可部署，见地图说明' },
  { kind: 'floor', fill: '#2b3238', label: '不可部署地面', note: '敌人可通行' },
  { kind: 'blocked', fill: '#14181b', label: '禁区/障碍' },
  { kind: 'bench', fill: '#6b5a2a', label: '整备区（推断）', note: 'tile_achand' },
  { kind: 'equip', fill: '#4e4270', label: '装备区（推断）', note: 'tile_acbag' },
  { kind: 'spawn', fill: '#b8322a', label: '敌人出发点' },
  { kind: 'goal', fill: '#2a74c9', label: '防守点' },
  { kind: 'tele_in', fill: '#c56a1a', label: '传送入口' },
  { kind: 'tele_out', fill: '#169a85', label: '传送出口' },
  { kind: 'other', fill: '#555', label: '其他' },
];
const FILL = new Map(TILE_STYLE.map((t) => [t.kind, t.fill]));

/** Static SVG of one field. One <path> per tile kind keeps the markup small. r = row from the top, c = column. */
export function MapGrid({ f, cell = 28, labels = true, units = true, className = '', title }: { f: MapField; cell?: number; labels?: boolean; units?: boolean; className?: string; title?: string }) {
  const kindOf = new Map(f.palette.map((p) => [p.ch, p.kind]));
  const paths = new Map<TileKind, string>();
  f.grid.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const k = kindOf.get(row[c]) ?? 'other';
      if (k === 'void') continue;
      paths.set(k, (paths.get(k) ?? '') + 'M' + c + ' ' + r + 'h1v1h-1z');
    }
  });
  const pad = labels ? 0.8 : 0;
  const W = f.width + pad;
  const H = f.height + pad;
  const shown = units ? f.units.filter((u) => !u.hidden) : [];
  return (
    <svg viewBox={-pad + ' ' + -pad + ' ' + W + ' ' + H} width={W * cell} height={H * cell} className={className} role="img" aria-label={title ?? '地图格子'} style={{ maxWidth: 'none' }}>
      {title && <title>{title}</title>}
      {[...paths.entries()].map(([k, d]) => <path key={k} d={d} fill={FILL.get(k)} />)}
      <path d={Array.from({ length: f.width + 1 }, (_, c) => 'M' + c + ' 0V' + f.height).join('') + Array.from({ length: f.height + 1 }, (_, r) => 'M0 ' + r + 'H' + f.width).join('')} stroke="#0b0b0c" strokeWidth={0.04} fill="none" />
      {labels && Array.from({ length: f.width }, (_, c) => <text key={'c' + c} x={c + 0.5} y={-0.25} fontSize={0.38} textAnchor="middle" fill="#7f8891" fontFamily="monospace">{c}</text>)}
      {labels && Array.from({ length: f.height }, (_, r) => <text key={'r' + r} x={-0.4} y={r + 0.62} fontSize={0.38} textAnchor="middle" fill="#7f8891" fontFamily="monospace">{r}</text>)}
      {shown.map((u, i) => (
        <g key={i}>
          <rect x={u.c + 0.18} y={u.r + 0.18} width={0.64} height={0.64} fill="#ffd802" fillOpacity={0.85} stroke="#0b0b0c" strokeWidth={0.04} />
          <text x={u.c + 0.5} y={u.r + 0.64} fontSize={0.42} textAnchor="middle" fill="#0b0b0c">{(u.name ?? '?').slice(0, 1)}</text>
        </g>
      ))}
    </svg>
  );
}
