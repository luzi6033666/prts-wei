import type { Confidence } from '@/lib/schema';
import { sourceMap } from '@/lib/view';
import { cnDay, prtsPagesOf } from '@/lib/prts';
import { Missing, Prov } from './ui';

type SourceRef = { sourceId: string; ref?: string };

/**
 * Source versions as players read them: client version and data date instead of commit hashes and wiki revision ids
 * (those stay in the title tooltip). Unknown shapes are shown as they are.
 */
export function humanVersion(v: string | undefined | null): string | null {
  if (!v || v === '—') return null;
  let m = v.match(/^[0-9a-f]{7,} · Client ([\d.]+) · Data (\d{2})-(\d{2})-(\d{2})/);
  if (m) return '客户端 ' + m[1] + ' · 20' + m[2] + '-' + m[3] + '-' + m[4];
  m = v.match(/^[0-9a-f]{7,} · Client ([\d.]+) · (\d{4}-\d{2}-\d{2})/);
  if (m) return '客户端 ' + m[1] + ' · ' + m[2];
  m = v.match(/^[0-9a-f]{7,} · (\d{4}-\d{2}-\d{2})$/);
  if (m) return m[1];
  m = v.match(/^rev \d+ · (\d{4}-\d{2}-\d{2})$/);
  if (m) return m[1] + ' 版';
  if (/^rev \d+$/.test(v)) return null;
  return v;
}

/** Server component: resolves source ids against data/sources.json. Refs to the same source are merged into one line. */
export function SourceList({ refs }: { refs: (SourceRef | string)[] }) {
  const m = sourceMap();
  if (!refs.length) return <Missing reason="无来源记录" />;
  const groups = new Map<string, string[]>();
  for (const r of refs) {
    const ref = typeof r === 'string' ? { sourceId: r } : r;
    const g = groups.get(ref.sourceId) ?? [];
    if (ref.ref && !g.includes(ref.ref)) g.push(ref.ref);
    groups.set(ref.sourceId, g);
  }
  // where in the source (table keys, file paths, post ids) goes into the tooltip, not the page text
  return (
    <ul className="space-y-1 text-xs">
      {[...groups.entries()].map(([id, subs]) => {
        const s = m.get(id);
        // PRTS pages fetched one by one: the revision of the sub-page this entry comes from, not one date for the record
        const pages = prtsPagesOf(id, subs);
        const v = pages ? (pages.length ? [...new Set(pages.map((p) => cnDay(p.timestamp)))].sort().join('、') + ' 版' : null) : humanVersion(s?.version);
        const tip = [...(pages?.length ? pages.map((p) => `${p.section} rev ${p.revid} · ${cnDay(p.timestamp)}`) : [s?.version]), ...subs].filter(Boolean).join('\n');
        return (
          <li key={id} className="flex flex-wrap items-center gap-x-2" title={tip || undefined} data-refs={subs.length || undefined}>
            {s?.grade === 'D' && <Prov k={id === 'src-lab-analysis' ? 'calc' : 'exp'} />}
            {s?.url ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="src">{s.name}</a> : <span>{s?.name ?? id}</span>}
            {v && <span className="num text-dim">{v}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function Provenance({ p }: { p: { sources: SourceRef[]; crossVerified: boolean; confidence: Confidence; verifiedAt: string } }) {
  const check = p.crossVerified
    ? <span className="inline-flex items-center gap-1.5 text-ink"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="text-accent"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>解包数据和 PRTS 逐条一致</span>
    : p.confidence === 'A'
      ? <span className="text-ink">官方说明 / 游戏内实测</span>
      : p.confidence === 'C'
        ? <span className="inline-flex items-center gap-2"><Prov k="single" /><span className="text-muted">只有一个来源，未能交叉核对</span></span>
        : p.confidence === 'D'
          ? <span className="inline-flex items-center gap-2"><Prov k="exp" /><span className="text-muted">没实测过</span></span>
          : <span className="text-ink">解包数据</span>;
  return (
    <div className="space-y-2 text-sm">
      <div className="space-y-0.5" data-check={p.crossVerified ? 'cross' : p.confidence}>
        <div>{check}</div>
        <div className="num text-xs text-dim">{p.verifiedAt} 核对</div>
      </div>
      <SourceList refs={p.sources} />
      <p className="text-[11px] leading-relaxed text-dim">两边都来自客户端数据，一致只说明没抄错，不代表实测过。加算还是乘算这类机制，没实测的都按未知算。<a href="/sources/" className="text-accent hover:underline">来源说明</a></p>
      {p.sources.some((r) => r.ref) && (
        <details className="text-[11px] text-dim">
          <summary className="cursor-pointer hover:text-ink">数据位置</summary>
          <ul className="dev mt-1 space-y-0.5 break-all">{p.sources.filter((r) => r.ref).map((r, i) => <li key={i}>{r.ref}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
