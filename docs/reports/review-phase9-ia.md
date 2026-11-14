# 第 9 阶段独立复查：IA / UI 正确性与回归

- 复查人：general-purpose-2（独立复查，只读；唯一写入文件为本报告）
- 基线：`b16e9f3`（Phase 9），对照 `7ed0255`（Phase 7）
- 范围：导航、DetailTabs/深链、两个 hub、SeasonHome、URL/SEO/layout、e2e 断言
- 方法：逐文件读源码 + 与 `out/` 已构建产物交叉验证（直接 grep 构建后的 HTML）+ 必要时 `git show` 比对旧版。每条结论均有 `文件:行` 或构建产物为证。
- 铁律：数据准确性 > 一切；B/C wiki 与 D 攻略分离；未核实标未知；不虚报完成。

## 结论摘要

| 等级 | 数量 |
|---|---|
| 严重 | **0** |
| 一般 | **0** |
| 建议 | **5** |

**6 个核对项全部 PASS，未发现会误导玩家的数据错误、断链、或 D 级内容以默认视图混入 WIKI 区的违规。** 重点两项（深链、D 级隔离）均用构建后 HTML 实证，非仅凭源码推断：

- `#analysis` 深链全部仍能打开玩法页/定位到真实元素，无一断锚；
- WIKI 区默认视图全部为 B/C「数据」，`out/regulation-s1/bonds/sargonShip/index.html` 实证 `panel-data` 可见、`panel-play` 带 `hidden=""`。

最值得注意的一条（非缺陷、属偏差澄清）：e2e 的 `main details summary` 检查从首页改指向 `/wiki/` —— 这是**正确**的，因为被检查的 `data-status <details>` 确实迁到了 wiki hub；断言有效，不会静默假通过。详见 §6。

---

## 1. 导航 SiteNav.tsx —— PASS

- **18 → 3 组 + 4 全局**：`WIKI_LINKS`(5)/`GUIDE_LINKS`(2)/`TOOL_LINKS`(1) 共 8 个赛季链接（`SiteNav.tsx:8-10`）+ `GLOBAL_LINKS`(4)（`:11`）= 12。旧版 `SEASON_LINKS`(14)+全局(4)=18（`git show 7ed0255:.../SiteNav.tsx` 第 8-12 行）。`NAV_GROUPS` 渲染带 `role="group"` + 分组标签（`:16-20,:72-81`）。✓
- **`ALL_SEASON_KEYS` 用于 `switchTo`**：`:14` 由三组链接拼成，含 `'wiki'`、`'guides/community'`；`:33` `section && ALL_SEASON_KEYS.includes(section) ? section+'/' : ''`。✓
  - 赛季切换对全部「组内 section」有效，含新加的 `'wiki'` 与 `'guides/community'`。实证：切到历史赛季后目标路由存在 —— `out/alliance-1/wiki/index.html`、`out/alliance-2/wiki/index.html`、`out/{alliance-1,alliance-2}/guides/community/index.html` 均存在（不是 404）。
  - `section` 推导（`:29`）：`segs[1]`，`guides/community` 特例保留。逐一核对高亮：
    - WIKI：`/regulation-s1/wiki/`→`section='wiki'`→「图鉴」亮；`/bonds/[slug]`→`'bonds'`→「盟约」亮；operators/strategies/equipment 同理。✓
    - GUIDES：`/guides/`→`'guides'`→「攻略」亮；`/guides/community/*`（含 `[slug]`、`claims`、`opinions`）→`'guides/community'`→「社区流派」亮；`/guides/combos`、`/guides/stacking`、`/guides/bonds/[slug]`→`'guides'`→「攻略」亮。✓
    - TOOLS：`/calculator/`→`'calculator'`→「计算器」亮。✓
  - 全局链接 active：`:86` `path===to || path+'/'===to`，对 `/search/` `/sources/` `/data-status/` `/methodology/` 均成立。✓
