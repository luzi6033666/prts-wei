/**
 * Share-link form of the calculator's 变形同构体 conversions: conv=char_4116_blkkgt:victoriaShip,char_618_acrbot:arcaneShip
 * (operator and bond ids without their op. / bond. prefix).
 */
import type { Conversion } from '@/engine/lineup';

export function encodeConversions(list: readonly Conversion[]): string {
  return list.map((c) => c.opId.replace(/^op\./, '') + ':' + c.bondId.replace(/^bond\./, '')).join(',');
}

/**
 * Parse the conv= value. Unknown operators or bonds, duplicates, bonds the operator already belongs to and conversions past
 * the unit's equipment slots (cap) are dropped, so an old or edited link never feeds the engine something the game can't do.
 */
export function decodeConversions(
  s: string | null,
  ops: ReadonlyMap<string, { bondIds: readonly string[] }>,
  bondOk: (bondId: string) => boolean,
  cap: (opId: string) => number,
): Conversion[] {
  const out: Conversion[] = [];
  for (const part of (s ?? '').split(',')) {
    const [o, b] = part.split(':');
    if (!o || !b) continue;
    const c = { opId: 'op.' + o, bondId: 'bond.' + b };
    const op = ops.get(c.opId);
    if (!op || !bondOk(c.bondId) || op.bondIds.includes(c.bondId)) continue;
    if (out.some((x) => x.opId === c.opId && x.bondId === c.bondId)) continue;
    if (out.filter((x) => x.opId === c.opId).length >= cap(c.opId)) continue;
    out.push(c);
  }
  return out;
}
