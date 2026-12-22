/**
 * A made-up result screen for the screenshot reader's tests: the comparison grids of public/shot/<season>.json painted at
 * the places the game puts them. No screenshot of a player has to be in the repository.
 */
const bytes = (b64) => Buffer.from(b64, 'base64');

/**
 * @param {{ chars: string[], p: string, equips: string[], e: string, none: string }} refs
 * @param {{ charId: string, elite?: boolean, tier?: number, gear?: { id: string, adv?: boolean }[] }[]} cards up to ten
 * @returns {{ data: Uint8ClampedArray, width: number, height: number }}
 */
export function paintShot(refs, cards, width = 1920, height = 1080) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255), p = bytes(refs.p), e = bytes(refs.e), none = bytes(refs.none);
  const box = (x, y, w, h, [r, g, b]) => {
    for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) { const k = (j * width + i) * 4; data[k] = r; data[k + 1] = g; data[k + 2] = b; }
  };
  const grid = (src, at, nx, ny, x, y, w, h) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (at * nx * ny + j * nx + i) * 3; box(x + (w * i) / nx, y + (h * j) / ny, w / nx, h / ny, [src[k], src[k + 1], src[k + 2]]); } };
  box(0, 0, width, height, [16, 22, 24]);
  const k = Math.min(height, (width * 9) / 16), u = (0.15 * k) / 180;
  cards.forEach((c, i) => {
    const x = width - 0.1492 * k - ((4 - (i % 5)) * 183.35 + (i > 4 ? 27.9 : 0)) * u, y = (height - k) / 2 + 0.0521 * k + (i > 4 ? 339.2 * u : 0);
    box(x, y, 180 * u, 290 * u, [70, 72, 74]);
    grid(p, refs.chars.indexOf(c.charId), 11, 16, x + 40 * u, y + 45 * u, 110 * u, 160 * u);
    box(x + 6 * u, y + 80 * u, 22 * u, 72 * u, [20, 20, 20]);
    box(x + 10 * u, y + 90 * u, 14 * u, 50 * u, c.elite ? [240, 200, 110] : [190, 190, 190]);
    box(x - 14 * u, y + 20 * u, 32 * u, 22 * u, c.tier === 5 ? [240, 190, 40] : c.tier === 6 ? [240, 120, 30] : [120, 200, 220]);
    [0, 1].forEach((at) => {
      const g = c.gear?.[at], sx = x + [26, 93][at] * u, sy = y + 228 * u;
      if (!g) { grid(none, 0, 16, 16, sx, sy, 52 * u, 52 * u); return; }
      box(sx - 4 * u, sy - 4 * u, 60 * u, 60 * u, [235, 235, 235]);
      grid(e, refs.equips.indexOf(g.id) * 2 + (g.adv ? 1 : 0), 16, 16, sx, sy, 52 * u, 52 * u);
    });
  });
  return { data, width, height };
}
