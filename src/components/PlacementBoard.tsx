/**
 * SVG battlefield with suggested placements. Pure render (server or client).
 */
import type { FieldLite, Placement } from '@/engine/placement';
import { DIR_ARROW } from '@/engine/placement';

const COLOR: Record<string, string> = { road: '#3a3424', fence: '#1f3a36', wall: '#2c3440', floor: '#15191d', bench: '#1b2128', equip: '#1b2128', spawn: '#5a2020', goal: '#1f3f5a', tele_in: '#40305a', tele_out: '#40305a', blocked: '#0d1012', void: '#0b0e10', terrain: '#2a3a24' };

export function PlacementBoard({ field, placements, names, cell = 34 }: { field: FieldLite; placements: Placement[]; names: Record<string, string>; cell?: number }) {
  const pal = new Map(field.palette.map((p) => [p.ch, p]));
  const W = field.width * cell, H = field.height * cell;
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} style={{ background: COLOR.blocked }} width={W} height={H} role="img" aria-label="站位示意图" className="max-w-none">
        {field.grid.map((row, r) => [...row].map((ch, c) => {
          const p = pal.get(ch);
          if (!p || p.kind === 'blocked' || p.kind === 'void') return null;
          const fill = COLOR[p.kind] ?? '#15191d';
          return <rect key={r + '-' + c} x={c * cell} y={r * cell} width={cell - 1} height={cell - 1} fill={fill} stroke={p && p.deploy !== 'none' && p.kind !== 'bench' && p.kind !== 'equip' ? '#39424b' : 'none'} />;
        }))}
        {(field.spawns ?? []).map(([r, c], i) => <text key={'s' + i} x={c * cell + cell / 2} y={r * cell + cell / 2 + 4} fontSize={10} textAnchor="middle" fill="#ff8a7a">出</text>)}
        {(field.goals ?? []).map(([r, c], i) => <text key={'g' + i} x={c * cell + cell / 2} y={r * cell + cell / 2 + 4} fontSize={10} textAnchor="middle" fill="#7ab8ff">防</text>)}
        {placements.map((p) => (
          <g key={p.opId}>
            <rect x={p.c * cell + 2} y={p.r * cell + 2} width={cell - 5} height={cell - 5} fill="#ffd80226" stroke="#ffd802" />
            <text x={p.c * cell + cell / 2} y={p.r * cell + cell / 2 - 2} fontSize={9} textAnchor="middle" fill="#f3f4ef">{(names[p.opId] ?? '').slice(0, 3)}</text>
            <text x={p.c * cell + cell / 2} y={p.r * cell + cell - 6} fontSize={10} textAnchor="middle" fill="#22bbff">{DIR_ARROW[p.dir]}</text>
          </g>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted">
        <span><i className="mr-1 inline-block h-2 w-3" style={{ background: COLOR.road }} />敌人路线</span>
        <span><i className="mr-1 inline-block h-2 w-3" style={{ background: COLOR.fence }} />可部署（非路线）</span>
        <span><i className="mr-1 inline-block h-2 w-3" style={{ background: COLOR.wall }} />仅远程</span>
        <span className="text-[#ff8a7a]">出 = 出发点</span><span className="text-[#7ab8ff]">防 = 防守点</span><span className="text-accent2">箭头 = 朝向</span>
      </div>
    </div>
  );
}