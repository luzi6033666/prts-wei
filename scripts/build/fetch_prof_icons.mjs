#!/usr/bin/env node
/**
 * Fetch the eight in-game profession (职业) icons from PRTS file pages and self-host them as small webp, like
 * fetch_bond_icons.mjs (artwork © 上海鹰角网络 / Hypergryph; fan, non-commercial use, credited on /sources/).
 *   PRTS: 文件:图标_职业_<职业>_大图_白.png  (white silhouette, drawn through a CSS mask so it follows the theme)
 * Output: public/img/prof/<PROFESSION>.webp (PIONEER, WARRIOR, … as in the game data).
 * usage: node scripts/build/fetch_prof_icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PROF = { PIONEER: '先锋', WARRIOR: '近卫', TANK: '重装', SNIPER: '狙击', CASTER: '术师', MEDIC: '医疗', SUPPORT: '辅助', SPECIAL: '特种' };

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

const title = (zh) => '文件:图标_职业_' + zh + '_大图_白.png';
const q = await fetchBuf('https://m.prts.wiki/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=' + encodeURIComponent(Object.values(PROF).map(title).join('|')));
if (!q) { console.error('PRTS query failed'); process.exit(1); }
const d = JSON.parse(q.toString());
const norm = Object.fromEntries((d.query.normalized ?? []).map((x) => [x.to, x.from]));
const urlOf = {};
for (const p of Object.values(d.query.pages)) {
  if (!p.imageinfo) continue;
  const t = (norm[p.title] ?? p.title).replace(/ /g, '_');
  const code = Object.keys(PROF).find((k) => title(PROF[k]) === t);
  if (code) urlOf[code] = p.imageinfo[0].url;
}
const dir = path.join(ROOT, 'public', 'img', 'prof');
fs.mkdirSync(dir, { recursive: true });
const ok = [];
for (const [code, url] of Object.entries(urlOf)) {
  const buf = await fetchBuf(url);
  if (!buf) continue;
  // The PRTS file is a white tile with a black symbol and a soft drop shadow. The site draws it through a CSS mask,
  // so keep only the symbol: alpha = darkness of pixels that sit on the opaque tile (the shadow is semi-transparent
  // and is dropped), colour white.
  const { data, info } = await sharp(buf).resize(48, 48, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = info.width * info.height;
  const out = Buffer.alloc(px * 4);
  for (let i = 0; i < px; i++) {
    const [r, g, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
    const dark = 255 - (0.299 * r + 0.587 * g + 0.114 * b);
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 255;
    out[i * 4 + 3] = a < 230 || dark < 70 ? 0 : Math.round(dark);   // < 70: the tile's faint bottom edge
  }
  // the tile's bevel leaves a faint (alpha ≤ ~80) line across the tile near the bottom. Symbol strokes are solid
  // (alpha ~255) — some symbols (辅助, 特种) do have wide rows — so drop only rows that are both wide and faint.
  for (let y = 0; y < info.height; y++) {
    let n = 0, peak = 0;
    for (let x = 0; x < info.width; x++) { const a = out[(y * info.width + x) * 4 + 3]; if (a > 0) n++; peak = Math.max(peak, a); }
    if (n > info.width * 0.5 && peak < 140) for (let x = 0; x < info.width; x++) out[(y * info.width + x) * 4 + 3] = 0;
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(dir, code + '.webp'));
  ok.push(code);
  console.log(code, PROF[code], url);
}
const missing = Object.keys(PROF).filter((k) => !ok.includes(k));
console.log('profession icons', ok.length, '/ 8', 'missing:', missing.join(',') || 'none');
if (missing.length) process.exit(1);
