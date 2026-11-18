/**
 * Site search: a compact index built at build time (served as /search-index/<season>.json) and a
 * pure client-side matcher. Chinese substring matching, no tokeniser needed. Names can also be matched by
 * full pinyin / pinyin initials (py/pi, generated at build time in the search-index route) and curated aliases (al).
 *
 * Mechanism tags: operators are tagged from their parsed trait components (component.kind etc.);
 * operators without parsed components, and all bonds / strategies / equipment / events, are tagged
 * from their effect text with the regexes below. Tags never come from guesses about game behaviour.
 */
import type { SeasonData, TraitComponent } from './schema';
import { href, PROF_NAME, tierLabel } from './format';

export type DocType = 'bond' | 'op' | 'diy' | 'strat' | 'equip' | 'event' | 'community';
export const DOC_TYPE_LABEL: Record<DocType, string> = { bond: '盟约', op: '干员', diy: '自选干员', strat: '策略', equip: '装备', event: '机变', community: '社区流派' };
export const DOC_TYPE_ORDER: DocType[] = ['bond', 'op', 'diy', 'strat', 'equip', 'community', 'event'];

export interface SearchDoc {
  t: DocType;
  id: string;
  n: string; // name
  s: string; // subtitle
  x: string; // effect / trait text
  g: string[]; // mechanism tags
  h: string; // href
  py?: string; // full pinyin of the Chinese name (no tones), built at build time
  pi?: string; // pinyin initials
  im?: string; // thumbnail path (added by the search-index route on the server)
  al?: string[]; // curated player aliases / nicknames (data/curated/<season>/aliases.json, see nicknames.ts)
}

export interface TagRule {
  tag: string;
  desc: string;
  /** query words that should also count as a hit on this tag */
  alias?: string[];
  match: (c: TraitComponent) => boolean;
  text: RegExp;
}

/** Tag vocabulary (clickable in the search UI). */
export const TAG_RULES: TagRule[] = [
  { tag: '叠层', alias: ['层数', '叠加', '加层'], desc: '增加盟约层数（特质组件 add_layers / convert_temp_layers；文本含“层数+”或“叠加…层”）',
    match: (c) => c.kind === 'add_layers' || c.kind === 'convert_temp_layers', text: /层数\s*[+＋]|叠加[^。；\n]{0,20}层/ },
  { tag: '临时层数', desc: '临时层数相关（组件 temporary=true 或 convert_temp_layers；文本含“临时层数”）',
    match: (c) => c.temporary === true || c.kind === 'convert_temp_layers', text: /临时层数|临时[^。；\n]{0,6}层/ },
  { tag: '叠层上限', desc: '修改叠层上限（组件 stack_cap_modifier；文本含“叠层上限”）',
    match: (c) => c.kind === 'stack_cap_modifier', text: /叠层上限/ },
  { tag: '随层数成长', desc: '数值随层数变化（组件 scale_*_by_layers；文本含“×层数”或“受层数影响”）',
    match: (c) => c.kind === 'scale_self_by_layers' || c.kind === 'scale_by_layers' || c.kind === 'scale_area_by_layers', text: /[×x]\s*层数|受层数影响/ },
  { tag: '经济', alias: ['资金', '金币', '售价'], desc: '资金、价格、刷新（组件 economy_*；文本含“资金”“售出价格”“购买价格”“刷新”）',
    match: (c) => c.kind.startsWith('economy_'), text: /资金|售出价格|购买价格|刷新/ },
  { tag: '装备产出', desc: '获得装备（组件 equipment_gain；文本含“获得…装备”）',
    match: (c) => c.kind === 'equipment_gain', text: /获得[^。；\n]{0,16}(装备|“[^”]+”)/ },
  { tag: '干员产出', desc: '获得干员（组件 unit_gain；文本含“获得…干员”）',
    match: (c) => c.kind === 'unit_gain', text: /获得[^。；\n]{0,12}干员/ },
  { tag: '技力', alias: ['sp'], desc: '回复/影响技力（组件 sp_support；文本含“技力”）',
    match: (c) => c.kind === 'sp_support', text: /技力/ },
  { tag: '弱点伤害', desc: '弱点伤害（组件 damage_type 且原文含“弱点”；文本含“弱点伤害”）',
    match: (c) => c.kind === 'damage_type' && c.raw.includes('弱点'), text: /弱点伤害/ },
  { tag: '召唤', alias: ['上场'], desc: '召唤 / 从整备区上场（组件 summon_from_deck；文本含“召唤”）',
    match: (c) => c.kind === 'summon_from_deck', text: /召唤/ },
  { tag: '再部署', desc: '再部署（组件 redeploy；文本含“再部署”）',
    match: (c) => c.kind === 'redeploy', text: /再部署/ },
  { tag: '特质复制/赋予', desc: '复制或赋予特质（组件 copy_trait / grant_trait / retrigger_on_gain）',
    match: (c) => c.kind === 'copy_trait' || c.kind === 'grant_trait' || c.kind === 'retrigger_on_gain', text: /特质与其相同|获得[^。；\n]{0,8}特质/ },
];

