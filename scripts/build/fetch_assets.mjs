#!/usr/bin/env node
/**
 * Fetch game artwork (operator avatars, strategy initiator icons, enemy icons, equipment icons as small thumbnails; battlefield
 * screenshots at 910px) and self-host them as webp.
 * Sources (all artwork © 上海鹰角网络 / Hypergryph; fan, non-commercial use, credited on /sources/):
 *   - yuanyan3060/ArknightsGameResource (avatar/<charId>.png, enemy/<enemyId>.png), pinned to a commit
 *   - PRTS file pages for strategy initiator icons (文件:卫戍协议<season> 策略发起人 <name>.png), equipment icons
 *     (文件:卫戍协议 道具 <名称>.png) and battlefield maps (文件:卫戍协议规程 战场NN 场地K 地图.png)
 * Output: public/img/{op,strat,enemy,equip,map}/<id>.webp + data/assets/<season>.json (id -> {path, source, sourceUrl})
 * usage: node scripts/build/fetch_assets.mjs [season]
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SEASON = process.argv[2] || 'regulation-s1';
const RES = 'https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/62fe51e6cd7faa5c1698e05f8cf63ed61cf6a7ac';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const read = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));
const manifestPath = path.join(ROOT, 'data', 'assets', SEASON + '.json');
const manifest = fs.existsSync(manifestPath) ? read('data', 'assets', SEASON + '.json') : { _meta: {}, items: {} };

async function fetchBuf(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
      if (r.status === 404) return null;
      if (r.ok) return Buffer.from(await r.arrayBuffer());
    } catch { /* retry */ }
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  return null;
}
async function save(kind, id, buf, source, sourceUrl, size = 96) {
  const dir = path.join(ROOT, 'public', 'img', kind);
  fs.mkdirSync(dir, { recursive: true });
  const file = id.replace(/[^A-Za-z0-9_#-]/g, '_') + '.webp';
  await sharp(buf).resize(size, size, { fit: 'cover' }).webp({ quality: 78 }).toFile(path.join(dir, file));
  manifest.items[kind + ':' + id] = { path: '/img/' + kind + '/' + file, source, sourceUrl };
}
async function pool(list, n, fn) {
  const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); }));
}

const ops = read('data', 'seasons', SEASON, 'operators.json');
const strats = read('data', 'seasons', SEASON, 'strategies.json');
let okOp = 0, okSt = 0, okEn = 0;
await pool(ops, 6, async (o) => {
  if (manifest.items['op:' + o.id]) { okOp++; return; }
  const ids = [o.templateId, o.charId].filter(Boolean);
  for (const cid of ids) {
    const url = RES + '/avatar/' + cid + '.png';
    const b = await fetchBuf(url);
    if (b) { await save('op', o.id, b, 'yuanyan3060/ArknightsGameResource', url); okOp++; return; }
  }
});

// strategy initiator icons from PRTS (try both season name spellings), fallback: operator avatar by name
const ct = fs.existsSync('/tmp/agd/6f63c14e27_character_table.json') ? JSON.parse(fs.readFileSync('/tmp/agd/6f63c14e27_character_table.json', 'utf8')) : {};
const byName = new Map(Object.entries(ct).filter(([k]) => k.startsWith('char_')).map(([k, v]) => [v.name, k]));
async function prtsImage(titles) {
  const u = 'https://m.prts.wiki/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=' + encodeURIComponent(titles.join('|'));
  const b = await fetchBuf(u, 5);
  if (!b) return {};
  const d = JSON.parse(b.toString());
  const out = {};
  const norm = Object.fromEntries((d.query.normalized ?? []).map((x) => [x.to, x.from]));
  for (const p of Object.values(d.query.pages)) if (p.imageinfo) out[norm[p.title] ?? p.title] = p.imageinfo[0].url;
  return out;
}
const want = strats.filter((s) => !manifest.items['strat:' + s.id]);
const titleOf = (s, season) => '文件:卫戍协议' + season + ' 策略发起人 ' + s.initiator + '.png';
let urls = {};
for (let i = 0; i < want.length; i += 20) {
  const chunk = want.slice(i, i + 20);
  Object.assign(urls, await prtsImage(chunk.flatMap((s) => [titleOf(s, '·规程'), titleOf(s, '：盟约')])));
}
await pool(strats, 4, async (s) => {
  if (manifest.items['strat:' + s.id]) { okSt++; return; }
  const u = urls[titleOf(s, '·规程')] || urls[titleOf(s, '：盟约')];
  if (u) { const b = await fetchBuf(u); if (b) { await save('strat', s.id, b, 'PRTS', u); okSt++; return; } }
  const cid = byName.get(s.initiator) || byName.get((s.initiator || '').replace(/[“”]/g, ''));
  if (cid) { const url = RES + '/avatar/' + cid + '.png'; const b = await fetchBuf(url); if (b) { await save('strat', s.id, b, 'yuanyan3060/ArknightsGameResource', url); okSt++; } }
});

