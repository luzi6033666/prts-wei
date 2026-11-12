import Link from 'next/link';
import { bondColor, href } from '@/lib/format';

/** Bond marker: coloured first-character block + name. No official icons are used. */
export function BondChip({ season, id, name, kind, link = true, extra }: { season: string; id: string; name: string; kind: string; link?: boolean; extra?: string }) {
  const c = bondColor(id, kind);
  const body = (
    <span className="inline-flex items-stretch border text-xs leading-5" style={{ borderColor: c + '66' }} title={(kind === 'core' ? '核心盟约' : '附加盟约') + '【' + name + '】'}>
      <span className="px-1 font-semibold" style={{ background: c + '33', color: c }}>{name.slice(0, 1)}</span>
      <span className="px-1.5 text-ink">{name}{extra && <span className="num ml-1 text-muted">{extra}</span>}</span>
    </span>
  );
  return link ? <Link href={href.bond(season, id)} className="hover:brightness-125">{body}</Link> : body;
}

export function BondBlock({ id, name, kind, size = 40 }: { id: string; name: string; kind: string; size?: number }) {
  const c = bondColor(id, kind);
  return (
    <span className="cut-sm inline-flex shrink-0 items-center justify-center font-bold" style={{ width: size, height: size, background: c + '26', color: c, border: '1px solid ' + c + '88', fontSize: size * 0.45 }}>
      {name.slice(0, 1)}
    </span>
  );
}

export function EntityLink({ to, children, sub }: { to: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Link href={to} className="inline-flex items-center gap-1 border border-line2 bg-panel2 px-1.5 text-xs leading-5 hover:border-accent hover:text-accent">
      {children}{sub && <span className="text-muted">{sub}</span>}
    </Link>
  );
}
