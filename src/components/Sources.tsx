import type { Confidence } from '@/lib/schema';

type SourceRef = { sourceId: string; ref?: string };
import { sourceMap } from '@/lib/view';
import { ConfidenceBadge, Missing } from './ui';

/** Server component: resolves source ids against data/sources.json. */
export function SourceList({ refs }: { refs: (SourceRef | string)[] }) {
  const m = sourceMap();
  if (!refs.length) return <Missing reason="无来源记录" />;
  return (
    <ul className="space-y-1 text-xs">
      {refs.map((r, i) => {
        const ref = typeof r === 'string' ? { sourceId: r } : r;
        const s = m.get(ref.sourceId);
        return (
          <li key={i} className="flex flex-wrap items-center gap-2">
            {s ? <ConfidenceBadge c={s.grade} /> : null}
            {s?.url ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-ink underline decoration-line2 underline-offset-2 hover:text-accent">{s.name}</a> : <span>{s?.name ?? ref.sourceId}</span>}
            {s?.version && <span className="num text-dim">{s.version}</span>}
            {ref.ref && <span className="num text-dim">· {ref.ref}</span>}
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