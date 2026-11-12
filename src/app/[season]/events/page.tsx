import type { Metadata } from 'next';
import { BondChip } from '@/components/BondChip';
import { ConfidenceBadge, GameText, PageHead, Section, TableWrap } from '@/components/ui';
import { SourceList } from '@/components/Sources';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const metadata: Metadata = { title: '机变阶段' };

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d, r } = getView(season);
  const groups = new Map<string, typeof d.events>();
  for (const e of d.events) { const g = e.group ?? '未分组'; groups.set(g, [...(groups.get(g) ?? []), e]); }
  const srcIds = [...new Set(d.events.flatMap((e) => e.sources.map((s) => s.sourceId)))];
  // per-row badges only where an entry differs from the most common grade (keeps the page small)
  const gradeKey = (e: (typeof d.events)[number]) => e.confidence + (e.crossVerified ? '+' : '');
  const tally = new Map<string, number>();
  for (const e of d.events) tally.set(gradeKey(e), (tally.get(gradeKey(e)) ?? 0) + 1);
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  const common = ranked[0]?.[0];
  const byKey = new Map(d.events.map((e) => [gradeKey(e), e]));
  return (
    <div>
      <PageHead
        kicker="EVENT INDEX"
        title="机变阶段"
        sub={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">共 {d.events.length} 条：{ranked.map(([k, n]) => { const e = byKey.get(k)!; return <span key={k} className="inline-flex items-center gap-1"><ConfidenceBadge c={e.confidence} crossVerified={e.crossVerified} /> {n} 条</span>; })}{ranked.length > 1 && <span className="text-xs text-dim">（下表只在与多数不同的条目旁标注可信度）</span>}</span>}
      />
      <div className="mb-4 text-xs"><SourceList refs={srcIds} /></div>
      {[...groups.entries()].map(([g, list], gi) => (
        <Section key={g} title={g} code={'E-' + String(gi + 1).padStart(2, '0')} note={list.length + ' 条'}>
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>名称</th><th>效果</th></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} id={e.id}>
                    <td className="whitespace-nowrap">{e.name}{gradeKey(e) !== common && <div className="mt-1"><ConfidenceBadge c={e.confidence} crossVerified={e.crossVerified} /></div>}</td>
                    <td className="text-xs text-muted">
                      <GameText text={e.effect} />
                      {e.bondIds.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{e.bondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : null; })}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Section>
      ))}
    </div>
  );
}