- **死链 / 重复链 / 尾斜杠**：无重复 key；`:78` 所有赛季链接统一 `+ '/'` 带尾斜杠，`:11` 全局 4 条字面量均带尾斜杠。被折叠出顶级导航的 `diy/events/enemies/maps/modes/graph` 在 wiki hub 十宫格重新落地（`wiki/page.tsx:29-40`），「概览」由 logo→`/`（`src/app/page.tsx:5` 直接渲染 `SeasonHome`）承接。实证全部 10 个宫格目标在 3 个赛季均有 `index.html`（见 §3 表）。✓ 无死链。
- **移动端 菜单 + aria-expanded**：`:66-70` 按钮 `aria-expanded={open}`、文字随 `open` 在「菜单/收起」切换，`nav` 由 `open` 控制 `block/hidden`。✓ 完整保留。

**建议 1（a11y · 轻微）** `SiteNav.tsx:66` `aria-label="展开导航"` 为静态值：展开后可见文字变为「收起」，但读屏仍读「展开导航」，与动作相反。建议随 `open` 切换 label 或去掉 aria-label 直接用可见文字。

**建议 2（轻微回归）** `SiteNav.tsx:14,33` 的 `ALL_SEASON_KEYS` 只含 8 个组内 section，相比旧版 `SEASON_LINKS` 少了 `diy/events/enemies/maps/modes/graph`。从这些页面（如 `/regulation-s1/maps/m04/`）切换赛季时，`section` 不在白名单 → `sec=''` → 落到 `/<新赛季>/`（赛季首页），不再保持原 section。结果仍是有效页（不 404、无数据错），但比旧版多一跳、丢失「跨赛季保持当前区」的连续性。若希望完全等价，可把这 6 个键并入 `ALL_SEASON_KEYS`（不影响 URL 或数据）。

---

## 2. DetailTabs + 4 详情页 + `#analysis` 深链 —— PASS

- **默认 tab = 数据（B/C），数据在前**：`DetailTabs.tsx:12,15` `defaultTab='data'`；`:61-62` 先渲染「数据 · 图鉴」再渲染「玩法 · 攻略（D）」。build 实证 `out/regulation-s1/bonds/sargonShip/index.html`：`id="panel-data" ...`（无 hidden）、`id="panel-play" ... hidden=""`、`aria-selected="true"/"false"` 各一。✓
- **D 级围栏 + 攻略区 CTA**：`:65-68` 玩法面板顶部 `warn` 框明示「攻略内容（D 级：引擎根据 B 级数据推导，未经实测），非解包数据」并给 `<a href={'/' + season + '/guides/'}>到攻略区查看 →`。✓
- **hash 路由完整**：`:24` `#data`→data；`:25` `#play`/`#analysis`→play；`:26-30` 其它 hash 按元素落在哪个 panel 决定；`:35-37` 挂载即同步 + `hashchange` 监听；`:42` 点击 tab 用 `history.replaceState` 写 `#data`/`#play`。✓
- **ids 未变**：`tab-play`/`tab-data`（`:48`）、`panel-play`/`panel-data`（`:64,:72`）、`tabs`（`:59`）全部保留。✓
- **4 个详情页**：全部 `defaultTab="data"` + `playNote="攻略（D）· 引擎推导"` + `dataNote="解包 / PRTS · B/C"` + 玩法面板 `<Section id="analysis">`：
  - `bonds/[slug]/page.tsx:232-238`、`operators/[slug]/page.tsx:176-182`、`strategies/[slug]/page.tsx:112-118`、`equipment/[slug]/page.tsx:120-126`。
  - 全库 `grep defaultTab` 仅这 4 处 + 组件默认值，**无任何 `defaultTab="play"` 残留**。✓
