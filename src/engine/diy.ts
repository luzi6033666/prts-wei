/**
 * 自选（DIY）干员支持。
 * 数据：data/seasons/<s>/diy.json（由数据管线生成），经 calc-data 路由归一化为 DiyData 后附在 SeasonData 上（d.diy）。
 * 引擎内把用户选中的自选干员转换成最小 Operator 视图（阶级、盟约、价格、站位类型、职业；无卫戍特质组件、无技能），
 * 与常规干员一起参与盟约激活与评分。没有特质组件 = 不产生叠层（如实，不做推测）。
 */
import type { SeasonData, Operator } from '@/lib/schema';

export interface DiyRules {
  /** 每阶最多可选自选干员数，键为阶级（解包 constData.diyCharLimitForLevels） */
  limitPerTier: Record<string, number>;
  /** 自选槽位总数（解包 charShopChessDatas 中 chessType=DIY 的条目数） */
  slots: number | null;
}
export interface DiyCandidate {
  /** 引擎内 id：'diy.' + charId + '.t' + tier（同一干员可放入Ⅴ/Ⅵ阶槽位，按阶分开；只有一个阶时省略 '.t' 后缀） */
  id: string;
  charId: string;
  name: string;
  tier: number;
  rarity: number | null;
  profession: string | null;
  professionName: string | null;
  position: string | null;
  bondIds: string[];
  price: { buy: number; sell: number } | null;
  rangeId: string | null;
  /** 是否有卫戍协议特质（自选干员一般没有；有特质也未解析成组件时仍按 0 叠层） */
  traitText: string | null;
  /** 同 charId 是否也在常规干员池（operators.json） */
  regularOpId: string | null;
  confidence: string | null;
  /** 盟约归属方式：faction = 阵营匹配，fallback = 无匹配时的【协防干员】（diy.json，C） */
  bondVia: string | null;
  /** 另一种阵营匹配写法得到的盟约（存疑项；只展示，不参与计算） */
  altBondIds: string[] | null;
  /** 系统提供的特派干员（无需持有） */
  isSystem: boolean;
  /** 覆盖用的状态与价格；通常为 null，取 DiyData.tierStates[tier] */
  states: Operator['states'] | null;
}
export interface DiyRuleText { id: string; title: string; status: string; confidence: string; text: string }
export interface DiyData {
  rules: DiyRules; candidates: DiyCandidate[]; note?: string | null; ruleTexts?: DiyRuleText[];
  /** 各阶自选槽位的状态与价格（diy.json slots；缺失时用 tierPricing） */
  tierStates?: Record<string, Operator['states']>;
  /** 自选候选用到的攻击范围（diy.json ranges，格式同 season.ranges；只含 season.ranges 中没有的） */
  ranges?: Record<string, [number, number][]>;
}
export type CalcData = SeasonData & { diy?: DiyData | null; opImg?: Record<string, string> };

export const isDiyId = (id: string) => id.startsWith('diy.');

/** 按 rules.limitPerTier 截断选择；返回保留的候选与被丢弃的原因。 */
export function resolveDiyPicks(diy: DiyData | null | undefined, ids: string[] | undefined) {
  const kept: DiyCandidate[] = [];
  const dropped: { id: string; reason: string }[] = [];
  if (!ids?.length) return { kept, dropped };
  const byId = new Map((diy?.candidates ?? []).map((c) => [c.id, c]));
  const perTier = new Map<number, number>();
  const chars = new Set<string>();
  for (const id of [...new Set(ids)]) {
    const c = byId.get(id);
    if (!c) { dropped.push({ id, reason: '不在自选候选名单中' }); continue; }
    if (chars.has(c.charId)) { dropped.push({ id, reason: c.name + ' 已在另一阶选中（能否同时放入两阶未知，按一次计）' }); continue; }
    const lim = diy!.rules.limitPerTier[String(c.tier)];
    if (lim == null) { dropped.push({ id, reason: '第 ' + c.tier + ' 阶不允许自选' }); continue; }
    const n = perTier.get(c.tier) ?? 0;
    if (n >= lim) { dropped.push({ id, reason: '第 ' + c.tier + ' 阶自选上限 ' + lim + ' 名，已超出' }); continue; }
    perTier.set(c.tier, n + 1); chars.add(c.charId); kept.push(c);
  }
  return { kept, dropped };
}

