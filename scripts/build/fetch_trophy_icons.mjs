#!/usr/bin/env node
/**
 * Fetch the multiplayer achievement-trophy tier icons (game data autoChessData.medalDataList[].medalIconId,
 * PRTS 文件:<赛季> <iconId>.png, 64×64) for the modes page, self-hosted like the other icons
 * (artwork © 上海鹰角网络 / Hypergryph; fan, non-commercial use, credited on /sources/).
 * Output: public/img/trophy/<season id>/<iconId>.webp + data/assets/trophy-icons.json ({ season: { iconId: { path, sourceUrl } } })
 * usage: node scripts/build/fetch_trophy_icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PREFIX = { 'regulation-s1': '卫戍协议·规程_' };   // PRTS file-name prefix per season; add others when confirmed on PRTS

async function fetchBuf(url, tries = 5) {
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

const out = {};
for (const [sid, prefix] of Object.entries(PREFIX)) {
  const season = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'seasons', sid, 'season.json'), 'utf8'));
  const ids = (season.trophyLevels ?? []).map((l) => l.iconId);
  if (!ids.length) { console.error(sid, 'has no trophyLevels in season.json (run npm run build:data)'); process.exit(1); }
  const files = ids.map((id) => prefix + id + '.png');
  const q = await fetchBuf('https://m.prts.wiki/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=' + encodeURIComponent(files.map((f) => '文件:' + f).join('|')));
  if (!q) { console.error('PRTS query failed'); process.exit(1); }
  const pages = Object.values(JSON.parse(q.toString()).query.pages);
  const dir = path.join(ROOT, 'public', 'img', 'trophy', sid);
  fs.mkdirSync(dir, { recursive: true });
  out[sid] = {};
  for (const [i, id] of ids.entries()) {
    const p = pages.find((x) => x.title.replace(/^文件:/, '').replace(/ /g, '_') === files[i]);
    const url = p?.imageinfo?.[0]?.url;
    const buf = url && await fetchBuf(url);
    if (!buf) { console.error('missing', sid, files[i]); process.exit(1); }
    await sharp(buf).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(dir, id + '.webp'));
    out[sid][id] = { path: `/img/trophy/${sid}/${id}.webp`, sourceUrl: 'https://prts.wiki/w/' + encodeURIComponent('文件:' + files[i]) };
    console.log(sid, id);
  }
}
fs.writeFileSync(path.join(ROOT, 'data', 'assets', 'trophy-icons.json'), JSON.stringify(out, null, 1) + '\n');
