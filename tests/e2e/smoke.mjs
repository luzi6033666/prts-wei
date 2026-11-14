/**
 * Browser smoke test for the static site (desktop 1440px and phone 390px).
 *
 *   BASE_URL=http://127.0.0.1:8765 npm run test:e2e
 *
 * Checks every page for HTTP 200, no horizontal overflow, no console/page errors, and a few interactions
 * (detail tabs, home pickers, operator filter drawer, combos list, pinyin search).
 *
 * Env:
 *   BASE_URL         site root (default http://127.0.0.1:8765; e.g. python3 -m http.server 8765 --directory out)
 *   PLAYWRIGHT_CORE  path to playwright-core's index.mjs if it is not resolvable from this repo
 *   CHROME_PATH      chromium / headless-shell executable (default: newest in ~/.cache/ms-playwright)
 *   SCREENSHOT_DIR   if set, a viewport screenshot of each page is written there
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8765').replace(/\/$/, '');
const SHOTS = process.env.SCREENSHOT_DIR || '';

async function loadPlaywright() {
  try { return await import('playwright-core'); } catch { /* not installed in this repo */ }
  const p = process.env.PLAYWRIGHT_CORE || '/tmp/pw/node_modules/playwright-core/index.mjs';
  return import(p);
}
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!fs.existsSync(root)) return undefined;
  for (const d of fs.readdirSync(root).sort().reverse()) {
    for (const rel of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/chrome', 'chrome-linux64/chrome']) {
      const p = path.join(root, d, rel);
      if (fs.existsSync(p)) return p;
    }
  }
  return undefined;
}

const PAGES = [
  '/', '/regulation-s1/', '/regulation-s1/bonds/', '/regulation-s1/bonds/sargonShip/', '/regulation-s1/bonds/sargonShip/#data',
  '/regulation-s1/operators/', '/regulation-s1/operators/char_4055_bgsnow/', '/regulation-s1/diy/', '/alliance-1/diy/', '/search/?q=火陈', '/regulation-s1/strategies/band_dance/',
  '/regulation-s1/equipment/trap_1041_acarm041/', '/regulation-s1/guides/', '/regulation-s1/guides/combos/',
  '/regulation-s1/guides/stacking/', '/regulation-s1/guides/community/', '/regulation-s1/guides/community/opinions/', '/regulation-s1/guides/community/001/', '/regulation-s1/guides/community/027/', '/regulation-s1/guides/community/025/', '/regulation-s1/guides/bonds/sargonShip/', '/regulation-s1/events/', '/regulation-s1/modes/',
  '/regulation-s1/enemies/', '/regulation-s1/enemies/boss_1/', '/regulation-s1/enemies/boss_8/', '/regulation-s1/enemies/enemy_1041_lazerd_2/',
  '/regulation-s1/maps/', '/regulation-s1/maps/m04/', '/alliance-2/enemies/',
  '/regulation-s1/graph/', '/search/?q=yinhui', '/sources/', '/alliance-2/', '/alliance-2/bonds/',
  '/regulation-s1/wiki/', '/alliance-2/wiki/', '/alliance-1/wiki/',
];

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });
const failures = [];
const results = [];
const fail = (tag, p, msg) => failures.push(tag + ' ' + p + ': ' + msg);

