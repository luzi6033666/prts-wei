import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { calculate, conversionCap, isomorphEquipFor, isomorphOptions, ISOMORPH_LIMITATION } from '../src/engine/lineup';
import type { CalcData } from '../src/engine/diy';
import { decodeConversions, encodeConversions } from '../src/lib/convParam';
import { hasConversionNote, loadOpNotes, opNoteFor, stacksOwnBonds } from '../src/lib/opNotes';
import { loadCommunityTools } from '../src/lib/communityTools';
import { previousVersion } from '../src/lib/impact';
import { GET as calcRoute } from '../src/app/calc-data/[file]/route';
import { loadSeasonForTest } from './helpers';

/**
 * 变形同构体 in the calculator. The engine could already take conversions, but the calculator runs on the slim calc-data
 * payload, which carried no isomorph fields, so a conversion there would have found no equipment. These tests go through
 * that payload, the share-link form, the operator-page note (四姓锏) and the 社区工具 list.
 */
const sid = (JSON.parse(fs.readFileSync(path.join('data', 'index.json'), 'utf8')) as { current: string }).current;
const d = loadSeasonForTest(sid);
const op = (name: string) => d.operators.find((o) => o.name === name)!;
const bond = (name: string) => d.bonds.find((b) => b.name === name)!.id;
const payload = async () => (await (await calcRoute(new Request('http://x/'), { params: Promise.resolve({ file: sid + '.json' }) })).json()) as CalcData;

describe('calculator: 变形同构体转职', () => {
  it('the calc-data payload carries what the conversion lookup reads', async () => {
    const p = await payload();
    expect(isomorphOptions(p)).toHaveLength(isomorphOptions(d).length);
    expect(isomorphOptions(p).length).toBeGreaterThan(0);
    for (const r of isomorphOptions(d)) expect(isomorphEquipFor(p, r.bondId)?.id, r.bondId).toBe(isomorphEquipFor(d, r.bondId)?.id);
  });

  it('names the equipment the way the talent does', () => {
    const o = new Map(isomorphOptions(d).map((r) => [r.bondId, r.label]));
    expect(o.get(bond('维多利亚'))).toBe('维式重锤系列');
    expect(o.get(bond('灵巧'))).toBe('灵巧涡轮手套');
    expect(o.get(bond('精准'))).toBe('精准狙击镜');
  });

  it('one conversion per two equipment slots', () => {
    expect(conversionCap(op('锏'), false)).toBe(1);
    expect(conversionCap(op('锏'), true)).toBe(1);
    const bot = d.operators.find((o) => o.isSpecial && (o.states.base.equipSlots ?? 0) > 2);
    if (bot) { expect(conversionCap(bot, false)).toBe(Math.floor(bot.states.base.equipSlots! / 2)); expect(conversionCap(bot, true)).toBe(Math.floor(bot.states.elite.equipSlots! / 2)); }
  });

  it('四姓锏 on the payload: 锏 counts in a fourth bond and stacks it', async () => {
    const p = await payload();
    const j = op('锏'), vic = bond('维多利亚');
    expect(j.bondIds).toHaveLength(3);
    expect(j.bondIds).not.toContain(vic);
    const r = calculate(p, { targetBondIds: [bond('谢拉格'), vic], eliteIds: [j.id], beamWidth: 8, conversions: [{ opId: j.id, bondId: vic }] });
    const l = r.best.overall!;
    expect(l.opIds).toContain(j.id);
    expect(r.conversions?.map((c) => [c.opId, c.bondId, c.equipId])).toEqual([[j.id, vic, isomorphEquipFor(d, vic)!.id]]);
    expect(r.limitations).toContain(ISOMORPH_LIMITATION);
    const m = l.members!.find((x) => x.opId === j.id)!;
    expect(m.activates).toContain(vic);
    expect(m.stack[vic]).toBeGreaterThan(0);   // 自身所属盟约 now includes 维多利亚 (inferred, stated in ISOMORPH_LIMITATION)
  });

  it('share link: round trip, and an edited link cannot ask for what the game does not allow', () => {
    const j = op('锏');
    const conv = [{ opId: j.id, bondId: bond('维多利亚') }];
    const ops = new Map(d.operators.map((o) => [o.id, o]));
    const iso = new Set(isomorphOptions(d).map((r) => r.bondId));
    const dec = (s: string) => decodeConversions(s, ops, (b) => iso.has(b), (id) => conversionCap(ops.get(id)!, false));
    const s = encodeConversions(conv);
    expect(s).toBe(j.id.slice(3) + ':' + bond('维多利亚').slice(5));
    expect(dec(s)).toEqual(conv);
    const own = j.bondIds[0].slice(5), other = bond('灵巧').slice(5);
    expect(dec(`${s},${s}`)).toEqual(conv);                              // duplicate
    expect(dec(`${j.id.slice(3)}:${own}`)).toEqual([]);                  // a bond 锏 already has
    expect(dec(`${s},${j.id.slice(3)}:${other}`)).toEqual(conv);         // a second one does not fit two slots
    expect(dec('nobody:victoriaShip,' + j.id.slice(3) + ':nothing')).toEqual([]);
    expect(dec('')).toEqual([]);
  });
});

