#!/usr/bin/env node
/**
 * Fetch the in-game bond (盟约) icons from PRTS file pages and self-host them as small webp, the same way
 * fetch_assets.mjs handles operator / strategy / enemy thumbnails (artwork © 上海鹰角网络 / Hypergryph; fan,
 * non-commercial use, credited on /sources/).
 *   PRTS: 文件:卫戍协议：盟约 icon <slug>.png  (slug = bond id without the "bond." prefix, as in the game's iconId)
 * Output: public/img/bond/<slug>.webp, data/assets/<season>.json (bond:<id> entries), src/lib/bond-icons.json (slug list
 * that client components can import).
 * usage: node scripts/build/fetch_bond_icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const read = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));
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
const seasons = read('data', 'index.json').seasons.map((s) => s.id);
const slugs = new Set();
const bySeason = {};
for (const s of seasons) { bySeason[s] = read('data', 'seasons', s, 'bonds.json'); for (const b of bySeason[s]) slugs.add(b.id.slice(5)); }
const titleSets = (slug) => ['文件:卫戍协议：盟约 icon ' + slug + '.png', '文件:卫戍协议·规程 icon ' + slug + '.png'];
const all = [...slugs];
const found = {};
for (let i = 0; i < all.length; i += 12) {
  const chunk = all.slice(i, i + 12);
  const titles = chunk.flatMap(titleSets);
  const b = await fetchBuf('https://m.prts.wiki/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=' + encodeURIComponent(titles.join('|')));
  if (!b) { console.error('PRTS query failed for', chunk.join(',')); continue; }
  const d = JSON.parse(b.toString());
  const norm = Object.fromEntries((d.query.normalized ?? []).map((x) => [x.to, x.from]));
  for (const p of Object.values(d.query.pages)) {
    if (!p.imageinfo) continue;
    const t = norm[p.title] ?? p.title;
    const slug = chunk.find((s) => titleSets(s).some((x) => x.replace(/_/g, ' ') === t.replace(/_/g, ' ')));
    if (slug && !found[slug]) found[slug] = { url: p.imageinfo[0].url, title: t };
  }
  await new Promise((s) => setTimeout(s, 600));
}
const dir = path.join(ROOT, 'public', 'img', 'bond');
fs.mkdirSync(dir, { recursive: true });
const ok = [];
for (const [slug, f] of Object.entries(found)) {
  const buf = await fetchBuf(f.url);
  if (!buf) continue;
  await sharp(buf).resize(72, 72, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86 }).toFile(path.join(dir, slug + '.webp'));
  ok.push(slug);
}
ok.sort();
for (const s of seasons) {
  const mp = path.join(ROOT, 'data', 'assets', s + '.json');
  const m = fs.existsSync(mp) ? JSON.parse(fs.readFileSync(mp, 'utf8')) : { _meta: { season: s }, items: {} };
  for (const b of bySeason[s]) { const slug = b.id.slice(5); if (found[slug] && ok.includes(slug)) m.items['bond:' + b.id] = { path: '/img/bond/' + slug + '.webp', source: 'PRTS', sourceUrl: found[slug].url }; }
  fs.mkdirSync(path.dirname(mp), { recursive: true });
  fs.writeFileSync(mp, JSON.stringify(m, null, 1));
}
fs.writeFileSync(path.join(ROOT, 'src', 'lib', 'bond-icons.json'), JSON.stringify(ok) + '\n');
console.log('bond icons', ok.length, '/', all.length, 'missing:', all.filter((s) => !ok.includes(s)).join(',') || 'none');