- **`#analysis` 深链全库核对（重点项，PASS）**：全 `src/` 含字面量 `#analysis` 的链接共 **7 个文件**（`DetailTabs.tsx:10` 为注释，非链接）：
  | 文件 | 目标 | 解析结果 |
  |---|---|---|
  | `CombosBrowser.tsx:58` | `href.bond(...)+'#analysis'` → 盟约详情 | play tab ✓ |
  | `analysis/blocks.tsx:93` | `/guides/bonds/[slug]/#analysis` | 见下方说明 ✓ |
  | `guides/community/opinions/page.tsx:32` | `href.strat(...)+'#analysis'` → 策略详情 | play tab ✓ |
  | `guides/community/page.tsx:51` | `href.strat(...)+'#analysis'` → 策略详情 | play tab ✓ |
  | `guides/stacking/page.tsx:43` | `href.bond(...)+'#analysis'` → 盟约详情 | play tab ✓ |
  | `guides/page.tsx:43,131` | `href.strat(...)+'#analysis'` → 策略详情 | play tab ✓ |
  | `bonds/[slug]/page.tsx:110` | 页内 `href="#analysis"`（位于数据面板内） | play tab ✓ |
  - 锚点目标 `id="analysis"` 共 5 处（4 个详情页面板内 + `guides/bonds/[slug]/page.tsx:29`），由 `ui.tsx:21-23` `Section` 把 `id` 透传到 `<section id={id}>`，**真实 DOM 元素存在**。
  - `href.bond/op/strat/equip` 全部自带尾斜杠（`lib/format.ts:137-140`），故 `+ '#analysis'` 不会触发无斜杠 301/丢 hash；落到详情页面后 `DetailTabs` 的 `h==='analysis'→play` 生效，并 `getElementById('analysis')?.scrollIntoView()`（`:33`）。**无断锚、无假链。**
  - 澄清：`analysis/blocks.tsx:93` 指向的 `guides/bonds/[slug]` 是整页 D 级攻略（无 DetailTabs），其 `#analysis` 只是页内锚点（该页 `id="analysis"` 存在），并非「打开 tab」——属设计预期，不是断链。
  - 说明：报告给出的「~12 文件」是拆分前预期；拆分后 `SeasonHome` 的 `#analysis` 链接（旧 `7ed0255` `stratOpts` 里的 `+ '#analysis'`）已迁到 `guides/page.tsx:43`，`SeasonHome` 自身不再含 `#analysis`。**这是正确的内容迁移，不是丢失**；当前实际 7 个链接文件 + 5 个锚点目标 + 1 处注释，逐一均解析成功。

---

## 3. 两个 hub —— PASS

### wiki hub（`src/app/[season]/wiki/page.tsx`，服务端组件）
- `:11` `dynamicParams=false`；`:12` `generateStaticParams(){ return seasonParams(); }`（`lib/view.ts:23-24` = 全部赛季），`:13` metadata title。✓
- **10 类图鉴网格 + 真实计数 + B/C 徽章**：`:29-40` `areas` 共 10 项；`:50-66` 每卡 `<Tag tone="accent">B/C</Tag>`，6 项用 `d.*.length` 真实计数（盟约/干员/策略/装备/机变/模式）。✓
- **历史赛季不崩、只列数据链**：`:24` `loadDerived`（`lib/derived.ts:26-28` 无 `meta.json` 返回 null）；`:68-77` `if (!der)` 提前返回 `{head}{grid}` + 一句说明，**此分支完全不触碰 `der`**。build 实证：`out/alliance-1/wiki/index.html` 含「全部图鉴」「该赛季仅列出可核实」，**不含**「核心盟约」「数据状态与来源」；`out/regulation-s1/wiki/index.html` 含「核心盟约」「数据状态与来源」。✓ 无崩溃、无 D 级依赖。
- 10 个宫格目标在 3 个赛季均存在（逐一 `test -f out/<s>/<sec>/index.html`，全 OK）：

  | 赛季 | bonds | operators | diy | strategies | equipment | events | enemies | maps | modes | graph |
  |---|---|---|---|---|---|---|---|---|---|---|
  | regulation-s1 | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
  | alliance-1 | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |
  | alliance-2 | OK | OK | OK | OK | OK | OK | OK | OK | OK | OK |

