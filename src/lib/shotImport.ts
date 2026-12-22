/** From what shotRead saw on a result screen to a squad on the 手动配队 page. Nothing unread is filled in by guessing. */
import { diyChar, isDiy, isUsedUp, refuses, setGear, canUpgrade, EMPTY_SQUAD, type Gear, type GearInfo, type Squad, type SquadRules } from './builder';
import type { Operator } from './schema';
import type { ShotResult } from './shotRead';

export interface ShotNote { /** card on the screen, 0–9 */ slot: number; /** operator, when it was recognised */ id: string | null; why: string; /** the card carries equipment */ gear: boolean }
export interface ShotSquad { squad: Squad; people: number; pieces: number; /** cards that are not on the board now */ left: ShotNote[]; /** operators on the board with a piece that could not be read */ gaps: { id: string; at: number }[] }

/** the card's operator: from the season's list, else the 自选 candidate of the tier shown on the card */
function idOf(charId: string, tier: number | null, ops: Map<string, Operator>): string | null {
  if (ops.has('op.' + charId)) return 'op.' + charId;
  const all = [...ops.values()].filter((o) => isDiy(o.id) && diyChar(o.id) === charId);
  return (all.find((o) => o.tier === tier) ?? (all.length === 1 ? all[0] : null))?.id ?? null;
}

export function squadFromShot(r: ShotResult, ops: Map<string, Operator>, rules: SquadRules, equip: ReadonlyMap<string, GearInfo>): ShotSquad {
  const out: ShotSquad = { squad: EMPTY_SQUAD, people: 0, pieces: 0, left: [], gaps: [] };
  for (const c of r.cards) {
    if (!c.charId) { out.left.push({ slot: c.slot, id: null, why: '没认出是谁', gear: c.gear.length > 0 }); continue; }
    const id = idOf(c.charId, c.tier, ops);
    if (!id) { out.left.push({ slot: c.slot, id: null, why: '不在这个赛季的名单里', gear: c.gear.length > 0 }); continue; }
    const no = refuses(out.squad, id, 'board', ops, rules);
    if (no) { out.left.push({ slot: c.slot, id, why: no, gear: c.gear.length > 0 }); continue; }
    out.squad = { ...out.squad, board: [...out.squad.board, id], elite: c.elite ? [...out.squad.elite, id] : out.squad.elite };
    const list: Gear[] = [];
    for (const g of c.gear) {
      const e = g.equipId ? equip.get(g.equipId) : undefined;
      if (e && !isUsedUp(e)) list.push({ id: e.id, adv: g.adv && canUpgrade(e) }); else out.gaps.push({ id, at: g.at });
    }
    out.squad = setGear(out.squad, id, list, ops);
    out.people += 1; out.pieces += list.length;
  }
  return out;
}
