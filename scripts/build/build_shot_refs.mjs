#!/usr/bin/env node
/**
 * Reference grids for reading a lineup off a screenshot (src/lib/shotRead.ts) → public/shot/<season>.json
 *   portraits: every portrait (elite 1, elite 2, skins) of the season's operators and 自选 candidates, 11 × 16 colour cells of the
 *     part a card shows. Source: yuanyan3060/ArknightsGameResource portrait/, pinned below; kept in ~/.cache, not in the repository.
 *   equipment: the site's own icons (public/img/equip) laid on a grey and a gold slot (data/assets/shot-slots.json: the median look
 *     of real slots), 16 × 16 colour cells.
 * Run again when operators, skins or equipment are added: put the newest commit into SHA first.
 * usage: node scripts/build/build_shot_refs.mjs [season]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SEASON = process.argv[2] || 'regulation-s1';
const REPO = 'yuanyan3060/ArknightsGameResource', SHA = 'e75bb15c4fb72d2a6599ac0ec1c05a7576746612';
const CACHE = process.env.SHOT_PORTRAITS || path.join(os.homedir(), '.cache', 'prts-wei', 'portraits-all', SHA.slice(0, 10));
// keep in step with PORTRAIT and SLOT in src/lib/shotRead.ts
const P = { x: 40, y: 45, cell: 10, nx: 11, ny: 16 }, SLOT = 16, S = 64;
const read = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));
const get = async (u) => { for (let i = 0; ; i++) { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60000) }).catch(() => null); if (r?.ok) return Buffer.from(await r.arrayBuffer()); if (i === 3) throw new Error('cannot fetch ' + u); await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } };

const items = (x) => (Array.isArray(x) ? x : x.items);
// character of a portrait → the operator it stands for. 阿米娅 is listed under her medic form while her own file is char_002, so both count
const chars = new Map([...items(read('data', 'seasons', SEASON, 'operators.json')), ...read('data', 'seasons', SEASON, 'diy.json').candidates].flatMap((o) => { const id = o.id.replace(/^(op|diy)\./, '').replace(/\.t\d+$/, ''); return [[o.charId, id], [id, id]]; }));
fs.mkdirSync(CACHE, { recursive: true });
const listFile = path.join(CACHE, 'list.json');
if (!fs.existsSync(listFile)) {
  const tree = async (sha) => JSON.parse((await get(`https://api.github.com/repos/${REPO}/git/trees/${sha}`)).toString()).tree;
  fs.writeFileSync(listFile, JSON.stringify((await tree((await tree(SHA)).find((x) => x.path === 'portrait').sha)).map((x) => x.path)));
}
const seen = new Set();
const files = JSON.parse(fs.readFileSync(listFile, 'utf8')).flatMap((f) => {
  const c = /^(char_\d+_[a-z0-9]+)_/.exec(f)?.[1];
  if (!c || !chars.has(c) || seen.has(f.toLowerCase())) return [];
  seen.add(f.toLowerCase());
  return [{ f, c: chars.get(c) }];
}).sort((a, b) => (a.f < b.f ? -1 : 1));
const todo = files.filter(({ f }) => !fs.existsSync(path.join(CACHE, f)));
await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = todo.pop());) fs.writeFileSync(path.join(CACHE, x.f), await get(`https://raw.githubusercontent.com/${REPO}/${SHA}/portrait/${encodeURIComponent(x.f)}`)); }));

/** mean colour of nx × ny equal cells of an RGB buffer */
function cells(px, w, x0, y0, cell, nx, ny) {
  const out = Buffer.alloc(nx * ny * 3);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let c = 0; c < 3; c++) {
    let s = 0;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) s += px[((y0 + j * cell + y) * w + x0 + i * cell + x) * 3 + c];
    out[(j * nx + i) * 3 + c] = Math.round(s / cell / cell);
  }
  return out;
}
// a card darkens towards its lower edge: factor per row of cells, median over 701 cards of real screenshots
const SHADE = [0.997, 0.996, 0.996, 0.998, 0.999, 0.997, 0.992, 0.986, 0.971, 0.948, 0.92, 0.882, 0.835, 0.787, 0.709, 0.635];
const portraits = [];
for (const { f } of files) {
  const px = await sharp(path.join(CACHE, f)).resize(180, 360, { fit: 'fill' }).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer();
  portraits.push(cells(px, 180, P.x, P.y, P.cell, P.nx, P.ny).map((v, i) => Math.round(v * SHADE[Math.floor(i / (P.nx * 3))])));
}

const slots = fs.existsSync(path.join(ROOT, 'data', 'assets', 'shot-slots.json')) ? read('data', 'assets', 'shot-slots.json') : null;
const ground = (k) => (slots ? sharp(Buffer.from(slots[k], 'base64')) : sharp({ create: { width: S, height: S, channels: 3, background: k === 'gold' ? '#8a7530' : '#4a4a4a' } }).png());
const equips = [], icons = [];
for (const e of items(read('data', 'seasons', SEASON, 'equipment.json'))) {
  const file = read('data', 'assets', SEASON + '.json').items['equip:' + e.id]?.path;
  if (!file) { console.warn('no icon: ' + e.name); continue; }
  // size and offset inside the slot differ from icon to icon; measured on real slots where there were at least three
  const [size, dx, dy] = slots?.fit?.[e.id] ?? [60, 1, 1];
  const at = (d) => Math.round((S - size) / 2) + d, cut = (d) => Math.max(0, -at(d)), room = (d) => Math.min(size - cut(d), S - Math.max(0, at(d)));
  const icon = await sharp(await sharp(path.join(ROOT, 'public', file)).resize(size, size).png().toBuffer()).extract({ left: cut(dx), top: cut(dy), width: room(dx), height: room(dy) }).png().toBuffer();
  equips.push(e.id);
  for (const k of ['grey', 'gold']) {
    const px = await sharp(await ground(k).composite([{ input: icon, left: Math.max(0, at(dx)), top: Math.max(0, at(dy)) }]).png().toBuffer()).removeAlpha().raw().toBuffer();
    icons.push(cells(px, S, 0, 0, S / SLOT, SLOT, SLOT));
  }
}
const out = process.env.SHOT_OUT || path.join(ROOT, 'public', 'shot', SEASON + '.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ source: `${REPO}@${SHA}`, chars: files.map((x) => x.c), p: Buffer.concat(portraits).toString('base64'), equips, e: Buffer.concat(icons).toString('base64'), none: slots.none }));
console.log(`${files.length} portraits of ${new Set(files.map((x) => x.c)).size}/${chars.size} characters, ${equips.length} icons, ${Math.round(fs.statSync(out).size / 1024)} KB`);