### guides hub（`src/app/[season]/guides/page.tsx`）
- `:33` `if (!der)` → 历史赛季返回 `Missing reason="历史版本不提供攻略分析"`。build 实证 `out/alliance-1/guides/index.html` 含「历史版本不提供攻略分析」。✓
- **「快捷决策 · 怎么玩（D）」**：`:50-64` 三个 `QuickCard`，D 级明示在 `:48`（`D 级` 徽章）、`:50`（Section note）、`:63`（底部说明，并链到图鉴区）。✓
  - 澄清：其中只有 2 个是 `<Picker>`（`#pick-strategy` `:53`、`#pick-bond` `:56`；`DecisionPickers.tsx:16` 把 `id` 放在 `<select>`、`:11-24` 包在 `<form>` 内），第 3 个「我手上有这些干员」是到计算器的 `<Link>`（`:60`）。任务书里的「3 Pickers」实为 2 Picker + 1 计算器入口；功能齐全，非缺陷。
  - `stratOpts`（`:43`）值仍带 `#analysis`，Picker 迁移后深链不丢。✓
- **原 Sections 01-05 全保留**：`:75`(01 当前版本推荐体系)、`:99`(02 盟约组合排行)、`:115`(03 盟约叠层攻略)、`:124`(04 策略专属攻略)、`:137`(05 强度排行榜)。✓
- **旧 SeasonHome 内容迁移核对（逐项落地）**：
  - 3 个 picker → guides hub `QuickCard` 01/02/03（`guides/page.tsx:50-64`）。✓
  - B 级核心盟约网格 → wiki hub `:88-101`（`core` 网格 + `add` chips）。✓
  - data-status `<details>` → wiki hub `:103-142`（开放时间表 / 数据规模 / 服务器版本 / SourceList，旧版详情内容逐字保留）。✓
  - 旧版首页内联「校验 错误/警告/提示」计数（`7ed0255` `val.byLevel`）→ 现由专用 `src/app/data-status/page.tsx:50-53,58-73` 展示；「数据状态与缺口 →」链仍在 `SeasonHome.tsx:55`；开放时间现收进 wiki hub 折叠详情（`:109-126`，全部 `dateKeys`）。**数据未丢失，仅重排**。✓

**建议 3（一致性 · 轻微）** `wiki/page.tsx:29-40` 的 10 个卡片中 `diy/enemies/maps/graph` 显示「数据页」而非计数（`:60` `count==null` 分支），即真实计数为 6/10。`d.bosses`/`d.maps` 在 `sitemap.ts:25-26` 可用于计数。当前做法诚实（未编造），不属数据错误；若追求「10 项均带真实计数」可补齐，属体验优化。

---

## 4. SeasonHome + URL/SEO/layout —— PASS

