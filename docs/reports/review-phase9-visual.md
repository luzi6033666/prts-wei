# 第 9 轮独立复查报告（视觉 / CSS / logo / 文字墙 / 测试 / 分级诚信）

- 复查人：general-purpose-3（独立复查，READ-ONLY）
- 范围：`7ed0255`（Phase 7）→ `b16e9f3`（Phase 9）
- 依据：`docs/reports/P14-phase9-split-and-readability.md`
- 方法：逐文件读源码 + `git diff/show` 逐条对比基线 + 对 `out/` 构建产物实测（文件大小、404 文本、断点、注入的 CSS/HTML）+ 对 `guides.json` / `corpus_index.json` 实测断言覆盖率。
- 未运行 build / deploy / git commit；未修改除本报告外的任何文件。

## 结论摘要

**严重 0 / 一般 2 / 建议 3（共 5 项）**

数据准确性相关结论整体站得住：**D 级围栏与分级诚信干净；4 处文字墙事实零丢失（逐字比对通过）；两个被点名的护栏经实测均非空转；构建产物无新增大页、无路由 404、3 个 wiki hub 全在。** 主要问题不在数据，而在 Phase 9 把根字号从 16px 提到 17px 后，Tailwind 的 **rem 断点整体右移**，却没有同步两处硬编码 px 断点，产生两段从未被截图/e2e 覆盖的响应式空档（一般 #1）；以及 `GuideArticle` 折叠注记把 253 条「已更正」标记默认隐藏，并留下一条已失效的文末说明（一般 #2）。

| 级别 | 数量 | 编号 |
|---|---|---|
| 严重 | 0 | — |
| 一般 | 2 | G1 断点错位、G2 折叠注记/陈旧说明 |
| 建议 | 3 | S1 「新护栏」措辞 + 硬编码字面量、S2 triage 护栏覆盖窄、S3 细碎观察 |

---

## 缺陷清单

### 【一般 G1】17px 根字号使 rem 断点与硬编码 px 断点错位（Phase 9 新引入）

**证据链：**

1. `src/app/globals.css:27` 新增 `html { font-size: 106.25%; ... }` → 根字号 = 16 × 1.0625 = **17px**。构建产物 `out/_next/static/css/384570a16a082cc7.css` 中确认为 `html{...font-size:106.25%}`，**确已生效**（全项目仅 `globals.css` 一个 CSS 文件，且该规则无 `@layer` 包裹，优先级高于 Tailwind preflight）。
2. 同一份构建 CSS 里，`sm/md/lg/xl` 生成为 `@media (min-width:40rem/48rem/64rem/80rem)`；`--container-7xl:80rem`。按 17px 换算：`sm=680px`、`md=816px`、`lg=1088px`、`xl=1360px`、`max-w-7xl=1360px`（P14 关于 1360px 的注释正确）。
3. 但 `src/app/globals.css:25-26` 的 `:root{--nav-h:50px}` / `@media (min-width: 1024px){--nav-h:84px}` 是**硬编码 1024px，Phase 9 未改**（`git show 7ed0255:src/app/globals.css:24-25` 完全相同）；`src/app/globals.css:60` 的 `.tbl-stack` 也是硬编码 `@media (max-width: 639px)`，Phase 9 未改（基线同为 639px）。
4. **基线是对齐的**：Phase 7 的 `html` 无 `font-size`（根 16px），故 `lg:` = 1024px 与 `--nav-h` 的 1024px 精确一致，`sm:` = 640px 与 `.tbl-stack` 的 639px 精确互补。Phase 9 打破了这两处对齐。
5. `src/components/SiteNav.tsx:70` 第二行导航靠 `lg:block` 显隐 → 在 **1024–1087px**，导航仍是单行（约 50px），但 `--nav-h` 已被置为 84px。受影响的消费者：
   - `globals.css:27` `scroll-padding-top: calc(84px + 8px)` = 92px
   - `globals.css:105` `.sec { scroll-margin-top: calc(84px + 1rem) }`
   - `src/components/DiyBrowser.tsx:39`、`src/components/OperatorsBrowser.tsx:41` 的 `sticky top-[var(--nav-h)]`
   - `src/components/OperatorsBrowser.tsx:61` 抽屉 `top-[var(--nav-h)]`
   → 锚点定位与 sticky 吸附条偏移约 34px；同时所有 `lg:` 桌面布局（两栏网格、侧栏、`lg:flex-row`）要等到 1088px 才生效。
