/**
 * Compact JSON views of engine output for client-rendered long lists (keeps page HTML small).
 * Grade D: engine inference. Only seasons with derived data get files.
 */
import { loadDerived } from '@/lib/derived';
import { getView, seasonIds } from '@/lib/view';
import { GRADE_LABEL } from '@/engine/synergy';
import { updateLabel } from '@/lib/eras';
import { pairKey, priorPairs } from '@/lib/impact';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().filter((s) => loadDerived(s)).map((season) => ({ season, file: 'pairs.json' }));
}

export interface PairsFile {
  generatedAt: string;
  grades: Record<string, string>;
  bonds: Record<string, { n: string; k: string }>;
  /** the latest balance update (“12.02 调整”), when the season has one and its previous version has engine output */
  update: string | null;
  /** g grade, s score, bd [label, value, detail][], r reasons, c cautions, l [label, producer, consumer, evidence][], x [operator, direction][];
   *  pg / ps: grade and score before the update, only when the grade changed (pg 'new' = the pair did not exist) */
  pairs: { a: string; b: string; g: string; s: number; bd: [string, number, string][]; r: string[]; c: string[]; l: [string, string, string, string][]; x: [string, string][]; pg?: string; ps?: number }[];
}

export async function GET(_req: Request, { params }: { params: Promise<{ season: string; file: string }> }) {
  const { season } = await params;
  const der = loadDerived(season);
  const { d, r } = getView(season);
  const prior = priorPairs(season);
  const label = prior ? updateLabel(season) : null;
  const before = (a: string, b: string, g: string) => {
    if (!label) return {};
    const q = prior!.get(pairKey(a, b));
    return !q ? { pg: 'new' } : q.grade !== g ? { pg: q.grade, ps: Math.round(q.score * 10) / 10 } : {};
  };
  const out: PairsFile = {
    generatedAt: der?.meta.generatedAt ?? '',
    grades: GRADE_LABEL,
    bonds: Object.fromEntries(d.bonds.map((b) => [b.id, { n: b.name, k: b.kind }])),
    update: label,
    pairs: (der?.pairs ?? []).map((p) => ({
      a: p.a, b: p.b, g: p.grade, s: Math.round(p.score * 10) / 10,
      bd: p.breakdown.filter((x) => x.value > 0).map((x) => [x.label, Math.round(x.value * 10) / 10, x.detail] as [string, number, string]),
      r: p.reasons, c: p.cautions,
      l: p.links.map((l) => [l.label, l.producer.name, l.consumer.name, l.evidence] as [string, string, string, string]),
      x: p.crossStackers.filter((c) => c.direction !== 'both').map((c) => [r.op.get(c.opId)?.name ?? c.opId, c.direction] as [string, string]),
      ...before(p.a, p.b, p.grade),
    })),
  };
  return Response.json(out);
}
