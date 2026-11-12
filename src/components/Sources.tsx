import type { Confidence } from '@/lib/schema';
import { sourceMap } from '@/lib/view';
import { ConfidenceBadge, Missing } from './ui';

type SourceRef = { sourceId: string; ref?: string };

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
  return (
    <ul className="space-y-1 text-xs">
      {[...groups.entries()].map(([id, subs]) => {
        const s = m.get(id);
        return (
          <li key={id} className="flex flex-wrap items-center gap-x-2">
            {s ? <ConfidenceBadge c={s.grade} /> : null}
            {s?.url ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="src">{s.name}</a> : <span>{s?.name ?? id}</span>}
            {s?.version && <span className="num text-dim">{s.version}</span>}
            {subs.length > 0 && <span className="num break-all text-dim">· {subs.join(' · ')}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function Provenance({ p }: { p: { sources: SourceRef[]; crossVerified: boolean; confidence: Confidence; verifiedAt: string } }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-muted">可信度</span><ConfidenceBadge c={p.confidence} crossVerified={p.crossVerified} />
        <span className="text-muted">核实日期</span><span className="num">{p.verifiedAt}</span>
      </div>
      <SourceList refs={p.sources} />
      <p className="text-[11px] text-dim">B 级表示解包表与 PRTS 一致；两者同源于客户端数据，能证明提取正确，但不等于游戏内实测。机制语义（加算/乘算等）未经实测一律视为未知。</p>
    </div>
  );
}