6. **640–679px** 是第二段落空：`.tbl-stack` 已停止堆叠（表头重新出现），但 `sm:min-w-[640px]` / `sm:grid-cols-2` / `sm:whitespace-nowrap` / `sm:grid-cols-[7rem_1fr]` 尚未生效。实例：`src/app/[season]/guides/community/page.tsx:59` `tbl tbl-stack sm:min-w-[640px]`、`src/components/analysis/GuideArticle.tsx:122` `tbl tbl-stack sm:min-w-[520px]`。桌面态表格被压在窄容器里，`overflow-x-auto` 可兜底但 2 列网格/对齐类滞后。
7. **验证盲区**：`tests/e2e/smoke.mjs` 视口为 `[[1440,900,'desktop'],[390,844,'mobile']]`；P14 第 57 行截图复核为桌面 1280 + 手机 390。**1024–1088px 与 640–679px 两段均未被覆盖**，因此 P14「无横向溢出 / 布局正常」的结论不能外推到这两段。

**判据**：这是可由源码与构建 CSS 直接证明的回归（非猜测），影响锚点/sticky 功能与响应式一致性，但不涉及游戏数据误导 → 一般。

---

### 【一般 G2】折叠注记把 253 条「已更正」标记默认隐藏，且文末说明变成陈旧引用

**证据链：**

1. `git show 7ed0255:src/components/analysis/GuideArticle.tsx:60` 原有逐条内联 `<a href="#corrections" ...>已更正</a>`；Phase 9 删除，改由 `noteLines`（`GuideArticle.tsx:63-71`，第 67 行 `if (x.corrected) out.push('本条在复查后人工更正过，见文末更正记录')`）塞进 `SectionNotes` 的 `<details>`（`GuideArticle.tsx:78`，默认折叠）。
2. `src/components/analysis/GuideArticle.tsx:166` 仍写「生成后复查发现的理解错误，已按原文与游戏数据人工更正；**正文中标"已更正"的条目即为更正后的内容**。」Phase 7 第 140 行有同一句且当时确有该内联标记；Phase 9 保留了句子却删了标记 → **该句现在指向一个页面上不存在的标签**。`grep -n "已更正" GuideArticle.tsx` 在 Phase 9 只剩第 166 行这一处。
3. 实测数据：33 篇 guides 中 `corrected: true` 的条目共 **253** 条，`corrections` 字段 33/33 篇都有（对 `data/curated/regulation-s1/guides.json` 实测）。即几乎每篇攻略页都有多条更正标记，现在只在折叠摘要「注记与出处（… · N 条，点击展开）」里以计数形式露出，正文里不再可见；且逐条到 `#corrections` 的**超链接退化为纯文本**（全局链接 `GuideArticle.tsx:98`「已人工更正 N 处」仍在）。
4. 就本轮要求的核心判据而言：**没有注记数据丢失**。`oldSeasonNames` / `unresolvedNames` / `corrected` / `issues` / `gameRefs` 五类全部在 `noteLines`（`GuideArticle.tsx:65-69`）中渲染；`Refs` 保留 `[n]` 锚点（56-62）；`Op` / `OpNote`（86-90）在 diff 中未改动；8 个 section 全部有 `SectionNotes` 调用（104、116、125、135、139、140、141、142），无遗漏。
5. 数据侧实测各注记字段覆盖：`cites 934`、`corrected 253`、`gameRefs 34`、`issues 20`、`oldSeasonNames 1`、`unresolvedNames 1` —— 折叠块并非空转，确实承载大量内容。

**判据**：不涉及事实错值，但把「本条已人工更正」这类更正透明性信息从正文降为默认隐藏，且留下一条与 UI 不符的说明文字，覆盖全部 33 篇攻略页 → 一般。

---

### 【建议 S1】两个「新护栏」并非 Phase 9 新增；且其中一条依赖硬编码字面量，存在静默失效风险

