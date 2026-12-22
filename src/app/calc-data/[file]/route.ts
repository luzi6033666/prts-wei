/**
 * Slim season payload for the client-side calculator (only fields the engine reads + display names).
 */
import { assetPath } from '@/lib/assets';
import fs from 'node:fs';
import path from 'node:path';
import { getView, seasonIds } from '@/lib/view';
import { normalizeDiy } from '@/engine/diy';
import { seasonKw } from '@/lib/keywords';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((s) => ({ file: s + '.json' }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const sid = file.replace(/\.json$/, '');
  const { d } = getView(sid);
  // 自选（DIY）规则与候选：data/seasons/<s>/diy.json（不存在时为 null）
  const diyPath = path.join(process.cwd(), 'data', 'seasons', sid, 'diy.json');
  const diy = normalizeDiy(fs.existsSync(diyPath) ? JSON.parse(fs.readFileSync(diyPath, 'utf8')) : null, d);
  const kw = seasonKw(sid);
  const skill = (s: (typeof d.operators)[number]['gameSkill']['base']) => s && { skillId: s.skillId, name: s.name, skillType: s.skillType, duration: s.duration, spType: s.spType, spCost: s.spCost, initSp: s.initSp };
  return Response.json({
    season: { id: d.season.id, name: d.season.name, sequence: d.season.sequence, dataVersion: d.season.dataVersion, isCurrent: d.season.isCurrent, constants: d.season.constants, ranges: d.season.ranges },
    bonds: d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind, activation: b.activation, memberIds: b.memberIds, effect: { milestones: b.effect.milestones, text: b.effect.text } })),
    operators: d.operators.map((o) => ({
      id: o.id, name: o.name, tier: o.tier, position: o.position, rangeIds: o.rangeIds, rarity: o.rarity, profession: o.profession, professionName: o.professionName, isSpecial: o.isSpecial, bondIds: o.bondIds,
      trait: { type: o.trait.type, base: o.trait.base, elite: o.trait.elite, components: o.trait.components },
      states: o.states, gameSkill: { base: skill(o.gameSkill.base), elite: skill(o.gameSkill.elite) }, equipmentRefIds: o.equipmentRefIds,
    })),
    strategies: d.strategies.map((s) => ({ id: s.id, name: s.name, initiator: s.initiator, effect: s.effect, components: s.components, bondEffectReplacements: s.bondEffectReplacements, relatedBondIds: s.relatedBondIds, declaredBondIds: s.declaredBondIds, operatorRefIds: s.operatorRefIds, equipmentRefIds: s.equipmentRefIds, skill: s.skill, grantsUnits: s.grantsUnits ?? [] })),
    // isomorphBondId / price / isomorph.rows: 变形同构体 转职 in the calculator (isomorphEquipFor picks the cheapest equipment per bond)
    equipment: d.equipment.map((e) => ({ id: e.id, name: e.name, tier: e.tier, price: e.price, upgradeNum: e.upgradeNum, effect: { base: e.effect.base, advanced: e.effect.advanced }, components: e.components, themeBondId: e.themeBondId,
      ...(e.isomorphBondId ? { isomorphBondId: e.isomorphBondId } : {}), ...(e.isomorph ? { isomorph: { talent: e.isomorph.talent, rows: e.isomorph.rows } } : {}) })),
    maps: (d.maps ?? []).map((m) => ({ id: m.id, code: m.code, name: m.name, fields: m.fields.map((f) => ({ index: f.index, width: f.width, height: f.height, grid: f.grid, palette: f.palette.map((p) => ({ ch: p.ch, kind: p.kind, deploy: p.deploy })), goals: f.goals, spawns: f.spawns, benchSegments: f.benchSegments })) })),
    events: [],
    // 截图识别的比对数据有没有做过（scripts/build/build_shot_refs.mjs）
    shot: fs.existsSync(path.join(process.cwd(), 'public', 'shot', sid + '.json')),
    // 干员头像路径（自托管缩略图，见 data/assets/<赛季>.json）
    opImg: Object.fromEntries(d.operators.flatMap((o) => { const p = assetPath(sid, 'op', o.id); return p ? [[o.id, p]] : []; })),
    equipImg: Object.fromEntries(d.equipment.flatMap((e) => { const p = assetPath(sid, 'equip', e.id); return p ? [[e.id, p]] : []; })),
    // search keys (names, nicknames, pinyin) for operators, bonds, equipment and 自选 candidates; see hitKw
    kw: Object.fromEntries([...d.operators.map((o) => [o.id, kw(o.id, o.name, o.appellation)]), ...d.bonds.map((b) => [b.id, kw(b.id, b.name)]), ...d.equipment.map((e) => [e.id, kw(e.id, e.name)]), ...(diy?.candidates ?? []).map((c) => [c.id, kw(c.id, c.name)])]),
    // 精简：去掉 null/false 字段（客户端按可选字段读取）
    diy: diy && { ...diy, candidates: diy.candidates.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v != null && v !== false))) },
    modes: d.modes.map((m) => ({ id: m.id, name: m.name, code: m.code, type: m.type, difficulty: m.difficulty, unlockText: null, activeBondIds: m.activeBondIds, shopLevels: m.shopLevels })),
  });
}