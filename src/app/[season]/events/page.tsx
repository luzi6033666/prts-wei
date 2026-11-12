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
  return (
    <div>
      <PageHead kicker="EVENT INDEX" title="机变阶段" sub={<>共 {d.events.length} 条，全部为 <ConfidenceBadge c="C" /> 单一来源（PRTS 记录页按条目展开）。解包 effectChoiceInfoDict 按事件组统计，口径不同，映射尚未建立。</>} />
      <div className="mb-4 text-xs"><SourceList refs={srcIds} /></div>
      {[...groups.entries()].map(([g, list], gi) => (
        <Section key={g} title={g} code={'E-' + String(gi + 1).padStart(2, '0')} note={list.length + ' 条'}>
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>名称</th><th>效果</th><th>涉及盟约</th><th>可信度</th></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} id={e.id} className="target:bg-accent/10">
                    <td className="whitespace-nowrap">{e.name}</td>
                    <td className="text-xs text-muted"><GameText text={e.effect} /></td>
                    <td><div className="flex flex-wrap gap-1">{e.bondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} /> : null; })}</div></td>
                    <td><ConfidenceBadge c={e.confidence} crossVerified={e.crossVerified} /></td>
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
