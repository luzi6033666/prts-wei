/**
 * npm run validate:data
 * Validates every season in data/index.json plus curated research files, writes
 * reports/validation/report.md + report.json, exits 1 on any error.
 */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { PRTS_SOURCE_PAGES } from '../../src/lib/prts';
import { Bond, Operator, Strategy, Equipment, GameEvent, Mode, Season, SourceEntry, Boss, Enemy, EnemyTypeGroup, GameMap, DiyFile, AliasFile } from '../../src/lib/schema';

const ROOT = process.cwd();
const DATA = path.join(ROOT, 'data');
const STALE_DAYS = 45;
const today = new Date(process.env.VALIDATE_TODAY ?? new Date().toISOString().slice(0, 10));

type Level = 'error' | 'warn' | 'info';
interface Finding { level: Level; season: string; check: string; id?: string; message: string }
const findings: Finding[] = [];
const add = (level: Level, season: string, check: string, message: string, id?: string) => findings.push({ level, season, check, message, id });

const read = (...p: string[]) => JSON.parse(fs.readFileSync(path.join(DATA, ...p), 'utf8'));
const index = read('index.json') as { current: string; seasons: { id: string }[] };
const sources = z.array(SourceEntry).parse(read('sources.json'));
const sourceIds = new Set(sources.map((s) => s.id));
// curated extra sources (data/curated/<season>/sources-extra.json) extend the registry
for (const s of fs.existsSync(path.join(DATA, 'curated')) ? fs.readdirSync(path.join(DATA, 'curated')) : []) {
  const p = path.join(DATA, 'curated', s, 'sources-extra.json');
  if (fs.existsSync(p)) {
    const r = z.array(SourceEntry).safeParse(JSON.parse(fs.readFileSync(p, 'utf8')));
    if (r.success) r.data.forEach((x) => sourceIds.add(x.id));
    else findings.push({ level: 'error', season: s, check: 'schema', message: 'sources-extra.json: ' + r.error.issues[0]?.message });
  }
}
const ID_RX = /^(bond|op|strat|equip|mode|event)\.[A-Za-z0-9_#.-]+$/;

// the PRTS entries must name the revision the build read (raw/prts_pages.json); scripts/research/fetch_prts.py re-pins
// them whenever a page changes, so a mismatch means a hand edit or a fetch that bypassed it
{
  const pp = path.join(ROOT, 'raw', 'prts_pages.json');
  const pages = fs.existsSync(pp) ? (JSON.parse(fs.readFileSync(pp, 'utf8')) as Record<string, { revid: number }>) : null;
  for (const [id, names] of Object.entries(PRTS_SOURCE_PAGES)) {
    const got = pages ? names.map((n) => pages[n]?.revid).filter((x): x is number => !!x) : [];
    const s = sources.find((x) => x.id === id);
    if (!got.length || !s) continue;
    const newest = Math.max(...got);
    if (!(s.version ?? '').startsWith(`rev ${newest} `)) add('error', index.current, 'source-stale', `data/sources.json ${id} is ${s.version ?? '(no version)'}, the build read rev ${newest}: run python3 scripts/research/fetch_prts.py`, id);
  }
}

function schemaCheck<T>(season: string, label: string, schema: z.ZodType<T>, rows: unknown[]): T[] {
  const ok: T[] = [];
  rows.forEach((row, i) => {
    const r = schema.safeParse(row);
    if (r.success) ok.push(r.data);
    else add('error', season, 'schema', `${label}[${i}] (${(row as { id?: string }).id ?? '?'}): ${r.error.issues.slice(0, 3).map((x) => x.path.join('.') + ' ' + x.message).join('; ')}`, (row as { id?: string }).id);
  });
  return ok;
}

function walkIds(v: unknown, out: Set<string>) {
  if (typeof v === 'string') { if (ID_RX.test(v)) out.add(v); return; }
  if (Array.isArray(v)) { v.forEach((x) => walkIds(x, out)); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k !== 'raw' && k !== 'text') walkIds(x, out); }
}

