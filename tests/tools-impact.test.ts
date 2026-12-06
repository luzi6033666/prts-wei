import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pairKey, previousVersion, priorPairs, priorStackers, removedIds } from '../src/lib/impact';
import { loadDerived } from '../src/lib/derived';
import { loadSeason } from '../src/lib/data';
import { updateLabel } from '../src/lib/eras';
import { GET as pairsRoute } from '../src/app/derived-data/[season]/[file]/route';

/**
 * The 工具 pages recompute everything from the current game data; after a balance update they also say what moved:
 * 组合评分 marks pairs whose grade changed, 叠层排行 strikes the old number, 关系图 explains a link to something
 * removed. All of it is read from the previous version's own engine output, checked here against that output.
 */
const sid = (JSON.parse(fs.readFileSync(path.join('data', 'index.json'), 'utf8')) as { current: string }).current;
const changesPath = path.join('data', 'derived', sid, 'changes.json');
const changes = fs.existsSync(changesPath) ? JSON.parse(fs.readFileSync(changesPath, 'utf8')) as { old: string; new: string; kinds: Record<string, { removed: { id: string; name: string }[] }> } : null;
const adjusted = !!changes && changes.new === sid && !!loadDerived(changes.old);

describe.runIf(adjusted)('工具 pages: what the latest update moved', () => {
  it('compares with the archived version the update is measured against', () => {
    expect(previousVersion(sid)).toBe(changes!.old);
    expect(previousVersion(changes!.old)).toBeNull();   // an archive has no update of its own
  });

  it('the pairs data marks exactly the pairs whose grade changed', async () => {
    const old = loadDerived(changes!.old)!;
    const prior = priorPairs(sid)!;
    expect(prior.size).toBe(old.pairs.length);
    for (const p of old.pairs) expect(prior.get(pairKey(p.a, p.b))?.grade).toBe(p.grade);
    const j = await (await pairsRoute(new Request('http://local/'), { params: Promise.resolve({ season: sid, file: 'pairs.json' }) })).json();
    expect(j.update).toBe(updateLabel(sid));
    for (const p of j.pairs) {
      const q = prior.get(pairKey(p.a, p.b));
      expect(p.pg, `${p.a}+${p.b}`).toBe(!q ? 'new' : q.grade !== p.g ? q.grade : undefined);
    }
  });

  it('old stacking numbers are the archived engine output', () => {
    const old = loadDerived(changes!.old)!;
    const prior = priorStackers(sid)!;
    for (const [bondId, g] of Object.entries(old.bonds)) for (const x of g.stackers ?? []) expect(prior.get(`${bondId}|${x.opId}`)).toEqual({ typical: x.typical, oneShot: x.oneShot });
  });

  it('lists what the update removed, none of it still in the current data', () => {
    const gone = removedIds(sid);
    const d = loadSeason(sid);
    const now = new Set([...d.operators, ...d.bonds, ...d.strategies, ...d.equipment].map((x) => x.id));
    for (const e of changes!.kinds.operators?.removed ?? []) expect(gone[e.id]).toEqual({ name: e.name, kind: 'op' });
    for (const id of Object.keys(gone)) expect(now.has(id), id).toBe(false);
  });
});