- `git -c color.ui=false diff 7ed0255 b16e9f3 -- scripts/build/test_guides.py` 显示 Phase 9 对该文件**只加了 6 行注释**（`test_triage_notes_have_no_fake_verbatim_quotes` 的覆盖边界 docstring）。`git show 7ed0255:scripts/build/test_guides.py | grep "def test"` 显示 `test_triage_notes_have_no_fake_verbatim_quotes`（第 57 行）与 `test_mechanism_note_once_per_guide`（第 72 行）在 Phase 7 **都已存在**。
- P14 第 30 行「新增机制长注去重护栏」实际对应的是 `scripts/research/agy_guides.py`（`git diff --stat` = +36/-7），diff 中确可见 `full_seen` 逻辑把第 2+ 条 `ISO_NOTE` 转换为 `ISO_SHORT`（第 61-75 行）。`vitest` 侧 `tests/*.ts` 在 Phase 9 **零改动**（`git diff --stat -- tests/` 只有 `tests/e2e/smoke.mjs`）。故 P14 措辞易被读成「新增了两个测试」，与事实不符。
- **脆弱点**：`test_guides.py:79` 的 `full` 是硬编码整句，目前与 `scripts/research/agy_guides.py:405` 的 `ISO_NOTE` 逐字一致（grep 已核对），所以护栏是活的；但一旦构建脚本改写这句措辞而测试未同步，`v.count(full)` 会全变 0，断言 `n<=1` 将**静默变为永真**。建议改为从 `agy_guides` 导入常量，或加一条「`full` 在数据中至少出现 1 次」的自检。

---

### 【建议 S2】`test_triage_notes_have_no_fake_verbatim_quotes` 覆盖窄（docstring 已承认）

实测（`guides.json` + `corpus_index.json`）：`lineups[].note` 共 93 条，含 `〔人数复核〕/〔盟约人数复核〕` 标记的仅 **24** 条 → 24 个 post-marker 段、共 **36** 个 `「…」` 片段被真正断言，且 36/36 当前通过（0 failing）；232 个被引用 `postId` 全部能在 `corpus_index.json` 取到非空 `text`，因此不是「空基线平凡通过」——**结论：非空转，确能拦住其目标**。

但按 `test_guides.py:60-65` 自述的边界，仍有明显盲区：69/93 条 note 完全未查、仅 `lineups` 一个 section、`q.findall` 的单字片段平凡通过、baseline 是被引帖子的**全文**而非 `cites[].quote`（只要改写句碰巧在全文里出现就放行）。建议补一条基于 `cites[].quote` 的强校验作为第二道网。

---

### 【建议 S3】细碎观察（非缺陷，供下一阶段顺手处理）

1. `src/app/methodology/page.tsx:62-63`：`<h3>④ 盟约组合评分</h3>` 与 `<p>（205 组）。由五项相加：</p>` 分离，限定语「（205 组）」不再紧跟标题。文字逐字保留，仅是阅读节奏变化。
2. `src/app/[season]/wiki/page.tsx:58` 给 10 张卡片统一盖 `B/C` 徽章；其中「自选」入口的 `src/app/[season]/diy/page.tsx:95,99` 含社区语料（D 级）交叉参考，但**落地页已本地明确标 D**（「昵称来自社区语料（D 级）」「社区名单为 D 级，只作交叉参考」），故不构成漏标；仅 hub 的统括徽章略宽。
3. `src/app/icon.svg` 与 `public/brand/logo.svg` 内容不完全一致：logo 多一条内描边（`logo.svg:4`），viewBox/主图形相同；favicon 与 nav 图标略有差异，无害。

---

## 逐项核验结果（无缺陷部分）

### 1. globals.css —— 声明值全部落实，无对比度回归

