/**
 * Single source of truth for the database shape. Types are inferred from zod schemas so that
 * `npm run validate:data` checks the exact structure the site consumes.
 */
import { z } from 'zod';

export const Confidence = z.enum(['A', 'B', 'C', 'D']);
export type Confidence = z.infer<typeof Confidence>;

export const SourceRef = z.object({ sourceId: z.string(), ref: z.string().optional() });
const Provenance = {
  sources: z.array(SourceRef).min(1),
  crossVerified: z.boolean(),
  confidence: Confidence,
  verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
};

export const BondKind = z.enum(['core', 'additional']);
export const Bond = z.object({
  id: z.string().startsWith('bond.'),
  seasonId: z.string(),
  name: z.string().min(1),
  kind: BondKind,
  iconId: z.string().nullable().optional(),
  powerIds: z.array(z.string()).nullable().optional(),
  activation: z.object({
    count: z.number().int().positive(),
    condition: z.string().nullable().optional(),
    phaseCounts: z.array(z.number()),
    activeType: z.string().nullable().optional(),
    activeInDeck: z.boolean().nullable().optional(),
    noStack: z.boolean().nullable().optional(),
  }),
  effect: z.object({
    text: z.string().nullable(),
    textGame: z.string().nullable(),
    effectId: z.string().nullable().optional(),
    params: z.array(z.object({
      baseKey: z.string().nullable(), perStackKey: z.string().nullable(),
      base: z.union([z.number(), z.string()]).nullable(), perStack: z.union([z.number(), z.string()]).nullable(),
      max: z.number().nullable(),
    })),
    blackboard: z.record(z.union([z.number(), z.string()])),
    milestones: z.array(z.object({ type: z.enum(['people', 'every_layers', 'reach_layers']), value: z.number(), label: z.string() })),
    formulaCheck: z.object({ formulas: z.number(), matched: z.number() }).nullable(),
  }),
  memberIds: z.array(z.string()),
  equipmentRefIds: z.array(z.string()),
  ...Provenance,
});
export type Bond = z.infer<typeof Bond>;

export const TriggerId = z.enum(['active_use', 'on_equip', 'on_gain', 'prep_end', 'prep_start', 'battle_start', 'battle_end', 'in_battle', 'on_sell', 'on_refresh', 'passive']);
export type TriggerId = z.infer<typeof TriggerId>;
export const TargetMode = z.enum(['explicit', 'self_bonds', 'self_and_front', 'self_and_behind', 'self_and_summoned', 'deck_each', 'most_layers', 'all_active_core', 'carrier_bonds', 'target_unit_bonds', 'all_active', 'random_unit_bonds']);
export type TargetMode = z.infer<typeof TargetMode>;

export const TraitComponent = z.object({
  kind: z.string(),
  triggers: z.array(TriggerId),
  event: z.string().nullable(),
  raw: z.string(),
  target: z.object({ mode: TargetMode, bondIds: z.array(z.string()) }).optional(),
  bondIds: z.array(z.string()).optional(),
  amount: z.union([
    z.object({ kind: z.literal('fixed'), value: z.number() }),
    z.object({ kind: z.literal('scaled'), by: z.string() }),
  ]).optional(),
  cap: z.object({ scope: z.enum(['round', 'battle', 'per_unit_round']), value: z.number() }).nullable().optional(),
  temporary: z.boolean().optional(),
  requiresActive: z.boolean().optional(),
  perEvent: z.boolean().optional(),
  worksInDeck: z.boolean().optional(),
  perLayers: z.number().optional(),
});
export type TraitComponent = z.infer<typeof TraitComponent>;

const UnitState = z.object({
  elite: z.number().nullable().optional(), level: z.number().nullable().optional(),
  skillLevel: z.number().nullable().optional(), moduleLevel: z.number().nullable().optional(),
  price: z.object({ buy: z.number(), sell: z.number(), note: z.string().optional() }).nullable(),
  equipSlots: z.number().nullable().optional(), upgradeFrom: z.number().nullable().optional(),
});
const GameSkill = z.object({
  skillId: z.string(), index: z.number().optional(), name: z.string().nullable(), level: z.number().optional(),
  description: z.string().nullable().optional(), skillType: z.string().nullable().optional(),
  durationType: z.string().nullable().optional(), duration: z.number().nullable().optional(),
  spType: z.union([z.string(), z.number()]).nullable().optional(), spCost: z.number().nullable().optional(),
  initSp: z.number().nullable().optional(), maxChargeTime: z.number().nullable().optional(),
}).nullable();

export const Operator = z.object({
  id: z.string().startsWith('op.'),
  seasonId: z.string(),
  name: z.string().min(1),
  charId: z.string(),
  templateId: z.string().nullable(),
  appellation: z.string().nullable().optional(),
  profession: z.string().nullable(),
  professionName: z.string().nullable(),
  subProfessionId: z.string().nullable().optional(),
  position: z.string().nullable().optional(),
  rarity: z.number().int().min(1).max(6).nullable(),
  tier: z.number().int().min(1).max(6),
  chessType: z.string(),
  isSpecial: z.boolean(),
  bondIds: z.array(z.string()).min(1),
  trait: z.object({
    type: z.string().nullable(),
    base: z.string().nullable(),
    elite: z.string().nullable(),
    eliteSameAsBase: z.boolean(),
    components: z.object({ base: z.array(TraitComponent), elite: z.array(TraitComponent) }),
  }),
  states: z.object({ base: UnitState, elite: UnitState }),
  gameSkill: z.object({
    base: GameSkill, elite: GameSkill,
    module: z.object({ id: z.string(), name: z.string().nullable().optional() }).nullable(),
    note: z.string(),
  }),
  prototype: z.string().nullable().optional(),
  equipmentRefIds: z.array(z.string()),
  ...Provenance,
});
export type Operator = z.infer<typeof Operator>;

