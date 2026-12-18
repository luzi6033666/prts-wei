import { describe, expect, it } from 'vitest';
import { limitsOf, withoutBonds } from '@/lib/briefing';
import { archetypeCalc } from '@/lib/calcLink';
import { calculate } from '@/engine/lineup';
import { loadRunGuides } from '@/lib/research';
import { getView } from '@/lib/view';

const S = 'regulation-s1';
const { d } = getView(S);
const bond = (name: string) => d.bonds.find((b) => b.name === name)!.id;

describe('briefing carried into the calculator', () => {
  it('reads absent bonds and banned operators, dropping unknown ids', () => {
    const op = d.operators.find((o) => !o.isSpecial)!;
    const q = new URLSearchParams(`ban=${bond('不屈').slice(5)},nope&op=${op.id.slice(3)},char_0_none`);
    expect(limitsOf(q, d, true)).toEqual({ absent: [bond('不屈')], banned: [op.id] });
  });
  it('counts bonds outside the mode pool as absent for a briefing, not for a share link', () => {
    const mode = d.modes.find((m) => m.activeBondIds && m.activeBondIds.length < d.bonds.length)!;
    const q = new URLSearchParams({ mode: mode.id.slice(5) });
    expect(limitsOf(q, d, true).absent).toHaveLength(d.bonds.length - mode.activeBondIds!.length);
    expect(limitsOf(q, d, false).absent).toEqual([]);
  });
  it('keeps absent bonds and banned operators out of every lineup', () => {
    const target = bond('阿戈尔'), gone = bond('不屈');
    const input = { targetBondIds: [target], boardSize: 8, maxGeneric: 2, requireRealActivation: true, beamWidth: 40 };
    const first = calculate(d, input).best.overall!;
    const banned = first.opIds[0];
    const r = calculate(withoutBonds(d, [gone]), { ...input, excluded: [banned] }).best.overall!;
    expect(r.opIds).not.toContain(banned);
    expect(r.bondStates.some((s) => s.bondId === gone)).toBe(false);
    expect(d.operators.some((o) => o.bondIds.includes(gone))).toBe(true); // the season data itself is untouched
  }, 30000);   // two full engine runs: ~3 s alone, more beside the browser tests
});

describe('guide → calculator links', () => {
  it('a roster link always leads to a lineup that activates every bond of the guide', () => {
    const guides = loadRunGuides(S)!.archetypes;
    let roster = 0;
    for (const g of guides) {
      const c = archetypeCalc(S, g.archetypeId);
      if (!c) continue;
      const p = new URL(c.href, 'https://x').searchParams;
      const bonds = p.get('bonds')!.split(',');
      expect(bonds.every((b) => d.bonds.some((x) => x.id === b))).toBe(true);
      expect(p.has('owned')).toBe(c.roster);
      if (!c.roster) continue;
      roster++;
      const pool = p.get('owned')!.split(',').map((x) => 'op.' + x);
      expect(calculate(d, { targetBondIds: bonds, pool, boardSize: 8, requireRealActivation: true, beamWidth: 40 }).best.overall?.metrics.feasible).toBe(true);
    }
    expect(roster).toBeGreaterThan(0);
  }, 30000);
});
