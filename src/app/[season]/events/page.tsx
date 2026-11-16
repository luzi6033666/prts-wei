import type { Metadata } from 'next';
import { BondChip } from '@/components/BondChip';
import { GameText, PageHead, Prov, Section, TableWrap } from '@/components/ui';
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
  // per-row labels only where an entry differs from the majority (keeps the page small)
  const single = (e: (typeof d.events)[number]) => e.confidence === 'C';
  const nSingle = d.events.filter(single).length;
  const nCross = d.events.filter((e) => e.crossVerified).length;
  const mostlySingle = nSingle * 2 > d.events.length;
  const rowMark = (e: (typeof d.events)[number]) =>
    mostlySingle ? (e.crossVerified ? <Prov k="data" title="与 PRTS 逐条比对一致" /> : null) : (single(e) ? <Prov k="single" /> : null);
  return (
    <div>
      <PageHead
        kicker="EVENT INDEX"
        title="机变阶段"
        sub={<span>共 {d.events.length} 条，{nCross} 条与 PRTS 逐条比对一致{nSingle > 0 && <>，{nSingle} 条只有一个来源</>}。{nSingle > 0 && <span className="text-xs text-dim">下表只标出与多数不同的条目。</span>}</span>}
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
                    <td className="whitespace-nowrap">{e.name}{rowMark(e) && <div className="mt-1">{rowMark(e)}</div>}</td>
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
