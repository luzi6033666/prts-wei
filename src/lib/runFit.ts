/**
 * How a playstyle in a list stands against this run's briefing (本局, lib/run.ts): bonds that are absent or that the mode
 * does not have, and operators of its lineup that are banned. Used to order and mark the 多盟约 / 社区流派 lists.
 */
import type { Run } from './run';

export interface FitItem { bondIds: string[]; /** operators of its lineup, when known */ ops?: { id: string; name: string }[] }
export interface Fit { bonds: { id: string; why: string }[]; ops: string[] }

/** does the briefing limit anything at all? A pinned playstyle or a picked bond alone does not */
export const hasLimits = (run: Run | null): run is Run => !!run && run.view.absent.length + run.view.out.length + run.view.banned.length > 0;

export function fitOf(run: Run | null, it: FitItem): Fit {
  if (!hasLimits(run)) return { bonds: [], ops: [] };
  const absent = new Set(run.view.absent.map((b) => b.id)), out = new Set(run.view.out.map((b) => b.id)), ban = new Set(run.view.banned.map((o) => o.id));
  return {
    bonds: it.bondIds.filter((b) => absent.has(b) || out.has(b)).map((id) => ({ id, why: absent.has(id) ? '缺席' : '这个模式没有' })),
    ops: (it.ops ?? []).filter((o) => ban.has(o.id)).map((o) => o.name),
  };
}

/** fewest missing bonds first, then fewest banned operators; the list's own order breaks ties */
export function byFit<T>(items: T[], fit: (it: T) => Fit): T[] {
  return items.map((it, i) => ({ it, i, f: fit(it) })).sort((a, b) => a.f.bonds.length - b.f.bonds.length || a.f.ops.length - b.f.ops.length || a.i - b.i).map((x) => x.it);
}
