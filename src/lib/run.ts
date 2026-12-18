/**
 * “本局”: the run a visitor is playing — the briefing filled in on 开局, the core bond picked there and the playstyle
 * pinned from any guide. One record per season in localStorage, read by the bar at the bottom of every page
 * (components/RunBar.tsx), the opening flow, the calculator and the guide pages, so they never disagree.
 *  - `q` is the query string the opening flow writes to its URL (?mode=…&ban=…&op=…&core=…): one format everywhere.
 *  - `view` holds the names and pictures for it, so the bar needs no data file.
 *  - A run is over in an evening: the record is dropped RUN_HOURS after the last change, or an old briefing would
 *    quietly limit next week's lineups.
 * Nothing leaves the browser.
 */
import { useMemo, useSyncExternalStore } from 'react';

export const RUN_HOURS = 12;

export interface RunBond { id: string; name: string; kind: string }
export interface RunOp { id: string; name: string; img?: string | null }
export interface RunLink { name: string; href: string; img?: string | null }
export interface RunView {
  mode: string | null; map: RunLink | null; leader: RunLink | null; foes: string[];
  /** bonds the visitor marked as absent */ absent: RunBond[];
  /** bonds the chosen mode does not have */ out: RunBond[];
  banned: RunOp[]; core: RunBond | null;
}
/** a pinned playstyle: what a player looks up again and again during a run */
export interface RunPin {
  id: string; name: string; href: string;
  /** its other pages: [label, href] */ links: [string, string][];
  bonds: RunBond[]; strats: RunLink[];
  /** 回合 / 本 of each stage as written; empty = unknown */ tempo: string[];
  /** final lineup as written; id null = the name could not be matched to an operator */ lineup: { name: string; id: string | null }[];
  calc: string | null;
  /** written before or after the latest balance update (`label`), see lib/eras.ts */
  era: 'before' | 'mixed' | 'sameDay' | 'current' | 'unknown'; label: string | null;
}
export interface Run {
  q: string;
  /** the query the opening flow last wrote: its page's own URL may still say this after the calculator changed `q` */
  home: string;
  view: RunView; pin: RunPin | null;
  /** last change, ms */ t: number;
}

export const EMPTY_VIEW: RunView = { mode: null, map: null, leader: null, foes: [], absent: [], out: [], banned: [], core: null };

/* ---------- pure parts (tests/run.test.ts) ---------- */

export function parseRun(raw: string | null, now: number): Run | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as Partial<Run> | null;
    if (!r || typeof r.q !== 'string' || typeof r.t !== 'number' || !r.view) return null;
    if (now - r.t > RUN_HOURS * 3600e3) return null;
    if (!r.q && !r.pin) return null;
    return { q: r.q, home: r.home ?? '', view: { ...EMPTY_VIEW, ...r.view }, pin: r.pin ?? null, t: r.t };
  } catch { return null; }
}

const slug = (id: string) => id.slice(id.indexOf('.') + 1);
/** the same run with other absent bonds and banned operators (changed in the calculator); the rest of the briefing stays */
export function withLimits(run: Run | null, absent: RunBond[], banned: RunOp[]): Omit<Run, 't'> {
  const view = run?.view ?? EMPTY_VIEW;
  const out = new Set(view.out.map((b) => b.id));
  const gone = absent.filter((b) => !out.has(b.id));   // a bond the mode lacks is not “absent” as well
  const p = new URLSearchParams(run?.q ?? '');
  const put = (k: string, ids: string[]) => { if (ids.length) p.set(k, ids.map(slug).join(',')); else p.delete(k); };
  put('ban', gone.map((b) => b.id)); put('op', banned.map((o) => o.id));
  const core = view.core && gone.some((b) => b.id === view.core!.id) ? null : view.core;
  if (!core) p.delete('core');
  return { q: queryOf(p), home: run?.home ?? '', view: { ...view, absent: gone, banned, core }, pin: run?.pin ?? null };
}
/** commas stay readable, as in the links the site writes */
export const queryOf = (p: URLSearchParams) => p.toString().replace(/%2C/g, ',');