/** 最小 Operator 视图（字段以 diy 数据为准；没有的字段留空，不推测）。 */
export function diyOperator(d: SeasonData, c: DiyCandidate): Operator {
  const tp = (golden: boolean) => d.season.tierPricing?.find((t) => t.tier === c.tier && t.golden === golden);
  const price = c.price ?? (tp(false) ? { buy: tp(false)!.buy, sell: tp(false)!.sell } : null);
  const elitePrice = tp(true) ? { buy: tp(true)!.buy, sell: tp(true)!.sell } : price;
  return {
    id: c.id, seasonId: d.season.id, name: c.name, charId: c.charId, templateId: null, appellation: null,
    profession: c.profession, professionName: c.professionName, subProfessionId: null, position: c.position,
    rarity: c.rarity, tier: c.tier, chessType: 'DIY', isSpecial: false, bondIds: c.bondIds,
    trait: { type: null, base: c.traitText, elite: c.traitText, eliteSameAsBase: true, components: { base: [], elite: [] } },
    // 精锐所需同名数：常规干员全部为 3（operators.json），自选沿用同阶常规干员的值
    states: c.states ?? (d as CalcData).diy?.tierStates?.[String(c.tier)] ?? ({ base: { price }, elite: { price: elitePrice, upgradeFrom: d.operators.find((o) => o.tier === c.tier && !o.isSpecial)?.states.elite.upgradeFrom ?? null } }),
    gameSkill: { base: null, elite: null, module: null, note: '自选干员的技能不参与计算' },
    prototype: null, rangeIds: { base: c.rangeId, elite: c.rangeId }, equipmentRefIds: [],
    sources: [{ sourceId: 'src-gd-kengxxiao', ref: 'diy.json' }], crossVerified: false,
    confidence: (c.confidence ?? 'B') as Operator['confidence'], verifiedAt: d.operators[0]?.verifiedAt ?? '2026-11-13',
  } as Operator;
}

const augCache = new WeakMap<SeasonData, Map<string, SeasonData>>();
/** SeasonData with the selected DIY operators appended (memoised so that stacking caches stay valid). */
export function withDiy(d: CalcData, ids: string[] | undefined): { d: SeasonData; kept: DiyCandidate[]; dropped: { id: string; reason: string }[] } {
  const { kept, dropped } = resolveDiyPicks(d.diy, ids);
  if (!kept.length || kept.every((c) => d.operators.some((o) => o.id === c.id))) return { d, kept, dropped };
  const key = kept.map((c) => c.id).sort().join(',');
  let m = augCache.get(d); if (!m) { m = new Map(); augCache.set(d, m); }
  let out = m.get(key);
  if (!out) { out = { ...d, operators: [...d.operators, ...kept.map((c) => diyOperator(d, c))] }; m.set(key, out); }
  return { d: out, kept, dropped };
}
type RawDiy = Record<string, unknown>;
const pick = <T>(o: RawDiy | undefined, ...keys: string[]): T | undefined => { for (const k of keys) if (o && o[k] != null) return o[k] as T; return undefined; };

/**
 * diy.json → DiyData。字段名按数据管线约定读取（兼容少量别名）；缺失字段留空，不推测。
 * 规则缺失时回退到 season.json（constants.diyLimitPerTier / diySlots，同为解包数据）。
 */
