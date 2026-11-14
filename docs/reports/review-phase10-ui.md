# 第 10 轮 / P15 独立复查报告（UI：ban 位决策器 + 第 9 轮收口）

- 复查员：general-purpose-2（独立复查员，READ-ONLY）
- 范围：仅读源码 / 数据 / 构建产物 / 截图；**未修改任何项目文件，未 build / deploy / commit**（本报告为唯一写入）。
- 方法：逐文件读源码 + 构建产物 `out/` + `data/` + 5 张截图（ViewImage 实开）+ 1 次 headless 浏览器实测（`/tmp` 内 `node -e`，不落盘到仓库）。
- 基线：**不采信 P15 阶段报告自述**，每条独立取证。
- 铁律核对：数据准确性 > 一切；B/C wiki 与 D 攻略分离；未核实标未知；不虚报完成。

---

## 一、结论摘要

**严重 0 / 一般 1 / 建议 3（共 4 项）**

四条「红线」逐条核验**均为「无」**（会误导玩家的分级错误、断链、D 级伪装成 B/C、臆造 URL）：
- 分级：B/C 证据链与 D 引擎推导在文案、角标、颜色、计算路径三层分离；D 级速览卡/社区 ban 说法**确实不参与排序**（`rankStrategies` 从不读 `scanByStrategy` / `communityNotes`）。
- 断链：策略名链接 `href.strat` 与 `strategies/[slug]` 的 `slug()` 同源；社区链接只到 `/{season}/guides/community/` 列表页；历史赛季 ban 页返回 200 的 Missing 页。三类链接均实存。
- D 级伪装：无。评分角标「引擎推导（D）」、速览卡「D 级」、社区注记「D 级…不参与排序」均诚实标注。
- 臆造 URL：无。速览卡/社区注记**刻意**用保证存在的列表页，而非按 `card.guideId`（archetypeId，与 community item id 不同 ID 空间）拼详情 URL——这正是避免臆造/断链的正确做法。

数据准确性（本项目最高优先级）本轮整体站得住：历史赛季不提供 derived 即返回 Missing「历史版本不提供 ban 位决策」，不空白、不错数据；fetch 失败诚实提示「未伪造或填充任何数据」；空字段速览卡回退「未知」（实测数据确有 1 张全空卡、5 张部分空卡触发该分支）。

**关键判定（详见 §四）**：`globals.css` 的 1024px→64rem / 639px→39.99rem 是**「稳健化」，不是「真修了回归」**。第 9 轮 G1「17px 使断点右移到 680/1088」的前提**不成立**——CSS 媒体查询的 rem 基于浏览器初始 16px，而非 `html{font-size:106.25%}` 的 17px。已用 headless 浏览器 + 构建产物 + band1024 截图三方实证。

| 级别 | 数量 | 编号 | 主题 |
|---|---|---|---|
| 严重 | 0 | — | — |
| 一般 | 1 | M1 | e2e 模式预设断言只验「存在」、不验「行为」，是弱断言 |
| 建议 | 3 | S1 / S2 / S3 | G1 文档与测试注释纠错 / sitemap 历史空页 / B·C 精度 |

---

## 二、逐条核验（11 项）

### 1. `src/app/[season]/guides/ban/page.tsx`（服务端组件）— 通过
- `page.tsx:5` 正确 `import BanPlanner from '@/components/BanPlanner'`；本页无 `'use client'`，`BanPlanner.tsx:1` 有 `'use client'`，服务端→客户端组件边界正确。
- `page.tsx:9` `generateStaticParams = seasonParams`（`view.ts:24` = 全部 3 赛季）。构建产物实测：`out/regulation-s1/guides/ban/index.html`、`out/alliance-2/...`、`out/alliance-1/...` **3 个均生成**。
- `page.tsx:13-20` 无 derived 时返回 `<Missing reason="历史版本不提供 ban 位决策" />`，不渲染 `<BanPlanner>`（故历史页不发起 `/ban-data/` fetch）。实测 `grep '历史版本不提供 ban 位决策' out/alliance-2/guides/ban/index.html` 命中；`data/derived/` 仅 `regulation-s1/` 有 `meta.json`，历史两季 `loadDerived` 返回 null（`derived.ts:24-25`）。
- `page.tsx:8` `dynamicParams = false`，与静态导出一致。

