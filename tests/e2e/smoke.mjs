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
import sharp from 'sharp';
import { paintShot } from '../shotFixture.mjs';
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
  '/regulation-s1/guides/ban/',
  '/regulation-s1/guides/run/', '/regulation-s1/guides/run/018/', '/regulation-s1/guides/run/010/', '/regulation-s1/guides/core-stacks/',
  '/regulation-s1/bonds/egirShip/', '/regulation-s1/guides/bonds/egirShip/', '/regulation-s1/guides/bonds/kazimierzShip/', '/alliance-1/guides/run/', '/alliance-1/guides/core-stacks/', '/regulation-s1/guides/updates/', '/alliance-1/guides/updates/', '/regulation-s1/guides/multi/', '/alliance-1/guides/multi/', '/regulation-s1/equipment/trap_1073_acarm073/', '/regulation-s1/equipment/trap_1040_acarm040/', '/regulation-s1/strategies/', '/regulation-s1/equipment/', '/regulation-s1/bonds/yanShip/', '/regulation-s1-1108/', '/regulation-s1-1108/bonds/sargonShip/', '/regulation-s1-1108/guides/', '/regulation-s1-1108/guides/multi/', '/regulation-s1/changes/',
  '/regulation-s1/builder/', '/alliance-2/builder/', '/regulation-s1/tools/', '/regulation-s1/calculator/',
];

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });
const failures = [];
const results = [];
const fail = (tag, p, msg) => failures.push(tag + ' ' + p + ': ' + msg);

// page loads, interactions and the breakpoint widths are independent (own browser context each), so they run side by side
async function loads(w, h, tag) {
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
    // grade letters (A–D) are an audit label: only the sources page shows them; elsewhere provenance is in words
    // ("D 级" never collides with the combo tiers S/A/B/C)
    const grades = await page.evaluate(() => ({ cb: document.querySelectorAll('.cb').length, d: /D ?级|（[BCD][，）]/.test(document.body.innerText) }));
    if (p !== '/sources/' && (grades.cb > 0 || grades.d)) fail(tag, p, 'grade letters outside /sources/ (' + grades.cb + ' badges' + (grades.d ? ', "D 级" / "（B）" text' : '') + ')');
    const need = {
      '/regulation-s1/wiki/': ['#zone-wiki'], '/regulation-s1/guides/': ['[data-zone="guide"]'], '/regulation-s1/guides/run/': ['[data-zone="guide"]', '[data-prov="text"]'],
      '/sources/': ['tr[data-grade="D"] [data-prov="exp"]'], '/regulation-s1/bonds/sargonShip/': ['[data-check]'], '/': ['img[src^="/img/season/"]', '#home-maps img[src^="/img/map/"]'], '/regulation-s1/modes/': ['#trophy img[src^="/img/trophy/"]'], '/regulation-s1/guides/core-stacks/': ['[data-zone="guide"]'],
      '/regulation-s1/guides/community/027/': ['#guide-checks'],
      // 12.02 in-season update: the change list, and the note on pages built from earlier player posts
      '/regulation-s1/changes/': ['#bonds .bchip', '#operators a[href*="/operators/"]', '#bosses'], '/regulation-s1/guides/community/': ['#pre-update-note'],
    }[p] ?? [];
    for (const sel of need) if (!(await page.locator(sel).count())) fail(tag, p, 'missing ' + sel);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, tag + p.replace(/[^a-z0-9]+/gi, '_') + '.png') }); }
    results.push({ tag, p, status, overflow, height, errors: errs.length });
    await page.close();
  }
  await ctx.close();
}

