/**
 * Reads a lineup off a screenshot of the game's result screen (模拟完成 / 模拟结束): who is on the ten cards, 精锐 or not, and
 * the equipment under each portrait. Runs in the browser, the picture is never uploaded.
 *
 * The screen's layout is fixed, so nothing is searched for but the size and place of the game picture inside the screenshot
 * (black bars, a window title, a phone's safe area). Portraits and icons are then compared with small colour grids of every
 * portrait (skins included) and equipment icon: public/shot/<season>.json, built by scripts/build/build_shot_refs.mjs.
 * What does not match clearly is reported as unreadable, never guessed. Measured on real screenshots: docs/reports/P33.
 */

/* ---------- geometry, in units of 1/180 of a portrait's width; origin = the portrait's top left corner ---------- */
export const PORTRAIT = { x: 40, y: 45, cell: 10, nx: 11, ny: 16 };
/** cells of the portrait grid under the corner badge some cards have */
export const inBadge = (i: number, j: number) => PORTRAIT.x + i * 10 >= 110 && PORTRAIT.y + j * 10 < 75;
export const SLOT = { x: [26, 93], y: 228, size: 52, n: 16 };
const COL = 183.35, ROW = 339.2, SKEW = 27.9;
/** 精锐 lights the level badge up in gold */
const BADGE = { x: 6, y: 80, w: 22, h: 72 };
const TIER = { x: -14, y: 20, w: 32, h: 22 };

export interface ShotRefs {
  /** portraits: character of each row of `p` */ chars: string[];
  /** RGB of the portrait grids, base64 */ p: string;
  equips: string[];
  /** RGB of the icon grids on the grey and on the gold slot, base64, two rows per icon */ e: string;
  /** RGB of the grid of a slot with nothing in it, base64 */ none: string;
}
export interface ShotGear { /** 0 left, 1 right */ at: number; equipId: string | null; adv: boolean; score: number; margin: number }
export interface ShotCard { slot: number; charId: string | null; score: number; margin: number; elite: boolean; tier: number | null; gear: ShotGear[] }
export interface ShotResult { ok: boolean; cards: ShotCard[]; unread: number[]; fit: number; place: Place }
export interface Place { /** px per unit */ u: number; /** left edge of the fifth card, top of the first row */ x5: number; y1: number }
export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }

/** what counts as read; set on real screenshots, see the report */
export const LIMITS = { portrait: 0.8, portraitMargin: 0.2, gear: 0.6, gearMargin: 0.3 };

const bytes = (b64: string): Uint8Array => { const s = atob(b64), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };

/** rows of RGB cells → per-channel zero mean, unit length; masked cells are 0 */
function normalise(v: Float32Array, at: number, cells: number, mask?: Uint8Array): number {
  let norm = 0;
  for (let c = 0; c < 3; c++) {
    let sum = 0, n = 0;
    for (let i = 0; i < cells; i++) if (!mask || mask[i]) { sum += v[at + i * 3 + c]; n += 1; }
    const mean = sum / n;
    for (let i = 0; i < cells; i++) { const k = at + i * 3 + c; if (!mask || mask[i]) { v[k] -= mean; norm += v[k] * v[k]; } else v[k] = 0; }
  }
  const len = Math.sqrt(norm) || 1;
  for (let i = 0; i < cells * 3; i++) v[at + i] /= len;
  return len / Math.sqrt(cells * 3);
}

const P_CELLS = PORTRAIT.nx * PORTRAIT.ny, P_DIM = P_CELLS * 3, E_CELLS = SLOT.n * SLOT.n, E_DIM = E_CELLS * 3;
const P_MASK = Uint8Array.from({ length: P_CELLS }, (_, i) => (inBadge(i % PORTRAIT.nx, Math.floor(i / PORTRAIT.nx)) ? 0 : 1));

