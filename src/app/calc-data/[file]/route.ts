/**
 * Slim season payload for the client-side calculator (only fields the engine reads + display names).
 */
import { getView, seasonIds } from '@/lib/view';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((s) => ({ file: s + '.json' }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const { d } = getView(file.replace(/\.json$/, ''));
  const skill = (s: (typeof d.operators)[number]['gameSkill']['base']) => s && { skillId: s.skillId, name: s.name, skillType: s.skillType, duration: s.duration, spType: s.spType, spCost: s.spCost, initSp: s.initSp };
  return Response.json({
    season: { id: d.season.id, name: d.season.name, sequence: d.season.sequence, dataVersion: d.season.dataVersion, isCurrent: d.season.isCurrent, constants: d.season.constants, ranges: d.season.ranges },
    bonds: d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind, activation: b.activation, memberIds: b.memberIds, effect: { milestones: b.effect.milestones, text: b.effect.text } })),
    operators: d.operators.map((o) => ({
      id: o.id, name: o.name, tier: o.tier, position: o.position, rangeIds: o.rangeIds, rarity: o.rarity, profession: o.profession, professionName: o.professionName, isSpecial: o.isSpecial, bondIds: o.bondIds,
      trait: { type: o.trait.type, base: o.trait.base, elite: o.trait.elite, components: o.trait.components },
      states: o.states, gameSkill: { base: skill(o.gameSkill.base), elite: skill(o.gameSkill.elite) }, equipmentRefIds: o.equipmentRefIds,
    })),
    strategies: d.strategies.map((s) => ({ id: s.id, name: s.name, initiator: s.initiator, effect: s.effect, components: s.components, bondEffectReplacements: s.bondEffectReplacements, relatedBondIds: s.relatedBondIds, declaredBondIds: s.declaredBondIds, operatorRefIds: s.operatorRefIds, equipmentRefIds: s.equipmentRefIds, skill: s.skill })),
    equipment: d.equipment.map((e) => ({ id: e.id, name: e.name, tier: e.tier, effect: { base: e.effect.base }, components: e.components, themeBondId: e.themeBondId })),
    maps: (d.maps ?? []).map((m) => ({ id: m.id, code: m.code, name: m.name, fields: m.fields.map((f) => ({ index: f.index, width: f.width, height: f.height, grid: f.grid, palette: f.palette.map((p) => ({ ch: p.ch, kind: p.kind, deploy: p.deploy })), goals: f.goals, spawns: f.spawns, benchSegments: f.benchSegments })) })),
    events: [],
    modes: d.modes.map((m) => ({ id: m.id, name: m.name, code: m.code, type: m.type, difficulty: m.difficulty, unlockText: null, activeBondIds: m.activeBondIds, shopLevels: m.shopLevels })),
  });
}