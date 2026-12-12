/**
 * Hand-curated player notes per operator (data/curated/<season>/op-notes.json, grade D): short points, each backed by a verbatim
 * quote from a post or a description of a post's screenshot. Shown under 变形同构体 on the operator page.
 */
import { loadCurated } from './data';
import { isomorphOptions } from '@/engine/lineup';
import type { Operator, SeasonData } from './schema';

/** sourceId is registered in sources-extra.json (validate:data checks it, like every curated file's sources) */
export interface OpNoteRef { sourceId: string; postId: string; url: string; author: string; date: string; quote?: string; image?: string }
export interface OpNote { id: string; opId: string; title: string; confidence: string; sources: { sourceId: string }[]; points: { text: string; refs: OpNoteRef[] }[] }
export interface OpNotesFile { _meta: { note: string; checkedAt: string }; items: OpNote[] }

export function loadOpNotes(season: string): OpNotesFile | null {
  return loadCurated<OpNotesFile | null>(season, 'op-notes.json', null);
}
export function opNoteFor(season: string, opId: string): OpNote | null {
  return loadOpNotes(season)?.items.find((n) => n.opId === opId) ?? null;
}

/** Operators whose trait adds layers to 自身所属盟约: a 变形同构体 conversion gives them one more bond to stack. */
export function stacksOwnBonds(o: Pick<Operator, 'trait'>): boolean {
  return [...o.trait.components.base, ...o.trait.components.elite].some((c) => c.kind === 'add_layers' && c.target?.mode === 'self_bonds');
}

/** The operator page shows the 变形同构体 note when the trait stacks 自身所属盟约 and there is a bond left to gain. */
export function hasConversionNote(o: Pick<Operator, 'trait' | 'bondIds'>, d: Pick<SeasonData, 'equipment'>): boolean {
  return stacksOwnBonds(o) && isomorphOptions(d).some((r) => !o.bondIds.includes(r.bondId));
}
