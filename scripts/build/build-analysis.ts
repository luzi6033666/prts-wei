/**
 * npm run build:analysis — precompute guide-layer outputs for the current season into data/derived/<season>/.
 * Derived data is engine output (grade D: 引擎推导，未经实测) and is regenerated from the database each build.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadSeasonForTest } from '../../tests/helpers';
import { analyzeAllPairs, bondGuide, strategyGuide, operatorAdvice, equipmentAdvice, stackingOverview, archetypeBonds, type DiyBonds, type PlaybookInput, type CommunityInput } from '../../src/engine/guides';
import { DEFAULT_ASSUMPTIONS } from '../../src/engine/assumptions';
import { LIMITATIONS } from '../../src/engine/lineup';
import { buildBanPlan } from '../../src/engine/banPlan';

const index = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
const sid: string = process.argv[2] ?? index.current;
const d = loadSeasonForTest(sid);
const out = path.join('data', 'derived', sid);
fs.mkdirSync(out, { recursive: true });
const w = (f: string, v: unknown) => fs.writeFileSync(path.join(out, f), JSON.stringify(v));
const t0 = Date.now();
const pairs = analyzeAllPairs(d);
w('pairs.json', pairs.map((p) => ({ ...p, crossStackers: p.crossStackers.map((c) => ({ opId: c.opId, direction: c.direction, typical: +c.typical.toFixed(2) })), score: +p.score.toFixed(2) })));
console.log('pairs', pairs.length, Date.now() - t0, 'ms');
const bonds = Object.fromEntries(d.bonds.map((b) => [b.id, bondGuide(d, b.id, pairs)]));
w('bond-guides.json', bonds);
console.log('bond guides', Date.now() - t0, 'ms');
const comP = path.join('data', 'curated', sid, 'community.json');
const community: CommunityInput | null = fs.existsSync(comP) ? JSON.parse(fs.readFileSync(comP, 'utf8')) : null;
const pbP = path.join('data', 'curated', sid, 'guides.json');
const playbooks: PlaybookInput | null = fs.existsSync(pbP) ? JSON.parse(fs.readFileSync(pbP, 'utf8')) : null;
const diyP = path.join('data', 'seasons', sid, 'diy.json');
const diyRaw: { candidates?: { id: string; name: string; bondIds: string[]; bondVia?: string | null }[] } = fs.existsSync(diyP) ? JSON.parse(fs.readFileSync(diyP, 'utf8')) : {};
const diy: DiyBonds = Object.fromEntries((diyRaw.candidates ?? []).map((c) => [c.id, { name: c.name, bondIds: c.bondIds, faction: c.bondVia === 'faction' }]));
// bond combination per community archetype (from its playbook's 成型 lineup) — shared by strategy pages and community pages
if (community) w('archetype-bonds.json', Object.fromEntries(community.items.map((it) => [it.id, archetypeBonds(d, it, playbooks?.items.find((g) => g.archetypeId === it.id), diy)])));
const strategies = Object.fromEntries(d.strategies.map((s) => [s.id, strategyGuide(d, s, pairs, 20, community, playbooks, diy)]));
console.log('community variants', Object.values(strategies).reduce((n, x) => n + (x.communityVariants?.length ?? 0), 0));
w('strategy-guides.json', strategies);
console.log('strategy guides', Date.now() - t0, 'ms');
// ban 位决策器客户端载荷：给定声明的可用盟约 → 解包数据可解释的指令亲和度排序（B/C 证据）+ D 级速览卡。
// 排序只依赖 B/C 解包字段；D 级社区内容仅进速览卡/折叠参考区。见 src/engine/banPlan.ts 的 HONESTY CONTRACT。
const cur = (f: string) => { const p = path.join('data', 'curated', sid, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
const runGuides: { archetypes?: { archetypeId: string }[] } | null = cur('run-guides.json');
const banPlan = buildBanPlan(d, strategies, playbooks, community, { coreStacks: cur('core-bond-stacks.json'), runGuideIds: (runGuides?.archetypes ?? []).map((a) => a.archetypeId) });
w('strategy-affinity.json', banPlan);
console.log('ban plan', banPlan.strategies.length, 'strategies', banPlan.communityNotes.length, 'community notes', Date.now() - t0, 'ms');
w('operator-advice.json', Object.fromEntries(d.operators.map((o) => [o.id, operatorAdvice(d, o, pairs)])));
w('equipment-advice.json', Object.fromEntries(d.equipment.map((e) => [e.id, equipmentAdvice(d, e)])));
w('stacking.json', stackingOverview(d));
w('meta.json', { seasonId: sid, dataVersion: d.season.dataVersion, generatedAt: new Date().toISOString(), assumptions: DEFAULT_ASSUMPTIONS, limitations: LIMITATIONS, grade: 'D', note: '本目录全部为攻略引擎根据 B 级数据推导的结果，非游戏内实测；评分不是游戏内属性。' });
console.log('done', Date.now() - t0, 'ms →', out);