### 2. `src/components/BanPlanner.tsx`（'use client'）— 通过
DOM 契约逐条（行号即证据）：
- `#ban-planner` 根：`:178`。标题「模拟 ban 位 · 指令决策」：`:181`。
- disclaimer 全文：`:199-207` 顶部独立 frame + `tg w`「数据准确性声明」；`plan.disclaimer` 原文含「不模拟 ban 规则」（`banPlan.ts:189`，实测 JSON `disclaimer.includes('不模拟 ban 规则')===true`）；截图 desktop/mobile 均全文可见、醒目。
- 「排序依据：B/C 解包数据 · 评分为引擎推导（D，可解释）」：`:212`，前缀 `D` 角标 `:211`，带 `border-conf-d` 红框底色。
- `#ban-mode` 模式预设：`:221-229`；`onMode` `:171-175` 设 `setChecked(new Set(m.activeBondIds))`；option 文案与 helper `:227/:234` 均标注「模式池不是 ban 规则」。实测 26 个 mode 的 `activeBondIds` **全部落在 bonds 表内**（0 个越界），故「已勾选 N/M」不会 N>M。
- `#ban-all` / `#ban-none`：`:230-231`；`all()`/`none()` `:169-170` 并重置 mode。
- 核心/附加分组：`:235-238` → `BondGroup` `:105-134`；每个 `input[type=checkbox][data-bond-id]`：`:119-125`。默认全选：`:150`（`setChecked(new Set(j.bonds.map(b=>b.id)))`）；「已勾选 N/M」：`:232`（截图 `26 / 26`）。
- 语义「本局可用盟约」：`:216-218`（「勾选 = 本局可用盟约，不是『被 ban 的盟约』」）。
- `#ban-ranking` = `rankStrategies` 结果：`:158` `useMemo(plan ? rankStrategies(plan, new Set(checked)) : [])`，`:244`。
- 每条含名次/策略名链接/发起人/bandType/评分+引擎推导(D)角标：`StrategyCard` `:79-84`（`#rank` / `href.strat` / `发起：{initiator??'未知'}` / `BAND_TYPE_LABEL[bandType]??'未知'` / `评分 {r.score}` / `tg w 引擎推导（D）`）。截图 #1「博学多通 发起：佩佩 盟约关联 评分 3 引擎推导（D）」齐全、不重叠。
- matched 证据链：`EvidenceList` `:16-29`——`cb {e.grade}` 分级角标（`globals.css:96-97` 有 `.cb.B/.cb.C`）、`tg` kind 标签、`:24` `e.text` 原文逐字。当前数据 18 条证据 grades=`['B']`、kinds=`['component','declared']`（全 B），UI 按 `e.grade` 动态渲染，无 C 时不虚标 C。
- missing「本局不可用」：`:93`（「该指令想要但已排除」）。
- score=0 单列「通用」区不隐藏：`:263-283`；`scored = filter(score>0)` / `generic = filter(score===0)` `:159-160`。实测 61 策略中 18 有 B/C 证据、43 为通用，两区都渲染。
- `data-scan-card` 三小块：`ScanCardView` `:32-62`，标题「重点抓位 / 多少回合升什么本 / 靠谁核心叠层」`:42/:48/:54`，空数组→`Unknown()`（`:11-13`「未知」）`:44-45/:49-50/:55-56`。实测 `scanByStrategy` 共 37 张卡，**5 张含空字段、1 张三字段全空**（「百炼嘉维尔卡西米尔」`[0,0,0]`），该分支被真实数据触发，非占位。D 级标注：`:37` `tg w「D 级」` + `:39`「D 级 · 纯摘录自社区攻略，未经核实；缺失项标未知」。
- `#ban-community-notes` 默认折叠：`:288` `<details>` 无 `open`；摘要 `:290`「（D 级，仅供参考，不参与排序 · N 条）」含「不参与排序」。