/** the level marks in the lower right corner cover the icon */
const E_MASK = Uint8Array.from({ length: E_CELLS }, (_, i) => (i % SLOT.n >= 8 && i >= SLOT.n * 10 ? 0 : 1));

export interface Reader { chars: string[]; p: Float32Array; equips: string[]; e: Float32Array; none: Float32Array }
export function makeReader(r: ShotRefs): Reader {
  const p = Float32Array.from(bytes(r.p)), e = Float32Array.from(bytes(r.e)), none = Float32Array.from(bytes(r.none));
  normalise(none, 0, E_CELLS);
  for (let i = 0; i < r.chars.length; i++) normalise(p, i * P_DIM, P_CELLS, P_MASK);
  for (let i = 0; i < r.equips.length * 2; i++) normalise(e, i * E_DIM, E_CELLS, E_MASK);
  return { chars: r.chars, p, equips: r.equips, e, none };
}

/** summed-area table, so the mean of any box costs four look-ups */
class Sums {
  readonly t: Uint32Array; readonly w: number; readonly W: number; readonly H: number;
  constructor(im: Pixels) {
    this.W = im.width; this.H = im.height; this.w = (im.width + 1) * 3;
    const t = new Uint32Array(this.w * (im.height + 1)), d = im.data;
    for (let y = 0; y < im.height; y++) {
      let r = 0, g = 0, b = 0, k = y * im.width * 4, o = (y + 1) * this.w + 3;
      for (let x = 0; x < im.width; x++, k += 4, o += 3) {
        r += d[k]; g += d[k + 1]; b += d[k + 2];
        t[o] = t[o - this.w] + r; t[o + 1] = t[o - this.w + 1] + g; t[o + 2] = t[o - this.w + 2] + b;
      }
    }
    this.t = t;
  }
  /** nx × ny cells of the box into out; false when it leaves the picture (a tenth may: some screenshots miss a strip at the side) */
  grid(x: number, y: number, w: number, h: number, nx: number, ny: number, out: Float32Array): boolean {
    const { t, W } = this;
    if (x < -w * 0.1 || y < 0 || x + w * 0.9 > W || y + h > this.H) return false;
    for (let j = 0; j < ny; j++) {
      const y0 = Math.round(y + (h * j) / ny), y1 = Math.max(y0 + 1, Math.round(y + (h * (j + 1)) / ny));
      for (let i = 0; i < nx; i++) {
        const x0 = Math.min(W - 1, Math.max(0, Math.round(x + (w * i) / nx))), x1 = Math.min(W, Math.max(x0 + 1, Math.round(x + (w * (i + 1)) / nx))), n = (x1 - x0) * (y1 - y0);
        const a = y0 * this.w, b = y1 * this.w, o = (j * nx + i) * 3;
        for (let c = 0; c < 3; c++) out[o + c] = (t[b + x1 * 3 + c] - t[a + x1 * 3 + c] - t[b + x0 * 3 + c] + t[a + x0 * 3 + c]) / n;
      }
    }
    return true;
  }
}

const cardAt = (g: Place, i: number) => ({ x: g.x5 - ((4 - (i % 5)) * COL + (i > 4 ? SKEW : 0)) * g.u, y: g.y1 + (i > 4 ? ROW : 0) * g.u });

/** share of the picture's contrast found between neighbouring cells: a blurred background has next to none, a drawing plenty */
function detail(v: Float32Array): number {
  let sum = 0;
  for (let j = 0; j < PORTRAIT.ny; j++) for (let i = 1; i < PORTRAIT.nx; i++) if (!inBadge(i, j)) for (let c = 0; c < 3; c++) { const k = (j * PORTRAIT.nx + i) * 3 + c; sum += (v[k] - v[k - 3]) ** 2; }
  return sum;
}

const buf = new Float32Array(P_DIM), ebuf = new Float32Array(E_DIM);
const dot = (a: Float32Array, at: number, b: Float32Array, n: number) => { let s = 0; for (let i = 0; i < n; i++) s += a[at + i] * b[i]; return s; };