| P14 声明 | 实测 | 位置 |
|---|---|---|
| `--spacing:4px` | ✓ | `globals.css:4` |
| `--color-dim:#96a0a9`（旧 `#7f8891`） | ✓ | `globals.css:12` |
| `html{font-size:106.25%}`（17px） | ✓ 且**确已生效** | `globals.css:27`；构建 CSS 有 `html{...font-size:106.25%}`；仅一个 CSS 文件、规则无 layer |
| `body line-height:1.7 / letter-spacing:0.01em` | ✓ | `globals.css:36-37` |
| `.tbl` 0.875rem、th 0.8125rem | ✓ | `globals.css:53-54` |
| `.sec-h h2` 1.0625rem | ✓ | `globals.css:108` |
| `.chip/.bchip` 0.8125rem | ✓ | `globals.css:77,83` |
| `.tg/.tier/.prof/.cb` 12px | ✓ | `globals.css:88,92,93,94` |
| `.dev/.pnl-h code` 11px | ✓ | `globals.css:114,104` |
| `.ref-note` | ✓ | `globals.css:115` |
| `--nav-h` 保持 px | ✓ 50px/84px | `globals.css:25-26`；`scroll-padding-top` 仍依赖它（27） |
| `.tbl-stack` 媒体查询完整 | ✓ | `globals.css:60-66`（`data-label::before` 仍在） |
| `max-w-7xl` 未在 CSS 中改动 | ✓ 仅 Tailwind 工具类使用 | `SiteNav.tsx:45,71`、`layout.tsx:24`；构建 CSS `--container-7xl:80rem` → 17px 下 1360px |

**对比度（精确计算，非回归而是改善）**：`dim #96a0a9` 在 `panel2 #181d22` 上 **6.38:1**（旧 `#7f8891` 为 4.71:1）；在 `bg #0b0e10` 上 7.28:1。11–12px 小字（`.dev`/`.ref-note`/`.cb`）亦高于 AA 4.5:1。

**除 G1 外未发现能确证破坏布局的 CSS 值**：`--spacing:4px` 把间距钉为固定 px（正是 17px 根字号下不放大间距的意图），`tabpanel[hidden]`（120）、`min-width:0` 兜底（48）均完好。P14 自列待办 #4（17px 下其余 `min-w` 固定值长表移动端普查）本轮未复查，见「限制」。

### 2. logo / favicon —— 全部合格

- `src/app/icon.svg` 与 `public/brand/logo.svg`：XML 解析通过，`viewBox="0 0 32 32"`、`width/height=32`，标签集合仅 `{svg,g,path,polygon,title}`，**无 `<text>` / `<image>` / CJK / 位图**；切角方框 + 三层人字为原创几何图形，无官方标识摹本。
- 产物存在、路径未断：`out/icon.svg`(467B)、`out/brand/logo.svg`(611B)。
- `out/index.html` 实测注入：`<link rel="icon" href="/icon.svg"/>` 与 `<img src="/brand/logo.svg" alt="" aria-hidden="true" width="32" height="32" class="h-8 w-8 shrink-0"/>`（`SiteNav.tsx:47`）；可读字标「卫戍协议研究所 / PROTOCOL LAB」保留（`SiteNav.tsx:49-50`）。
- `layout.tsx:12` `icons:{icon:'/icon.svg'}` ✓；`<body>` 无 class、`antialiased` 已去除（全量 grep 构建 HTML 无 `antialiased`）✓。

### 3. 文字墙 —— 事实零丢失（逐字比对通过）

- **`methodology` 「攻略引擎算法」①–⑦**：与 `git show 7ed0255:src/app/methodology/page.tsx` 全量 diff 比对，**7 项正文逐字一致，无句被删、无语义改动**。改动仅为：7 个内联 `<b>` 提为真实 `<h3>`（`page.tsx:42,47,58,62,76,87,93`，标题尾「。」去除属标题写法，合理）、`space-y-3`→`space-y-5`（40）、3 个 `<ul>` 去掉 `mt-1`、长段拆为多 `<p>`。⑦ `tests/engine.test.ts 共 27 项` 等数字全部保留。唯一节奏变化见 S3。
- **`community`**：`PageHead sub` 缩为指引句（`page.tsx:31`），新增「语料与口径」Section（32-39）。**8 项原始事实全部逐字在场**：B 站标题/简介/置顶评论(34)、森空岛正文(34)、一图流 AI 转录(34)、视频画面与语音未转录(34)、agy 只读抽取+每条附原文引用(35)、引句逐字核对+核对不通过丢弃(36)、整理改写可能有理解偏差(36)、全部 D 级(37)。仅标点/标签变化（「语料：」→粗体「语料来源。」；「引用：」句号化）。`data-label` 属性完好（64-65「结论」「来源」），diff 显示表格区零改动。
- **`sources`**：`git diff` 为 **1 个 `<p>` → 3 个 `<p>`**（48-52 / 53 / 54），三句逐字 verbatim；PRTS 链接与 CC BY-NC-SA 4.0 链接**两条都在**，无链接丢失（55-58 两条小字 `<p>` 为原有）。P14「拆 3 段」准确。
- **`GuideArticle`**：见 G2 —— 数据未丢，8 个 SectionNotes 齐全。