for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  for (const p of PAGES) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    const res = await page.goto(BASE + p, { waitUntil: 'networkidle' });
    const status = res ? res.status() : 0;
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    if (status !== 200) fail(tag, p, 'HTTP ' + status);
    if (overflow > 0) fail(tag, p, 'horizontal overflow ' + overflow + 'px');
    if (errs.length) fail(tag, p, 'console errors: ' + errs.slice(0, 3).join(' | '));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, tag + p.replace(/[^a-z0-9]+/gi, '_') + '.png') }); }
    results.push({ tag, p, status, overflow, height, errors: errs.length });
    await page.close();
  }

  const page = await ctx.newPage();
  // detail tabs: 数据 visible by default, #analysis opens 玩法, #data switches back
  await page.goto(BASE + '/regulation-s1/bonds/sargonShip/', { waitUntil: 'networkidle' });
  if (!(await page.locator('#panel-data').isVisible()) || (await page.locator('#panel-play').isVisible())) fail(tag, 'bond tabs', 'default tab is not 数据');
  await page.goto(BASE + '/regulation-s1/bonds/sargonShip/#analysis', { waitUntil: 'networkidle' });
  if (!(await page.locator('#panel-play').isVisible())) fail(tag, 'bond tabs', '#analysis hash did not open the play panel');
  await page.getByRole('tab', { name: /数据/ }).click();
  if (!(await page.locator('#panel-data').isVisible())) fail(tag, 'bond tabs', 'clicking 数据 did not show the data panel');
  await page.goto(BASE + '/regulation-s1/strategies/band_dance/#data', { waitUntil: 'networkidle' });
  if (!(await page.locator('#panel-data').isVisible())) fail(tag, 'strategy tabs', '#data hash did not open the data panel');
  // home pickers (moved to guides hub)
  await page.goto(BASE + '/regulation-s1/guides/', { waitUntil: 'networkidle' });
  for (const id of ['#pick-strategy', '#pick-bond']) if ((await page.locator(id + ' option').count()) < 2) fail(tag, 'home', id + ' has no options');
  const v = await page.locator('#pick-strategy option').nth(1).getAttribute('value');
  await page.selectOption('#pick-strategy', v);
  await Promise.all([page.waitForURL(/\/strategies\//), page.locator('#pick-strategy').locator('xpath=ancestor::form').getByRole('button').click()]);
  // data-status <details> (moved to wiki hub): expanding must not cause horizontal overflow
  await page.goto(BASE + '/regulation-s1/wiki/', { waitUntil: 'networkidle' });
  await page.locator('main details summary').first().click();
  const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (homeOverflow > 0) fail(tag, 'home', 'overflow after expanding the schedule: ' + homeOverflow + 'px');
  // operators: drawer on phones, inline filters on desktop
  await page.goto(BASE + '/regulation-s1/operators/', { waitUntil: 'networkidle' });
  if (tag === 'mobile') {
    if (await page.locator('#op-filters').isVisible()) fail(tag, 'operators', 'filter drawer open by default');
    await page.getByRole('button', { name: /^筛选/ }).click();
    if (!(await page.locator('#op-filters').isVisible())) fail(tag, 'operators', 'filter drawer did not open');
    await page.getByRole('button', { name: /完成/ }).click();
  } else if (!(await page.locator('#op-filters').isVisible())) fail(tag, 'operators', 'filters hidden on desktop');
  // combos (client JSON)
  await page.goto(BASE + '/regulation-s1/guides/combos/', { waitUntil: 'networkidle' });
  if ((await page.locator('main li[id]').count()) < 10) fail(tag, 'combos', 'pair list did not render');
  // pinyin search
  await page.goto(BASE + '/search/?q=yinhui', { waitUntil: 'networkidle' });
  if (!(await page.getByText('凛御银灰').first().isVisible())) fail(tag, 'search', 'pinyin "yinhui" did not find 凛御银灰');
  // community archetype search (D 级) when community.json exists
  await page.goto(BASE + '/search/?q=' + encodeURIComponent('精灵奥'), { waitUntil: 'networkidle' });
  if (!(await page.getByText('二本森蚺精灵奥').first().isVisible().catch(() => false))) fail(tag, 'search', '"精灵奥" did not return a community archetype');
  // calculator (web worker): run, results, share URL, timeline
  await page.goto(BASE + '/regulation-s1/calculator/?bonds=bond.sargonShip,bond.preciShip', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '计算阵容' }).click();
  try {
    await page.waitForSelector('text=回合推演', { timeout: 60000 });
    if (!page.url().includes('board=')) fail(tag, 'calculator', 'share URL not written');
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 0) fail(tag, 'calculator', 'overflow ' + ov + 'px');
  } catch { fail(tag, 'calculator', 'no result within 60s'); }
  await page.close();
  await ctx.close();
}
await browser.close();

console.table(results);
if (failures.length) { console.error('FAILED (' + failures.length + ')\n' + failures.join('\n')); process.exit(1); }
console.log('smoke OK: ' + results.length + ' page loads');