/** contrast of the portrait box at a card; 0 outside the picture */
function loadPortrait(s: Sums, x: number, y: number, u: number): number {
  const c = PORTRAIT.cell * u;
  return s.grid(x + PORTRAIT.x * u, y + PORTRAIT.y * u, c * PORTRAIT.nx, c * PORTRAIT.ny, PORTRAIT.nx, PORTRAIT.ny, buf) ? normalise(buf, 0, P_CELLS, P_MASK) : 0;
}
interface Best { row: number; score: number; margin: number }
/**
 * Best row for a grid, and how clearly it beats the others. Similar references (the 维式重锤 family) differ in few cells, so the
 * lead over each rival is taken as a share of the most it could be: 1 = looks exactly like the winner, 0 = halfway to the rival.
 */
function best(ref: Float32Array, rows: number, dim: number, x: Float32Array, step: number, from: number, same: (a: number, b: number) => boolean): Best {
  const v = new Float32Array(rows).fill(-1);
  let row = from;
  for (let i = from; i < rows; i += step) { v[i] = dot(ref, i * dim, x, dim); if (v[i] > v[row]) row = i; }
  let margin = 1;
  for (let i = from; i < rows; i += step) {
    if (v[i] < v[row] - 0.3 || same(i, row)) continue;
    let ab = 0;
    for (let k = 0; k < dim; k++) ab += ref[row * dim + k] * ref[i * dim + k];
    margin = Math.min(margin, (v[row] - v[i]) / Math.max(1e-6, 1 - ab));
  }
  return { row, score: v[row], margin };
}
const bestPortrait = (r: Reader): Best => best(r.p, r.chars.length, P_DIM, buf, 1, 0, (a, b) => r.chars[a] === r.chars[b]);
function topScore(r: Reader): number { let m = -1; for (let i = 0; i < r.chars.length; i++) { const v = dot(r.p, i * P_DIM, buf, P_DIM); if (v > m) m = v; } return m; }

/** below this the box is the flat grey “NO INFO” card or bare background */
const FLAT = 14;
/** and below this `detail` it is a blurred background; the smoothest portrait has 0.095 */
const BLUR = 0.07;

/** where the game picture sits: `h` its height, `top` its upper edge; the interface scales with a 16:9 frame inside it */
const placeOf = (W: number, h: number, top: number, shift: number): Place => {
  const k = Math.min(h, (W * 9) / 16), u = (0.15 * k) / 180;
  return { u, x5: W - 0.1492 * k - shift * u, y1: top + (h - k) / 2 + 0.0521 * k };
};

/** how much a place looks like cards: the best three of five, because a 蚀刻章 notice may cover part of the first row */
function fitOf(s: Sums, r: Reader, g: Place): number {
  const at = (i: number) => { const c = cardAt(g, i); return loadPortrait(s, c.x, c.y, g.u) < FLAT ? 0 : topScore(r); };
  const v = [at(0), at(1)];
  if (Math.max(v[0], v[1]) < 0.45) return 0;
  v.push(at(2), at(5), at(6));
  v.sort((x, y) => y - x);
  return (v[0] + v[1] + v[2]) / 3;
}