export const Strategy = z.object({
  id: z.string().startsWith('strat.'),
  seasonId: z.string(),
  name: z.string().min(1),
  initiator: z.string().nullable(),
  bandType: z.string().nullable(),
  initialHp: z.number().nullable(),
  effect: z.string().min(1),
  skill: z.object({
    type: z.string(), cost: z.number(), availType: z.string().nullable(), availCount: z.number(),
    targetType: z.string().nullable().optional(), targetFilter: z.string().nullable().optional(), targetTip: z.string().nullable().optional(),
  }).nullable(),
  params: z.record(z.array(z.record(z.any()))),
  relatedBondIds: z.array(z.string()),
  declaredBondIds: z.array(z.string()),
  inactiveModeIds: z.array(z.string()),
  unlock: z.string().nullable(),
  components: z.array(TraitComponent),
  /** strategy swaps a bond's effect for an alternate version (解包 auto_chess_effect_replace) */
  bondEffectReplacements: z.array(z.object({
    bondId: z.string().nullable(), fromEffectId: z.string(), toEffectId: z.string().nullable(),
    params: z.record(z.union([z.number(), z.string()])), paramsAvailable: z.boolean(),
  })).optional(),
  equipmentRefIds: z.array(z.string()),
  operatorRefIds: z.array(z.string()),
  ...Provenance,
});
export type Strategy = z.infer<typeof Strategy>;

export const Equipment = z.object({
  id: z.string().startsWith('equip.'),
  seasonId: z.string(),
  name: z.string().min(1),
  trapId: z.string(),
  type: z.string().nullable(),
  tier: z.number().int().min(1).max(6),
  price: z.number().nullable(),
  hideInShop: z.boolean().nullable().optional(),
  effect: z.object({ base: z.string().nullable(), advanced: z.string().nullable(), textPrts: z.string().nullable().optional() }),
  params: z.record(z.any()),
  giveBondId: z.string().nullable(),
  themeBondId: z.string().nullable(),
  upgradeNum: z.number().nullable().optional(),
  fuse: z.object({ with: z.string().nullable().optional(), result: z.string().nullable().optional() }).nullable(),
  components: z.object({ base: z.array(TraitComponent), advanced: z.array(TraitComponent) }),
  description: z.string().nullable().optional(),
  ...Provenance,
});
export type Equipment = z.infer<typeof Equipment>;

export const GameEvent = z.object({
  id: z.string().startsWith('event.'), seasonId: z.string(), group: z.string().nullable(), name: z.string(),
  effect: z.string().nullable(), bondIds: z.array(z.string()),
  effectId: z.string().nullable().optional(), goldReward: z.number().nullable().optional(), ...Provenance,
});
export type GameEvent = z.infer<typeof GameEvent>;

export const Mode = z.object({
  id: z.string().startsWith('mode.'), name: z.string(), code: z.string().nullable(), type: z.string().nullable(),
  difficulty: z.string().nullable(), unlockText: z.string().nullable(), activeBondIds: z.array(z.string()),
  shopLevels: z.record(z.object({ shopLevel: z.number(), initialUpgradePrice: z.number(), charChessCount: z.number(), itemCount: z.number() }).passthrough()).nullable().optional(),
});
export type Mode = z.infer<typeof Mode>;

const DatedValue = z.object({ value: z.string().nullable(), confidence: Confidence.nullable(), note: z.string().optional(), sources: z.array(z.string()) });
export const Season = z.object({
  id: z.string(), name: z.string(), subtitle: z.string(), sequence: z.string().nullable(), phase: z.enum(['open', 'revision', 'terminated', 'ended']),
  isCurrent: z.boolean(), server: z.string(), actId: z.string(), versionId: z.string().nullable(),
  dataVersion: z.string(), clientVersion: z.string(), note: z.string().optional(),
  dates: z.record(DatedValue),
  constants: z.object({
    maxBoard: z.number().nullable().optional(), maxDeck: z.number().nullable().optional(), maxDeckEquipment: z.number().nullable().optional(),
    refreshPrice: z.number().nullable().optional(), borrowCount: z.number().nullable().optional(),
    diyLimitPerTier: z.record(z.number()).nullable().optional(), bondVoiceLayers: z.array(z.number()).nullable().optional(),
  }),
  tierPricing: z.array(z.object({ tier: z.number(), golden: z.boolean(), buy: z.number(), sell: z.number(), elite: z.number().nullable().optional(), level: z.number(), skillLevel: z.number(), moduleLevel: z.number() })),
  diySlots: z.number(),
  sources: z.array(z.string()),
  counts: z.record(z.number()),
  buildIssues: z.array(z.string()),
});
export type Season = z.infer<typeof Season>;

export const SourceEntry = z.object({
  id: z.string(), name: z.string(), url: z.string().nullable(), type: z.string(), version: z.string().nullable(),
  grade: Confidence, accessedAt: z.string(), note: z.string().optional(),
});
export type SourceEntry = z.infer<typeof SourceEntry>;

export interface SeasonData {
  season: Season;
  bonds: Bond[];
  operators: Operator[];
  strategies: Strategy[];
  equipment: Equipment[];
  events: GameEvent[];
  modes: Mode[];
}