async function interactions(w, h, tag) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  /** null once `sel` starts within the top `max` of the screen and stays there; else where it is after 5 s (smooth scrolling takes a moment) */
  const settled = async (sel, max) => {
    let at = 0, ok = 0;
    for (let i = 0; i < 50; i++) {
      at = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top / window.innerHeight, sel);
      ok = at >= 0 && at <= max ? ok + 1 : 0;
      if (ok >= 4) return null;
      await page.waitForTimeout(100);
    }
    return at;
  };
  // detail tabs: 数据 visible by default, #analysis opens 玩法, #data switches back
  await page.goto(BASE + '/regulation-s1/bonds/sargonShip/', { waitUntil: 'networkidle' });
  if (!(await page.locator('#panel-data').isVisible()) || (await page.locator('#panel-play').isVisible())) fail(tag, 'bond tabs', 'default tab is not 数据');
  await page.goto(BASE + '/regulation-s1/bonds/sargonShip/#analysis', { waitUntil: 'networkidle' });
  if (!(await page.locator('#panel-play').isVisible())) fail(tag, 'bond tabs', '#analysis hash did not open the play panel');
  await page.getByRole('tab', { name: /数据/ }).click();
  if (!(await page.locator('#panel-data').isVisible())) fail(tag, 'bond tabs', 'clicking 数据 did not show the data panel');
  await page.goto(BASE + '/regulation-s1/strategies/band_dance/#data', { waitUntil: 'networkidle' });
  if (!(await page.locator('#panel-data').isVisible())) fail(tag, 'strategy tabs', '#data hash did not open the data panel');
  // navigation: four primary destinations + a search box; the second row only lists the current section's pages,
  // and every page belongs to exactly one section
  await page.goto(BASE + '/regulation-s1/bonds/', { waitUntil: 'networkidle' });
  if (tag === 'mobile') {
    if (await page.locator('header nav').isVisible()) fail(tag, 'nav', 'section nav open by default on phones');
    await page.getByRole('button', { name: '展开导航' }).click();
    if (!(await page.locator('header nav').isVisible())) fail(tag, 'nav', 'menu button did not open the nav');
    if ((await page.locator('header nav a:visible').count()) > 14) fail(tag, 'nav', 'too many links in the phone menu');
    await page.getByRole('button', { name: '收起导航' }).click();
  } else {
    if ((await page.locator('#nav-primary a').count()) !== 4) fail(tag, 'nav', 'expected 4 primary links');
    const sec = await page.locator('header nav a:visible').allInnerTexts();
    if (sec.length > 10 || !['盟约', '机变', '模式'].every((x) => sec.includes(x)) || sec.includes('道中运营')) fail(tag, 'nav', 'second row should list only 图鉴 pages, got ' + sec.join('/'));
    if (!(await page.locator('#nav-primary a[aria-current="true"]').innerText()).includes('图鉴')) fail(tag, 'nav', 'wrong primary section highlighted');
    for (const [u, want, tab] of [['/regulation-s1/guides/ban/', '开局', '挑指令'], ['/regulation-s1/guides/run/', '攻略', '道中运营'], ['/regulation-s1/guides/combos/', '工具', '组合评分'], ['/regulation-s1/graph/', '工具', '关系图']]) {
      await page.goto(BASE + u, { waitUntil: 'networkidle' });
      const got = await page.locator('#nav-primary a[aria-current="true"]').innerText();
      const cur = await page.locator('header nav a[aria-current="page"]').allInnerTexts();
      if (!got.includes(want) || !cur.includes(tab)) fail(tag, 'nav', u + ' should sit under ' + want + ' / ' + tab + ', got ' + got + ' / ' + cur.join(','));
    }
    await page.locator('#nav-search input').fill('火陈');
    await page.locator('#nav-search input').press('Enter');
    await page.waitForURL(/\/search\/\?q=/, { timeout: 10000 }).catch(() => {});
    if (new URL(page.url()).searchParams.get('q') !== '火陈') fail(tag, 'nav', 'header search did not open /search/?q=火陈, at ' + page.url());
  }
  if ((await page.locator('#footer-links a').count()) < 3) fail(tag, 'nav', 'footer reference links missing');
  // theme (v3): follows the system until chosen; the toggle switches to the other theme, the choice survives a
  // reload, and a second click switches back
  {
    const themeOf = () => page.evaluate(() => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    const bgOf = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const first = await themeOf();
    const other = first === 'dark' ? 'light' : 'dark';
    const firstBg = await bgOf();
    await page.locator('#theme-toggle:visible').click();
    await page.waitForTimeout(400); // the colour change is a 0.2s transition
    if ((await themeOf()) !== other || (await bgOf()) === firstBg) fail(tag, 'theme', 'toggle did not switch to the ' + other + ' theme');
    await page.reload({ waitUntil: 'networkidle' });
    if ((await themeOf()) !== other) fail(tag, 'theme', other + ' theme not restored after reload');
    const ovL = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ovL > 0) fail(tag, 'theme', 'overflow in ' + other + ' theme ' + ovL + 'px');
    await page.locator('#theme-toggle:visible').click();
    if ((await themeOf()) !== first) fail(tag, 'theme', 'toggle did not switch back to ' + first);
    // switching back to the system's theme clears the stored choice, so the site follows the system again
    const back = await page.evaluate(() => ({ stored: localStorage.getItem('pl-theme'), attr: document.documentElement.dataset.theme ?? null }));
    if (back.stored !== null || back.attr !== null) fail(tag, 'theme', 'switching back did not return to following the system (' + JSON.stringify(back) + ')');
    // bond markers use the real icon, not the first character
    await page.goto(BASE + '/regulation-s1/guides/core-stacks/', { waitUntil: 'networkidle' });
    const nChips = await page.locator('main .bchip').count();
    const nIcons = await page.locator('main .bchip > i.ic').count();
    if (nChips < 20 || nIcons !== nChips) fail(tag, 'bond-icons', `bond chips without an icon: ${nChips - nIcons} of ${nChips}`);
    const masked = await page.locator('main .bchip > i.ic').first().evaluate((el) => getComputedStyle(el, '::before').maskImage || getComputedStyle(el, '::before').webkitMaskImage);
    if (!/\/img\/bond\//.test(masked)) fail(tag, 'bond-icons', 'icon mask not applied: ' + masked);
  }
  // 开局 flow on the season home: 简报 → 大盟约 → 流派, state mirrored into the URL
  await page.goto(BASE + '/regulation-s1/', { waitUntil: 'networkidle' });
  try {
    const sf = page.locator('#start-flow');
    if ((await sf.locator('button[data-core]').count()) !== 10) fail(tag, 'start', '10 core bond cards expected');
    for (const n of ['不屈', '突袭']) await sf.locator('button[data-ban]', { hasText: new RegExp('^' + n + '$') }).click();
    if ((await page.locator('#sf-ban-count').innerText()) !== '2') fail(tag, 'start', 'ban count not 2');
    await sf.locator('button[data-core="bond.kazimierzShip"]').click();
    if ((await page.locator('#sf-archetypes > li').count()) < 1) fail(tag, 'start', 'no archetypes listed for 卡西米尔');
    // an archetype written before the latest update shows what it changed, exactly as the community list does
    // (the ban-data payload carries the same per-archetype notes, computed by lib/start.ts archetypeNotes)
    const notes = (await (await fetch(BASE + '/ban-data/regulation-s1/strategy-affinity.json')).json()).impact?.guides ?? {};
    for (const [id, has] of await page.locator('#sf-archetypes > li').evaluateAll((els) => els.map((e) => [e.getAttribute('data-archetype'), !!e.querySelector('[data-impact]')]))) {
      if (has !== !!notes[id]?.impact?.length) fail(tag, 'start', `impact line for ${id}: shown ${has}, notes say ${!!notes[id]?.impact?.length}`);
    }
    if (!(await page.locator('#sf-result').getByText('这局用不了', { exact: false }).first().isVisible())) fail(tag, 'start', 'banned-stack warning missing');
    const u = new URL(page.url());
    if (u.searchParams.get('core') !== 'kazimierzShip' || (u.searchParams.get('ban') ?? '').split(',').length !== 2) fail(tag, 'start', 'state not mirrored into the URL: ' + u.search);
    await page.reload({ waitUntil: 'networkidle' });
    if ((await page.locator('#sf-ban-count').innerText()) !== '2' || (await page.locator('#sf-archetypes > li').count()) < 1) fail(tag, 'start', 'state not restored from the URL');
    // banning the core bond itself disables its card
    await sf.locator('button[data-ban="bond.kazimierzShip"]').click();
    if (!(await sf.locator('button[data-core="bond.kazimierzShip"]').isDisabled())) fail(tag, 'start', 'banned core bond card should be disabled');
    // briefing: a mode narrows bonds, maps and leaders; a leader shows its HP in that mode; operators can be banned
    await page.goto(BASE + '/regulation-s1/', { waitUntil: 'networkidle' });
    await sf.locator('button[data-mode="mode.mode_multi_funny"]').click();
    const offCores = await sf.locator('button[data-core]:disabled').count();
    if (offCores < 1) fail(tag, 'start', '标准模拟 should leave some core bonds out');
    if ((await sf.locator('button[data-map]:disabled').count()) < 1) fail(tag, 'start', 'maps outside 标准模拟 should be disabled');
    await sf.locator('button[data-leader="boss.boss_1"]').click();
    const sum = await page.locator('#sf-summary').innerText().catch(() => '');
    if (!/\d{1,3}(,\d{3})+/.test(sum) || !sum.includes('标准模拟生命值')) fail(tag, 'start', 'leader HP for the mode missing from the summary');
    await page.locator('#sf-op-search').fill('鸿雪');
    await page.locator('#sf-op-search').press('Enter');
    if ((await page.locator('#sf-op-banned button').count()) !== 1) fail(tag, 'start', 'operator ban not added');
    const u2 = new URL(page.url());
    if (u2.searchParams.get('mode') !== 'mode_multi_funny' || u2.searchParams.get('boss') !== 'boss_1' || !u2.searchParams.get('op')) fail(tag, 'start', 'briefing not mirrored into the URL: ' + u2.search);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 0) fail(tag, 'start', 'overflow ' + ov + 'px');
  } catch (e) { fail(tag, 'start', 'flow failed: ' + e.message); }
  // archetype views read as tabs
  await page.goto(BASE + '/regulation-s1/guides/run/018/', { waitUntil: 'networkidle' });
  if ((await page.locator('[data-archetype-tabs] a[aria-current="page"]').innerText()).indexOf('道中速查') < 0) fail(tag, 'tabs', 'run tab not current');
  await page.locator('[data-archetype-tabs] a', { hasText: '完整攻略' }).click();
  await page.waitForURL(/\/guides\/community\/018\//);
  // home pickers (moved to guides hub)
  await page.goto(BASE + '/regulation-s1/guides/', { waitUntil: 'networkidle' });
  for (const id of ['#pick-strategy', '#pick-bond']) if ((await page.locator(id + ' option').count()) < 2) fail(tag, 'home', id + ' has no options');
  const v = await page.locator('#pick-strategy option').nth(1).getAttribute('value');
  await page.selectOption('#pick-strategy', v);
  await Promise.all([page.waitForURL(/\/strategies\//), page.locator('#pick-strategy').locator('xpath=ancestor::form').getByRole('button').click()]);
  // data-status <details> (moved to wiki hub): expanding must not cause horizontal overflow.
  // IA-5: also assert the <details> actually opened (remove the weak assertion that passed even
  // when the click did nothing).
  await page.goto(BASE + '/regulation-s1/wiki/', { waitUntil: 'networkidle' });
  const details = page.locator('main details').first();
  await details.locator('summary').first().click();
  if (!(await details.evaluate((el) => el.hasAttribute('open')))) fail(tag, 'home', 'details did not open after clicking summary');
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
  // no text standing in for icons: every row shows the profession icon and its bonds as icon chips
  {
    const rows = await page.locator('main li a[href*="/operators/"]').count();
    const profIcons = await page.locator('main li a[href*="/operators/"] .pic').count();
    const bondText = await page.locator('main li a[href*="/operators/"] .bchip:not(:has(i.ic))').count();
    if (rows < 100 || profIcons < rows - 2) fail(tag, 'operators', `profession icons ${profIcons} of ${rows} rows`);
    if (bondText > 0) fail(tag, 'operators', bondText + ' bond chips without an icon');
  }
  await page.goto(BASE + '/regulation-s1/bonds/', { waitUntil: 'networkidle' });
  if ((await page.locator('main .bblock.ic').count()) < 26) fail(tag, 'bonds', 'bond list cards should show the bond icon, not the first character');
  // combos (client JSON): opens on the best grade; picking a bond lists its partners
  await page.goto(BASE + '/regulation-s1/guides/combos/', { waitUntil: 'networkidle' });
  if ((await page.locator('main li[id]').count()) < 1) fail(tag, 'combos', 'pair list did not render');
  await page.locator('#combos-pick button').last().click();
  if ((await page.locator('#combos-partners li[id]').count()) < 10) fail(tag, 'combos', 'picking a bond did not list its partners');
  if (!new URL(page.url()).searchParams.get('bond')) fail(tag, 'combos', 'picked bond not mirrored into the URL');
  // after a balance update: the pairs whose grade changed are marked and can be listed alone (?moved=1)
  {
    const pj = await (await fetch(BASE + '/derived-data/regulation-s1/pairs.json')).json();
    const nMoved = pj.pairs.filter((p) => p.pg).length;
    if (pj.update && nMoved) {
      await page.goto(BASE + '/regulation-s1/guides/combos/?moved=1', { waitUntil: 'networkidle' });
      const rows = await page.locator('main li[id]').evaluateAll((els) => els.map((e) => !!e.querySelector('[data-prev-grade]')));
      if (!rows.length || rows.some((x) => !x)) fail(tag, 'combos', 'moved filter lists pairs without their old grade');
      if (!(await page.locator('#combos-moved').innerText()).includes('评级变了 ' + nMoved)) fail(tag, 'combos', 'moved count is not ' + nMoved);
    }
    // 叠层排行: a changed number shows the old one struck through, or 新
    await page.goto(BASE + '/regulation-s1/guides/stacking/', { waitUntil: 'networkidle' });
    const prevs = await page.locator('[data-prev]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-prev'), !!e.querySelector('s'), (e.textContent || '').includes('新')]));
    if (pj.update && !prevs.length) fail(tag, 'stacking', 'no old stacking numbers shown after an update');
    for (const [v, struck, isNew] of prevs) if (v === 'new' ? !isNew : !struck) fail(tag, 'stacking', 'old number not shown for ' + v);
    // 关系图: a shared link to something the update removed says so and points to the old graph
    const chP = path.join('data', 'derived', 'regulation-s1', 'changes.json');
    const ch = fs.existsSync(chP) ? JSON.parse(fs.readFileSync(chP, 'utf8')) : null;
    const goneOp = ch?.new === 'regulation-s1' ? ch.kinds.operators?.removed?.[0] : null;
    if (goneOp) {
      await page.goto(BASE + '/regulation-s1/graph/?focus=' + goneOp.id, { waitUntil: 'networkidle' });
      const note = page.locator('#graph-gone');
      if (!(await note.isVisible().catch(() => false)) || !(await note.innerText()).includes(goneOp.name)) fail(tag, 'graph', 'no note for removed ' + goneOp.id);
      else if ((await note.locator('a').getAttribute('href')) !== '/' + ch.old + '/graph/?focus=' + goneOp.id) fail(tag, 'graph', 'removed focus does not link to the old graph');
    }
  }
  // other pages after an update: the sources list and an entity's 来源 show the PRTS revision the build read, the
  // strategy opinions say which strategies the update changed, search still finds operators that left
  {
    const chP = path.join('data', 'derived', 'regulation-s1', 'changes.json');
    const ch = fs.existsSync(chP) ? JSON.parse(fs.readFileSync(chP, 'utf8')) : null;
    const ppP = path.join('raw', 'prts_pages.json');
    const pp = fs.existsSync(ppP) ? JSON.parse(fs.readFileSync(ppP, 'utf8')) : null;
    if (pp) {
      await page.goto(BASE + '/sources/', { waitUntil: 'networkidle' });
      const listed = await page.locator('[data-prts-pages] li').allInnerTexts();
      for (const name of ['盟约报告', '策略报告', '敌方资料', '干员数据库', '机变阶段', '装备数据库', '战地广播']) {
        if (!listed.some((t) => t.startsWith(name + ' rev ' + pp[name].revid))) fail(tag, 'sources', 'PRTS page ' + name + ' not listed at rev ' + pp[name].revid);
      }
      const bond = JSON.parse(fs.readFileSync(path.join('data', 'seasons', 'regulation-s1', 'bonds.json'), 'utf8')).find((b) => b.sources.some((x) => x.sourceId === 'src-prts-record'));
      if (bond) {
        await page.goto(BASE + '/regulation-s1/bonds/' + bond.id.slice(5) + '/', { waitUntil: 'networkidle' });
        const tips = await page.locator('li[title]').evaluateAll((els) => els.map((e) => e.getAttribute('title')));
        if (!tips.some((t) => t.includes('盟约报告 rev ' + pp['盟约报告'].revid))) fail(tag, 'sources', bond.id + ' does not cite 盟约报告 at rev ' + pp['盟约报告'].revid);
      }
    }
    if (ch?.new === 'regulation-s1') {
      const changed = new Set((ch.kinds.strategies?.changed ?? []).map((x) => x.id));
      await page.goto(BASE + '/regulation-s1/guides/community/opinions/', { waitUntil: 'networkidle' });
      const marked = await page.locator('[data-impact] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
      for (const h of marked) if (!changed.has('strat.' + decodeURIComponent(h.split('/')[3]))) fail(tag, 'opinions', 'marks a strategy the update did not change: ' + h);
      const opined = new Set(JSON.parse(fs.readFileSync(path.join('data', 'curated', 'regulation-s1', 'community.json'), 'utf8')).strategyOpinions.map((o) => o.strategy.id));
      if ([...changed].some((id) => opined.has(id)) && !marked.length) fail(tag, 'opinions', 'no changed strategy marked');
      const goneOp = ch.kinds.operators?.removed?.[0];
      if (goneOp) {
        await page.goto(BASE + '/search/?q=' + encodeURIComponent(goneOp.name), { waitUntil: 'networkidle' });
        const hit = page.locator('a', { has: page.locator('[data-gone]') }).first();
        if (!(await hit.count())) fail(tag, 'search', 'no result for ' + goneOp.name + ', who left in the update');
        else if ((await hit.getAttribute('href')) !== '/' + ch.old + '/operators/' + goneOp.id.slice(3) + '/') fail(tag, 'search', goneOp.name + ' does not link to the version before');
      }
    }
  }
  // guides hub: a directory, not a second copy of the ranking pages
  await page.goto(BASE + '/regulation-s1/guides/', { waitUntil: 'networkidle' });
  if ((await page.locator('#guide-research-entries a').count()) < 5) fail(tag, 'guides', 'directory entries missing');
  if ((await page.locator('main table').count()) > 0) fail(tag, 'guides', 'hub repeats ranking tables');
  // 多盟约流派: filterable cards, each opening its own page
  await page.goto(BASE + '/regulation-s1/guides/multi/', { waitUntil: 'networkidle' });
  const mAll = await page.locator('[data-multi-card]').count();
  if (mAll < 10 || mAll > 12) fail(tag, 'multi', 'expected the first 12 cards, got ' + mAll);
  await page.locator('#multi-browser input[type="search"]').fill('精灵奥');
  const mHit = await page.locator('[data-multi-card]').count();
  if (mHit < 1 || mHit >= mAll) fail(tag, 'multi', 'search "精灵奥" did not narrow the list (' + mHit + ')');
  if (new URL(page.url()).searchParams.get('q') !== '精灵奥') fail(tag, 'multi', 'search not mirrored into the URL');
  await Promise.all([page.waitForURL(/\/guides\/multi\/[^/?]+\/$/), page.locator('[data-multi-card] a').first().click()]);
  for (const sel of ['#lineup', '#claims li']) if (!(await page.locator(sel).count())) fail(tag, 'multi', 'archetype page missing ' + sel);
  if ((await page.locator('header nav a[aria-current="page"]').textContent()) !== '多盟约流派') fail(tag, 'multi', 'archetype page not under 攻略/多盟约流派');
  // 社区流派: one list filtered by strategy
  await page.goto(BASE + '/regulation-s1/guides/community/', { waitUntil: 'networkidle' });
  const cAll = await page.locator('[data-community-row]').count();
  if (cAll < 10 || cAll > 12) fail(tag, 'community', 'expected the first 12 archetypes, got ' + cAll);
  const stratSel = page.locator('#community-browser select').first();
  await stratSel.selectOption(await stratSel.locator('option').nth(1).getAttribute('value'));
  if ((await page.locator('[data-community-row]').count()) < 1 || !new URL(page.url()).searchParams.get('strategy')) fail(tag, 'community', 'strategy filter did not apply');
  // 攻略动态: recent posts, then one page per day; home links into the day pages
  await page.goto(BASE + '/regulation-s1/guides/updates/', { waitUntil: 'networkidle' });
  const nDays = await page.locator('#updates-days a').count();
  const recentPosts = await page.locator('[data-update-post]').count();
  if (nDays < 2 || recentPosts < 1 || recentPosts > 60) fail(tag, 'updates', `digest: ${nDays} days, ${recentPosts} posts`);
  await Promise.all([page.waitForURL(/\/guides\/updates\/(\d{4}-\d{2}-\d{2}|undated)\/$/), page.locator('#updates-days a').last().click()]);
  if ((await page.locator('[data-update-post]').count()) < 1 || !(await page.locator('#updates-days a[aria-current="page"]').count())) fail(tag, 'updates', 'day page empty or not marked');
  // “只看” one kind of claim: fewer posts, and every visible claim of that kind
  await page.goto(BASE + '/regulation-s1/guides/updates/', { waitUntil: 'networkidle' });
  const allPosts = await page.locator('[data-update-post]:visible').count();
  await page.locator('#updates-filter button').nth(1).click();
  const kind = await page.locator('#updates-filter button[aria-pressed="true"]').innerText();
  const fPosts = await page.locator('[data-update-post]:visible').count();
  const otherClaims = await page.evaluate(() => { const t = document.querySelector('[data-type-filter]')?.getAttribute('data-type-filter'); return [...document.querySelectorAll('[data-claim-type]')].filter((el) => el.offsetParent !== null && el.getAttribute('data-claim-type') !== t).length; });
  if (fPosts < 1 || fPosts > allPosts || otherClaims > 0) fail(tag, 'updates', `filter "${kind}": ${fPosts}/${allPosts} posts, ${otherClaims} other claims visible`);
  // 模式: 规程等级 as one ladder, the levels folded into a couple of table rows
  await page.goto(BASE + '/regulation-s1/modes/', { waitUntil: 'networkidle' });
  if ((await page.locator('#level-ladder li').count()) !== 20) fail(tag, 'modes', 'ladder should have 20 levels');
  if ((await page.locator('#mode-table tbody tr').count()) > 10) fail(tag, 'modes', 'levels not grouped in the mode table');
  if ((await page.locator('#shop-table').count()) !== 1) fail(tag, 'modes', 'shop tables not merged into one');
  // footer: the GitHub repository and a report link carrying this page's address
  const report = await page.locator('#report-link').getAttribute('href');
  const gh = await page.locator('#footer-github').getAttribute('href');
  const choose = await page.locator('footer a', { hasText: '提 issue' }).getAttribute('href');
  if (gh !== 'https://github.com/luzi6033666/prts-wei' || choose !== 'https://github.com/luzi6033666/prts-wei/issues/new/choose') fail(tag, 'footer', 'GitHub links broken: ' + gh + ' / ' + choose);
  if (!report?.startsWith('https://github.com/luzi6033666/prts-wei/issues/new?template=data-error.yml') || !report.includes(encodeURIComponent('/regulation-s1/modes/'))) fail(tag, 'footer', 'GitHub / report links missing: ' + report);
  // archive version: banner, picker label, and a link to the same page in the current version
  await page.goto(BASE + '/regulation-s1-1108/bonds/sargonShip/', { waitUntil: 'networkidle' });
  if (!(await page.locator('#archive-banner').count())) fail(tag, 'archive', 'archive banner missing');
  if (!(await page.locator('head meta[name="robots"]').getAttribute('content'))?.includes('noindex')) fail(tag, 'archive', 'archive page should be noindex');
  if ((await page.locator('#version-link').getAttribute('href')) !== '/regulation-s1/bonds/sargonShip/') fail(tag, 'archive', 'version link should keep the page');
  if (!(await page.locator('select[aria-label="切换赛季"] option[value="regulation-s1-1108"]').first().textContent())?.includes('12.02 调整前')) fail(tag, 'archive', 'picker label missing');
  await page.goto(BASE + '/regulation-s1/bonds/sargonShip/', { waitUntil: 'networkidle' });
  if (await page.locator('#archive-banner').count()) fail(tag, 'archive', 'banner shown on the current version');
  if (await page.locator('head meta[name="robots"]').count()) fail(tag, 'archive', 'the current version must stay indexable');
  await page.goto(BASE + '/regulation-s1/', { waitUntil: 'networkidle' });
  const homePost = await page.locator('#home-updates a[href*="/guides/updates/"]').nth(1).getAttribute('href');
  if (!/\/guides\/updates\/(\d{4}-\d{2}-\d{2}|undated)\/#/.test(homePost ?? '')) fail(tag, 'updates', 'home post link should point into a day page: ' + homePost);
  // pinyin search
  await page.goto(BASE + '/search/?q=yinhui', { waitUntil: 'networkidle' });
  if (!(await page.getByText('凛御银灰').first().isVisible())) fail(tag, 'search', 'pinyin "yinhui" did not find 凛御银灰');
  // community archetype search (玩家经验) when community.json exists
  await page.goto(BASE + '/search/?q=' + encodeURIComponent('精灵奥'), { waitUntil: 'networkidle' });
  if (!(await page.getByText('二本森蚺精灵奥').first().isVisible().catch(() => false))) fail(tag, 'search', '"精灵奥" did not return a community archetype');
  // ban 位决策器 (client-fetched /ban-data/<season>/strategy-affinity.json)
  await page.goto(BASE + '/regulation-s1/guides/ban/', { waitUntil: 'networkidle' });
  try {
    await page.waitForSelector('#ban-planner input[data-bond-id]', { timeout: 15000 });
    const nBoxes = await page.locator('#ban-planner input[data-bond-id]').count();
    if (nBoxes < 10) fail(tag, 'ban', 'bond checkboxes not rendered (' + nBoxes + ')');
    // 数据准确性声明全文（含「不模拟 ban 规则」）必须在页面上
    if (!(await page.getByText('不模拟 ban 规则', { exact: false }).first().isVisible())) fail(tag, 'ban', 'disclaimer missing');
    // 排序容器存在；默认全选时应有带分数的指令
    if (!(await page.locator('#ban-ranking').isVisible())) fail(tag, 'ban', '#ban-ranking missing');
    const scoredBefore = await page.locator('#ban-ranking ol > li').count();
    if (scoredBefore < 1) fail(tag, 'ban', 'no scored strategies with full bond set');
    // 交互：清空 → 分数策略归零、通用区出现；全选 → 恢复
    await page.locator('#ban-none').click();
    const checkedNone = await page.locator('#ban-planner input[data-bond-id]:checked').count();
    if (checkedNone !== 0) fail(tag, 'ban', '#ban-none did not clear selection');
    await page.locator('#ban-all').click();
    const checkedAll = await page.locator('#ban-planner input[data-bond-id]:checked').count();
    if (checkedAll !== nBoxes) fail(tag, 'ban', '#ban-all did not restore full selection');
    // 模式预设改变勾选集：选中一个有别于「全部 26」的 mode，校验 checked 恰等于该 mode 的
    // activeBondIds（B 级固定池）。这是核心交互语义，不能只断言「选项存在」而放过「onMode 回归」。
    // 先取出各 option 的 value，再选一个 pool < nBoxes 的；断言勾选数与该池长度一致、且被勾选的
    // 恰是该池的 id 集，然后点「全选」复位，避免把状态留给后续断言。
    const modeVals = await page.locator('#ban-mode option').evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
    if (modeVals.length < 2) fail(tag, 'ban', 'mode presets missing');
    const planJson = await (await fetch(BASE + '/ban-data/regulation-s1/strategy-affinity.json')).json();
    const restricted = (planJson.modes || []).find((m) => Array.isArray(m.activeBondIds) && m.activeBondIds.length < nBoxes && modeVals.includes(m.id));
    if (!restricted) {
      fail(tag, 'ban', 'no restricted mode preset to exercise');
    } else {
      await page.selectOption('#ban-mode', restricted.id);
      const checkedIds = await page.locator('#ban-planner input[data-bond-id]:checked').evaluateAll((els) => els.map((e) => e.getAttribute('data-bond-id')).sort());
      const expected = [...restricted.activeBondIds].sort();
      if (checkedIds.length !== expected.length || checkedIds.some((v, i) => v !== expected[i])) {
        fail(tag, 'ban', `mode preset ${restricted.id} did not set checked=activeBondIds (got ${checkedIds.length}, expected ${expected.length})`);
      }
      await page.locator('#ban-all').click();
      if ((await page.locator('#ban-planner input[data-bond-id]:checked').count()) !== nBoxes) fail(tag, 'ban', '#ban-all did not reset after mode preset');
    }
    // 社区 ban 说法默认折叠、D 级声明在
    const cn = page.locator('#ban-community-notes');
    if (await cn.evaluate((el) => el.hasAttribute('open'))) fail(tag, 'ban', 'community notes should default collapsed');
    // each quoted archetype says whether the latest update changed what it relies on
    const banNotes = await cn.locator('[data-ban-note]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-ban-note'), !!e.querySelector('[data-impact]')]));
    if (banNotes.length !== (planJson.communityNotes || []).length) fail(tag, 'ban', 'community notes not all rendered');
    for (const [id, has] of banNotes) if (has !== !!planJson.impact?.guides?.[id]?.impact?.length) fail(tag, 'ban', `impact line for note ${id}: shown ${has}`);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 0) fail(tag, 'ban', 'overflow ' + ov + 'px');
  } catch (e) { fail(tag, 'ban', 'planner did not load: ' + e.message); }
  // calculator (web worker): run, results, share URL, timeline
  await page.goto(BASE + '/regulation-s1/calculator/?bonds=bond.sargonShip,bond.preciShip', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '计算阵容' }).click();
  try {
    await page.waitForSelector('text=回合推演', { timeout: 60000 });
    // measured before anything below scrolls the page
    const at = await settled('#calc-result', 0.5);
    if (at !== null) fail(tag, 'calculator', 'the result is off the screen after a run: ' + at.toFixed(2) + ' screens from the top');
    if (!page.url().includes('board=')) fail(tag, 'calculator', 'share URL not written');
    if (/(^|[^A-Za-z0-9])[A-D] · /.test(await page.locator('main').innerText())) fail(tag, 'calculator', 'grade letter shown in results');
    // number fields are clamped: board 99 → 10, emptied field keeps its value
    const boardIn = page.getByLabel('战场位');
    await boardIn.fill('99');
    if ((await boardIn.inputValue()) !== '10') fail(tag, 'calculator', 'board not clamped: ' + (await boardIn.inputValue()));
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 0) fail(tag, 'calculator', 'overflow ' + ov + 'px');
    if (!(await page.locator('#calc-run').evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom <= window.innerHeight + 1 || r.top < 0; }))) fail(tag, 'calculator', 'the run button does not stay on the screen');
  } catch { fail(tag, 'calculator', 'no result within 60s'); }
  // the briefing filled in on 开局 reaches the calculator: absent bonds and banned operators are in no lineup
  try {
    const cd = await page.evaluate(() => fetch('/calc-data/regulation-s1.json').then((r) => r.json()));
    await page.evaluate(() => localStorage.removeItem('protocol-lab.run.v1.regulation-s1')); // the 开局 checks above left a run
    await page.goto(BASE + '/regulation-s1/', { waitUntil: 'networkidle' });
    const ban = cd.operators.find((o) => !o.isSpecial && o.bondIds.includes('bond.egirShip'));
    await page.locator('button[data-ban]', { hasText: /^不屈$/ }).click();
    await page.locator('#sf-op-search').fill(ban.name);
    await page.locator(`#sf-op-hits button[data-op="${ban.id}"]`).click();
    await page.locator('button[data-core="bond.egirShip"]').click();
    const top = await settled('#sf-result', 0.6);
    if (top !== null) fail(tag, 'home', 'picking a core bond does not bring its answer into view: ' + top.toFixed(2));
    if (!(await page.locator('#sf-fresh li[data-fresh]').count())) fail(tag, 'home', 'no playstyles from after the update in step 3');
    await page.locator('#sf-to-calc').click();
    await page.waitForSelector('#calc-limit-count', { timeout: 15000 });
    await page.getByRole('button', { name: '计算阵容' }).click();
    await page.waitForSelector('text=回合推演', { timeout: 60000 });
    const u = new URL(page.url());
    const gone = cd.bonds.find((b) => b.name === '不屈').id.slice(5);
    if (u.searchParams.get('ban') !== gone || u.searchParams.get('op') !== ban.id.slice(3)) fail(tag, 'calculator', 'limits missing from the share link: ' + u.search);
    // whole name only: 归溟幽灵鲨 is another operator than 幽灵鲨
    if (new RegExp('(^|[^\\u4e00-\\u9fff])' + ban.name).test(await page.locator('#calc-result [data-lineup]').innerText())) fail(tag, 'calculator', 'a banned operator is in the lineup: ' + ban.name);
    // by the navigation, without a link: the same tab still knows the briefing; a share link ignores it
    await page.goto(BASE + '/regulation-s1/calculator/', { waitUntil: 'networkidle' });
    if (!(await page.locator('#calc-limit-count').count())) fail(tag, 'calculator', 'the briefing of this tab is not picked up');
    await page.goto(BASE + '/regulation-s1/calculator/?bonds=bond.sargonShip&board=8', { waitUntil: 'networkidle' });
    await page.waitForSelector('#calc-limits');
    if (await page.locator('#calc-limit-count').count()) fail(tag, 'calculator', 'a share link picked up this visitor’s briefing');
    // 清空简报 on 开局 also forgets it for the calculator
    await page.goto(BASE + '/regulation-s1/', { waitUntil: 'networkidle' });
    await page.locator('#sf-reset').click();
    await page.goto(BASE + '/regulation-s1/calculator/', { waitUntil: 'networkidle' });
    await page.waitForSelector('#calc-limits');
    if (await page.locator('#calc-limit-count').count()) fail(tag, 'calculator', 'the cleared briefing is still applied');
    // a guide's roster opens in the calculator and solves
    await page.goto(BASE + '/regulation-s1/guides/run/016/', { waitUntil: 'networkidle' });
    await page.locator('a[data-calc-link]').click();
    await page.waitForSelector('#calc-run');
    await page.getByRole('button', { name: '计算阵容' }).click();
    await page.waitForSelector('#calc-result [data-lineup]', { timeout: 60000 });
  } catch (e) { fail(tag, 'calculator', 'briefing / guide hand-over: ' + e.message.split('\n')[0]); }
  // 本局 bar: pinned on 开局, on every page, in step with the calculator, makes room for what sits at the bottom
  try {
    const R = '/regulation-s1/', go = (p) => page.goto(BASE + p, { waitUntil: 'networkidle' });
    const bar = page.locator('#run-bar'), bad = (m) => fail(tag, '本局', m);
    await page.evaluate(() => localStorage.removeItem('protocol-lab.run.v1.regulation-s1'));
    await go(R);
    if (await bar.count()) bad('shown before a run starts');
    await page.locator('button[data-ban]', { hasText: /^不屈$/ }).click();
    if (await bar.count()) bad('shown on 开局 before a core bond is picked');
    await page.locator('button[data-core="bond.egirShip"]').click();
    await bar.waitFor();
    const row = page.locator('#sf-archetypes > li').first();
    const name = (await row.locator('a').first().innerText()).trim();
    await row.locator('button[data-pin]').click();
    if ((await row.locator('button[data-pin]').getAttribute('aria-pressed')) !== 'true') bad('pin button does not show its state');
    await go(R + 'operators/');
    if (!(await page.locator('#run-what').innerText()).includes(name)) bad('the pinned playstyle is not on another page');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(200);
    const box = await page.evaluate(() => ({ foot: document.querySelector('footer').getBoundingClientRect().bottom, bar: document.querySelector('#run-bar').getBoundingClientRect().top, h: document.querySelector('#run-bar').getBoundingClientRect().height, v: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--run-h')) }));
    if (box.foot > box.bar + 1) bad('covers the end of the page: ' + JSON.stringify(box));
    if (Math.abs(box.h - box.v) > 1) bad('--run-h is not the height of the bar: ' + JSON.stringify(box));
    await page.locator('#run-toggle').click();
    const panel = await page.locator('#run-panel').innerText();
    if (!panel.includes(name) || !panel.includes('不屈')) bad('panel lacks the playstyle or the briefing');
    const over = await page.evaluate(() => [document.documentElement.scrollWidth - window.innerWidth, document.querySelector('#run-panel').getBoundingClientRect().top]);
    if (over[0] > 0 || over[1] < 57) bad('panel does not fit the screen: ' + over);
    await page.keyboard.press('Escape');
    if (await page.locator('#run-panel').count()) bad('Escape does not close the panel');
    await page.locator('#run-toggle').click(); await page.locator('#run-unpin').click();
    if ((await page.locator('#run-what').innerText()).includes(name) || !(await bar.count())) bad('unpinning should leave the briefing');
    // a guide that needs the absent bond says so
    await go(R + 'guides/run/014/');
    if (!(await page.locator('#run-fit').innerText()).includes('不屈（这局缺席）')) bad('guide does not name the absent bond');
    await page.locator('button[data-pin]').click();
    if (!/处用不了/.test(await page.locator('#run-toggle').innerText())) bad('the bar does not flag the clash');
    // the calculator reads the run, writes its edits back, and keeps its button above the bar
    await go(R + 'calculator/?bonds=bond.egirShip');
    await page.waitForSelector('#calc-limit-count');
    const gap = await page.evaluate(() => document.querySelector('#run-bar').getBoundingClientRect().top - document.querySelector('#calc-run').getBoundingClientRect().bottom);
    if (gap < -1) bad('covers the run button of the calculator: ' + gap);
    if (await page.locator('#run-calc').count()) bad('links to the calculator from the calculator');
    await page.locator('#calc-limits summary').click();
    await page.locator('#calc-limits button[data-limit-bond="bond.kazimierzShip"]').click();
    await page.goBack({ waitUntil: 'networkidle' });
    await go(R);
    if ((await page.locator('#sf-ban-count').innerText()) !== '2') bad('a limit set in the calculator is lost on 开局');
    // ending it, and taking that back
    await page.locator('#run-toggle').click(); await page.locator('#run-end').click();
    await page.waitForSelector('#run-ended');
    if (await page.locator('#sf-result ul').count()) bad('开局 keeps the ended run');
    await page.locator('#run-ended button').click();
    await bar.waitFor();
    if ((await page.locator('#sf-ban-count').innerText()) !== '2') bad('undo does not bring the briefing back');
    await page.locator('#run-toggle').click(); await page.locator('#run-end').click();
    await go(R + 'guides/');
    if (await bar.count()) bad('still there after the run ended');
  } catch (e) { fail(tag, '本局', e.message.split('\n')[0]); }
  // share link: a link's owned list must not replace the visitor's saved list, and every input must survive the round trip
  if (tag === 'desktop') {
    try {
      const key = 'protocol-lab.calc.v1.regulation-s1';
      const cd = await page.evaluate(() => fetch('/calc-data/regulation-s1.json').then((r) => r.json()));
      const mine = cd.operators.filter((o) => !o.isSpecial && o.bondIds.includes('bond.sargonShip')).map((o) => o.id.slice(3));
      const eq = cd.equipment[0].id;
      await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ owned: ['op.saved_marker'] })), key);
      await page.goto(BASE + `/regulation-s1/calculator/?bonds=bond.sargonShip&owned=${mine.join(',')}&equip=${eq}&goal=30&mani=1&ass=battleSeconds:90&mode=mode_single_funny`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#calc-shared-owned', { timeout: 15000 });
      const stored = await page.evaluate((k) => localStorage.getItem(k), key);
      if (!stored || !stored.includes('op.saved_marker')) fail(tag, 'calculator', 'shared owned list overwrote the saved one: ' + stored);
      await page.getByRole('button', { name: '计算阵容' }).click();
      await page.waitForSelector('text=回合推演', { timeout: 60000 });
      const u = new URL(page.url());
      for (const [k, v] of [['equip', eq], ['goal', '30'], ['mani', '1'], ['ass', 'battleSeconds:90'], ['mode', 'mode_single_funny'], ['owned', mine.join(',')]]) {
        if (u.searchParams.get(k) !== v) fail(tag, 'calculator', `share link ${k}=${u.searchParams.get(k)} (expected ${v})`);
      }
      if (!(await page.evaluate((k) => localStorage.getItem(k), key) || '').includes('op.saved_marker')) fail(tag, 'calculator', 'running a shared link overwrote the saved owned list');
      await page.getByRole('button', { name: /换回我的列表/ }).click();
      if (await page.locator('#calc-shared-owned').count()) fail(tag, 'calculator', 'shared-owned notice still shown after switching back');
    } catch (e) { fail(tag, 'calculator', 'share link check: ' + e.message); }
  }
  await page.close();
  await ctx.close();
}