/** settles a rough place on the exact spot, against the portraits found there; `sum` grows with every clear portrait */
function settle(s: Sums, r: Reader, from: Place): { g: Place; fit: number; sum: number } {
  let g0 = from, at = 0, seen: { i: number; row: number }[] = [];
  const fitSeen = (g: Place) => { let sum = 0; for (const { i, row } of seen) { const c = cardAt(g, i); if (loadPortrait(s, c.x, c.y, g.u)) sum += dot(r.p, row * P_DIM, buf, P_DIM); } return seen.length ? sum / seen.length : 0; };
  for (const step of [3, 1.5, 0.7]) {
    seen = [];
    for (let i = 0; i < 10; i++) { const c = cardAt(g0, i); if (loadPortrait(s, c.x, c.y, g0.u) < FLAT) continue; const b = bestPortrait(r); if (b.score > 0.6) seen.push({ i, row: b.row }); }
    at = fitSeen(g0);
    for (let turn = 0; turn < 12; turn++) {
      const { u, x5, y1 } = g0; let moved = false;
      for (const g of [{ u, x5: x5 + step * u, y1 }, { u, x5: x5 - step * u, y1 }, { u, x5, y1: y1 + step * u }, { u, x5, y1: y1 - step * u },
        // resize around the middle of the cards, so size and place stay independent
        ...[1 + step / 400, 1 - step / 400].map((k) => ({ u: u * k, x5: x5 + 300 * u * (k - 1), y1: y1 - 250 * u * (k - 1) }))]) {
        const v = fitSeen(g);
        if (v > at + 1e-4) { at = v; g0 = g; moved = true; }
      }
      if (!moved) break;
    }
  }
  return { g: g0, fit: at, sum: (at - 0.6) * seen.length };
}

function findPlace(s: Sums, r: Reader): { g: Place; fit: number } {
  let best = { g: placeOf(s.W, s.H, 0, 0), fit: 0, sum: 0 };
  let tried: { g: Place; fit: number }[] = [];
  const probe = (h: number, top: number, shift: number) => { const g = placeOf(s.W, h, top, shift), fit = fitOf(s, r, g); if (fit) tried.push({ g, fit }); };
  // the best rough place is not always the right one, so the best few that differ are all settled
  const settleBest = () => {
    tried.sort((a, b) => b.fit - a.fit);
    for (let n = 0; n < 4 && tried.length && best.fit < 0.93; n++) {
      const { g } = tried[0], x = settle(s, r, g);
      if (x.sum > best.sum) best = x;
      tried = tried.filter((t) => Math.abs(t.g.x5 - g.x5) > 8 * g.u || Math.abs(t.g.y1 - g.y1) > 8 * g.u || Math.abs(t.g.u / g.u - 1) > 0.03);
    }
    tried = [];
  };
  // the whole picture is the game: only the safe area at the right edge varies
  for (let shift = -8; shift <= 200; shift += 5) for (const dy of [-5, 0, 5]) probe(s.H, (dy * 0.15 * s.H) / 180, shift);
  settleBest();
  if (best.fit < 0.85) {
    for (let h = 1; h >= 0.6; h -= 0.02) for (let top = 0; top <= 1 - h + 0.001; top += 0.006) for (const shift of [0, 6, -6]) probe(h * s.H, top * s.H, shift);
    settleBest();
  }
  return { ...best, g: rightColumn(s, r, best.g) };
}

/** one column to the side the cards fit just as well: take the place that holds the most of them, then the one that starts at the first */
function rightColumn(s: Sums, r: Reader, g: Place): Place {
  const held = (p: Place) => { let n = 0; for (let i = 0; i < 10; i++) { const c = cardAt(p, i); if (loadPortrait(s, c.x, c.y, p.u) >= FLAT && topScore(r) >= LIMITS.portrait) n += i ? 1 : 1.5; } return n; };
  let out = g, most = held(g);
  for (const by of [-2, -1, 1, 2]) { const p = { ...g, x5: g.x5 + by * COL * g.u }, n = held(p); if (n > most) { most = n; out = p; } }
  return out;
}

const mean = (s: Sums, x: number, y: number, w: number, h: number): [number, number, number] => { const o = new Float32Array(3); return s.grid(x, y, w, h, 1, 1, o) ? [o[0], o[1], o[2]] : [0, 0, 0]; };

/** 精锐: the wings and level on the badge turn from grey to gold */
function isGold(s: Sums, x: number, y: number, u: number): boolean {
  const n = 11, m = 36, o = new Float32Array(n * m * 3);
  if (!s.grid(x + BADGE.x * u, y + BADGE.y * u, BADGE.w * u, BADGE.h * u, n, m, o)) return false;
  let gold = 0, lit = 0;
  for (let i = 0; i < n * m; i++) { const r = o[i * 3], b = o[i * 3 + 2]; if (r > 110) { lit += 1; if (r - b > 35) gold += 1; } }
  return gold > lit * 0.4;
}

