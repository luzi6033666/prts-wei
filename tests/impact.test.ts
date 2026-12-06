import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { entityChange, idsIn, impactOf, staleImpact } from '../src/lib/impact';
import { loadSeason } from '../src/lib/data';

/**
 * What an in-season update changed that a guide relies on (src/lib/impact.ts). Checked against the season's own
 * changes.json, whatever the latest update changed, so the test keeps holding after the next one.
 */
const sid = (JSON.parse(fs.readFileSync(path.join('data', 'index.json'), 'utf8')) as { current: string }).current;
const changesPath = path.join('data', 'derived', sid, 'changes.json');
type Changed = { id: string; fields: Record<string, { before: unknown; after: unknown }> };
const changes = fs.existsSync(changesPath)
  ? JSON.parse(fs.readFileSync(changesPath, 'utf8')) as { old: string; new: string; kinds: Record<string, { removed: { id: string }[]; changed: Changed[] }> }
  : null;
const adjusted = !!changes && changes.new === sid;

describe('ids an item names', () => {
  it('walks nested objects and keeps only entity ids', () => {
    const ids = idsIn({ bonds: ['bond.yanShip'], lineup: [{ opId: 'op.char_1_a' }], strategyId: 'strat.band_bonus', note: 'bond. 不是 id', sourceId: 'src-skland-1' });
    expect([...ids].sort()).toEqual(['bond.yanShip', 'op.char_1_a', 'strat.band_bonus']);
  });
});

describe.runIf(adjusted)('changes an item relies on', () => {
  const kind = (x: string) => changes!.kinds[x] ?? { removed: [], changed: [] };
  const k = { bonds: kind('bonds'), operators: kind('operators') };

  it('a bond whose members changed says who moved', () => {
    const b = k.bonds.changed.find((x) => x.fields.memberIds);
    if (!b) return;
    const im = impactOf(sid, { bonds: [b.id] });
    expect(im?.hits.map((h) => h.id)).toContain(b.id);
    expect(im!.hits.find((h) => h.id === b.id)!.what).toMatch(/^成员变了|；成员变了/);
  });

  it('a bond whose effect changed names the tiers that differ', () => {
    const b = k.bonds.changed.find((x) => x.fields.effect);
    if (!b) return;
    const h = impactOf(sid, [b.id])!.hits.find((x) => x.id === b.id)!;
    expect(h.what).toMatch(/盟约效果改了（(\d+ 人效果|基础效果)(、(\d+ 人效果|基础效果))*）/);
  });

  it('an operator that left the roster is flagged', () => {
    const o = k.operators.removed[0];
    if (!o) return;
    expect(impactOf(sid, [o.id])!.hits[0].what).toContain('暂离');
  });

  it('recounts a bond among the listed operators with the old and the new membership', () => {
    const o = k.operators.changed.find((x) => x.fields.bondIds && (x.fields.bondIds.before as string[]).some((b) => !(x.fields.bondIds.after as string[]).includes(b)));
    if (!o) return;
    const lost = (o.fields.bondIds.before as string[]).find((b) => !(o.fields.bondIds.after as string[]).includes(b))!;
    const moved = new Set(k.operators.changed.map((x) => x.id));
    const others = loadSeason(sid).operators.filter((x) => !moved.has(x.id)).slice(0, 2).map((x) => x.id);
    const im = impactOf(sid, { bondIds: [lost], ops: [o.id, ...others] })!;
    const c = im.counts.find((x) => x.bondId === lost)!;
    expect(c.before - c.after).toBe(1);
  });

  it('an entity page says what changed about it, or that it is new', () => {
    const all = changes!.kinds as Record<string, { added?: { id: string }[]; removed: { id: string }[]; changed: Changed[] }>;
    for (const [kind, v] of Object.entries(all)) {
      const e = v.changed[0];
      if (e) {
        const ec = entityChange(sid, e.id);
        expect(ec, `${kind} ${e.id}`).not.toBeNull();
        expect(ec!.added).toBe(false);
        expect(ec!.old).toBe(changes!.old);
        expect(ec!.what.length, `${kind} ${e.id}`).toBeGreaterThan(0);
      }
      const a = v.added?.[0];
      if (a) expect(entityChange(sid, a.id)?.added, `${kind} ${a.id}`).toBe(true);
    }
    const boss = all.bosses?.changed.find((x) => x.fields.hp);
    if (boss) expect(entityChange(sid, boss.id)!.what).toMatch(/生命值变成原来的 ×\d/);
  });

  it('nothing for items that name nothing the update changed, or that were written after it', () => {
    const changedIds = new Set(Object.values(changes!.kinds).flatMap((x) => [...x.changed, ...x.removed].map((e) => e.id)));
    const untouched = loadSeason(sid).bonds.find((b) => !changedIds.has(b.id));
    if (untouched) expect(impactOf(sid, [untouched.id])).toBeNull();
    if (untouched) expect(entityChange(sid, untouched.id)).toBeNull();
    const b = k.bonds.changed[0];
    if (b) expect(staleImpact(sid, [b.id], 'current')).toBeNull();
  });
});
