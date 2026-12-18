import { seasonMeta } from '@/lib/pageMeta';
import { BondChip } from '@/components/BondChip';
import { GameText, PageHead, Prov, Section } from '@/components/ui';
import { Thumb } from '@/components/Thumb';
import { enemyHref, enemySlug } from '@/lib/enemies';
import type { Enemy } from '@/lib/schema';
import { SourceList } from '@/components/Sources';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('机变阶段', ({ d }, name) => `${name}机变阶段的 ${d.events.length} 个条目和各自的效果，大部分与 PRTS 逐条比对过。`);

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
  // bounty events → the enemy they add (from each enemy's bounty list), shown with its thumbnail
  const byEvent = new Map<string, { enemy: Enemy; variant: string | null }[]>();
  for (const en of d.enemies ?? []) for (const b of en.bounty) byEvent.set(b.eventId, [...(byEvent.get(b.eventId) ?? []), { enemy: en, variant: b.variant }]);
  const FIRST = 24;
  const rowMark = (e: (typeof d.events)[number]) =>
    mostlySingle ? (e.crossVerified ? <Prov k="data" title="与 PRTS 逐条比对一致" /> : null) : (single(e) ? <Prov k="single" /> : null);
  return (
    <div>
      <PageHead
        kicker="EVENT INDEX"
        title="机变阶段"
        sub={<span>共 {d.events.length} 条，{nCross} 条与 PRTS 逐条比对一致{nSingle > 0 && <>，{nSingle} 条只有一个来源</>}。{nSingle > 0 && <span className="text-xs text-dim">下面只标出和多数不同的条目。</span>}</span>}
      />
      <div className="mb-4 text-xs"><SourceList refs={srcIds} /></div>
      {[...groups.entries()].map(([g, list], gi) => {
        const card = (e: (typeof d.events)[number]) => {
          const foes = (byEvent.get(e.id) ?? []).filter((x) => !x.variant);
          return (
            <div key={e.id} id={e.id} className="scroll-mt-24 rounded-[var(--r-lg)] border border-line bg-panel p-3 target:border-accent">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">{e.name}</span>
                {rowMark(e)}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-muted"><GameText text={e.effect} /></div>
              {(foes.length > 0 || e.bondIds.length > 0) && (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {foes.map((x) => (
                    <a key={x.enemy.enemyId} href={enemyHref(season, enemySlug(x.enemy))} className="chip pl-0 hover:border-line2 hover:text-accent">
                      <Thumb season={season} kind="enemy" id={x.enemy.enemyId} />{x.enemy.name}
                    </a>
                  ))}
                  {e.bondIds.map((b) => { const bb = r.bond.get(b); return bb ? <BondChip key={b} season={season} id={b} name={bb.name} kind={bb.kind} small /> : null; })}
                </div>
              )}
            </div>
          );
        };
        return (
          <Section key={g} title={g} code={'E-' + String(gi + 1).padStart(2, '0')} note={list.length + ' 条'}>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{list.slice(0, FIRST).map(card)}</div>
            {list.length > FIRST && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-accent hover:underline">显示其余 {list.length - FIRST} 条</summary>
                <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{list.slice(FIRST).map(card)}</div>
              </details>
            )}
          </Section>
        );
      })}
    </div>
  );
}