const summary: Record<string, Record<string, number>> = {};

for (const { id: sid } of index.seasons) {
  const dir = path.join(DATA, 'seasons', sid);
  if (!fs.existsSync(dir)) { add('error', sid, 'season-dir', 'season directory missing'); continue; }
  const season = Season.safeParse(read('seasons', sid, 'season.json'));
  if (!season.success) add('error', sid, 'schema', 'season.json: ' + season.error.issues[0]?.message);
  else {
    // phase sanity: dates that have passed but phase not advanced → data likely stale
    const S = season.data;
    const passed = (k: string) => { const x = S.dates[k]?.value; return !!x && new Date(x) <= today; };
    if (S.phase === 'open' && passed('revisionPeriod')) add('warn', sid, 'phase-stale', '修订期开始日期已过，但 phase 仍为 open');
    if (S.phase !== 'ended' && passed('seasonEnd')) add('warn', sid, 'phase-stale', '赛季结束日期已过，但 phase 未标记为 ended');
    if (S.isCurrent && S.phase === 'open' && !S.dates.revisionPeriod?.value) add('info', sid, 'phase-unknown', '修订期日期未公布：上线后需关注官方公告并更新 season 定义');
  }
  const bonds = schemaCheck(sid, 'bonds', Bond, read('seasons', sid, 'bonds.json'));
  const ops = schemaCheck(sid, 'operators', Operator, read('seasons', sid, 'operators.json'));
  const strats = schemaCheck(sid, 'strategies', Strategy, read('seasons', sid, 'strategies.json'));
  const equips = schemaCheck(sid, 'equipment', Equipment, read('seasons', sid, 'equipment.json'));
  const events = schemaCheck(sid, 'events', GameEvent, read('seasons', sid, 'events.json').events);
  const modes = schemaCheck(sid, 'modes', Mode, read('seasons', sid, 'modes.json'));
  const all = [...bonds, ...ops, ...strats, ...equips, ...events] as { id: string; seasonId: string; name: string; sources: { sourceId: string }[]; verifiedAt: string; confidence: string; crossVerified: boolean }[];
  summary[sid] = { bonds: bonds.length, operators: ops.length, strategies: strats.length, equipment: equips.length, events: events.length, modes: modes.length };

  // duplicate ids
  const seen = new Map<string, number>();
  for (const e of [...all, ...modes] as { id: string }[]) seen.set(e.id, (seen.get(e.id) ?? 0) + 1);
  for (const [k, n] of seen) if (n > 1) add('error', sid, 'duplicate-id', `id appears ${n} times`, k);
  const ids = new Set(seen.keys());

  for (const e of all) {
    if (!e.name?.trim()) add('error', sid, 'missing-name', 'empty name', e.id);
    if (e.seasonId !== sid) add('error', sid, 'season-mismatch', `seasonId=${e.seasonId}`, e.id);
    if (!e.sources?.length) add('error', sid, 'missing-source', 'no sources', e.id);
    for (const s of e.sources ?? []) if (!sourceIds.has(s.sourceId)) add('error', sid, 'unknown-source', `source ${s.sourceId} not in data/sources.json`, e.id);
    const age = (today.getTime() - new Date(e.verifiedAt).getTime()) / 86400000;
    if (age > STALE_DAYS) add('warn', sid, 'stale', `verifiedAt ${e.verifiedAt} older than ${STALE_DAYS} days`, e.id);
    if (e.confidence === 'D') add('warn', sid, 'grade-d', 'D-grade entity in database (must not feed recommendations)', e.id);
    if (!e.crossVerified) add(sid === index.current ? 'warn' : 'info', sid, 'not-cross-verified', 'single-source entity', e.id);
  }
  // effects
  for (const b of bonds) {
    if (!b.effect.text && !b.effect.textGame) add('error', sid, 'missing-effect', 'bond has no effect text', b.id);
    if (b.effect.formulaCheck && b.effect.formulaCheck.matched < b.effect.formulaCheck.formulas) add('error', sid, 'formula-mismatch', `PRTS formula numbers vs blackboard: ${b.effect.formulaCheck.matched}/${b.effect.formulaCheck.formulas}`, b.id);
    if (!b.memberIds.length && b.activation.condition !== 'BOARD_ALL_CHESS') add('warn', sid, 'empty-bond', 'bond has no members', b.id);
  }
  for (const o of ops) {
    if (!o.trait.base) add('error', sid, 'missing-effect', 'operator has no trait text', o.id);
    if (['持续叠加', '单次叠加'].includes(o.trait.type ?? '') && !o.trait.components.base.some((c) => /layers|stack|grant_trait|bond_enhance/.test(c.kind)))
      add('warn', sid, 'trait-unparsed', 'stacking trait without parsed stacking component', o.id);
    // A new or reworded trait the parser does not understand must not reach the calculators as “no effect” (镜匠, 12.02).
    // An error in the season in force; archived seasons keep the data of their time, so there it is only a warning.
    // A trait that names no bond and no layers (攻击无人机敌人时攻击力提升至150%) is combat-only: the parser has nothing to take.
    const lvl = sid === index.current ? 'error' : 'warn';
    for (const st of ['base', 'elite'] as const) {
      const text = o.trait[st];
      if (!text) continue;
      const comps = o.trait.components[st];
      const own = text.replace(/“[^”]*”/g, '');   // quoted text is a trait granted to another unit (华法琳)
      if (!comps.length && /层数|叠加|盟约/.test(own)) add(lvl, sid, 'trait-unparsed', `${st} trait names bonds or layers but parsed to no component: ${text}`, o.id);
      else if (!comps.length) add('info', sid, 'trait-combat-only', `${st} trait parsed to no component (combat-only?): ${text}`, o.id);
      else if (/层数\+\d/.test(own) && !comps.some((c) => c.kind === 'add_layers' || c.kind === 'convert_temp_layers'))
        add(lvl, sid, 'trait-unparsed', `${st} trait raises layers but no layer component was parsed: ${text}`, o.id);
    }
    if (!o.gameSkill.base?.name) add('warn', sid, 'missing-skill', 'original game skill not resolved', o.id);
  }
  for (const s of strats) if (!s.effect) add('error', sid, 'missing-effect', 'strategy has no effect', s.id);
  for (const e of equips) if (!e.effect.base) add('error', sid, 'missing-effect', 'equipment has no effect', e.id);

  // referential integrity (bonds<->ops both directions)
  const bondIds = new Set(bonds.map((b) => b.id));
  for (const o of ops) for (const b of o.bondIds) {
    if (!bondIds.has(b)) add('error', sid, 'dangling-bond', `operator references missing bond ${b}`, o.id);
    else if (!bonds.find((x) => x.id === b)!.memberIds.includes(o.id) && !o.isSpecial) add('error', sid, 'asymmetric-membership', `not listed as member of ${b}`, o.id);
  }
  for (const b of bonds) for (const m of b.memberIds) {
    const o = ops.find((x) => x.id === m);
    if (!o) add('error', sid, 'dangling-operator', `member ${m} missing`, b.id);
    else if (!o.bondIds.includes(b.id)) add('error', sid, 'asymmetric-membership', `member ${m} does not list bond`, b.id);
  }
  const allRefs = new Set<string>();
  walkIds([...bonds, ...ops, ...strats, ...equips, ...events, ...modes].map((e) => ({ ...e, id: undefined })), allRefs);
  for (const ref of allRefs) if (!ids.has(ref)) add('error', sid, 'dangling-ref', `reference to missing entity ${ref}`);

  // equipment names quoted in trait text that are not in the shop equipment table
  const eqNames = new Set(equips.map((e) => e.name));
  for (const o of ops) for (const t of [o.trait.base, o.trait.elite]) for (const m of (t ?? '').matchAll(/“([^”]+)”/g))
    if (!eqNames.has(m[1]) && !m[1].startsWith('<') && !/时$|类$/.test(m[1])) add('info', sid, 'unlisted-item', `trait mentions item “${m[1]}” not in shop equipment table (generated-only item)`, o.id);

  // enemies & maps (optional files, scripts/build/build_enemies.py)
  const has = (f: string) => fs.existsSync(path.join(dir, f));
  const bosses = has('bosses.json') ? schemaCheck(sid, 'bosses', Boss, read('seasons', sid, 'bosses.json')) : [];
  const enFile = has('enemies.json') ? read('seasons', sid, 'enemies.json') : { types: [], enemies: [] };
  const enemyTypes = schemaCheck(sid, 'enemyTypes', EnemyTypeGroup, enFile.types);
  const enemies = schemaCheck(sid, 'enemies', Enemy, enFile.enemies);
  const maps = has('maps.json') ? schemaCheck(sid, 'maps', GameMap, read('seasons', sid, 'maps.json')) : [];
  if (bosses.length || enemies.length || maps.length) {
    Object.assign(summary[sid], { bosses: bosses.length, enemies: enemies.length, maps: maps.length });
    const ents = [...bosses, ...enemies, ...maps] as { id: string; seasonId: string; name: string; sources: { sourceId: string }[]; verifiedAt: string; confidence: string; crossVerified: boolean }[];
    const seen2 = new Map<string, number>();
    for (const e of ents) seen2.set(e.id, (seen2.get(e.id) ?? 0) + 1);
    for (const [k, n] of seen2) if (n > 1) add('error', sid, 'duplicate-id', `id appears ${n} times`, k);
    for (const e of ents) {
      if (!e.name?.trim()) add('error', sid, 'missing-name', 'empty name', e.id);
      if (e.seasonId !== sid) add('error', sid, 'season-mismatch', `seasonId=${e.seasonId}`, e.id);
      for (const x of e.sources ?? []) if (!sourceIds.has(x.sourceId)) add('error', sid, 'unknown-source', `source ${x.sourceId} not registered`, e.id);
      const age = (today.getTime() - new Date(e.verifiedAt).getTime()) / 86400000;
      if (age > STALE_DAYS) add('warn', sid, 'stale', `verifiedAt ${e.verifiedAt} older than ${STALE_DAYS} days`, e.id);
      if (!e.crossVerified) add(sid === index.current ? 'warn' : 'info', sid, 'not-cross-verified', 'single-source entity', e.id);
    }
    const modeIds = new Set(modes.map((m) => m.id));
    const eventIds = new Set(events.map((e) => e.id));
    const bossIds = new Set(bosses.map((b) => b.id));
    const enemyIds = new Set(enemies.map((e) => e.enemyId));
    const typeIds = new Set(enemyTypes.map((t) => t.type));
    const dangling = (what: string, ref: string, owner: string) => add('error', sid, 'dangling-ref', `${what} ${ref} missing`, owner);
    for (const b of bosses) {
      for (const m of [...Object.keys(b.hp), ...b.hpUnusedModeIds, ...b.appearances.map((a) => a.modeId)]) if (!modeIds.has(m)) dangling('mode', m, b.id);
      for (const r of [b.hiddenCoreOf, b.hiddenCoreId]) if (r && !bossIds.has(r)) dangling('boss', r, b.id);
      if (b.hpCheck.mismatches.length) add('error', sid, 'hp-mismatch', `PRTS HP differs in ${b.hpCheck.mismatches.length} modes`, b.id);
      if (!b.appearances.length) add('warn', sid, 'boss-unused', 'boss never appears in battleDataDict', b.id);
    }
    for (const e of enemies) {
      for (const x of e.special) {
        if (!typeIds.has(x.type)) dangling('enemy type', x.type, e.id);
        for (const k of [...(x.attachedNormal ?? []), ...(x.attachedElite ?? []), ...x.attachedTo.map((a) => a.enemyId)]) if (!enemyIds.has(k)) add('info', sid, 'enemy-ref-outside', `attached enemy ${k} is not an entity`, e.id);
      }
      for (const x of e.bounty) if (!eventIds.has(x.eventId)) dangling('event', x.eventId, e.id);
      for (const x of e.strategies ?? []) if (!strats.some((s) => s.id === x.strategyId)) dangling('strategy', x.strategyId, e.id);
    }
    for (const m of maps) {
      for (const x of m.modeIds) if (!modeIds.has(x)) dangling('mode', x, m.id);
      if (m.prts && !m.prts.modesMatch) add('warn', sid, 'map-modes-mismatch', 'PRTS mode list differs from stageDatasDict', m.id);
      for (const f of m.fields) {
        const chars = new Set(f.palette.map((p) => p.ch));
        if (f.grid.length !== f.height || f.grid.some((row) => row.length !== f.width)) add('error', sid, 'map-grid', `field ${f.index}: grid size != ${f.width}x${f.height}`, m.id);
        if (f.grid.some((row) => [...row].some((ch) => !chars.has(ch)))) add('error', sid, 'map-grid', `field ${f.index}: grid char not in palette`, m.id);
        const kindAt = (r: number, c: number) => f.palette.find((p) => p.ch === f.grid[r]?.[c])?.kind;
        const inb = (p: { r: number; c: number }) => p.r >= 0 && p.r < f.height && p.c >= 0 && p.c < f.width;
        for (const u of f.units) if (!inb(u)) add('error', sid, 'map-coords', `field ${f.index}: unit ${u.key} out of bounds`, m.id);
        for (const rt of f.routes) {
          if (!inb(rt.start) || !inb(rt.end)) add('error', sid, 'map-coords', `field ${f.index}: route out of bounds`, m.id);
          else if (!['spawn', 'tele_out'].includes(kindAt(rt.start.r, rt.start.c) ?? '') || kindAt(rt.end.r, rt.end.c) !== 'goal') add('error', sid, 'map-orientation', `field ${f.index}: route does not run spawn→goal (row orientation?)`, m.id);
        }
      }
    }
  }

  // 自选干员 (optional, scripts/build/build_diy.py)
  const diyIds = new Set<string>();
  if (has('diy.json')) {
    const r = DiyFile.safeParse(read('seasons', sid, 'diy.json'));
    if (!r.success) add('error', sid, 'schema', 'diy.json: ' + r.error.issues.slice(0, 3).map((x) => x.path.join('.') + ' ' + x.message).join('; '));
    else {
      const D = r.data;
      summary[sid].diyCandidates = D.candidates.length;
      const S = season.success ? season.data : null;
      if (S && D.slots.length !== S.diySlots) add('error', sid, 'diy-slots', `diy.json has ${D.slots.length} slots, season.diySlots=${S.diySlots}`);
      const lim = S?.constants.diyLimitPerTier ?? {};
      for (const t of Object.keys(lim)) if (!D.slots.some((x) => String(x.tier) === t)) add('error', sid, 'diy-slots', `no slot for tier ${t}`);
      const opChar = new Set(ops.map((o) => o.charId));
      for (const c of D.candidates) {
        if (diyIds.has(c.id)) add('error', sid, 'duplicate-id', 'diy candidate listed twice', c.id);
        diyIds.add(c.id);
        if (c.seasonId !== sid) add('error', sid, 'season-mismatch', `seasonId=${c.seasonId}`, c.id);
        if (opChar.has(c.charId)) add('error', sid, 'diy-fixed', 'candidate is already on the fixed operator list', c.id);
        for (const b of [...c.bondIds, ...(c.altBondIds ?? [])]) if (!bondIds.has(b)) add('error', sid, 'dangling-bond', `diy candidate references missing bond ${b}`, c.id);
        if (c.bondVia === 'faction' && c.bondIds.some((b) => bonds.find((x) => x.id === b)?.kind !== 'core')) add('error', sid, 'diy-bond-kind', 'faction-derived bond is not a core bond', c.id);
        for (const x of c.sources) if (!sourceIds.has(x.sourceId)) add('error', sid, 'unknown-source', `source ${x.sourceId} not registered`, c.id);
        if (!c.checks.prtsPage && !c.isSystem) add('warn', sid, 'diy-no-prts', 'no PRTS operator page (may be unreleased on CN server)', c.id);
        if (c.checks.community === 'mismatch') add('warn', sid, 'diy-community-mismatch', 'derived bond differs from every community image (D): ' + (c.checks.communityNote ?? ''), c.id);
        if (c.checks.community === 'split') add('info', sid, 'diy-community-split', 'community images disagree with each other; derived bond matches at least one (D): ' + (c.checks.communityNote ?? ''), c.id);
        if (c.altBondIds) add('info', sid, 'diy-disputed', 'bond assignment depends on the matching rule', c.id);
      }
      for (const ru of D.rules) for (const x of ru.sources) if (!sourceIds.has(x.sourceId)) add('error', sid, 'unknown-source', `source ${x.sourceId} not registered`, 'diy-rule.' + ru.id);
      for (const sl of D.slots) for (const x of sl.sources) if (!sourceIds.has(x.sourceId)) add('error', sid, 'unknown-source', `source ${x.sourceId} not registered`, sl.chessId);
      for (const m of D._meta.issues) add('warn', sid, 'diy-build-issue', m);
    }
  }

  // Research checked against the game data names the version block it was checked against (mechanics.json asOf). In the
  // season in force a block must be one of the season's; after an update, review_state.py lists the entries to re-check.
  const mechPath = path.join(DATA, 'curated', sid, 'mechanics.json');
  if (fs.existsSync(mechPath) && sid === index.current) {
    const blocks = new Set(((read('seasons', sid, 'season.json') as { versions?: { id: string }[] }).versions ?? []).map((v) => v.id));
    for (const it of (JSON.parse(fs.readFileSync(mechPath, 'utf8')) as { items: { id: string; asOf?: string }[] }).items) {
      if (!it.asOf) add('error', sid, 'mechanics-asof', 'mechanics entry does not say which version block it was checked against (asOf)', it.id);
      else if (blocks.size && !blocks.has(it.asOf)) add('error', sid, 'mechanics-asof', `asOf ${it.asOf} is not a version block of this season`, it.id);
    }
  }

  // Engine-built guide data that the prebuild does not rebuild (multi-bond lineups: npm run build:multi, slow; base stats:
  // op_base_stats.py in build:data) must describe the data in force. After a game update, lineups solved for the old
  // bonds and stats at the old levels would otherwise stay on the guide pages (2026-12-02).
  if (sid === index.current) {
    const dv = (read('seasons', sid, 'season.json') as { dataVersion?: string }).dataVersion;
    const ml = path.join(DATA, 'derived', sid, 'multi-bond-lineups.json');
    if (fs.existsSync(ml)) {
      const v = (JSON.parse(fs.readFileSync(ml, 'utf8')) as { _meta?: { dataVersion?: string } })._meta?.dataVersion;
      if (v !== dv) add('error', sid, 'derived-stale', `multi-bond-lineups.json was solved for data ${v ?? '(not recorded)'}, the season is ${dv}: run npm run build:multi`);
    }
    // Units a strategy hands out are read from the game data (build_data.py grantsUnits), never listed in code: one entry
    // per copy the game gives. 12.02 turned 不融信念 from an equipment gift into 耶拉 on four rounds; a list in code missed it.
    for (const s of read('seasons', sid, 'strategies.json') as { id: string; params: Record<string, { type?: string }[]>; grantsUnits?: { rounds: number[] }[] }[]) {
      const given = (s.params.preparation_start_gain_chess_from_round ?? []).filter((g) => g.type === 'char').length;
      const listed = (s.grantsUnits ?? []).reduce((n, g) => n + g.rounds.length, 0);
      if (given && listed !== given) add('error', sid, 'strategy-units', `the game hands out ${given} operator(s) on set rounds, grantsUnits lists ${listed}: rebuild with npm run build:data`, s.id);
    }
    const st = path.join(DATA, 'derived', sid, 'op-base-stats.json');
    if (fs.existsSync(st)) {
      type At = { elite: number; level: number };
      const stats = JSON.parse(fs.readFileSync(st, 'utf8')) as Record<string, { base?: At; elite?: At }>;
      for (const o of read('seasons', sid, 'operators.json') as { id: string; charId: string; states: Record<'base' | 'elite', At> }[]) {
        const s = stats[o.charId];   // keyed by charId, as op_base_stats.py writes it (阿米娅 op.char_1037_amiya3 → char_002_amiya)
        const off = (['base', 'elite'] as const).filter((k) => !s?.[k] || s[k]!.elite !== o.states[k]?.elite || s[k]!.level !== o.states[k]?.level);
        if (off.length) add('error', sid, 'derived-stale', `op-base-stats.json ${s ? 'has other levels for ' + off.join('/') : 'has no entry'}: run python3 scripts/build/op_base_stats.py`, o.id);
      }
    }
  }

  // 玩家昵称词典 (curated aliases.json): schema, targets, collisions with official names
  const aliasPath = path.join(DATA, 'curated', sid, 'aliases.json');
  if (fs.existsSync(aliasPath)) {
    const r = AliasFile.safeParse(JSON.parse(fs.readFileSync(aliasPath, 'utf8')));
    if (!r.success) add('error', sid, 'schema', 'aliases.json: ' + r.error.issues.slice(0, 3).map((x) => x.path.join('.') + ' ' + x.message).join('; '));
    else {
      const known = new Set<string>([...ids, ...diyIds]);
      const official = new Map<string, string>();
      for (const e of [...all] as { id: string; name: string }[]) official.set(e.name, e.id);
      const owner = new Map<string, string>();
      for (const it of r.data.items) {
        const targets = it.entityIds ?? (it.entityId ? [it.entityId] : []);
        if (!targets.length) add('error', sid, 'alias-target', 'alias item has neither entityId nor entityIds', it.id);
        if (it.kind === 'combo' && !it.entityIds) add('error', sid, 'alias-target', 'combo alias needs entityIds', it.id);
        for (const t of targets) if (!known.has(t)) add('error', sid, 'alias-target', `alias target ${t} does not exist`, it.id);
        if (!it.note.trim()) add('error', sid, 'alias-note', 'alias without evidence note', it.id);
        if (it.basis === 'corpus' && !it.evidence?.length) add('error', sid, 'alias-evidence', 'corpus-based alias without evidence post ids', it.id);
        const key = targets.join('+');
        for (const a of it.aliases) {
          const o = official.get(a);
          if (o && !targets.includes(o)) add('error', sid, 'alias-collision', `alias “${a}” is the official name of ${o}`, it.id);
          const prev = owner.get(a);
          if (prev && prev !== key) add('error', sid, 'alias-collision', `alias “${a}” maps to both ${prev} and ${key}`, it.id);
          owner.set(a, key);
        }
      }
      summary[sid].aliases = r.data.items.reduce((n, it) => n + it.aliases.length, 0);
    }
  }

  // curated research files. A reference to an entity that left the roster in an in-season update (still present in an
  // archived version of this season, scripts/build/archive_season.py) is expected in guides written before it.
  // For an archive, the line is the season it was taken from: a second archive still cites operators that left in the first.
  const archived = new Set<string>();
  const line = (read('seasons', sid, 'season.json') as { archive?: { of: string } }).archive?.of ?? sid;
  for (const { id: a } of index.seasons) {
    const sj = read('seasons', a, 'season.json') as { archive?: { of: string } };
    if (a !== sid && sj.archive?.of === line) for (const f of ['operators', 'bonds', 'strategies', 'equipment']) for (const x of read('seasons', a, f + '.json') as { id: string }[]) archived.add(x.id);
  }
  const cdir = path.join(DATA, 'curated', sid);
  if (fs.existsSync(cdir)) for (const f of fs.readdirSync(cdir).filter((x) => x.endsWith('.json') && x !== 'sources-extra.json')) {
    const refs = new Set<string>();
    const body = JSON.parse(fs.readFileSync(path.join(cdir, f), 'utf8'));
    walkIds(body, refs);
    for (const ref of refs) if (!ids.has(ref)) {
      if (archived.has(ref)) add('warn', sid, 'curated-ref-archived', `${f}: ${ref} is only in an archived version (left the roster in an in-season update)`);
      else add('error', sid, 'curated-dangling-ref', `${f}: reference to missing entity ${ref}`);
    }
    const items: { confidence?: string; sources?: unknown[]; id?: string }[] = Array.isArray(body) ? body : body.items ?? [];
    for (const it of items) {
      for (const s of (it.sources ?? []) as { sourceId?: string }[]) if (s.sourceId && !sourceIds.has(s.sourceId)) add('error', sid, 'curated-unknown-source', `${f}: source ${s.sourceId} not registered`, it.id);
      if (!it.confidence) add('error', sid, 'curated-no-confidence', `${f}: item without confidence`, it.id);
      if (!it.sources || !(it.sources as unknown[]).length) add('error', sid, 'curated-no-source', `${f}: item without sources`, it.id);
    }
  }
}