- **两个大入口 + 诚实等级**：`SeasonHome.tsx:41-51`，01 WIKI「B/C 级 · 解包数据 / PRTS 原文 / 逐字段来源与可信度 · 可核实」+ 真实计数；02 GUIDES「D 级 · 引擎推导 + 社区经验，未经实测 · 决策导向」。`:54-56` 再次声明两区等级。build 实证 `out/regulation-s1/index.html` 同时含「B/C 级 · 解包」「D 级 · 引擎推导」。✓
- **`!hasGuides` 公告准确性**：`:26` `hasGuides = !!loadDerived(season)`；`:38` 公告「该赛季不提供攻略引擎分析（D 级）；图鉴为可核实的 B/C 级解包数据」。交叉验证三方一致：guides hub 历史赛季返回「历史版本不提供攻略分析」；wiki hub 历史赛季只列数据链；详情页面板虽可经 `#analysis` 打开，但 `AnalysisSlot`→`BondAnalysis`（`analysis/blocks.tsx:56-57`）对 `!der` 返回 `NoDerived`（`:26-28`「该赛季为历史版本，不提供攻略引擎分析」）—— build 实证 `out/alliance-1/guides/bonds/egirShip/index.html` 与 `out/alliance-1/bonds/egirShip/index.html` 均含该 `NoDerived` 文本。即历史赛季确无 D 级引擎分析，**公告准确**。✓
- **sitemap `wiki/`**：`sitemap.ts:9` `SECTIONS` 末位含 `'wiki/'`；build `out/sitemap.xml` 含 3 条 `.../{regulation-s1,alliance-2,alliance-1}/wiki/`。✓
- **canonical 自引用**：`guides/bonds/[slug]/page.tsx:18` `canonical: '/'+season+'/guides/bonds/'+encodeURIComponent(s)+'/'`；build `out/regulation-s1/guides/bonds/sargonShip/index.html` 实证 `<link rel="canonical" href="https://prts.luzi66.de/regulation-s1/guides/bonds/sargonShip/"/>` —— **指向自身，非 wiki URL**。✓
- **layout**：`layout.tsx:12` `icons:{icon:'/icon.svg'}`（build `out/index.html` 有 `<link rel="icon" href="/icon.svg"/>`）；`html/body`（`:20-21`）无 `antialiased`，`globals.css` 亦无（grep 为空）；footer `:25-33` 完整（含 PRTS / CC 许可 / 版权三段）。✓
- **WIKI 区无 D 级默认视图（重点项，PASS）**：
  - `wiki/page.tsx` grep `AnalysisSlot|CommunityCard|GradeTag|EngineNote|Picker|玩法|决策` → 仅命中注释与两处诚实说明（`:20,:68,:74`），**无任何 D 级组件、无 D 级默认内容**；卡片全部打 `B/C`。
  - `SeasonHome.tsx` 同上 grep → 仅命中 `!hasGuides` 公告与 02 卡的等级描述文字，**无 D 级组件**。
  - WIKI 组列表页（`bonds/operators/strategies/equipment` 列表）无 `AnalysisSlot|CommunityCard|GradeTag`；4 个详情页的 `AnalysisSlot` 仅作为 `play=` 属性出现在**非默认、带 D 级围栏**的玩法 tab。全库 `DetailTabs` 仅用于这 4 页且 `defaultTab="data"`。✓ 无「把 D 当 wiki 默认」违规。

**建议 4（轻微 UX）** `SeasonHome.tsx:47-51` 对历史赛季仍渲染 02 GUIDES 卡并链到 `/<season>/guides/`，而该页在历史赛季只显示「历史版本不提供攻略分析」（已 build 实证）。公告 `:38` 已预警，故诚实、不误导数据，但属一处导航死端。可在 `!hasGuides` 时隐藏/禁用该卡或改为指向 wiki hub。

---

## 5. e2e tests/e2e/smoke.mjs —— PASS（断言全部有效，无假通过）