// enemies used by the season (bosses + special enemies) — optional list produced by build_enemies
const seasonFile = (f) => (fs.existsSync(path.join(ROOT, 'data', 'seasons', SEASON, f)) ? read('data', 'seasons', SEASON, f) : null);
const enemiesFile = seasonFile('enemies.json');
const enemyList = [...(seasonFile('bosses.json') ?? []), ...(Array.isArray(enemiesFile) ? enemiesFile : enemiesFile?.enemies ?? [])].map((e) => e.enemyId).filter(Boolean);
await pool([...new Set(enemyList)], 6, async (eid) => {
  if (manifest.items['enemy:' + eid]) { okEn++; return; }
  const url = RES + '/enemy/' + eid + '.png';
  const b = await fetchBuf(url);
  if (b) { await save('enemy', eid, b, 'yuanyan3060/ArknightsGameResource', url, 80); okEn++; }
});

// equipment icons from PRTS (文件:卫戍协议 道具 <名称>.png, 164px originals) -> 96px thumbnails
const equips = seasonFile('equipment.json') ?? [];
const eqTitle = (e) => '文件:卫戍协议 道具 ' + e.name + '.png';
const wantEq = equips.filter((e) => !manifest.items['equip:' + e.id]);
const eqUrls = {};
for (let i = 0; i < wantEq.length; i += 20) Object.assign(eqUrls, await prtsImage(wantEq.slice(i, i + 20).map(eqTitle)));
let okEq = 0;
await pool(equips, 4, async (e) => {
  if (manifest.items['equip:' + e.id]) { okEq++; return; }
  const u = eqUrls[eqTitle(e)];
  if (u) { const b = await fetchBuf(u); if (b) { await save('equip', e.id, b, 'PRTS', u); okEq++; } }
});

// battlefield screenshots from the PRTS 战场一览 page (文件:<前缀> 战场NN 场地K 地图.png, 910×512), kept at that size
const MAP_PREFIX = { 'regulation-s1': '卫戍协议规程' };
const maps = MAP_PREFIX[SEASON] ? seasonFile('maps.json') ?? [] : [];
const mapTitle = (m, k) => '文件:' + MAP_PREFIX[SEASON] + ' 战场' + m.code.replace('#', '') + ' 场地' + k + ' 地图.png';
const mapJobs = maps.flatMap((m) => m.fields.map((f) => ({ m, k: f.index, key: 'map:' + m.id + '_' + f.index })));
const mapUrls = {};
const wantMap = mapJobs.filter((j) => !manifest.items[j.key]);
for (let i = 0; i < wantMap.length; i += 20) Object.assign(mapUrls, await prtsImage(wantMap.slice(i, i + 20).map((j) => mapTitle(j.m, j.k))));
let okMap = 0;
await pool(mapJobs, 3, async (j) => {
  if (manifest.items[j.key]) { okMap++; return; }
  const u = mapUrls[mapTitle(j.m, j.k)];
  if (!u) return;
  const b = await fetchBuf(u);
  if (!b) return;
  const dir = path.join(ROOT, 'public', 'img', 'map');
  fs.mkdirSync(dir, { recursive: true });
  const file = (j.m.id + '_' + j.k).replace(/[^A-Za-z0-9_-]/g, '_') + '.webp';
  await sharp(b).resize({ width: 910, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, file));
  manifest.items[j.key] = { path: '/img/map/' + file, source: 'PRTS', sourceUrl: u };
  okMap++;
});

manifest._meta = { season: SEASON, note: '游戏美术素材版权归上海鹰角网络科技有限公司所有；本站为非商业同人资料站，干员/策略/装备/敌人图标为仅作识别用途的小尺寸缩略图，地图为 PRTS 战场一览的地图截图。', generatedAt: new Date().toISOString(),
  sources: { yuanyan: RES, prts: 'https://prts.wiki/' } };
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
console.log(`operators ${okOp}/${ops.length}, strategies ${okSt}/${strats.length}, enemies ${okEn}/${enemyList.length}, equipment ${okEq}/${equips.length}, map fields ${okMap}/${mapJobs.length}`);