**专项核验**：
- D 级内容**不参与排序**：`rankStrategies`（`banPlan.ts:204-215`）只读 `plan.strategies[].evidence`（B/C），按 `W={declared:3,component:2,replacement:2,text:1}` 加权；`scanByStrategy` / `communityNotes` 仅在客户端展示层读取，全文无引用。构造上隔离。
- 无 D 伪装 B/C：证据链标题`:88`「B/C 证据链」且逐行带 `B/C` 角标；评分独立打「引擎推导（D）」;速览卡/注记独立打「D 级」。截图 orange(D/warn) 与 blue(B/conf-b) 对比清晰。
- fetch 失败诚实：`:185-189`「ban 位数据加载失败：… 未伪造或填充任何数据」+ `:190-194` 加载中态；`:145` 对非 2xx 抛错，`:152` `.catch` 置 err。无兜底假数据。
- **无臆造 URL**：`communityUrl = '/' + season + '/guides/community/'`（`:156`），速览卡`:36`、社区注记`:296` 均链此列表页。对照 `communityHref`（`community.tsx:174`）= `/guides/community/{community.<id>}/`；若误用 `card.guideId`（= `archetypeId`，`banPlan.ts:145`）拼详情 URL 会因 ID 空间不同而 404。采用列表页是正确规避。列表页与 `strategies/[slug]`（`generateStaticParams` 覆盖全季全策略，`slug()`=`id.slice(id.indexOf('.')+1)` 与 `href.strat` `:139` 一致）均实存，`out/` 已验证。

### 3. `src/app/ban-data/[season]/[file]/route.ts` — 通过
- `route.ts:11-12` `dynamic='force-static'` + `dynamicParams=false`。
- `route.ts:14-16` `generateStaticParams = seasonIds().filter(loadDerived)` → 仅 `regulation-s1`；产物实测**仅** `out/ban-data/regulation-s1/strategy-affinity.json` 一个文件。
- `route.ts:18-23` GET 读 `data/derived/<season>/strategy-affinity.json`，`!existsSync → 404`，`Response.json`。
- URL 一致：客户端 `BanPlanner.tsx:144` `fetch('/ban-data/'+season+'/strategy-affinity.json')` ↔ 产物 `/ban-data/regulation-s1/strategy-affinity.json`。
- 小注：`GET` 忽略 `file` 参数、路径硬编码 `strategy-affinity.json`；因 `dynamicParams=false` 且仅生成该一个 file，无越权读取风险，非缺陷。

### 4. `src/app/[season]/guides/page.tsx` — 通过
- ban banner：`:51-58` 醒目整行 frame，`tg w「D 级」` `:53`，文案「模拟 ban 位 · 自选可用盟约 → 快速推荐指令」，链 ``/`${season}`/guides/ban/`` `:51`；构建产物 `out/regulation-s1/guides/index.html` 实测含该文案与 `href="/regulation-s1/guides/ban/"`。历史赛季 `:33` 提前返回 Missing，不渲染 banner（且目标 ban 页为 200 Missing，无断链）。
- 原有 3 列 QuickCard 网格 `:59-70`（`md:grid-cols-3` + 3 张 `QuickCard`）未破坏；Sections 01–05 全在（`:83/107/123/132/145`）；picker 深链 `#pick-strategy`/`#pick-bond`/`#guides-pick-strategy` 与 `href.strat(...)+'#analysis'` 未破坏——构建 HTML 实测 5 个 Section 标题 + 两个 picker id 均在。

