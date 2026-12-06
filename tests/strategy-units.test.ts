import { describe, expect, it } from 'vitest';
import { calculate, strategyUnits } from '../src/engine/lineup';
import { loadSeasonForTest } from './helpers';

/**
 * Operators a strategy hands out come from the game data (strategies.json grantsUnits), not from a list in code.
 * 12.02 changed 不融信念 from “谢拉格不融冰” equipment into 耶拉 on rounds 4/7/10/13, which a list in code had missed.
 */
const d = loadSeasonForTest();
const withUnits = d.strategies.filter((s) => (s.grantsUnits ?? []).length);

describe('strategy units', () => {
  it('every operator the game hands out on set rounds is listed, one round per copy', () => {
    for (const s of d.strategies) {
      const given = (s.params.preparation_start_gain_chess_from_round ?? []).filter((g) => g.type === 'char').length;
      expect((s.grantsUnits ?? []).reduce((n, g) => n + g.rounds.length, 0), s.id).toBe(given);
    }
    expect(withUnits.length).toBeGreaterThan(0);
  });

  it('the calculator puts a handed-out operator on the board for free', () => {
    for (const s of withUnits) {
      const u = strategyUnits(d, [s.id])[0];
      const o = d.operators.find((x) => x.id === u.opId)!;
      const r = calculate(d, { targetBondIds: [o.bondIds[0]], strategyIds: [s.id] });
      const best = r.best.overall!;
      expect(best.opIds, s.id).toContain(o.id);
      expect(best.metrics.grantedIds, s.id).toContain(o.id);
      const without = calculate(d, { targetBondIds: [o.bondIds[0]], locked: [o.id] }).best.overall!;
      if (without.opIds.slice().sort().join() === best.opIds.slice().sort().join()) expect(best.metrics.cost, s.id).toBeLessThan(without.metrics.cost);
    }
  }, 30_000);   // two full lineup searches per strategy

  it('a unit that arrives later says when, and when three copies can be promoted', () => {
    const late = withUnits.find((s) => s.grantsUnits!.some((g) => g.rounds[0] > 1));
    if (!late) return;
    const u = strategyUnits(d, [late.id]).find((x) => x.rounds[0] > 1)!;
    const o = d.operators.find((x) => x.id === u.opId)!;
    const best = calculate(d, { targetBondIds: [o.bondIds[0]], strategyIds: [late.id] }).best.overall!;
    const note = best.notes.find((n) => n.includes(late.name))!;
    expect(note).toContain(`第 ${u.rounds.join('、')} 回合`);
    if (u.rounds.length >= 3) expect(note).toContain('可晋升精锐');
  });
});
