import type { Confidence } from '@/lib/schema';
import { sourceMap } from '@/lib/view';
import { Missing, Prov } from './ui';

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
            {s?.grade === 'D' && <Prov k={id === 'src-lab-analysis' ? 'calc' : 'exp'} />}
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
  const check = p.crossVerified
    ? <span className="text-ink">解包数据与 PRTS 逐条一致</span>
    : p.confidence === 'A'
      ? <span className="text-ink">官方说明 / 游戏内实测</span>
      : p.confidence === 'C'
        ? <span className="inline-flex items-center gap-2"><Prov k="single" /><span className="text-muted">只有一个来源，未能交叉核对</span></span>
        : p.confidence === 'D'
          ? <span className="inline-flex items-center gap-2"><Prov k="exp" /><span className="text-muted">未经实测</span></span>
          : <span className="text-ink">解包数据</span>;
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-3" data-check={p.crossVerified ? 'cross' : p.confidence}>
        <span className="text-muted">核对</span>{check}
        <span className="text-muted">核实日期</span><span className="num">{p.verifiedAt}</span>
      </div>
      <SourceList refs={p.sources} />
      <p className="text-[11px] text-dim">解包表与 PRTS 同源于客户端数据：两者一致说明提取无误，但不等于游戏内实测。机制语义（加算/乘算等）未经实测一律视为未知。各来源的可靠程度见 <a href="/sources/" className="text-accent hover:underline">来源</a> 页。</p>
    </div>
  );
}
