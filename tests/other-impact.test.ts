import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRTS_SOURCE_PAGES, cnDay, prtsPages, prtsPagesOf, prtsSourcePages } from '../src/lib/prts';
import { leftRoster, previousVersion } from '../src/lib/impact';
import { updateLabel } from '../src/lib/eras';
import { GET as searchRoute } from '../src/app/search-index/[file]/route';
import type { SearchDoc } from '../src/lib/search';

/**
 * The pages outside 开局/攻略/图鉴/工具 after a balance update: the sources list and every entity's 来源 show the PRTS
 * revision the build actually read (per sub-page), an archive keeps citing the revision it was built from, and search
 * still finds what the update took out, pointing at the version before it.
 */
const index = JSON.parse(fs.readFileSync(path.join('data', 'index.json'), 'utf8')) as { current: string; seasons: { id: string }[] };
const sid = index.current;
const sources = JSON.parse(fs.readFileSync(path.join('data', 'sources.json'), 'utf8')) as { id: string; version?: string }[];
const pages = prtsPages();

/** every { sourceId, ref } in a season's built data */
function citations(season: string): { sourceId: string; ref?: string }[] {
  const out: { sourceId: string; ref?: string }[] = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') {
      const o = x as Record<string, unknown>;
      if (typeof o.sourceId === 'string') out.push({ sourceId: o.sourceId, ref: o.ref as string | undefined });
      Object.values(o).forEach(walk);
    }
  };
  const dir = path.join('data', 'seasons', season);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) walk(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  return out;
}

describe.runIf(!!pages)('PRTS revisions', () => {
  it('data/sources.json names the newest revision of each source’s pages', () => {
    for (const [id, names] of Object.entries(PRTS_SOURCE_PAGES)) {
      const newest = names.map((n) => pages![n]).filter(Boolean).sort((a, b) => b.revid - a.revid)[0];
      expect(sources.find((s) => s.id === id)?.version, id).toBe(`rev ${newest.revid} · ${cnDay(newest.timestamp)}`);
    }
  });

  it('every citation of the record in the current season names its sub-page, and shows that page’s date', () => {
    const rec = citations(sid).filter((c) => c.sourceId === 'src-prts-record');
    expect(rec.length).toBeGreaterThan(100);
    for (const c of rec) {
      const p = prtsPagesOf('src-prts-record', [c.ref ?? '']);
      expect(p?.length, c.ref).toBe(1);
      expect(p![0].revid).toBe(pages![p![0].section].revid);
    }
    expect(prtsPagesOf('src-prts-record', ['策略 正直教官'])).toEqual([]);   // no sub-page named: no date claimed
    expect(prtsPagesOf('src-prts-battlefield', ['m01'])).toHaveLength(1);
    expect(prtsSourcePages('src-prts-record')).toHaveLength(PRTS_SOURCE_PAGES['src-prts-record'].length);
  });

  it('an archived season cites its own copy of the PRTS sources, not the pages fetched since', () => {
    const archives = index.seasons.map((s) => s.id).filter((s) => {
      const p = path.join('data', 'seasons', s, 'season.json');
      return fs.existsSync(p) && !!JSON.parse(fs.readFileSync(p, 'utf8')).archive;
    });
    for (const a of archives) {
      const ids = new Set(citations(a).map((c) => c.sourceId));
      for (const id of Object.keys(PRTS_SOURCE_PAGES)) expect(ids.has(id), `${a} cites ${id}`).toBe(false);
    }
  });
});

describe.runIf(!!updateLabel(sid) && !!previousVersion(sid))('search after an update', () => {
  it('finds operators that left, linked to the version before', async () => {
    const docs = (await (await searchRoute(new Request('http://local/'), { params: Promise.resolve({ file: sid + '.json' }) })).json()) as SearchDoc[];
    const gone = docs.filter((d) => d.gone);
    for (const [name, id] of leftRoster(sid)) {
      const d = gone.find((x) => x.id === id);
      expect(d?.n, name).toBe(name);
      expect(d!.h).toBe(`/${previousVersion(sid)}/operators/${id.slice(3)}/`);
      expect(d!.s).toContain('暂离');
      expect(docs.filter((x) => x.n === name && !x.gone)).toHaveLength(0);
    }
    const old = docs.filter((d) => d.t === 'community' && d.s.includes(`${updateLabel(sid)}前写的`));
    expect(old.length).toBeGreaterThan(0);
  });
});
