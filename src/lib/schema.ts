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
    blackboard: z.record(z.string(), z.union([z.number(), z.string()])),
    milestones: z.array(z.object({ type: z.enum(['people', 'every_layers', 'reach_layers']), value: z.number(), label: z.string() })),
    formulaCheck: z.object({ formulas: z.number(), matched: z.number() }).nullable(),
    /** the game changed this effect after the version PRTS describes (scripts/build/prts_state.py): text is null, show textGame */
    prtsStale: z.boolean().optional(),
  }),
  memberIds: z.array(z.string()),
  equipmentRefIds: z.array(z.string()),
  ...Provenance,
});
export type Bond = z.infer<typeof Bond>;

export const TriggerId = z.enum(['active_use', 'on_equip', 'on_gain', 'prep_end', 'prep_start', 'battle_start', 'battle_end', 'in_battle', 'on_sell', 'on_refresh', 'passive']);
export type TriggerId = z.infer<typeof TriggerId>;
export const TargetMode = z.enum(['explicit', 'self_bonds', 'self_and_front', 'self_and_behind', 'self_and_summoned', 'deck_each', 'most_layers', 'all_active_core', 'all_active_additional', 'carrier_bonds', 'target_unit_bonds', 'all_active', 'random_unit_bonds']);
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
  /** attack range id per state (character_table phases[elite].rangeId; skills may override) */
  rangeIds: z.object({ base: z.string().nullable(), elite: z.string().nullable() }).optional(),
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
  params: z.record(z.string(), z.array(z.record(z.string(), z.any()))),
  relatedBondIds: z.array(z.string()),
  declaredBondIds: z.array(z.string()),
  inactiveModeIds: z.array(z.string()),
  unlock: z.string().nullable(),
  components: z.array(TraitComponent),
  /** strategy swaps a bond's effect for an alternate version (解包 auto_chess_effect_replace) */
  bondEffectReplacements: z.array(z.object({
    bondId: z.string().nullable(), fromEffectId: z.string(), toEffectId: z.string().nullable(),
    params: z.record(z.string(), z.union([z.number(), z.string()])), paramsAvailable: z.boolean(),
  })).optional(),
  equipmentRefIds: z.array(z.string()),
  operatorRefIds: z.array(z.string()),
  /** operators the strategy hands out and the rounds they arrive (解包 preparation_start_gain_chess_from_round; one entry per copy) */
  grantsUnits: z.array(z.object({ opId: z.string(), rounds: z.array(z.number()) })).optional(),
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
  params: z.record(z.string(), z.any()),
  giveBondId: z.string().nullable(),
  themeBondId: z.string().nullable(),
  /** carried together with 变形同构体, this equipment makes the carrier a member of this bond (from 变形同构体's talent) */
  isomorphBondId: z.string().nullable().optional(),
  /** only on 变形同构体: the talent text and its rows (equipment -> bond) */
  isomorph: z.object({ talent: z.string(), rows: z.array(z.object({ equipIds: z.array(z.string()), bondId: z.string().nullable(), raw: z.string() })) }).optional(),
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
  shopLevels: z.record(z.string(), z.object({ shopLevel: z.number(), initialUpgradePrice: z.number(), charChessCount: z.number(), itemCount: z.number() }).passthrough()).nullable().optional(),
  trophyDesc: z.string().optional(),   // multiplayer trophy rate as the game words it (低 / 中 / 高)
});
export type Mode = z.infer<typeof Mode>;