- **PAGES 含 3 个 wiki 页**：`:48` `/regulation-s1/wiki/`、`/alliance-2/wiki/`、`/alliance-1/wiki/`；外围循环 `:57-74` 对 desktop/mobile 两种视口各跑一次，逐页校验 HTTP 200 / 无横向溢出 / 无 console 错误（即 3 页共 6 次加载）。✓
- **默认 tab 断言**：`:79` `!(#panel-data.isVisible()) || (#panel-play.isVisible()) → fail`，同时校验 data 可见且 play 隐藏。`isVisible()` 对不存在/隐藏返回 false 不抛错，断言有效、非假通过。✓
- **新增 `#analysis`→play 断言**：`:80-81` goto `.../#analysis` 后要求 `#panel-play` 可见；`:82-83` 点「数据」tab 回到 data；`:84-85` `#data` 断言。`getByRole('tab',{name:/数据/})` 在两 tab 中唯一命中「数据 · 图鉴」（另一 tab 名含「玩法 · 攻略（D）」不含「数据」），不会 strict-mode 冲突。✓
- **picker 检查指向 guides/**：`:87` goto `/regulation-s1/guides/`，`:88` 校验 `#pick-strategy`/`#pick-bond` 各 ≥2 option，`:89-91` 选中第 2 个 option、`selectOption`、点提交后 `waitForURL(/\/strategies\//)`。`Picker` 的 `<select id>` 在 `<form>` 内、提交按钮为 `type=submit` 且 `window.location.assign(v)`（`DecisionPickers.tsx:11-24`），`v` 为 `href.strat(...)+'#analysis'` 含 `/strategies/`，`xpath=ancestor::form` 能定位到 form。全部 locator 有效。✓
- **`main details summary` 指向 wiki/（agent 标记的偏差）**：`:93-94` goto `/regulation-s1/wiki/` 后点 `main details summary`。被检查的 `data-status <details>` 确已迁到 wiki hub（`wiki/page.tsx:105-106` 有 `<details><summary>`，且位于 `<main>` 内，全页仅此一个 `<details>`）。**偏差是正确的内容跟随，不是缺陷**；locator 能命中、不抛错；`:95-96` 展开后复测横向溢出。
  - 假通过排查：若 wiki 页被删掉该 `<details>`，`.first().click()` 会因自动等待超时而**抛错使套件失败**，不会静默假通过。结论：无断言对真实回归假通过。✓（下方建议 5 仅针对「弱断言」的加固，非当前缺陷）

**建议 5（弱断言加固 · 轻微）** `smoke.mjs:94-96` 只断言「展开后无横向溢出」，未断言 `<details>` 真的处于展开态；若点击因故未生效，该检查仍会通过。建议补一条 `await expect(locator('main details')).toHaveAttribute('open','')`（或 `isVisible` 校验详情内表格），避免弱断言。

---

## 核对说明（澄清，非缺陷）

1. `#analysis` 链接文件数：拆分后实际为 **7 个链接文件 + 5 个 `id="analysis"` 锚点目标页 + 1 处注释**，非任务书的「~12 文件」；差额来自 `SeasonHome` 的 picker 整体迁入 guides hub（其内容未丢，见 §2/§3）。逐一解析均成功。
2. guides hub「3 Pickers」= 2 个 `<Picker>` + 1 个计算器 `<Link>`（§3）。
3. wiki hub 真实计数为 6/10，其余 4 项显示「数据页」，诚实未编造（§3 建议 3）。
4. `analysis/blocks.tsx:93` 的 `#analysis` 是整页 D 级攻略的页内锚点，非「打开 tab」，符合设计（§2）。

---

## 复查发现 → 下一阶段工作清单

按「每阶段结束自查、缺陷进入下一阶段」的循环规则，本轮 IA/UI 复查未发现严重/一般缺陷，5 条建议按优先级列入：

1. **P1（低成本、建议本轮顺手清）** `SiteNav.tsx:66` 让 `aria-label` 随 `open` 在「展开导航/收起导航」间切换（建议 1）。
2. **P2** 决定是否把 `diy/events/enemies/maps/modes/graph` 并回 `ALL_SEASON_KEYS`，恢复「跨赛季保持当前区」的旧行为（建议 2）。需先确认这些页面在历史赛季都有 `index.html`（本轮已实证全 OK），恢复无 404 风险。
3. **P2** 历史赛季 `SeasonHome` 的 02 GUIDES 卡改为在 `!hasGuides` 时隐藏或指向 wiki hub，消除导航死端（建议 4）。注意与 `!hasGuides` 公告文案保持一致，勿虚标「有攻略」。
4. **P3** `smoke.mjs` 的 `main details summary` 断言补一条「details 已展开」校验，去掉弱断言（建议 5）。
5. **P3（可选）** wiki hub 为 `diy/enemies/maps/graph` 补真实计数（`d.bosses`/`d.maps` 等，参照 `sitemap.ts:25-26`），使 10 项计数齐全（建议 3）；若补，须逐项核实口径、不得猜测。

### 建议下一阶段（与 IA 无关，移交对应复查人）
- 本轮 314 条 override 与数据逐字引文的独立复查（属数据正确性，非本 IA 范围，见任务 #1）。
- ban 位决策器的数据缺口（`autoChessData` 是否含 B/C 级 ban 规则）仍是上线前硬门槛 —— 本轮未涉及，沿用 P14「下一阶段」清单，缺口未解决前不得把 D 级 ban 主张当 B/C 用。
- `GuideArticle` 折叠注记、17px 字号下长表格（`min-w` 固定值）的移动端截图普查（P14 已列）。