export function normalizeDiy(raw: RawDiy | null | undefined, d: SeasonData): DiyData | null {
  if (!raw) return null;
  const rulesAny = pick<unknown>(raw, 'rules');
  const rules = (rulesAny && !Array.isArray(rulesAny) ? rulesAny : raw) as RawDiy;
  const ruleTexts = Array.isArray(rulesAny) ? (rulesAny as RawDiy[]).map((r) => ({ id: String(r.id ?? ''), title: String(r.title ?? ''), status: String(r.status ?? ''), confidence: String(r.confidence ?? ''), text: String(r.text ?? '') })) : undefined;
  const slotList = (pick<RawDiy[]>(raw, 'slots') ?? []).filter((x) => x && typeof x === 'object');
  const slotStates = (tier: number) => (slotList.find((x) => Number(x.tier) === tier)?.states as Operator['states'] | undefined) ?? null;
  const limitRaw = pick<Record<string, number>>(rules, 'limitPerTier', 'diyLimitPerTier', 'diyCharLimitForLevels') ?? d.season.constants.diyLimitPerTier ?? {};
  const limitPerTier = Object.fromEntries(Object.entries(limitRaw).map(([k, v]) => [String(k).replace(/\D/g, ''), Number(v)]));
  const slots = (slotList.length || null) ?? pick<number>(rules, 'diySlots', 'totalSlots') ?? d.season.diySlots ?? null;
  const list = pick<RawDiy[]>(raw, 'candidates', 'operators', 'chars') ?? [];
  const allTiers = Object.keys(limitPerTier).map(Number);
  const out: DiyCandidate[] = [];
  for (const c of list) {
    const charId = String(pick(c, 'charId') ?? '');
    const name = String(pick(c, 'name') ?? charId);
    if (!charId) continue;
    const tiersRaw = pick<number | number[]>(c, 'tiers', 'tier', 'chessLevels', 'chessLevel');
    const tiers = (Array.isArray(tiersRaw) ? tiersRaw : tiersRaw != null ? [tiersRaw] : allTiers).map(Number);
    const regular = d.operators.find((o) => o.charId === charId && !o.isSpecial);
    const priceRaw = pick<{ buy: number; sell: number }>(c, 'price');
    for (const tier of tiers) out.push({
      id: 'diy.' + charId + (tiers.length > 1 ? '.t' + tier : ''), charId, name, tier,
      rarity: pick<number>(c, 'rarity') ?? null, profession: pick<string>(c, 'profession') ?? null,
      professionName: pick<string>(c, 'professionName') ?? null, position: pick<string>(c, 'position') ?? null,
      bondIds: pick<string[]>(c, 'bondIds') ?? [], price: priceRaw && typeof priceRaw.buy === 'number' ? priceRaw : null,
      rangeId: pick<string>(c, 'rangeId') ?? null, traitText: pick<string>(c, 'traitText', 'trait') ?? null,
      regularOpId: pick<string>(c, 'regularOpId', 'opId') ?? regular?.id ?? null,
      confidence: pick<string>(c, 'confidence') ?? pick<string>(raw, 'confidence') ?? null,
      bondVia: pick<string>(c, 'bondVia') ?? null, altBondIds: pick<string[]>(c, 'altBondIds') ?? null,
      isSystem: !!pick<boolean>(c, 'isSystem'), states: null,
    });
  }
  const meta = pick<RawDiy>(raw, '_meta');
  const seasonRanges = (d.season as { ranges?: Record<string, unknown> }).ranges ?? {};
  const ranges = Object.fromEntries(Object.entries(pick<Record<string, [number, number][]>>(raw, 'ranges') ?? {}).filter(([k]) => !(k in seasonRanges)));
  const tierStates = Object.fromEntries(allTiers.map((tier) => [String(tier), slotStates(tier)]).filter(([, v]) => v)) as Record<string, Operator['states']>;
  return { rules: { limitPerTier, slots }, tierStates, ranges, candidates: out, note: pick<string>(raw, 'note') ?? pick<string>(meta, 'note') ?? null, ruleTexts };
}