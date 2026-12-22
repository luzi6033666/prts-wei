import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diyOperator, normalizeDiy, type CalcData } from '@/engine/diy';
import { isUsedUp, type SquadRules } from '@/lib/builder';
import { squadFromShot } from '@/lib/shotImport';
import { makeReader, readShot, type ShotRefs } from '@/lib/shotRead';
import { getView } from '@/lib/view';
// @ts-expect-error plain module, shared with the browser test
import { paintShot } from './shotFixture.mjs';

const refs = JSON.parse(fs.readFileSync('public/shot/regulation-s1.json', 'utf8')) as ShotRefs;
const reader = makeReader(refs);
const { d } = getView('regulation-s1');
const diy = normalizeDiy(JSON.parse(fs.readFileSync('data/seasons/regulation-s1/diy.json', 'utf8')), d)!;
const ops = new Map([...d.operators, ...diy.candidates.map((c) => diyOperator(d as unknown as CalcData, c))].map((o) => [o.id, o]));
const equip = new Map(d.equipment.map((e) => [e.id, e]));
const R: SquadRules = { maxBoard: 8, maxDeck: 10, diyLimit: { 5: 2, 6: 2 } };
const ids = d.operators.filter((o) => !o.isSpecial && refs.chars.includes(o.id.slice(3))).slice(0, 8).map((o) => o.id);
const [e1, e2] = d.equipment.filter((e) => !isUsedUp(e) && (e.upgradeNum ?? 0) > 0);
const card = (id: string, x = {}) => ({ charId: id.slice(3), ...x });

describe('从截图导入', () => {
  const cards = ids.map((id, i) => card(id, i === 0 ? { elite: true, gear: [{ id: e1.id, adv: true }, { id: e2.id }] } : {}));
  it.each([[1920, 1080], [2400, 1080], [1440, 1080]])('reads who, 精锐 and equipment at %i×%i', (w, h) => {
    const r = readShot(paintShot(refs, cards, w, h), reader);
    expect(r.ok).toBe(true);
    const x = squadFromShot(r, ops, R, equip);
    expect(x.squad).toEqual({ board: ids, deck: [], elite: [ids[0]], gear: { [ids[0]]: [{ id: e1.id, adv: true }, { id: e2.id, adv: false }] } });
    expect([x.people, x.pieces, x.left, x.gaps]).toEqual([8, 2, [], []]);
  });
  it('a picture without a lineup is refused', () => {
    expect(readShot(paintShot(refs, []), reader).ok).toBe(false);
    const w = 1280, h = 720, data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < data.length; i++) data[i] = (i * 7919) % 251;
    expect(readShot({ data, width: w, height: h }, reader).ok).toBe(false);
  });
  it('says who was left out: the same operator twice, and anyone past the eighth', () => {
    const x = squadFromShot(readShot(paintShot(refs, [card(ids[0]), card(ids[0]), card(ids[1])]), reader), ops, R, equip);
    expect(x.squad.board).toEqual([ids[0], ids[1]]);
    expect(x.left).toEqual([{ slot: 1, id: ids[0], why: '已经在队里', gear: false }]);
  });
  it('a 自选 operator takes the tier shown on the card', () => {
    const c = diy.candidates.find((a) => a.tier === 6 && refs.chars.includes(a.id.slice(4).replace(/\.t\d$/, '')))!;
    const x = squadFromShot(readShot(paintShot(refs, [{ charId: c.id.slice(4).replace(/\.t\d$/, ''), tier: 6 }, card(ids[0]), card(ids[1])]), reader), ops, R, equip);
    expect(x.squad.board[0]).toBe(c.id);
  });
  it('covers every operator and piece of equipment of the season', () => {
    const all = [...ops.values()].map((o) => o.id.replace(/^(op|diy)\./, '').replace(/\.t\d$/, ''));
    expect(all.filter((c) => c.startsWith('char_') && !refs.chars.includes(c))).toEqual([]);
    expect(d.equipment.filter((e) => !refs.equips.includes(e.id)).map((e) => e.name)).toEqual([]);
  });
});
