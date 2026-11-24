import type { ReactNode } from 'react';
import { CORE_BOND_COLORS, bondColor, href } from '@/lib/format';
import ICONS from '@/lib/bond-icons.json';

const slugOf = (id: string) => id.slice(id.indexOf('.') + 1);
const HAS_ICON = new Set<string>(ICONS as string[]);

/**
 * Bond marker: the in-game bond icon on the bond's colour block + name. The icon is a small self-hosted
 * thumbnail (scripts/build/fetch_bond_icons.mjs, credited on /sources/) drawn through a CSS mask, so its colour
 * follows the theme; a bond without an icon falls back to the first character of its name.
 * Uses a plain <a> and short CSS classes (.bchip, .c-<slug>, .bi-<slug>) because it is repeated hundreds of times per page.
 */
export function BondChip({ season, id, name, kind, link = true, extra, small = false, off = false, title }: {
  season: string; id: string; name: string; kind: string; link?: boolean; extra?: string;
  /** dense rows (lists, tables) */ small?: boolean;
  /** excluded / banned: struck through and faded */ off?: boolean;
  title?: string;
}) {
  const s = slugOf(id);
  const known = kind === 'core' && s in CORE_BOND_COLORS;
  const cls = 'bchip' + (known ? ' c-' + s : '') + (small ? ' sm' : '') + (off ? ' off' : '');
  const style = kind === 'core' && !known ? ({ '--c': bondColor(id, kind) } as React.CSSProperties) : undefined;
  const mark = HAS_ICON.has(s) ? <i className={'ic bi-' + s} aria-hidden="true" /> : <i>{name.slice(0, 1)}</i>;
  const inner = <>{mark}<span>{name}{extra && <small>{extra}</small>}</span></>;
  return link ? <a href={href.bond(season, id)} className={cls} style={style} title={title}>{inner}</a> : <span className={cls} style={style} title={title}>{inner}</span>;
}

/** CSS custom-property rules for core bond colours and bond icons; rendered once in the root layout. */
export function BondColorStyle() {
  const css = Object.entries(CORE_BOND_COLORS).map(([k, c]) => '.c-' + k + '{--c:' + c + '}').join('')
    + (ICONS as string[]).map((s) => '.bi-' + s + '{--i:url(/img/bond/' + s + '.webp)}').join('');
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

export function BondBlock({ id, name, kind, size = 40 }: { id: string; name: string; kind: string; size?: number }) {
  const c = bondColor(id, kind);
  const s = slugOf(id);
  const icon = HAS_ICON.has(s);
  return (
    <span className={'bblock inline-flex shrink-0 items-center justify-center font-bold' + (icon ? ' ic bi-' + s : '')} style={{ width: size, height: size, background: c, color: '#0b0b0c', fontSize: size * 0.45 }} aria-hidden={icon ? 'true' : undefined}>
      {icon ? null : name.slice(0, 1)}
    </span>
  );
}

/** img: thumbnail path from assetPath() (server side; this file is also used by client components, so it never reads the manifest itself) */
export function EntityLink({ to, children, sub, img }: { to: string; children: ReactNode; sub?: ReactNode; img?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <a href={to} className={img ? 'chip pl-0' : 'chip'}>{img && <img src={img} alt="" loading="lazy" className="th" />}{children}{sub && <small>{sub}</small>}</a>;
}