const count = (l: Level) => findings.filter((f) => f.level === l).length;
const outDir = path.join(ROOT, 'reports', 'validation');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ generatedAt: new Date().toISOString(), summary, counts: { error: count('error'), warn: count('warn'), info: count('info') }, findings }, null, 1));
const byCheck = new Map<string, Finding[]>();
for (const f of findings) { const k = `${f.level} · ${f.season} · ${f.check}`; byCheck.set(k, [...(byCheck.get(k) ?? []), f]); }
let md = `# 数据质量检查报告\n\n生成时间：${new Date().toISOString()}\n\n| 赛季 | 盟约 | 干员 | 策略 | 装备 | 机变 | 模式 |\n|---|---|---|---|---|---|---|\n`;
for (const [s, c] of Object.entries(summary)) md += `| ${s} | ${c.bonds} | ${c.operators} | ${c.strategies} | ${c.equipment} | ${c.events} | ${c.modes} |\n`;
md += `\n**错误 ${count('error')} · 警告 ${count('warn')} · 提示 ${count('info')}**\n\n`;
for (const [k, fs_] of byCheck) {
  md += `## ${k}（${fs_.length}）\n\n`;
  for (const f of fs_.slice(0, 40)) md += `- ${f.id ? '\`' + f.id + '\` ' : ''}${f.message}\n`;
  if (fs_.length > 40) md += `- …另有 ${fs_.length - 40} 条，见 report.json\n`;
  md += '\n';
}
fs.writeFileSync(path.join(outDir, 'report.md'), md);
console.log(`validate:data — errors ${count('error')}, warnings ${count('warn')}, info ${count('info')} → reports/validation/report.md`);
for (const [k, fs_] of byCheck) if (!k.startsWith('info')) console.log(`  ${k}: ${fs_.length}`);
process.exit(count('error') > 0 ? 1 : 0);