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

/**
 * Preset devices. The game gives them no avatar; the icon it shows is the device's skill icon (PRTS 装置技能), fetched
 * to public/img/device/<key>.webp by scripts/build/fetch_device_icons.mjs. 盟约寒风 and 沼泽控制 have no icon at all
 * (技能_无), so they get a drawn glyph (16×16, stroked) on the same dark tile.
 */
const DEVICE_IMG = new Set(['trap_1105_accrate', 'trap_1106_achplat', 'trap_013_blower', 'trap_196_cnnon']);
const DEVICE_GLYPH: Record<string, string> = {
  // snowflake
  trap_1112_acblzd: 'M8 1.8v12.4M2.6 4.9l10.8 6.2M2.6 11.1l10.8-6.2M6.2 2.8L8 4.4l1.8-1.6M6.2 13.2L8 11.6l1.8 1.6',
  // swamp: water lines with reeds
  trap_098_mire: 'M1.8 11.2c1.4-1 2.8-1 4.1 0s2.8 1 4.1 0 2.8-1 4.2 0M3.2 14c1.2-.8 2.4-.8 3.6 0s2.4.8 3.6 0M5 9V3.5M8.6 9V2.2M12 9V4.4',
};
/** devices whose facing matters (wind direction, firing direction); the others are all UP in the level data */
const DIRECTIONAL = new Set(['trap_013_blower', 'trap_196_cnnon']);
const DIR_LABEL: Record<string, string> = { UP: '上', DOWN: '下', LEFT: '左', RIGHT: '右' };
const DEVICE_TILE = '#26282d';
const DEVICE_EDGE = '#e2b35e';

export const deviceImg = (key: string) => (DEVICE_IMG.has(key) ? '/img/device/' + key + '.webp' : null);

/** Device icon for legends and lists (HTML). */
export function DeviceIcon({ k, size = 18 }: { k: string; size?: number }) {
  const img = deviceImg(k);
  // eslint-disable-next-line @next/next/no-img-element
  if (img) return <img src={img} alt="" width={size} height={size} className="inline-block shrink-0 rounded-[3px]" loading="lazy" decoding="async" />;
  const g = DEVICE_GLYPH[k];
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className="inline-block shrink-0 rounded-[3px]" style={{ background: DEVICE_TILE }}>
      {g ? <path d={g} fill="none" stroke="#e8e9ec" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" transform="translate(1.6 1.6) scale(.8)" /> : <rect x={5} y={5} width={6} height={6} rx={1} fill="#e8e9ec" />}
    </svg>
  );
}

/** small triangle on the cell edge the device faces */
function arrow(c: number, r: number, dir: string) {
  const cx = c + 0.5, cy = r + 0.5;
  switch (dir) {
    case 'DOWN': return `M${cx - 0.17} ${r + 0.86}L${cx + 0.17} ${r + 0.86}L${cx} ${r + 1.06}z`;
    case 'UP': return `M${cx - 0.17} ${r + 0.14}L${cx + 0.17} ${r + 0.14}L${cx} ${r - 0.06}z`;
    case 'LEFT': return `M${c + 0.14} ${cy - 0.17}L${c + 0.14} ${cy + 0.17}L${c - 0.06} ${cy}z`;
    default: return `M${c + 0.86} ${cy - 0.17}L${c + 0.86} ${cy + 0.17}L${c + 1.06} ${cy}z`;
  }
}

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
      {shown.map((u, i) => {
        const img = deviceImg(u.key);
        const glyph = DEVICE_GLYPH[u.key];
        const dir = DIRECTIONAL.has(u.key) ? u.direction : undefined;
        const x = u.c + 0.12, y = u.r + 0.12, s = 0.76;
        return (
          <g key={i}>
            <title>{(u.name ?? u.key) + (dir ? '，朝' + (DIR_LABEL[dir] ?? dir) : '') + '（第 ' + u.r + ' 行第 ' + u.c + ' 列）'}</title>
            <rect x={x} y={y} width={s} height={s} rx={0.1} fill={DEVICE_TILE} stroke={DEVICE_EDGE} strokeWidth={0.05} />
            {img ? <image href={img} x={x + 0.04} y={y + 0.04} width={s - 0.08} height={s - 0.08} preserveAspectRatio="xMidYMid meet" />
              : glyph ? <path d={glyph} transform={'translate(' + (x + 0.1) + ' ' + (y + 0.1) + ') scale(' + (s - 0.2) / 16 + ')'} fill="none" stroke="#e8e9ec" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
                : <rect x={u.c + 0.4} y={u.r + 0.4} width={0.2} height={0.2} fill="#e8e9ec" />}
            {dir && <path d={arrow(u.c, u.r, dir)} fill={DEVICE_EDGE} stroke={DEVICE_TILE} strokeWidth={0.03} />}
          </g>
        );
      })}
    </svg>
  );
}