### 5. `src/app/sitemap.ts` — 通过（附 S2）
- `sitemap.ts:9` SECTIONS 含 `'guides/ban/'`，位置在 `'guides/'` 之后，不影响其它 18 个 section。`sitemap.ts:7` `force-static`。
- 产物 `out/sitemap.xml` 实测含 3 条 `guides/ban/`（regulation-s1 / alliance-2 / alliance-1），其它 URL 未变动（`git` 层面 SECTIONS 仅增 1 项）。
- 注：alliance-2/1 的 ban 页是「历史版本不提供」页（HTTP 200，非 404，非断链），见 S2。

### 6. `src/components/SiteNav.tsx` — 通过
- `aria-label` 动态：`:70` `aria-label={open ? '收起导航' : '展开导航'}` + `aria-expanded={open}`，`:71` 文案「收起/菜单」同步。
- `ALL_SEASON_KEYS` `:16-18` = `WIKI_LINKS ∪ GUIDE_LINKS ∪ TOOL_LINKS` 的 key + `['diy','events','enemies','maps','modes','graph']` 6 键。`section` 推导 `:33` 仍**只用 `segs[1]`**（`/guides/community/` 特例），未受新键影响；`switchTo` `:36-40` 仅做 `ALL_SEASON_KEYS.includes(section)` 白名单，用于「切赛季保留当前 section」。
- 零副作用核验：高亮 `linkCls(section===k)` `:82` 的 `k` 只来自三组导航链接；6 个新键不属于任何导航组，**不会产生假高亮**；只是让 `/maps/`、`/enemies/` 等折叠进 wiki hub 的页面切赛季时保留 `/maps/` 而非掉回赛季首页，属正向修复。
- 新 `/guides/ban/`：`segs=['regulation-s1','guides','ban']` → `section='guides'`（`:33`），「攻略」导航项高亮，切赛季落 `/{id}/guides/`（攻略中心，各季均实存）。合理：ban 归属 guides，且目标页存在、无错数据。仅 ban 子路径在切赛季时不保留（落 hub 而非 hub/ban），历史季两者都是「不提供」页，不构成误导。

### 7. `src/components/SeasonHome.tsx` — 通过
- `hasGuides = !!loadDerived(season)` `:26`；历史季 `:38` 顶部公告「该赛季不提供攻略引擎分析（D 级）；图鉴为可核实的 B/C 级解包数据」，文案与 `:56` 底部说明一致。
- `:47-51` `{hasGuides && <EntryCard 02 GUIDES/>}` 历史季隐藏；`:40` grid 条件 `hasGuides ? 'md:grid-cols-2' : ''` → 历史季单列 1 卡，**无半宽空位**。构建 HTML 实测：alliance-2/1 `02 / GUIDES` 0 次、`md:grid-cols-2` 0 次、「进入 →」2 次（1 卡×HTML+RSC）、公告 1 次；regulation-s1 `md:grid-cols-2` 1 次、「进入 →」4 次（2 卡×2）。无「有攻略」虚标。

### 8. `src/app/[season]/wiki/page.tsx` — 通过
- 计数口径：`:33-44` `areas` 中 7 项取 `d.*.length`（与既有 6 项同口径、可核实），3 项（自选 diy / 敌人 enemies / 关系图 graph）置 `null` → `:64` 显示「数据页」，注释 `:29-32` 说明「d 无 diy 字段 / 敌人多种口径无单一条目数 / 关系图派生视图无条目数」，诚实、无编造数字。
- 地图 `d.maps?.length || null` `:41`：`schema.ts:402` `maps?: GameMap[]`，`data.ts` `maps: opt<GameMap[]>('maps.json', [])`——无文件时是 `[]` 而非 undefined，`0 || null → null`，**正是 `|| null` 避免历史季误显示「0 项」**。实测：regulation-s1 有 `maps.json`（10 张）→ wiki 显示「10 项」；alliance-2/1 无 `maps.json` → 显示「数据页」；构建 HTML 中历史页 `>0</span> 项` 精确匹配为 **0 处**（此前一次宽匹配误报来自「40 项」尾串）。口径唯一可核实（单一 `GameMap[]` 长度）。