// --- G1 breakpoint sweep: --nav-h / lg: row stay in sync -----------------------------------
// CSS media-query rem is resolved against the browser's INITIAL font-size (16px), NOT
// html{font-size:106.25%} (17px), so sm/lg are fixed at 40rem=640px / 64rem=1024px. The Phase 9
// claim that the 17px root shifted them to 680/1088 was disproven: hardcoded 1024/639px were
// already aligned. The 64rem/39.99rem change is a robustness unification (both custom breakpoints
// and Tailwind's lg:/sm: now share the same rem unit, so non-default browser font sizes keep them
// in sync). We assert the INVARIANT, not a fixed boundary: because --nav-h and the lg: nav row are
// driven by the SAME media query, --nav-h===84px must hold EXACTLY when the second nav row is
// visible and 50px otherwise. This catches any future regression where one breakpoint is changed
// without the other. Bands cover 640/680/768/1024/1080/1088 plus scroll-padding-top alignment.
const BAND_PAGES = [
  '/regulation-s1/guides/ban/',
  '/regulation-s1/wiki/',
  '/regulation-s1/guides/core-stacks/', // has .tbl-stack + sm:min-w-[640px] (the 640-679 band)
];
async function breakpoint(w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  for (const p of BAND_PAGES) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(BASE + p, { waitUntil: 'networkidle' });
    const m = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const navH = parseFloat(root.getPropertyValue('--nav-h'));
      const spt = parseFloat(root.getPropertyValue('scroll-padding-top'));
      const nav = document.querySelector('header nav');
      const navDisplay = nav ? getComputedStyle(nav).display : 'none';
      const headerH = document.querySelector('body > header')?.getBoundingClientRect().height ?? 0;
      return {
        navH, spt, navDisplay, headerH,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    const lgActive = m.navDisplay !== 'none';
    // v3: --nav-h must equal the real sticky header height (with or without the lg second row)
    const navHMatches = Math.abs(m.navH - m.headerH) <= 1;
    if (!navHMatches) fail('band' + w, p, `--nav-h=${m.navH}px but the header is ${m.headerH}px (lg row display=${m.navDisplay}); breakpoint misalignment`);
    if (m.overflow > 0) fail('band' + w, p, 'horizontal overflow ' + m.overflow + 'px');
    if (Math.abs(m.spt - (m.navH + 12)) > 1) fail('band' + w, p, `scroll-padding-top=${m.spt} not aligned with --nav-h=${m.navH}`);
    if (errs.length) fail('band' + w, p, 'console errors: ' + errs.slice(0, 2).join(' | '));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'band' + w + p.replace(/[^a-z0-9]+/gi, '_') + '.png') }); }
    results.push({ tag: 'band' + w, p, status: 200, overflow: m.overflow, height: 0, errors: errs.length });
    await page.close();
  }
  await ctx.close();
}
// 手动配队, name matching, filters kept in the URL, lists ordered by this run, and motion that never hides content
async function phase32(w, h, tag) {
  const R = BASE + '/regulation-s1/';
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(R + 'builder/', { waitUntil: 'networkidle' });
  const pool = page.locator('#builder-pool button');
  await page.getByPlaceholder('干员名、外号、拼音或盟约').fill('阿戈尔');
  for (let i = 0; i < 3; i++) await pool.nth(i).click();
  if ((await page.locator('#builder-board [data-unit]').count()) !== 3) fail(tag, 'builder', 'three clicks did not put three operators on the board');
  if (!(await page.locator('#builder-bonds [data-bond="bond.egirShip"][data-active]').count())) fail(tag, 'builder', 'three 阿戈尔 members do not activate 阿戈尔');
  const tip = page.locator('#builder-tips [data-tip]').first();
  if (!(await tip.count())) fail(tag, 'builder', 'no suggestion'); else { await tip.click(); if ((await page.locator('#builder-board [data-unit]').count()) !== 4) fail(tag, 'builder', 'suggestion not added'); }
  await page.locator('#builder-undo').click();
  const link = page.url();
  if ((new URL(link).searchParams.get('on') ?? '').split(',').length !== 3) fail(tag, 'builder', 'link does not hold the board: ' + link);
  await page.locator('#builder-copy').click();
  if ((await page.evaluate(() => navigator.clipboard.readText())) !== link.replace(/%2C/g, ',')) fail(tag, 'builder', 'copied link differs from the address');
  await page.getByLabel('阵容名字').fill('测试');
  await page.locator('#builder-save').click();
  await page.locator('#builder-clear').click();
  if (new URL(page.url()).search) fail(tag, 'builder', 'cleared board still in the link');
  await page.locator('#builder-saved button').first().click();
  if ((await page.locator('#builder-board [data-unit]').count()) !== 3) fail(tag, 'builder', 'saved lineup not restored');
  await page.goto(link, { waitUntil: 'networkidle' });
  if ((await page.locator('#builder-board [data-unit]').count()) !== 3) fail(tag, 'builder', 'shared link did not open the same board');
  await Promise.all([page.waitForURL(/calculator/), page.locator('#builder-to-calc').click()]);
  await page.getByRole('button', { name: '计算阵容' }).click();
  await page.locator('#calc-to-builder').waitFor({ timeout: 60000 });
  await page.locator('#calc-copy').click();
  await page.locator('#calc-copy', { hasText: '已复制' }).waitFor({ timeout: 1500 }).catch(() => fail(tag, 'calc', 'copying the link says nothing'));
  await Promise.all([page.waitForURL(/builder/), page.locator('#calc-to-builder').click()]);
  await page.locator('#builder-board [data-unit]').nth(7).waitFor({ timeout: 10000 }).catch(() => fail(tag, 'builder', 'calculator lineup did not arrive'));
  // names by initials, and the filter survives a reload
  await page.goto(R + 'operators/?q=sy', { waitUntil: 'networkidle' });
  if (!(await page.locator('main li:visible', { hasText: '霜叶' }).count())) fail(tag, 'operators', 'initials "sy" from the URL do not find 霜叶');
  await page.goto(R + 'maps/', { waitUntil: 'networkidle' });
  const maps = await page.locator('[data-map-modes]:visible').count();
  const sel = page.locator('#maps-filter select').last();
  await sel.selectOption(await sel.locator('option').nth(1).getAttribute('value'));
  const some = await page.locator('[data-map-modes]:visible').count();
  if (some < 1 || some >= maps) fail(tag, 'maps', `device filter: ${some} of ${maps}`);
  // this run's limits order the lists
  await page.goto(R + '?ban=egirShip', { waitUntil: 'networkidle' });
  for (const [u, card] of [['guides/multi/', '[data-multi-card]'], ['guides/community/', '[data-community-row]']]) {
    await page.goto(R + u, { waitUntil: 'networkidle' });
    if (!(await page.locator('#run-fit-bar').count())) { fail(tag, u, 'no 按本局排 line while a bond is absent'); continue; }
    if (await page.locator(card).first().locator('[data-fit]:not([data-fit="0"])').count()) fail(tag, u, 'first card needs an absent bond');
  }
  // nothing stays hidden: scroll to the end, every block is visible; with reduced motion nothing is ever hidden
  await page.goto(R + 'guides/bonds/egirShip/', { waitUntil: 'networkidle' });
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, document.body.scrollHeight); await new Promise((r) => setTimeout(r, 900)); });
  const left = await page.locator('.rv').count();
  if (left) fail(tag, 'motion', left + ' blocks still hidden after scrolling through the page');
  if (!(await page.locator('#to-top').count())) fail(tag, 'motion', 'no back-to-top button at the end of a long page');
  if (errs.length) fail(tag, 'phase32', 'page errors: ' + errs.slice(0, 2).join(' | '));
  await ctx.close();
  const calm = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const p2 = await calm.newPage();
  await p2.goto(R + 'guides/bonds/egirShip/', { waitUntil: 'networkidle' });
  if (await p2.locator('.rv').count()) fail(tag, 'motion', 'blocks hidden although reduced motion is on');
  // the notice can be closed and stays closed
  if (await p2.locator('#season-notice').isVisible()) {
    await p2.locator('#season-notice button').click();
    await p2.reload({ waitUntil: 'networkidle' });
    if (await p2.locator('#season-notice').isVisible()) fail(tag, 'notice', 'closed notice came back');
  }
  await calm.close();
}
/** 手动配队: equipment by hand, and a lineup read off a (made-up) screenshot */
async function gearAndShot(w, h, tag) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const refs = JSON.parse(fs.readFileSync(path.join(root, 'public', 'shot', 'regulation-s1.json'), 'utf8'));
  const data = await (await fetch(BASE + '/calc-data/regulation-s1.json')).json();
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(BASE + '/regulation-s1/builder/', { waitUntil: 'networkidle' });
  const units = page.locator('#builder-board [data-unit]');
  await page.locator('#builder-pool button').first().click();
  await units.first().locator('[data-gear] button').first().click();
  const iso = data.equipment.find((e) => e.isomorph), piece = data.equipment.find((e) => e.isomorphBondId === 'bond.victoriaShip');
  await page.getByPlaceholder('装备名、拼音或效果').fill(iso.name);
  await page.locator(`#builder-equip [data-equip="${iso.id}"]`).click();
  await page.getByPlaceholder('装备名、拼音或效果').fill('');
  await page.locator(`#builder-equip [data-equip="${piece.id}"]`).click();
  await page.locator('#builder-carried button[aria-pressed]').last().click();
  if (!(await page.locator('#builder-bonds [data-bond="bond.victoriaShip"]').count())) fail(tag, 'builder', '变形同构体 does not add the bond of the piece beside it');
  if (!(await page.locator('#builder-equip button').first().isDisabled())) fail(tag, 'builder', 'a third piece fits into two slots');
  await page.locator('#builder-gear-done').click();
  const link = page.url();
  if (!/[?&]eq=[^&]*\*/.test(decodeURIComponent(link))) fail(tag, 'builder', 'equipment not in the link: ' + link);
  if (!/conv=/.test((await page.locator('#builder-to-calc').getAttribute('href')) ?? '')) fail(tag, 'builder', 'the calculator link has no conversion');
  await page.goto(link, { waitUntil: 'networkidle' });
  if ((await units.first().locator('[data-gear] img').count()) !== 2) fail(tag, 'builder', 'shared link lost the equipment');

  const png = async (cards) => { const s = paintShot(refs, cards); return sharp(Buffer.from(s.data.buffer), { raw: { width: s.width, height: s.height, channels: 4 } }).png().toBuffer(); };
  const ids = data.operators.filter((o) => !o.isSpecial && refs.chars.includes(o.id.slice(3))).slice(0, 8).map((o) => o.id);
  const e = data.equipment.find((x) => x.upgradeNum > 0 && !/销毁|使用后/.test(x.effect.base));
  const pick = async (buffer) => page.locator('#builder-shot + input').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer });
  await pick(await png(ids.map((id, i) => ({ charId: id.slice(3), elite: i === 0, gear: i === 0 ? [{ id: e.id, adv: true }] : [] }))));
  await page.locator('#builder-shot-result').waitFor({ timeout: 20000 }).catch(() => fail(tag, 'builder', 'screenshot not read'));
  const got = await units.evaluateAll((l) => l.map((x) => x.getAttribute('data-unit')));
  if (got.join() !== ids.join()) fail(tag, 'builder', 'screenshot gave ' + got.join());
  if (!new RegExp('elite=' + ids[0].slice(3)).test(page.url()) || !/eq=[^&]*\*/.test(decodeURIComponent(page.url()))) fail(tag, 'builder', '精锐 or 进阶 not read off the screenshot: ' + page.url());
  // some other picture: says so and leaves the squad alone
  await pick(await png([]));
  await page.locator('#builder-msg', { hasText: '没在图里找到阵容' }).waitFor({ timeout: 20000 }).catch(() => fail(tag, 'builder', 'a picture without a lineup is not refused'));
  if ((await units.count()) !== 8) fail(tag, 'builder', 'a refused picture changed the squad');
  await page.locator('#builder-undo').click();
  if ((await units.count()) !== 1) fail(tag, 'builder', 'undo does not bring back the squad from before the screenshot');
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) fail(tag, 'builder', 'page wider than the screen');
  if (errs.length) fail(tag, 'gearAndShot', 'page errors: ' + errs.slice(0, 2).join(' | '));
  await ctx.close();
}
await Promise.all([
  loads(1440, 900, 'desktop'), interactions(1440, 900, 'desktop'),
  loads(390, 844, 'mobile'), interactions(390, 844, 'mobile'),
  phase32(1440, 900, 'desktop'), phase32(390, 844, 'mobile'),
  gearAndShot(1440, 900, 'desktop'), gearAndShot(390, 844, 'mobile'),
  (async () => { for (const w of [640, 680, 768, 1024, 1080, 1088]) await breakpoint(w); })(),
]);
await browser.close();

// unpacked field names must not show up in page text (DESIGN.md §5): static scan of the built pages
{
  const { spawnSync } = await import('node:child_process');
  const out = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'out');
  if (fs.existsSync(out)) {
    const r = spawnSync('python3', [path.resolve(out, '..', 'scripts', 'build', 'check_jargon.py'), out], { encoding: 'utf8' });
    if (r.status !== 0) fail('jargon', '/', (r.stdout || r.stderr).trim().split('\n').slice(0, 8).join(' | '));
  }
}

console.table(results);
if (failures.length) { console.error('FAILED (' + failures.length + ')\n' + failures.join('\n')); process.exit(1); }
console.log('smoke OK: ' + results.length + ' page loads');