function textTags(text: string): string[] {
  return TAG_RULES.filter((r) => r.text.test(text)).map((r) => r.tag);
}
function compTags(cs: TraitComponent[]): string[] {
  return TAG_RULES.filter((r) => cs.some(r.match)).map((r) => r.tag);
}

export function buildSearchIndex(d: SeasonData): SearchDoc[] {
  const sid = d.season.id;
  const bondName = new Map(d.bonds.map((b) => [b.id, b.name]));
  const docs: SearchDoc[] = [];
  for (const b of d.bonds) {
    const x = [b.effect.text, b.effect.textGame].filter(Boolean).join('\n');
    docs.push({ t: 'bond', id: b.id, n: b.name, s: (b.kind === 'core' ? '核心盟约' : '附加盟约') + ' · ' + b.activation.count + ' 人激活', x, g: textTags(x), h: href.bond(sid, b.id) });
  }
  for (const o of d.operators) {
    const x = [o.trait.base, o.trait.eliteSameAsBase ? null : o.trait.elite].filter(Boolean).join('\n');
    const cs = [...o.trait.components.base, ...o.trait.components.elite];
    const g = cs.length ? compTags(cs) : textTags(x);
    const s = [o.professionName ?? (o.profession ? PROF_NAME[o.profession] : null) ?? '职业未知', tierLabel(o.tier) + ' 阶', o.bondIds.map((id) => bondName.get(id) ?? id).join('/')].join(' · ');
    docs.push({ t: 'op', id: o.id, n: o.name + (o.appellation ? ' ' + o.appellation : ''), s, x, g, h: href.op(sid, o.id) });
  }
  for (const st of d.strategies) {
    docs.push({ t: 'strat', id: st.id, n: st.name, s: '发起人 ' + (st.initiator ?? '未知'), x: st.effect, g: textTags(st.effect), h: href.strat(sid, st.id) });
  }
  for (const e of d.equipment) {
    const x = [e.effect.base, e.effect.advanced].filter(Boolean).join('\n');
    docs.push({ t: 'equip', id: e.id, n: e.name, s: tierLabel(e.tier) + ' 阶装备', x, g: textTags(x), h: href.equip(sid, e.id) });
  }
  for (const ev of d.events) {
    const x = ev.effect ?? '';
    docs.push({ t: 'event', id: ev.id, n: ev.name, s: ev.group ?? '机变', x, g: textTags(x), h: href.event(sid, ev.id) });
  }
  return docs;
}

const TAG_ALIAS = new Map<string, string[]>();
for (const r of TAG_RULES) for (const a of r.alias ?? []) TAG_ALIAS.set(a.toLowerCase(), [...(TAG_ALIAS.get(a.toLowerCase()) ?? []), r.tag]);

export interface SearchHit { doc: SearchDoc; score: number; where: 'name' | 'tag' | 'text' | 'all' }

/** Ranking: name hit > tag hit > effect text hit. All whitespace-separated terms must match. */
export function runSearch(docs: SearchDoc[], q: string, tags: string[] = []): SearchHit[] {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out: SearchHit[] = [];
  for (const doc of docs) {
    if (tags.length && !tags.every((t) => doc.g.includes(t))) continue;
    if (!terms.length) { if (tags.length) out.push({ doc, score: 1, where: 'tag' }); continue; }
    const n = doc.n.toLowerCase();
    const sub = doc.s.toLowerCase();
    const x = doc.x.toLowerCase();
    let score = 0;
    let where: SearchHit['where'] = 'text';
    let ok = true;
    const latin = (t: string) => /^[a-z]+$/.test(t);
    for (const t of terms) {
      if (n === t) { score += 300; where = 'name'; }
      else if (doc.al?.some((a) => a.toLowerCase() === t)) { score += 290; where = 'name'; }
      else if (latin(t) && (doc.pi === t || doc.py === t)) { score += 240; where = 'name'; }
      else if (n.startsWith(t)) { score += 220; where = 'name'; }
      else if (n.includes(t)) { score += 160; where = 'name'; }
      else if (latin(t) && t.length >= 2 && (doc.py?.startsWith(t) || doc.pi?.startsWith(t))) { score += 200; where = 'name'; }
      else if (doc.al?.some((a) => a.toLowerCase().includes(t))) { score += 150; where = 'name'; }
      else if (latin(t) && t.length >= 3 && doc.py?.includes(t)) { score += 120; where = 'name'; }
      else if (doc.g.some((g) => g === t || (TAG_ALIAS.get(t)?.includes(g) ?? false))) { score += 100; if (where !== 'name') where = 'tag'; }
      else if (doc.g.some((g) => g.includes(t))) { score += 80; if (where !== 'name') where = 'tag'; }
      else if (sub.includes(t)) { score += 60; }
      else if (x.includes(t)) { score += 20; }
      else { ok = false; break; }
    }
    if (ok) out.push({ doc, score, where });
  }
  return out.sort((a, b) => b.score - a.score || a.doc.n.localeCompare(b.doc.n, 'zh'));
}