const DatedValue = z.object({ value: z.string().nullable(), confidence: Confidence.nullable(), note: z.string().optional(), sources: z.array(z.string()) });
export const Season = z.object({
  id: z.string(), name: z.string(), subtitle: z.string(), sequence: z.string().nullable(), phase: z.enum(['open', 'revision', 'terminated', 'ended', 'archived']),
  isCurrent: z.boolean(), server: z.string(), actId: z.string(), versionId: z.string().nullable(),
  dataVersion: z.string(), clientVersion: z.string(), note: z.string().optional(),
  /** the block before versionId, which PRTS may still describe (scripts/build/prts_state.py); null before the first update */
  prtsVersion: z.string().nullable().optional(),
  /** version blocks that have started, oldest first (scripts/build/versions.py). A guide written before the start of
   *  the last one predates the latest balance update (src/lib/versions.ts). */
  versions: z.array(z.object({ id: z.string(), from: z.string(), until: z.string().nullable(), label: z.string(),
    note: z.string().optional(), sources: z.array(z.string()).optional() })).optional(),
  /** blocks already in the game data that have not started yet: the site keeps showing the block in force */
  upcoming: z.array(z.object({ id: z.string(), from: z.string() })).optional(),
  /** archive version frozen by scripts/build/archive_season.py (e.g. the data before an in-season balance update) */
  archive: z.object({ of: z.string(), label: z.string(), from: z.string().nullable(), until: z.string().nullable(), note: z.string(), commit: z.string() }).optional(),
  dates: z.record(z.string(), DatedValue),
  constants: z.object({
    maxBoard: z.number().nullable().optional(), maxDeck: z.number().nullable().optional(), maxDeckEquipment: z.number().nullable().optional(),
    refreshPrice: z.number().nullable().optional(), borrowCount: z.number().nullable().optional(),
    diyLimitPerTier: z.record(z.string(), z.number()).nullable().optional(), bondVoiceLayers: z.array(z.number()).nullable().optional(),
  }),
  tierPricing: z.array(z.object({ tier: z.number(), golden: z.boolean(), buy: z.number(), sell: z.number(), elite: z.number().nullable().optional(), level: z.number(), skillLevel: z.number(), moduleLevel: z.number() })),
  diySlots: z.number(),
  trophyLevels: z.array(z.object({ level: z.number(), count: z.number(), iconId: z.string() })).optional(),   // multiplayer achievement-trophy tiers
  /** range grids [row, col] (row up, col forward; facing right) from range_table */
  ranges: z.record(z.string(), z.array(z.tuple([z.number(), z.number()]))).optional(),
  sources: z.array(z.string()),
  counts: z.record(z.string(), z.number()),
  buildIssues: z.array(z.string()),
});
export type Season = z.infer<typeof Season>;

export const SourceEntry = z.object({
  id: z.string(), name: z.string(), url: z.string().nullable(), type: z.string(), version: z.string().nullable(),
  grade: Confidence, accessedAt: z.string(), note: z.string().optional(),
});
export type SourceEntry = z.infer<typeof SourceEntry>;


/* ---------------------------------------------------------------- enemies & maps (scripts/build/build_enemies.py) */
const Ability = z.object({ text: z.string(), title: z.boolean() });
const EnemyStats = z.object({
  level: z.number(),
  /** enemy_database attributes at this level (only fields the database defines) */
  attrs: z.record(z.string(), z.number()),
  immune: z.array(z.string()),
  applyWay: z.string().nullable().optional(), motion: z.string().nullable().optional(), rangeRadius: z.number().nullable().optional(),
  lifePointReduce: z.number().nullable().optional(), enemyTags: z.array(z.string()).nullable().optional(),
});
const RC = z.object({ r: z.number().int(), c: z.number().int() });

export const Boss = z.object({
  id: z.string().startsWith('boss.'), seasonId: z.string(), bossId: z.string(), sortId: z.number(), name: z.string().min(1),
  enemyId: z.string(), handbookEnemyId: z.string(), enemyIndex: z.string().nullable(),
  weight: z.number(), isHidingBoss: z.boolean(), hiddenCoreOf: z.string().nullable(), hiddenCoreId: z.string().nullable(),
  description: z.string().nullable(), abilities: z.array(Ability), damageType: z.array(z.string()),
  /** HP per mode id (bloodDataDict) */
  hp: z.record(z.string(), z.number()),
  hpUnusedModeIds: z.array(z.string()),
  appearances: z.array(z.object({ modeId: z.string(), round: z.number().int(), levelId: z.string(), isSpPrepare: z.boolean(), candidates: z.number().int() })),
  hpCheck: z.object({ compared: z.number(), matched: z.number(), mismatches: z.array(z.object({ modeId: z.string(), unpacked: z.number(), prts: z.number() })) }),
  stats: EnemyStats.extend({ levelOverrides: z.array(z.object({ levelId: z.string(), attrs: z.record(z.string(), z.union([z.number(), z.boolean()])) })) }).nullable(),
  ...Provenance,
});
export type Boss = z.infer<typeof Boss>;