/** the tier numeral's colour: Ⅵ orange, Ⅴ yellow (only these two are needed, for 自选) */
function tierOf(s: Sums, x: number, y: number, u: number): number | null {
  const n = 16, m = 11, o = new Float32Array(n * m * 3);
  if (!s.grid(x + TIER.x * u, y + TIER.y * u, TIER.w * u, TIER.h * u, n, m, o)) return null;
  let r = 0, g = 0, k = 0;
  for (let i = 0; i < n * m; i++) if (o[i * 3] > 150 && o[i * 3 + 2] < o[i * 3] * 0.55) { r += o[i * 3]; g += o[i * 3 + 1]; k += 1; }
  if (k < 4) return null;
  return g / r > 0.62 ? 5 : 6;
}

function readSlot(s: Sums, r: Reader, x: number, y: number, u: number): ShotGear | null {
  // “NO INFO” always looks the same: on real screenshots empty slots match it at 0.6 and up, filled ones at 0.43 at most
  if (!s.grid(x, y, SLOT.size * u, SLOT.size * u, SLOT.n, SLOT.n, ebuf)) return null;
  normalise(ebuf, 0, E_CELLS);
  if (dot(r.none, 0, ebuf, E_DIM) > 0.52) return null;
  let out: ShotGear | null = null;
  // 进阶 slots are gold: read it along the bottom edge, where no icon reaches
  const c = mean(s, x + 8 * u, y + 49 * u, 36 * u, 2.5 * u), adv = c[0] - c[2] > 35;
  for (let dx = -1.6; dx < 2; dx += 0.8) for (let dy = -1.6; dy < 2; dy += 0.8) {
    if (!s.grid(x + dx * u, y + dy * u, SLOT.size * u, SLOT.size * u, SLOT.n, SLOT.n, ebuf)) continue;
    normalise(ebuf, 0, E_CELLS, E_MASK);
    const b = best(r.e, r.equips.length * 2, E_DIM, ebuf, 2, adv ? 1 : 0, (p, q) => p === q);
    if (!out || b.score > out.score) out = { at: 0, equipId: r.equips[b.row >> 1], adv, score: b.score, margin: b.margin };
  }
  // a slot cut off by the side of the picture is there, but not enough of it to tell
  if (out && (x + SLOT.size * u > s.W + 1 || out.score < LIMITS.gear || out.margin < LIMITS.gearMargin)) out.equipId = null;
  return out;
}

export function readShot(im: Pixels, r: Reader): ShotResult {
  const s = new Sums(im), { g, fit } = findPlace(s, r), cards: ShotCard[] = [], unread: number[] = [];
  for (let i = 0; i < 10; i++) {
    const c = cardAt(g, i);
    if (loadPortrait(s, c.x, c.y, g.u) < FLAT || detail(buf) < BLUR) continue;
    const b = bestPortrait(r), sure = b.score >= LIMITS.portrait && b.margin >= LIMITS.portraitMargin;
    if (!sure) unread.push(i);
    cards.push({ slot: i, charId: sure ? r.chars[b.row] : null, score: b.score, margin: b.margin, elite: isGold(s, c.x, c.y, g.u), tier: tierOf(s, c.x, c.y, g.u),
      gear: SLOT.x.flatMap((sx, at) => { const e = readSlot(s, r, c.x + sx * g.u, c.y + SLOT.y * g.u, g.u); return e ? [{ ...e, at }] : []; }) });
  }
  // at least two clear portraits in the right places, or it is some other picture
  return { ok: cards.length - unread.length >= Math.max(2, unread.length), cards, unread, fit, place: g };
}