describe('operator page: 带变形同构体多一个盟约', () => {
  it('shown for operators whose trait stacks 自身所属盟约, 锏 included', () => {
    const shown = d.operators.filter((o) => hasConversionNote(o, d)).map((o) => o.name);
    expect(shown).toContain('锏');
    expect(shown.length).toBe(d.operators.filter((o) => stacksOwnBonds(o)).length);
    expect(hasConversionNote(op('帕拉斯'), d)).toBe(stacksOwnBonds(op('帕拉斯')));
  });

  it('player notes: known operators, each point backed by a quote or a screenshot description with its post', () => {
    const f = loadOpNotes(sid);
    expect(f).not.toBeNull();
    expect(opNoteFor(sid, op('锏').id)).not.toBeNull();
    const registered = new Set((JSON.parse(fs.readFileSync(path.join('data', 'curated', sid, 'sources-extra.json'), 'utf8')) as { id: string }[]).map((x) => x.id));
    for (const n of f!.items) {
      expect(d.operators.some((o) => o.id === n.opId), n.opId).toBe(true);
      expect(n.points.length).toBeGreaterThan(0);
      const used = new Set(n.points.flatMap((p) => p.refs.map((r) => r.sourceId)));
      expect(new Set(n.sources.map((x) => x.sourceId))).toEqual(used);   // the item's sources list exactly what its points cite
      for (const p of n.points) {
        expect(p.refs.length, p.text).toBeGreaterThan(0);
        for (const r of p.refs) {
          expect(registered.has(r.sourceId), r.sourceId).toBe(true);
          expect(r.sourceId, r.postId).toBe('src-' + r.postId.replace(':', '-'));
          expect(!!r.quote !== !!r.image, p.text).toBe(true);
          expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          const [plat, key] = r.postId.split(':');
          expect(plat === 'skland' ? r.url === 'https://www.skland.com/article?id=' + key : plat === 'bili' ? r.url === 'https://www.bilibili.com/video/' + key : false, r.postId).toBe(true);
        }
      }
    }
  });
});

describe('operator page: notes that straddle a balance update', () => {
  it('锏 only stacks 自身所属盟约 since 12.02: the archived page gets no 变形同构体 note, the current one shows the old trait', () => {
    const prev = previousVersion(sid);
    if (!prev) return;
    const old = loadSeasonForTest(prev).operators.find((o) => o.id === op('锏').id);
    if (!old) return;
    expect(old.trait.elite).not.toBe(op('锏').trait.elite);
    expect(stacksOwnBonds(old)).toBe(false);
    expect(hasConversionNote(old, loadSeasonForTest(prev))).toBe(false);
  });
});

describe('社区工具', () => {
  it('the list parses and every tool says what this site looked at', () => {
    const f = loadCommunityTools();
    expect(f.tools.length).toBeGreaterThan(0);
    expect(new Set(f.tools.map((t) => t.id)).size).toBe(f.tools.length);
    for (const t of f.tools) expect(t.seen.length, t.id).toBeGreaterThan(4);
  });
});