export const EnemyTypeGroup = z.object({
  type: z.string(), name: z.string(), description: z.string(), sortId: z.number(), involveRandom: z.boolean(),
  random: z.object({ count: z.number(), countSingle: z.number(), weight: z.number(), showEnemyId: z.string().nullable() }).nullable().optional(),
});
export type EnemyTypeGroup = z.infer<typeof EnemyTypeGroup>;

export const Enemy = z.object({
  id: z.string().startsWith('enemy.'), seasonId: z.string(), enemyId: z.string(), name: z.string().min(1),
  enemyIndex: z.string().nullable(), enemyLevel: z.string().nullable(), description: z.string().nullable(),
  abilities: z.array(Ability), damageType: z.array(z.string()),
  categories: z.array(z.enum(['special', 'bounty', 'strategy'])).min(1),
  special: z.array(z.object({
    type: z.string(), typeName: z.string(), role: z.enum(['main', 'attached']),
    randomWeight: z.number().optional(), isInFirstHalf: z.boolean().optional(),
    attachedNormal: z.array(z.string()).optional(), attachedElite: z.array(z.string()).optional(),
    attachedTo: z.array(z.object({ enemyId: z.string(), as: z.enum(['normal', 'elite']) })), note: z.string().optional(),
  })),
  bounty: z.array(z.object({ eventId: z.string(), effectId: z.string(), variant: z.string().nullable(), coin: z.number().nullable().optional(), buffKey: z.string() })),
  /** strategies that bring this enemy in; `variant`: they send another version of it, with its own numbers */
  strategies: z.array(z.object({ strategyId: z.string(), round: z.number().nullable(), variant: z.boolean() })).optional(),
  rewardType: z.string().nullable().optional(),
  randomAttr: z.object({ level: z.number(), isFlyEnemy: z.boolean(), enemyBattleEffectivenessFactor: z.number(), extraEnemyKeyList: z.array(z.string()).nullable(), extraEnemyIdentifier: z.number() }).nullable(),
  stats: EnemyStats.extend({ autochessOverride: z.record(z.string(), z.union([z.number(), z.boolean()])).nullable() }).nullable(),
  prtsListedIn: z.array(z.string()),
  ...Provenance,
});
export type Enemy = z.infer<typeof Enemy>;