### 4. 构建产物 —— 无新增大页 / 无路由 404 / 3 个 hub 全在

- 最大 HTML：`out/regulation-s1/guides/community/opinions/index.html` **240,448 B ≈ 234.8 KiB**（P14「最大 240KB」吻合）；次大 `bonds/sargonShip` 233,278 B。**`find out -name '*.html' -size +250k` 为空** → 无任何页 >250KB。
- `index.html` = **1213**（与 P14 一致）；全部 `.html` = 1214（多出的 1 个是 `out/404.html`）；`.txt`(RSC) = 1214；总文件 2974。P14 的「1225 静态页」是 `next build` 的 "Generating static pages" 计数，非文件数；**未重建故无法独立复核该数字**（团队约束禁止 build），但所有可直接数出的产物与 P14 一致。
- `grep -rl "This page could not be found" out --include='*.html'` 排除 `out/404.html` / `out/404/` 后**为空** → 无路由级 404。`out/404/index.html` 是自定义 `not-found`（title 卫戍协议研究所、含「不存在」），不是 Next 默认 404 文案。
- 3 个新 wiki hub 均存在且远小于 250KB：`out/regulation-s1/wiki/index.html`(60,563B)、`out/alliance-2/wiki/index.html`(28,527B)、`out/alliance-1/wiki/index.html`(28,319B)。
- `SiteNav.tsx:45` 的 `gap-2 lg:gap-3` 确在源码中（2px 溢出修复的载体），但本轮未用浏览器复测该 2px（见「限制」）。

### 5. 测试 —— 两个被点名护栏均非空转

- **`test_mechanism_note_once_per_guide`**（`test_guides.py:78-84`）：`full` 字面量与 `agy_guides.py:405 ISO_NOTE` 逐字一致；实测数据中该整句出现 **15 次、分布在 15 篇（每篇恰好 1 条）**，另 18 篇为 0 → 断言被真实数据执行，若 reintroduce 第 2 条长注即会失败。**非空转**，但脆弱点见 S1。
- **`test_triage_notes_have_no_fake_verbatim_quotes`**（`test_guides.py:57-76`）：实测 36 个片段被断言、0 失败、232 个引用 postId 全部有非空正文 → **非空转**。覆盖窄见 S2。
- **`tests/e2e/smoke.mjs`**（+12/-7）：断言均有实质、无平凡通过。新增 3 个 wiki hub URL 到 `PAGES`；默认 tab 断言正确翻转为 `#panel-data` 可见且 `#panel-play` 不可见；新增 `#analysis` → play 面板断言；`#data` → data 面板断言保留；picker 检查从 `/` 迁到 `/regulation-s1/guides/`；`details` 展开 + `document.documentElement.scrollWidth - window.innerWidth > 0` 溢出检查**保留**（迁到 wiki hub）。除被正确反转的旧断言外无断言被删。
- `vitest` 的 `tests/*.ts` 在 Phase 9 零改动；57/57、tsc 0、`validate:data` 0 未在本轮重跑（见「限制」）。

### 6. 分级诚信 —— **干净，无 D 级社区内容混入 B/C**

