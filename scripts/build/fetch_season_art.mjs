#!/usr/bin/env node
/**
 * Fetch each season's theme art (the in-game activity name banner, PRTS 文件:活动名称_<赛季>.png) for the season home,
 * self-hosted like the other icons (artwork © 上海鹰角网络 / Hypergryph; fan, non-commercial use, credited on /sources/).
 * The PRTS file has a transparent margin with a soft shadow; only the opaque art is kept.
 * Output: public/img/season/<season id>.webp + data/assets/season-art.json ({ id: { path, width, height, sourceUrl } })
 * usage: node scripts/build/fetch_season_art.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const FILES = { 'regulation-s1': '活动名称_卫戍协议·规程.png' };   // other seasons: add when their file is confirmed on PRTS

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

const q = await fetchBuf('https://m.prts.wiki/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=' + encodeURIComponent(Object.values(FILES).map((f) => '文件:' + f).join('|')));
if (!q) { console.error('PRTS query failed'); process.exit(1); }
const pages = Object.values(JSON.parse(q.toString()).query.pages);
const dir = path.join(ROOT, 'public', 'img', 'season');
fs.mkdirSync(dir, { recursive: true });
const out = {};
for (const [sid, file] of Object.entries(FILES)) {
  const p = pages.find((x) => x.title.replace(/^文件:/, '').replace(/ /g, '_') === file);
  const url = p?.imageinfo?.[0]?.url;
  const buf = url && await fetchBuf(url);
  if (!buf) { console.error('missing', sid, file); process.exit(1); }
  // keep only the opaque art: drop the transparent margin and the half-transparent shadow around it
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] >= 250) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  await sharp(buf).extract({ left: x0, top: y0, width: w, height: h }).flatten({ background: '#000' }).webp({ quality: 90 }).toFile(path.join(dir, sid + '.webp'));
  out[sid] = { path: '/img/season/' + sid + '.webp', width: w, height: h, sourceUrl: 'https://prts.wiki/w/' + encodeURIComponent('文件:' + file) };
  console.log(sid, file, w + '×' + h);
}
fs.writeFileSync(path.join(ROOT, 'data', 'assets', 'season-art.json'), JSON.stringify(out, null, 1) + '\n');