### 9. `src/app/globals.css`（G1）— 见 §四专项判定
- `:25-26` `:root{--nav-h:50px}` / `@media (min-width:64rem){--nav-h:84px}`；`:27` `html{font-size:106.25%; scroll-padding-top:calc(var(--nav-h)+8px)}`；`:60` `@media (max-width:39.99rem){.tbl-stack…}`。
- 构建 CSS `out/_next/static/css/345d1092e6666e0c.css` 实测：Tailwind `lg:` 与自定义 `--nav-h` **同为** `@media (min-width:64rem)`，`.tbl-stack` 为 `@media (max-width:39.99rem)`，`html{...font-size:106.25%}` 生效。`64rem`/`39.99rem` 与 Tailwind `lg=64rem`/`sm=40rem` 同源。

### 10. `src/components/analysis/GuideArticle.tsx`（G2）— 通过
- 陈旧「正文中标已更正」句已改：`:166` 现为「各节末尾『注记与出处』（点击展开）中标注『本条在复查后人工更正过』的条目即为更正后的内容，点击该注记可跳转至下方更正记录」——与折叠注记 `SectionNotes` `:78-83` 一致。全文件无「正文中标」残留（grep 0）。
- `noteLines` `:63-71` 的 `corrected` 项 `:67` 是真实可点击 `<a href="#corrections" className="lnk">…</a>`；`#corrections` 目标 `:164` 存在。实测 guides.json：33 篇中 32 篇含 `corrected` 标记，**32 篇全部**带 `corrections` 数组 → `FLAG-BUT-NO-#corrections-SECTION=0`，锚点不会悬空。
- `SectionNotes` 用 `React.ReactNode[]` 渲染：`:73` `lines:React.ReactNode[]`，`:81` `{k>0 ? '；' : ''}{ln}` 以 `；` 连接多注记，分隔符保留正确；`:69` `gameRefs` 等字符串项与 `:67` 的 `<a>` 元素同数组渲染无类型问题。
- 8 处调用 `grep -c '<SectionNotes' = 8`（`:104/116/125/135/139/140/141/142`）；`[n]` 锚点 `Refs` `:56-62` → `#cr-N` `:159`，与 `:98` 顶部「已人工更正 N 处」均指向 `#corrections`/`#credits`，未破坏。

### 11. `tests/e2e/smoke.mjs` — 基本通过（M1）
- `PAGES` `:49` 新增 `/regulation-s1/guides/ban/`（desktop+mobile 两档各跑一遍，计入 96 张截图）。
- ban 交互 `:119-146`：非假通过——`waitForSelector('#ban-planner input[data-bond-id]')` 等真实 fetch、`nBoxes>=10`、disclaimer `getByText('不模拟 ban 规则').isVisible()`、`#ban-ranking` 可见、`scoredBefore>=1`、`#ban-none` 后 checked=0、`#ban-all` 后 checked=nBoxes、`#ban-community-notes` 无 `open`、overflow=0。均为有效状态断言。
- IA-5 强断言 `:96-101`：`:98` 点 summary 后 `:99` `details.evaluate(el => el.hasAttribute('open'))` 为 false 即 fail——确实是「点击后真的展开」强断言，非弱断言（注释 `:94-95` 亦说明）。
- G1 六档 `:172` `[640,680,768,1024,1080,1088]`；`:191-195` 断言的是**不变量** `navH===84 ⟺ lg nav 行可见，否则 50`，外加 `scroll-padding-top=navH+8`、overflow、console errors；**未硬编码像素边界**。稳健：因 `--nav-h` 与 `lg:` 现同用 `64rem`，二者由同一媒体查询驱动，无论 rem 取 16px 还是 17px 都同步；能捕捉「有人改动其中一处断点」的回归，且覆盖真实 640/1024 边界及 680/1080/1088 中间带。非空转、非平凡通过。
- **M1（一般）**：模式预设 `:138-140` 注释写「模式预设改变勾选集」，但只断言 `modeOpts>=2`（选项数量），**未 `selectOption` 后验证 `checked` 集合变为该 mode 的 `activeBondIds`**。与 IA-5「去掉假通过」的整改方向不一致：核心交互语义「选中设 checked=activeBondIds」零覆盖，若 `onMode` 回归成不改变勾选，本测试仍通过。属弱断言（功能本身经源码核验正确，是测试覆盖缺口）。