export const TileKind = z.enum(['bench', 'equip', 'spawn', 'goal', 'tele_in', 'tele_out', 'blocked', 'void', 'floor', 'road', 'fence', 'wall', 'terrain', 'other']);
export type TileKind = z.infer<typeof TileKind>;
export const MapField = z.object({
  index: z.number().int(), levelId: z.string(), width: z.number().int(), height: z.number().int(),
  /** one entry per distinct tile signature; grid characters index into it by `ch` */
  palette: z.array(z.object({
    ch: z.string().length(1), tileKey: z.string(), kind: TileKind, deploy: z.enum(['any', 'melee', 'ranged', 'none']),
    buildableType: z.string(), heightType: z.string(), passableMask: z.string(),
    blackboard: z.record(z.string(), z.union([z.number(), z.string()])).nullable(), terrainName: z.string().nullable(),
  })),
  /** rows top→bottom as shown in game; grid[r][c]. Level files count rows bottom-up: position.row = height-1-r */
  grid: z.array(z.string()),
  spawns: z.array(z.tuple([z.number(), z.number()])), goals: z.array(z.tuple([z.number(), z.number()])),
  teleIn: z.array(z.tuple([z.number(), z.number()])), teleOut: z.array(z.tuple([z.number(), z.number()])),
  benchSegments: z.array(z.object({ r: z.number(), c0: z.number(), c1: z.number(), size: z.number() })),
  equipSegments: z.array(z.object({ r: z.number(), c0: z.number(), c1: z.number(), size: z.number() })),
  deployCounts: z.record(z.string(), z.number()),
  units: z.array(RC.extend({ key: z.string(), name: z.string().nullable(), direction: z.string().nullable(), hidden: z.boolean().nullable() })),
  routes: z.array(z.object({ motionMode: z.string(), start: RC, end: RC, checkpoints: z.array(RC) })),
  options: z.record(z.string(), z.number().nullable()),
  playerSideMasks: z.array(z.string()),
});
export type MapField = z.infer<typeof MapField>;
export const GameMap = z.object({
  id: z.string().startsWith('map.'), seasonId: z.string(), stageId: z.string(), code: z.string(), name: z.string(),
  modeIds: z.array(z.string()), weight: z.number(), weightShare: z.record(z.string(), z.number()),
  prts: z.object({
    modeText: z.array(z.string()), devices: z.array(z.string()), deviceNotes: z.array(z.string()),
    terrain: z.array(z.object({ name: z.string(), text: z.string() })), fieldTabs: z.number(), modesMatch: z.boolean(),
  }).nullable(),
  specialTerrain: z.array(z.object({ tileKey: z.string(), name: z.string().nullable() })),
  fields: z.array(MapField).min(1),
  composite: z.object({ levelId: z.string(), width: z.number(), height: z.number(), placements: z.array(z.object({ field: z.number(), r: z.number(), c: z.number() })) }),
  ...Provenance,
});
export type GameMap = z.infer<typeof GameMap>;

