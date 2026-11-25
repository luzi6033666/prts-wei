#!/usr/bin/env node
/**
 * Fetch the in-game icons of the preset map devices (地图装置) from PRTS and self-host them as small webp, like
 * fetch_prof_icons.mjs (artwork © 上海鹰角网络 / Hypergryph; fan, non-commercial use, credited on /sources/).
 * These devices have no avatar in the game (PRTS 装置信息: 装置头像=无); the icon the game shows for them is the
 * device's skill icon, listed on its PRTS page under 装置技能. 盟约寒风 and 沼泽控制 have none (技能_无), so MapGrid
 * draws a glyph for those two.
 * Output: public/img/device/<trap key>.webp
 * usage: node scripts/build/fetch_device_icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
// trap key → PRTS file (the skill icon on the device's PRTS page)
const FILES = {
  trap_1105_accrate: '技能_阻隔工事.png',     // 阻隔工事
  trap_1106_achplat: '技能_射击台.png',       // 射击台
  trap_013_blower: '技能_气流.png',           // 源石流发生装置
  trap_196_cnnon: '技能_吃盐坨子吧！.png',     // 盐坨子炮
};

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
const d = JSON.parse(q.toString());
const urlOf = {};
for (const p of Object.values(d.query.pages)) {
  if (!p.imageinfo) continue;
  const f = p.title.replace(/^文件:/, '').replace(/ /g, '_');
  const key = Object.keys(FILES).find((k) => FILES[k] === f);
  if (key) urlOf[key] = p.imageinfo[0].url;
}
const dir = path.join(ROOT, 'public', 'img', 'device');
fs.mkdirSync(dir, { recursive: true });
const ok = [];
for (const [key, url] of Object.entries(urlOf)) {
  const buf = await fetchBuf(url);
  if (!buf) continue;
  await sharp(buf).resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 88 }).toFile(path.join(dir, key + '.webp'));
  ok.push(key);
  console.log(key, FILES[key], url);
}
const missing = Object.keys(FILES).filter((k) => !ok.includes(k));
console.log('device icons', ok.length, '/', Object.keys(FILES).length, 'missing:', missing.join(',') || 'none');
if (missing.length) process.exit(1);