/** what the opening flow should start from: its URL, unless that only repeats what it wrote before the run changed elsewhere */
export function startQuery(search: string, run: Run | null): string {
  const here = queryOf(new URLSearchParams(search));
  const own = ['mode', 'map', 'boss', 'foe', 'ban', 'op', 'core'].some((k) => new URLSearchParams(search).has(k));
  return own && !(run && here === run.home) ? here : run?.q ?? (own ? here : '');
}

export interface Conflicts { bonds: { name: string; why: string }[]; ops: string[] }
/** what a playstyle needs that this run does not have: its bonds, and operators of its final lineup */
export function conflictsOf(run: Run | null, pin: Pick<RunPin, 'bonds' | 'lineup'>): Conflicts {
  if (!run) return { bonds: [], ops: [] };
  const why = new Map([...run.view.absent.map((b) => [b.id, '这局缺席'] as const), ...run.view.out.map((b) => [b.id, '这个模式没有'] as const)]);
  const ban = new Set(run.view.banned.map((o) => o.id)), names = new Set(run.view.banned.map((o) => o.name));
  return {
    bonds: pin.bonds.filter((b) => why.has(b.id)).map((b) => ({ name: b.name, why: why.get(b.id)! })),
    ops: pin.lineup.filter((o) => (o.id ? ban.has(o.id) : names.has(o.name))).map((o) => o.name),
  };
}

/* ---------- the store ---------- */

const PREFIX = 'protocol-lab.run.v1.';
const EVENT = 'protocol-lab-run';
/** who wrote: a page ignores the echo of its own change */
export type RunBy = 'start' | 'calc' | 'pin' | 'bar' | 'other-tab';

const raw = (season: string): string => { try { return localStorage.getItem(PREFIX + season) ?? ''; } catch { return ''; } };
export const readRun = (season: string): Run | null => (typeof window === 'undefined' ? null : parseRun(raw(season), Date.now()));

function write(season: string, next: Omit<Run, 't'> | null, by: RunBy): void {
  const keep = next && (next.q || next.pin) ? next : null;
  const now = readRun(season);
  const body = (r: Omit<Run, 't'> | null) => JSON.stringify(r && [r.q, r.home, r.view, r.pin]);
  if (body(keep) === body(now)) return;   // nothing new: no event, or two open tabs would answer each other forever
  try {
    if (keep) localStorage.setItem(PREFIX + season, JSON.stringify({ q: keep.q, home: keep.home, view: keep.view, pin: keep.pin, t: Date.now() }));
    else localStorage.removeItem(PREFIX + season);
  } catch { return; /* private mode / quota: the pages work without it */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: by }));
}

/** from 开局: the whole briefing; the pin stays */
export const saveBrief = (season: string, q: string, view: RunView) => write(season, { q, home: q, view: q ? view : EMPTY_VIEW, pin: readRun(season)?.pin ?? null }, 'start');
/** from the calculator */
export const saveLimits = (season: string, absent: RunBond[], banned: RunOp[]) => write(season, withLimits(readRun(season), absent, banned), 'calc');
export const setPin = (season: string, pin: RunPin | null) => { const r = readRun(season); write(season, { q: r?.q ?? '', home: r?.home ?? '', view: r?.view ?? EMPTY_VIEW, pin }, 'pin'); };
export const endRun = (season: string) => write(season, null, 'bar');
export const restoreRun = (season: string, r: Run) => write(season, r, 'bar');

/** call `fn` when someone else (another component, another tab) changed the run */
export function onRun(season: string, me: RunBy | null, fn: () => void): () => void {
  const local = (e: Event) => { if ((e as CustomEvent<RunBy>).detail !== me) fn(); };
  const tab = (e: StorageEvent) => { if (e.key === PREFIX + season || e.key === null) fn(); };
  window.addEventListener(EVENT, local); window.addEventListener('storage', tab);
  return () => { window.removeEventListener(EVENT, local); window.removeEventListener('storage', tab); };
}

/** the current run; null while the page hydrates and when there is none */
export function useRun(season: string): Run | null {
  const s = useSyncExternalStore((fn) => onRun(season, null, fn), () => raw(season), () => '');
  return useMemo(() => parseRun(s, Date.now()), [s]);
}