/* ---------------------------------------------------------------- 自选干员 (scripts/build/build_diy.py → data/seasons/<id>/diy.json) */
const DiyState = z.object({
  elite: z.number(), level: z.number(), skillLevel: z.number(), moduleLevel: z.number(),
  price: z.object({ buy: z.number(), sell: z.number() }).nullable(), equipSlots: z.number().nullable(), upgradeFrom: z.number().nullable().optional(),
});
export const DiyRule = z.object({
  id: z.string(), title: z.string(), text: z.string().min(1),
  /** confirmed = 解包字段或 PRTS 原文直接给出；inferred = 本站推导；unknown = 未知 */
  status: z.enum(['confirmed', 'inferred', 'unknown']),
  confidence: Confidence, crossVerified: z.boolean(), sources: z.array(SourceRef).min(1),
});
export type DiyRule = z.infer<typeof DiyRule>;
export const DiySlot = z.object({
  chessId: z.string(), goldenChessId: z.string(), tier: z.number().int().min(1).max(6), index: z.number().int(),
  rarityRequired: z.string().nullable(), states: z.object({ base: DiyState, elite: DiyState }),
  bondIdsInTable: z.array(z.string()), descInTable: z.string().nullable(), sources: z.array(SourceRef).min(1),
});
export type DiySlot = z.infer<typeof DiySlot>;
const Power = z.object({ nationId: z.string().nullable(), groupId: z.string().nullable(), teamId: z.string().nullable(), main: z.boolean() });
export const DiyCandidate = z.object({
  id: z.string().startsWith('diy.'), seasonId: z.string(), charId: z.string(), name: z.string().min(1), appellation: z.string().nullable(),
  rarity: z.number().int(), profession: z.string(), professionName: z.string().nullable(), subProfessionId: z.string().nullable(), position: z.string().nullable(),
  nationId: z.string().nullable(), groupId: z.string().nullable(), teamId: z.string().nullable(), powers: z.array(Power),
  /** attack range at elite 2 (character_table phases[2].rangeId); grids in DiyFile.ranges */
  rangeId: z.string().nullable(),
  /** derived core bonds, or the fallback bond (协防干员) when no faction matches */
  bondIds: z.array(z.string().startsWith('bond.')).min(1),
  bondVia: z.enum(['faction', 'fallback']),
  /** result of the alternative matching rule when it differs (disputed assignment) */
  altBondIds: z.array(z.string().startsWith('bond.')).nullable(),
  isSystem: z.boolean(),
  skillTriggers: z.array(z.object({ skillIndex: z.number(), types: z.array(z.string()) })).nullable(),
  /** community = comparison with the two community images (D): match (all agree), split (images disagree with each other), mismatch (none agrees) */
  checks: z.object({ prtsPage: z.boolean(), community: z.enum(['match', 'split', 'mismatch', 'not-listed']), communityNote: z.string().optional() }),
  ...Provenance,
});
export type DiyCandidate = z.infer<typeof DiyCandidate>;
export const DiyFile = z.object({
  _meta: z.object({ generatedBy: z.string(), gamedataCommit: z.string(), issues: z.array(z.string()), note: z.string() }),
  seasonId: z.string(),
  rules: z.array(DiyRule).min(1),
  slots: z.array(DiySlot),
  bondRule: z.object({
    method: z.string(), fallbackBondId: z.string().nullable(),
    calibration: z.object({ fixedSixStars: z.number(), mismatchSpecific: z.array(z.object({ name: z.string(), table: z.array(z.string()), derived: z.array(z.string()) })), mismatchUnion: z.array(z.object({ name: z.string(), table: z.array(z.string()), derived: z.array(z.string()) })) }),
    community: z.object({
      posts: z.array(z.object({ postId: z.string(), image: z.string(), title: z.string() })).min(1),
      match: z.number(), notListed: z.number(),
      split: z.array(z.object({ name: z.string(), derived: z.array(z.string()), note: z.string(), detail: z.string(), posts: z.array(z.object({ postId: z.string(), listed: z.array(z.string()) })) })),
      mismatch: z.array(z.object({ name: z.string(), derived: z.array(z.string()), note: z.string(), detail: z.string(), posts: z.array(z.object({ postId: z.string(), listed: z.array(z.string()) })) })),
    }),
  }),
  candidates: z.array(DiyCandidate),
  ranges: z.record(z.string(), z.array(z.tuple([z.number(), z.number()]))),
  counts: z.object({ slots: z.number(), candidates: z.number(), system: z.number(), faction: z.number(), disputed: z.number(), byBond: z.record(z.string(), z.number()) }),
});
export type DiyFile = z.infer<typeof DiyFile>;

/* ---------------------------------------------------------------- 玩家昵称词典 (data/curated/<id>/aliases.json) */
export const AliasKind = z.enum(['operator', 'diy', 'bond', 'strategy', 'equipment', 'combo']);
export const AliasItem = z.object({
  id: z.string(),
  /** op.* / diy.* / bond.* / strat.* / equip.* ; for kind 'combo' use entityIds */
  entityId: z.string().optional(),
  entityIds: z.array(z.string()).min(2).optional(),
  kind: AliasKind.optional(),
  /** name-part = 取自正式名的一部分；corpus = 语料依据（evidence 必填） */
  basis: z.enum(['name-part', 'corpus']).optional(),
  aliases: z.array(z.string().min(1)).min(1),
  confidence: Confidence,
  note: z.string(),
  /** corpus post ids that show the evidence */
  evidence: z.array(z.string()).optional(),
  sources: z.array(SourceRef).min(1),
});
export type AliasItem = z.infer<typeof AliasItem>;
export const AliasFile = z.object({ _meta: z.object({ note: z.string(), updatedAt: z.string() }).passthrough(), items: z.array(AliasItem) });
export type AliasFile = z.infer<typeof AliasFile>;

export interface SeasonData {
  season: Season;
  bonds: Bond[];
  operators: Operator[];
  strategies: Strategy[];
  equipment: Equipment[];
  events: GameEvent[];
  modes: Mode[];
  /** optional per season (data/seasons/<id>/{bosses,enemies,maps}.json); empty when the file does not exist */
  bosses?: Boss[];
  enemies?: Enemy[];
  enemyTypes?: EnemyTypeGroup[];
  maps?: GameMap[];
}