---

## 三、截图观察结论（5 张实开，均来自 `/tmp/protocol_lab_shots/`）

| 截图 | 溢出/重叠/截断 | 信息层级与分级视觉 | 备注 |
|---|---|---|---|
| `desktop_regulation_s1_guides_ban_.png` (1440) | 无 | 清晰 | 顶部声明全文醒目；`D` 红框排序依据条；核心(10)/附加(16) 双列勾选；#1 卡片「评分 3 + 引擎推导（D）」在右、`B` 蓝角标在证据链左，橙(D/warn) vs 蓝(B/conf-b) 区分明确 |
| `mobile_regulation_s1_guides_ban_.png` (390) | 无 | 清晰 | 声明全文完整换行；排序依据行完整；模式下拉/全选/清空/「已勾选 26/26」同排可读；核心盟约 3–4 个/行，复选框+盟约名不挤压、不截断 |
| `band640_regulation_s1_guides_community_.png` | 无 | 清晰 | 640px sm 边界：表格堆叠为卡片、无 min-width 溢出；导航为单排（logo+赛季选择+「菜单」按钮，符合 <lg）；「D 级声明」可读 |
| `band1024_regulation_s1_guides_ban_.png` | 无 | 清晰 | **关键证据**：1024px 处导航已是双排（lg nav 行可见），证明 `lg` 在 1024 切换而非 1088；两列勾选区、评分与 D 角标不重叠 |
| `band1088_regulation_s1_guides_ban_.png` | 无 | 清晰 | 与 1024 布局一致（双排导航、双列勾选），无异常 |

综合：5 张均无横向溢出、文字重叠、截断、层级混乱；D 级 / B-C 分级视觉（warn 橙 vs conf-b 蓝）区分清楚；移动端勾选区可读。与「96 次 e2e 无溢出断言通过」一致。唯一观感提示：`ban` 页「模式池不是 ban 规则」在 option、helper、section intro 出现 3 次，「不模拟 ban 规则」在声明与 intro 出现——属诚实性强化重复，非缺陷。

---

## 四、G1 专项判定：稳健化，非「真修了回归」

**结论：`globals.css` 的 1024px→64rem、639px→39.99rem 是「稳健化」；第 9 轮 G1「17px 使断点右移到 680/1088」前提不成立。**

证据链（三方互证）：
1. **CSS 规范**：媒体查询中的相对单位（rem/em）按**初始 font-size（浏览器默认 16px）**解析，不受文档 `html{font-size}` 影响。`html{font-size:106.25%}=17px` 只改变正文 `rem` 声明（padding/font-size/…），不改变 `@media` 条件。故 `40rem=640px`、`64rem=1024px` 恒成立。
2. **headless 实测**（`node -e` 注入 `html{font-size:106.25%}`，computed `root-font=17px`）：`(min-width:64rem)` 在 **w=1023 false / w=1024 true** 翻转，`(min-width:40rem)` 在 **639 false / 640 true** 翻转，`(max-width:39.99rem)` 在 640 关闭。**从未出现 680/1088**。
3. **构建产物**：Tailwind `lg:` 与自定义 `--nav-h` 同为 `@media (min-width:64rem)`；band1024 截图导航双排（lg 已激活），band1088 相同。

