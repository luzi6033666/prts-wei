import fs from 'node:fs';
import path from 'node:path';

/**
 * The PRTS pages the current season is built from, as last fetched (raw/prts_pages.json, written by
 * scripts/research/fetch_prts.py). Since 2026-11-30 the 盟约记录 is split into sub-pages, each with its own revision,
 * so a citation shows the revision of the sub-page it names rather than one date for the whole record.
 */
export interface PrtsPage { title: string; revid: number; timestamp: string }

/** the pages each source entry stands for; the same list as SOURCE_PAGES in fetch_prts.py */
export const PRTS_SOURCE_PAGES: Record<string, string[]> = {
  'src-prts-record': ['盟约报告', '策略报告', '敌方资料', '干员数据库', '机变阶段', '装备数据库', '战地广播'],
  'src-prts-battlefield': ['战场一览'],
};

let cache: Record<string, PrtsPage> | null | undefined;
export function prtsPages(): Record<string, PrtsPage> | null {
  if (cache !== undefined) return cache;
  const p = path.join(process.cwd(), 'raw', 'prts_pages.json');
  cache = fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, PrtsPage>) : null;
  return cache;
}

/** '2026-12-06T04:35:33Z' (UTC, as the wiki API gives it) → '2026-12-06' in China time, as the site writes dates */
export const cnDay = (ts: string) => new Date(Date.parse(ts) + 8 * 3600e3).toISOString().slice(0, 10);

/** every fetched page of a source, in the order of PRTS_SOURCE_PAGES; null for sources not fetched page by page */
export function prtsSourcePages(sourceId: string): (PrtsPage & { section: string })[] | null {
  const names = PRTS_SOURCE_PAGES[sourceId];
  const pages = prtsPages();
  return names && pages ? names.filter((n) => pages[n]).map((n) => ({ ...pages[n], section: n })) : null;
}

/**
 * The fetched pages behind a citation of `sourceId`: the sub-pages its refs name ('盟约报告', '敌方资料·领袖（…）'),
 * or the source's only page. Empty when the refs name no sub-page of a multi-page source (a date for the whole record
 * would claim more than we know); null for sources that are not fetched page by page.
 */
export function prtsPagesOf(sourceId: string, refs: string[] = []): (PrtsPage & { section: string })[] | null {
  const all = prtsSourcePages(sourceId);
  if (!all) return null;
  const named = new Set(refs.map((r) => r.split('·')[0]));
  return all.some((p) => named.has(p.section)) ? all.filter((p) => named.has(p.section)) : all.length === 1 ? all : [];
}