- `SeasonHome.tsx`：01 WIKI「B/C 级 · 解包数据 / PRTS 原文 · 可核实」(43)、02 GUIDES「D 级 · 引擎推导 + 社区经验，未经实测」(49)、`!hasGuides` 警示(38)、页脚(56)。
- `wiki/page.tsx`：PageHead「B / C 级」(46)、10 张卡片逐张 `B/C` Tag(58)、Sections(51/89/104)、历史赛季仅数据链接且明示「不提供攻略引擎分析（D 级）」(74)。**零 D 内容**。
- `guides/page.tsx`：PageHead 显式「D 级」徽章(48)、「快捷决策 · 怎么玩（D）」(50)、页内注(63)、社区流派链接「D 级：玩家经验，未经实测，与引擎推荐分开展示」(72)。
- `DetailTabs.tsx`：`defaultTab='data'`(12)；4 个详情页均传 `defaultTab="data"` + `dataNote="解包 / PRTS · B/C"` + `playNote="攻略（D）· 引擎推导"`（4 份 diff 一致）；play tab 标签「玩法 · 攻略（D）」(62)；**D 级围栏**在 play 面板内(65-68)：「本区为攻略内容（D 级：引擎根据 B 级数据推导，未经实测），非解包数据…到攻略区查看 →」；`#analysis` 深链由 `useEffect`(19-38) 保留（`h==='analysis'→play` + 元素归属判定）。
- **4 个详情页的 `data` tab 实测纯净**：对 `bonds/[slug]`、`operators/[slug]`、`strategies/[slug]`、`equipment/[slug]` grep `community|社区|opinion|variant|playbook|consensus` **零命中**；`data` 为解包字段 + `Provenance` + 机制研究（`GuessBadge`「推测」、`strategies/[slug]` 注明「仍为 B 级、未实测」）。`AnalysisSlot`（`AnalysisSlot.tsx:3` 自述 Grade D，引擎推导）只出现在 play tab。
- 补查：`diy/page.tsx`(95,99) 含社区昵称但**本地已标 D**；wiki hub 的统括 B/C 徽章略宽见 S3。

---

## 复查限制（未覆盖，非「已验证通过」）

1. 按团队约束**未运行 `npm run build` / `test:e2e` / `npm test` / `tsc`**，故 `1225 静态页`、57/57、26/26、tsc 0、76 次加载等数字未独立重跑；本报告改用「直接读产物 + 直接对数据跑断言逻辑」替代，两个被点名护栏的活性已用真实数据证明。
2. 未用浏览器复测 2px 移动端溢出是否在 390px 真的消失，也未复测 17px 下 P14 自列待办 #4 的其余 `min-w` 固定值长表。
3. 1024–1088px / 640–679px 两段无截图或 e2e 覆盖（G1 的成因之一）；建议下一阶段补 768 / 1024 / 1080 / 1280 四档截图。
4. `out/` 产物时间 11-14 14:30，与 `b16e9f3` 提交一致（未发现过期产物）。

## 「下一阶段工作清单」（本轮复查发现 → 下一阶段处理）

1. **修 G1（最高优先，视觉/功能回归）**：把 `--nav-h` 的 1024px 媒体查询与 `lg:` 对齐，最简做法是把 `globals.css:26` 改为 `@media (min-width: 64rem)`；把 `.tbl-stack` 的 639px 改为与 `sm:` 同源的 `39.999rem`（或统一用 rem 表达 Tailwind 断点），消除 640–679px 空档。改后补 1024 / 1080 / 1088 / 640 / 680 五档截图与 sticky/scroll 偏移断言到 `smoke.mjs`。
2. **修 G2**：把 `GuideArticle.tsx:166` 的「正文中标"已更正"的条目」改为与折叠注记一致的措辞；给 `noteLines` 中 `corrected` 项恢复可点击的 `#corrections` 链接；评估在正文条目保留一个极小的「已更正」角标（不回到徽章汤）以恢复更正透明性。
3. **S1**：`test_guides.py` 与 P14 报告修正「新增护栏」措辞；把 `full` 常量改为引用 `agy_guides.ISO_NOTE`，并加一条「该字面量在数据中至少出现 1 次」的自检，防止措辞漂移后护栏静默失效。
4. **S2**：为 triage 注记补一条基于 `cites[].quote` 的强逐字校验，或把覆盖从 `lineups[].note` 扩到其余 7 个 section（docstring 已标注边界）。
5. **S3 + P14 自列待办 #4**：处理 methodology ④ 标题/限定语分离、wiki hub 统括 B/C 徽章的自选页例外；17px 下对其余 `min-w` 固定值长表做一轮移动端截图普查。
6. 保持：数据准确性优先；D 级不进 B/C 区（本轮已验证干净）；未完成项不标完成。