推论：
- Phase 9 的 `html 17px` **从未**让 sm/lg 右移，旧的硬编码 `1024px`/`639px` 与 Tailwind `64rem`/`40rem` 在默认字号下**本就精确对齐**。`review-phase9-visual.md:13/25-35` 描述的「1024–1087px 错位」「Phase 9 新引入回归」是**伪回归**（phantom regression）。
- 本轮改动在默认浏览器字号下**行为等价**（64rem=1024px、39.99rem≈639.84px），因此**不是修了真实回归**。
- 改动的真实价值是**稳健化**：当用户修改浏览器默认字号（无障碍场景，如 20px）时，自定义断点与 Tailwind 断点用同一 `64rem`，会一起平移、保持同步；旧的固定 `1024px` 会与 `lg:` 的 1280px 分叉。属面向未来的单位统一，值得保留，但阶段报告不应表述为「修复回归」。
- e2e `smoke.mjs:161-165` 注释「lg/s may land at 640/1024 OR 680/1088 depending on the engine」仍沿用错误前提、制造了并不存在的引擎差异不确定性；断言本身（不变量）正确且稳健，仅注释表述需纠正（S1）。

---

## 五、复查发现 → 下一阶段处理清单

| 编号 | 级别 | 发现（含 文件:行 证据） | 下一阶段处理 |
|---|---|---|---|
| M1 | 一般 | `tests/e2e/smoke.mjs:138-140` 模式预设只断言 `modeOpts>=2`（存在），未 `selectOption` + 校验 `checked===mode.activeBondIds`；核心交互语义零覆盖，与 IA-5 强断言整改方向不一致 | 补一段：选一个有别于 26 的 mode（如 `mode.mode_training_2` 22 项 / `mode.mode_multi_funny` 18 项），断言勾选数等于该 mode 的 `activeBondIds.length`，再点全选复位；避免「选项在但交互坏」的假通过 |
| S1 | 建议 | `tests/e2e/smoke.mjs:161-165` 注释「OR 680/1088 depending on the engine」沿用错误前提；`docs/reports/review-phase9-visual.md:13/25-35` G1 结论（17px→680/1088、1024–1087 错位）经实测不成立 | 把注释改为确定性表述（媒体查询 rem 恒按初始 16px → sm/lg 恒 640/1024；本扫描防的是「未来有人改动其中一处断点」的分叉）；在阶段报告/存证中更正 G1 为「稳健化」而非「修回归」，避免后续以错误前提排期 |
| S2 | 建议 | `src/app/sitemap.ts:9,17` 把 `guides/ban/` 加入 SECTIONS 后，3 个赛季全部生成 sitemap 条目；其中 alliance-2/1 为「历史版本不提供」页（HTTP 200、非断链、非错数据，但属低价值空页） | 可选：仅对有 derived 的赛季（与 `ban-data/route.ts:15` 同口径 `filter(loadDerived)`）输出 ban 条目；若保留现状，需在报告中明确「历史 ban 页为诚实缺失页而非内容页」。不影响本轮验收 |
| S3 | 建议 | 当前 `strategy-affinity.json` 18 条证据**全为 B 级、0 条 C 级**（`banPlan.ts:113-116` 的 `text`/C 分支本季未产出）；`BanPlanner.tsx:212/266` 文案「B/C 解包数据」「B/C 证据链」是分级能力描述、非虚标，但按「数据准确性优先」可更精确 | 可选：证据链标题/排序依据在「本季无 C 级证据」时降级为「B 级证据链」或补「（本季证据均为 B 级）」脚注；纯精度优化，不构成分级错误 |

**验收意见**：本轮 UI 改动（ban 位决策器 + 第 9 轮 6 项收口）**可验收**——四条红线均无、数据准确性无硬伤、11 项逐条通过、5 张截图可读性达标。M1 为测试覆盖缺口（功能正确），S1–S3 为文档/注释/精度优化，均不阻塞本轮交付，列入下一阶段清单即可。

---

*报告结束。复查过程未改动 `docs/reports/` 以外任何文件，未执行 build / deploy / commit。*
