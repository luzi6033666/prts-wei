import type { ReactNode } from 'react';
import { CORE_BOND_COLORS, bondColor, href } from '@/lib/format';

const slugOf = (id: string) => id.slice(id.indexOf('.') + 1);

/**
 * Bond marker: coloured first-character block + name. No official icons are used.
 * Uses a plain <a> and short CSS classes (.bchip, .c-<slug>) because it is repeated hundreds of times per page.
 */
export function BondChip({ season, id, name, kind, link = true, extra }: { season: string; id: string; name: string; kind: string; link?: boolean; extra?: string }) {
  const s = slugOf(id);
  const known = kind === 'core' && s in CORE_BOND_COLORS;
  const cls = 'bchip' + (known ? ' c-' + s : '');
  const style = kind === 'core' && !known ? ({ '--c': bondColor(id, kind) } as React.CSSProperties) : undefined;
  const inner = <><i>{name.slice(0, 1)}</i><span>{name}{extra && <small>{extra}</small>}</span></>;
  return link ? <a href={href.bond(season, id)} className={cls} style={style}>{inner}</a> : <span className={cls} style={style}>{inner}</span>;
}

/** CSS custom-property rules for core bond colours; rendered once in the root layout. */
export function BondColorStyle() {
  const css = Object.entries(CORE_BOND_COLORS).map(([k, c]) => '.c-' + k + '{--c:' + c + '}').join('');
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

export function BondBlock({ id, name, kind, size = 40 }: { id: string; name: string; kind: string; size?: number }) {
  const c = bondColor(id, kind);
  return (
    <span className="cut-sm inline-flex shrink-0 items-center justify-center font-bold" style={{ width: size, height: size, background: c + '26', color: c, border: '1px solid ' + c + '88', fontSize: size * 0.45 }}>
      {name.slice(0, 1)}
    </span>
  );
}

export function EntityLink({ to, children, sub }: { to: string; children: ReactNode; sub?: ReactNode }) {
  return <a href={to} className="chip">{children}{sub && <small>{sub}</small>}</a>;
}
