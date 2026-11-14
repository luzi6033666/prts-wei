# 集成方案调研：大盟约→适合叠层（A）与 道中运营攻略（B）

> READ-ONLY 调研，仅产出本报告，不改其它文件。工作目录 /root/prts-wei，Next.js 15 App Router，`output: 'export'` 静态导出（next.config.mjs:3-8，无运行时服务端）。
> 全站分级惯例：B/C = 解包/PRTS 可核实数据；D = 引擎推导或社区经验，未经实测（见 §7）。
> 零现有 URL 变更惯例：docs/reports/P14-phase9-split-and-readability.md:36 —— 静态导出下改既有前缀会牵动 31 页面 + 链接消费者 + sitemap/锚点，故只新增 additive 路由。
> ⚠ **实现前必读 §5.1**：与两位数据产出方核对并核实实际文件后，发现初稿对两个新 JSON 的「落点/文件名/形状」有假设错误，会直接导致 `loadCurated` 拿到 null、build 静默失败；另逐字引文是 `postId` 而 `SourceLinks` 吃 `sourceId`，需 adapter。§5 / §3 / §4 / 推荐方案均已据此修正。

---

## 1. 盟约详情页 / DetailTabs / BondAnalysis：A 的挂点

**页面结构（两处详情页共用同一分析组件）**
- `src/app/[season]/bonds/[slug]/page.tsx:232-238`：`DetailTabs` 的 `data` / `play` 两 tab；`play` 只有一个 `<Section id="analysis">` 包 `AnalysisSlot kind="bond"`。
- `src/app/[season]/guides/bonds/[slug]/page.tsx:27-29`：独立攻略页，同样是 `<AnalysisSlot kind="bond" full />`（full=true 时额外渲染战场站位示例）。两页数据/组件完全一致，仅差 `full`。

**`DetailTabs` 两 tab 的语义（`src/components/DetailTabs.tsx`）**
- `type Tab = 'play' | 'data'`（:5）；hash 选 tab：#data→data，#play/#analysis→play，其它锚点按元素归属切 tab（:19-38）；切 tab 用 `history.replaceState` 不刷新（:40-43）。
- play 面板顶部有固定警告框「本区为攻略内容（D 级…），非解包数据」（:65-68）。
- 详情页传入的 note 即分级标签（bonds/[slug]/page.tsx:234-235）：`playNote="攻略（D）· 引擎推导"`、`dataNote="解包 / PRTS · B/C"`。

**`AnalysisSlot` → `BondAnalysis` 已展示的内容（`src/components/AnalysisSlot.tsx:7-11`、`src/components/analysis/blocks.tsx:55-116`）**
- `BondAnalysis` 读 `loadDerived(season).bonds[id]`（:56-58）即 `bond-guides.json`，是一段 `<EngineNote/>` + 多个 `Sub`：成型条件(:71)、`CommunityBlock`(:72)、`CommunityPairing`(:73)、**最佳附加盟约**(:74 → `comboList(g.bestAdditional)`)、**最佳辅助核心盟约**(:75 → `g.bestCore`)、**叠层干员排行**(:76-79 → `StackerTable`)、**推荐阵容 Routes**(:80-89)、**站位示例 PlacementBoard**(:90-102)、叠层路线 `Phases`(:103)、联动策略(:104-108)、推荐装备(:109-113)。
- `StackerTable`（blocks.tsx:30-53）列「典型/回合、保底/回合、上限、一次性、触发可靠性、是否成员」。
- 盟约详情页 **data tab** 已有 B/C 机制层的两块：Section 05「与其他盟约的干员重合」(bonds/[slug]/page.tsx:113-128，数据来自 `r.bondOverlap`)、Section 04「成员干员」(:90-111)。

**结论 / 建议（A 挂哪里）**
- A 的两层天然映射到**现有的两个 tab**，改动最小且分级最干净：
  - **B/C 机制层 → data tab**：在 Section 05 旁新增「适合叠层的小盟约（机制层·B/C）」。只用确定性数据关系：`r.bondOverlap`（解包成员重叠）与 `analyzePair().sharedOpIds` / `crossStackers`（叠层干员），**禁止**带 `score`/`grade`（那是 D 级评分，见 synergy.ts:8「Scores are guide ratings」）。
  - **D 社区共识层 → play tab / `BondAnalysis`**：在 `CommunityPairing`(:73) 附近新增 `Sub`「大盟约适合叠层（社区共识 · 逐字引文）」，数据来自 `core_bond_stacks.json`（已落盘 `raw/community/research/`，按 10 个 `bond.*` id 建键，见 §5.1 落差1 / A 数据形状），用 `<span className="cb D">` + `Refs`/`ref-note` 锚点；逐字引文的 `postId` 需经 §5.1 的 `postId→sourceId` adapter 才能喂给 `SourceLinks`。
  - 与 `BondAnalysis` 现有的 `bestAdditional`/`bestCore`（:74-75，D 级引擎评分）**并排但分区**，避免把 D 级评分误当 B/C：机制层标 B/C、共识层标 D、引擎评分单独标「引擎推导（D，可解释）」，参照 banPlan 做法（§7）。
- 仅对 10 个 `kind==='core'` 盟约渲染（bonds.json 实测 core=10，additional=16）。

**`BondGuide` 是否已有「推荐搭配/叠层」字段可复用？——有，且已写入 derived**
`src/engine/guides.ts:110-124` 的 `BondGuide` 接口已含：`bestAdditional` / `bestCore`（:112-113，含 `grade/score/reasons/cautions`）、`stackers`（:114，叠层干员）、`genericStackers`(:115)、`lineup.partnerId`(:118)。`src/engine/guides.ts:142-178` `bondGuide()` 计算：`bestAdditional` 取 `kindOf(other)==='additional'` 前 5（:147）、`bestCore` 取 core 前 3（:148）、`partner` 按 core 选 `bestAdditional[0]`（:155）。build 产物 `data/derived/regulation-s1/bond-guides.json` 实测 `bond.egirShip` 已有 5 条 `bestAdditional`（S/A 级 + reasons「共享干员/双向叠层/事件联动」）。
→ **D 级推荐列表无需重算**，直接读 `loadDerived(season).bonds[id].bestAdditional` 即可；B/C 机制层则用 §2 引擎现场确定性计算，二者不能混用。

---

## 2. 叠层/组合引擎：A 的 B/C 层能否确定性计算

**函数签名与返回类型**（`src/engine/`）
| 函数 | 位置 | 签名 → 返回 |
|---|---|---|
| `analyzePair` | synergy.ts:75 | `(d: SeasonData, aId: string, bId: string, cache?) → PairAnalysis` |
| `analyzeAllPairs` | synergy.ts:137 | `(d: SeasonData) → PairAnalysis[]`（guides.ts:565 再导出）|
| `PairAnalysis` | synergy.ts:57-69 | `{ a,b, sharedOpIds, minSlots, minSlotsMilestone, crossStackers[], links[], score, breakdown[], grade, reasons, cautions }` |
| `stackersForBond` | stacking.ts:282 | `(d: SeasonData, bondId, ctxOverrides?) → StackerRow[]` |
| `StackerRow` | stacking.ts:268-280 | `{ opId,name,tier,isMember,explicit,base,elite,otherBondIds,buyPrice,worksInDeck,raw }` |
| `operatorStacking` | stacking.ts:248 | `(op, elite, ctx) → OperatorStacking{byBond:{oneShot,floor,typical,ceiling,reliability}}` |
| `bondGuide` | guides.ts:142 | `(d, bondId, pairs: PairAnalysis[], calcWidth=20) → BondGuide` |
| `stackingOverview` | guides.ts:546 | `(d) → StackingOverview{ fastestPerBond, multiBond, lowCost, highEfficiency, lateBurst, steadiest }` |
| `operatorAdvice` | guides.ts:481 | `(d, op, pairs) → OperatorAdvice{ stacks, stacksElite, combos, strategies, partners, … }` |

**哪些能回答「某核心 × 某小盟约的搭配强度/共享干员/叠层效率」**
- `analyzePair(d, coreId, addId)` → `PairAnalysis`：`sharedOpIds`（共享干员，:81）、`crossStackers[]`（双向/单向叠层者 + `typical` 层/回合，:84-93）、`links[]`（产生→消费事件链，:94-111）、`breakdown[]`（干员重合/交叉叠层/事件联动/叠层效率/成型难度五项，:117-123）、`minSlots`/`minSlotsMilestone`（:112-113）。
  - 其中 `sharedOpIds` + `crossStackers` 是**纯数据关系**（synergy.ts:1-8「data relation」）：只依赖 `d.operators[].bondIds` 与解析后的特质组件 → **可确定性计算，属 B/C**。
  - `score`/`breakdown.value`/`grade` 是引擎评分（synergy.ts:8、:128、:148-155 分位数分级）→ **D 级**，不可进 B/C 层。
- `stackersForBond(d, bondId)` → `StackerRow[]`：某盟约的全部叠层干员与典型/保底层数（确定性，源于特质组件）。
- `analyzeAllPairs(d)` / `bond-guide` 的 `bestAdditional` 已提供「推荐搭配」排序（D 级评分，见 §1）。

**结论**：A 的 B/C 机制层**完全可确定性计算**——用 `getView(season).r.bondOverlap`（成员重叠，B）+ `analyzePair(...).sharedOpIds/crossStackers`（共享干员/叠层干员，B/C）+ `stackersForBond`（叠层干员排行）；无需新数据文件即可展示机制事实。D 级「推荐强度排序」复用 `bestAdditional`/`analyzeAllPairs` 的 grade/score。

---

## 3. 站位/放置引擎与地图展示：B 的阿戈尔最终站位

**引擎（`src/engine/placement.ts`）**
- `FieldLite`(:17-21)：`{ width,height,grid:string[], palette:{ch,kind,deploy,heightType?}[], goals?,spawns? }`；`UnitLite`(:23)：`{ id,name,position,profession,isEgir?,range?,diy? }`；`suggestPlacement`(:29)：`(field: FieldLite, units: UnitLite[], pairs:{back,front}[]) → PlacementResult{ placements, satisfied, unsatisfied, unplaced, notes }`。
- **关键：阿戈尔「大鱼吃小鱼」已内置**（:88-89）：`// a non-阿戈尔 unit standing in front of an 阿戈尔 unit gets devoured` —— 排列「身前」链时，若 `byId.get(ch[i])?.isEgir && !byId.get(ch[i+1])?.isEgir` 则 `s -= 1`。`isEgir` 由 `o.bondIds.includes('bond.egirShip')` 判定（blocks.tsx:94）。
- range 数据来自 `d.season.ranges`（schema.ts:206-207 `ranges: Record<string,[row,col][]>`），operator `rangeIds.base`（schema.ts:122-123）。

**复用组件**
- `src/components/PlacementBoard.tsx:9-38`：`(field, placements, names, cell?)` 服务端/客户端通用 SVG，叠加干员名 + 朝向箭头 → **最适合「最终站位配图/格子」**（blocks.tsx:90-102 已用它渲染盟约攻略页的「理论最优阵容站位示例」，full 分支）。
- `src/components/MapGrid.tsx:22-50`：静态战场格子（`f: MapField`），用于 `maps/[slug]/page.tsx:34`、`maps/page.tsx:34` 的地图预览；不含干员放置，只画地形/预置装置。

**地图页如何展示**：`src/app/[season]/maps/page.tsx:12-43`（列表 + 场地1 `MapGrid` 缩略）、`src/app/[season]/maps/[slug]/page.tsx:25-61`（`Field` 逐场地画 `MapGrid cell=30` + 坐标/部署格数/整备段）。二者都只读 `d.maps`，**不含站位叠加**。

**maps.json 格子字段结构**（`data/seasons/regulation-s1/maps.json`，schema `src/lib/schema.ts:276-295`）
```
MapField: { index, levelId, width, height,
  palette: [{ ch, tileKey, kind, deploy:'any'|'melee'|'ranged'|'none',
              buildableType, heightType, passableMask, blackboard, terrainName }],
  grid: string[],            // 每行字符串，字符索引 palette.ch；r=行(顶0) c=列(左0)
  spawns, goals, teleIn, teleOut: [number,number][],
  benchSegments, equipSegments, deployCounts, units, routes, options, playerSideMasks }
GameMap: { id, code, fields: MapField[], … }  (schema.ts:297-309)
```
`FieldLite` 是 `MapField` 的精简投影；blocks.tsx:91-94 示范转换：`const m=d.maps?.[0]; const f=m?.fields[0]` 再 `suggestPlacement(f, units.map(...range...), t.pairs??[])`。

**结论**：B 的「最终站位」复用 `PlacementBoard`（server 组件，直接给 `placements`）+ `MapField→FieldLite` 投影 + `suggestPlacement(..., pairs)`；阿戈尔把 units 的 `isEgir` 置 true 即自动应用「大鱼吃小鱼」约束。若只需静态格子示意，用 `MapGrid`；若要画干员与朝向，用 `PlacementBoard`。
- **⚠ 数据边界（据 general-purpose-2 核对，勿把示意图当成语料事实）**：`run_guides.json` 的阿戈尔内容是 **D 级逐字文本规则，不是结构化格子坐标**——没有 `opIds`、逐格坐标、`{back,front}` pairs、朝向角度，按「数据准确性优先」铁律不能编。要画 `PlacementBoard` 只能：干员名经 `aliases.json`/`operators.json` 映射出 `opIds`、`isEgir` 由 `bondIds.includes('bond.egirShip')` 派生（blocks.tsx:94）、位置让 `suggestPlacement` **算示意**；格子必须标「示意，不考虑攻击范围」，把 `aegirPositioning.rules[].text + cites` 作为 `ref-note` 附在旁边，**不得声称格子坐标/朝向来自语料**。详见 §5.1。

---

## 4. 社区流派详情页 / GuideArticle：B 做成新页 / 增强 / 新 tab？

**现状**
- `src/app/[season]/guides/community/[slug]/page.tsx:20-29`：`loadCommunity(season)` 取 item → `loadGuide(season, it.id)` → `<Section><GuideArticle/></Section>`；页尾有「查看逐条结论与原文引用」链接指向 `/…/claims/`（:28）。
- `src/components/analysis/GuideArticle.tsx`：`Guide` 接口(:17-34) 含 `core_idea/lineups/timeline/key_operators/equipment/placement/variants/cautions/videos/credits`，`SECTIONS`(:39)；`loadGuide`(:41-44) = `loadCurated('guides.json')`；渲染用 `<H>` 标题（无 section `id`，仅文末 `#credits` :153、`#corrections` :164、逐句 `Refs` 锚点 `#cr-n` :59、每节 `SectionNotes` 用 `<details className="ref-note">` :78-84）。
  - `timeline`(:120-127) 表 `when/do`、`lineups`(:106-118) `stage/operators`、`placement`(:140) `text` —— **都是散文文本**，非结构化。

**分级先例（可照抄护栏，但不要照抄抽取逻辑）**：`src/engine/banPlan.ts` 的 `HONESTY CONTRACT`(:4-17) 与 `ScanCard`(:37-47)：`scanCard(g)`(:138-146) 从 **guides.json 的 `PlaybookLike`** 纯抽取 `grabs`/`tempo`/`stackers`，空值→未知，但**返回不含 `cites`，且 `slice(0,6/6/4)` 截断**；`src/components/BanPlanner.tsx:32-…` `ScanCardView` 把这三块渲染成结构化卡片；产物在 derived `strategy-affinity.json` 的 `scanByStrategy`（build-analysis.ts:41-42）。
- **⚠ 不要退回对 guides.json 重跑 `scanCard()`**：`run_guides.json` 与它同源但更全、不截断、**每行带逐字 `cites`**；重跑会丢掉逐字引文，违反 D 级铁律。应**直接消费 `run_guides.json`**（薄 adapter 或直接渲染）。若想白嫖 `ScanCardView`，可从 `stayRounds`/`phaseGrabs` 组一个 `ScanCard` 形状对象，再把 `cites` 另用 `Refs`/`ref-note` 渲染，切勿让 `cites` 消失。字段映射见 §5.1。

**三种方案权衡**
| 方案 | 评价 |
|---|---|
| 增强 `GuideArticle` | 会把结构化数据与「整理改写」散文混进同一篇（P14 分拆教训：可读性/单一职责），且 `run_guides.json`（`archetypes[]`）形状与 `Guide` 不同 → 不推荐 |
| 在社区详情页新增 tab | 该页当前**没有** `DetailTabs`，要新引入；且仅覆盖单流派，缺 33 篇的总览入口 → 次选 |
| **新增 additive 路由** | 与「零 URL 变更」一致、与既有 D 级内容分区、便于按核心盟约/流派建总览与深链 → **推荐** |

**URL 建议（纯 additive）**
- `/[season]/guides/run/` —— 道中运营总览（按 10 核心盟约或 33 流派分组，链接到明细）。
- `/[season]/guides/run/[slug]/` —— 单流派结构化道中页（slug 复用 `community.<id>` 去前缀，与 community 路由一致）。
- 不改 `/[season]/guides/community/[slug]/`；只在该页 :28 旁**加一个 additive 链接**「道中运营（结构化）→」。
- `generateStaticParams` 复用 `loadCommunity(season).items`（community/[slug]/page.tsx:11-12 模式），或 `run_guides.json` 的 `archetypes[].archetypeId`（**它是数组、非 items 对象**，见 §5.1 落差2）。
- 若 A 也要总览页，同理 `/[season]/guides/core-stacks/`（additive hub，类似 `/[season]/wiki/`）。

**B 单页渲染建议（字段对齐 `run_guides.json` 的真实形状，见 §5.1）**：四块分别读 `archetypes[i].stayRounds` / `phaseGrabs` / `finalLineup` / `finalPlacement` / `unknown`；逐字 `cites:{postId,quote}` 一律用 `GuideArticle` 的 `Refs`/`SectionNotes`/`#cr-n` 与 `SourceLinks`（GuideArticle.tsx:56-85,153-162、community.tsx:38-50）渲染。最终阵容：`finalLineup.operators` 是**干员名数组**（非 opIds，且 note 已注明「9~11 人为候选/替补、非同时上场 8 人」），要复用 `LineupCard`/`Routes`（common.tsx:61-145）需先经名字映射成 opIds 并注明是候选池；否则直接用名字卡 + note 更诚实。最终站位：散文规则 + `PlacementBoard` 示意 + `ref-note`（§3 数据边界）。`unknown[]` 用 `Missing`/`Unknown` 显式标未知。

---

## 5. 数据层：新 curated 文件如何加载

**加载器**
- `src/lib/data.ts:63-66` `loadCurated<T>(seasonId, file, fallback)`：读 `data/curated/<season>/<file>`，不存在返回 fallback（同步 fs，build 期）。
- `src/lib/derived.ts:22-33` `loadDerived(season)`：读 `data/derived/<season>/`（bond-guides.json 等，D 级引擎产物）。
- `src/lib/view.ts:13` `getView(season) → { d, r }`（`r` 含 `bondOverlap` 等关系表，`src/lib/relations.ts:40-72` 构建）。

**已有 curated 如何被组件读（范例）**
- `src/components/analysis/community.tsx:29-32` `loadCommunity`：`loadCurated<CommunityFile|null>(season,'community.json',null)`（server 组件直接读）。
- `src/components/analysis/GuideArticle.tsx:41-44` `loadGuide`：`loadCurated<{items:Guide[]}|null>(season,'guides.json',null)`。
- `SourceLinks`/`economyClaims`（community.tsx:39,213-218）读 `sources-extra.json` 作引文来源表。

**静态 JSON 路由模式**（仅客户端长列表用）
- `src/app/derived-data/[season]/[file]/route.ts:9-39`：`dynamic='force-static'` + `generateStaticParams` + `dynamicParams=false`，产 `pairs.json`（紧凑视图），供 `CombosBrowser` 客户端 fetch。
- `src/app/calc-data/[file]/route.ts:9-38`：同上，产 `<season>.json` 精简 payload，供 `Calculator` web worker。
- 二者都是 `Response.json(...)`，不依赖运行时服务端；静态导出时写成 out 下的 JSON 文件。

**新文件结论（已据实际文件核实修正，见 §5.1）**
- 两个新 JSON 是人工/语料整理的研究层（D 级），**不是**引擎产物（derived 目录由 `npm run build:analysis` 每次重算，build-analysis.ts:1-47），因此**目标落点应是 `data/curated/regulation-s1/`**，由 server 组件 `loadCurated<T>(season, file, fallback)` 在 build 期读盘（仿 `loadCommunity`/`loadGuide`），静态导出无需客户端 fetch。
- **但产出方实际写的是 `raw/community/research/run_guides.json`（research 目录 + 下划线文件名），与 `loadCurated(season,'run-guides.json')` 期望的 `data/curated/regulation-s1/run-guides.json`（curated 目录 + 连字符）在「目录」和「文件名」两处都不同** → 按现状调用会拿到 `fallback=null`、build 静默失败。该差异需 team-lead 在实现阶段统一（复制/改名/改加载路径三选一），详见 §5.1 落差1。
- A 的 B/C 机制层**不需要新数据文件**：现场用 `getView().r.bondOverlap` + `analyzePair()` 确定性计算（§2）；若想缓存，可在 `build-analysis.ts` 追加一个 derived 文件（照 :23-24 写 bonds 的模式）。
- `archetypes` 是**数组**、每项自带 `archetypeId`（与 guides.json/community.json 的 `community.001…033` 一致）；按 id 查只需加载时 `Object.fromEntries(archetypes.map(a=>[a.archetypeId,a]))` 一行，不改数据。slug 去前缀可直接复用 `communityHref`（community.tsx:174）。

### 5.1 与数据产出方核对后的落差与修正（实现前必读）

数据来源：general-purpose-1/-2 的对接消息 + 本机核实两个文件（`run_guides.json` `_meta.verified 1162/1162, failed:0`；`core_bond_stacks.json` `_meta.verified 111/111, removed:0`）。

**落差1 · 落点/文件名（最关键的 build 阻断项）—— 两文件均已落盘、同落差**
- 已落盘：`raw/community/research/run_guides.json`（476 KB，B 功能）与 `raw/community/research/core_bond_stacks.json`（51 KB，A 功能），**均为下划线文件名**；`raw/` 属研究原始资料，不在 `data/` 加载树内。
- 期望：`data/curated/regulation-s1/<连字符名>.json`。`loadCurated`（data.ts:63-66）拼的是 `path.join(DATA_DIR,'curated',seasonId,file)`，`DATA_DIR=<cwd>/data`，**根本不会去 `raw/` 找**；本机 grep 确认 `src/` 与 `scripts/build/*.ts` 里**没有任何 loader 读 `raw/`**。
- 两位产出方授权均为「只写一个新文件」，不能自行复制/改名/改 loader；需 **team-lead 在实现阶段决策**：(a) 复制/改名到 `data/curated/regulation-s1/<统一连字符名>`；(b) 新增一个读 `raw/` 的 fs loader（build 期 server 组件 `fs.readFileSync(process.cwd(),…)` 可行，现成 data.ts 即如此）；(c) 其它。两文件建议一起定、命名前后一致。
- ⚠ 注意：`raw/community/corpus/corpus_index.json`（出处索引，见下「出处链路」）也在 `raw/`，同样不在加载树内，若实现层要用它兜底 url，须一并纳入上述 (b) 的 loader 决策。

**落差2 · 形状（B 文件）**：`run_guides.json` 是 `{_meta, archetypes:[…], aegirPositioning}`，`archetypes` 为数组（33 项），每项 `{archetypeId, name, stayRounds, phaseGrabs, finalLineup, finalPlacement, unknown}`，**不是按 archetypeId 建键的对象**。加载侧转 map 即可（见上），不需改数据。

**A 数据形状（`core_bond_stacks.json`，已核实）**：`{_meta, <10 个核心盟约 id>: {name, pairs[]}, …}`，**直接按 10 个 `bond.*` id 建键**（`bond.egirShip`…`bond.yanShip`，10 键齐全），`r.bond.get(id)` 可直接定位，**无需 archetypeId 映射、不走 community.json**。每键 `pairs[]`，每个 pair = `{additionalBondId(16 个小盟约 id), name, evidenceLevel, postCount, quotes:[{postId, quote}]}`；共 64 pair（50 strong + 14 weak）、111 条逐字引文，`_meta.verified={totalQuotes:111, verbatimPass:111, strictPass:111, removed:0}`。
- **分级干净**：`_meta.grade='D'`；pairs 内**无** B/C 机制层字段（无 sharedOpIds/crossStackers/stackers/bondOverlap）、**无**引擎评分（无 score/S·A·B·C grade）。`evidenceLevel` 只是 **D 级共识内部的证据强弱**（strong=明确推荐句 / weak=仅共现），**不是** B/C confidence、也不是引擎 grade → 与 §7 两层物理分区不冲突，实现时按 D 级共识内部强弱展示即可，别误标成 B/C。缺失推荐句的盟约如实标 weak、不猜测。

**字段映射（B 文件真实形状 ↔ 初稿误写的 ScanCard 关系）**
| 初稿所述 | 真实字段 | 说明 |
|---|---|---|
| `scanCard().tempo` | `stayRounds[].{when,do,cites}` | 停留回合/升本节奏；`run_guides` 每行带逐字 cites |
| `scanCard().grabs/stackers` | `phaseGrabs[].{phase,operators[],why,source,cites}` | `source:'key_operators'`=核心/终端/必抓/叠层手，`source:'lineups'`=阶段+抓位；**多了 phase 维度**、已映射到 lineups 阶段 |
| （第四块） | `finalLineup:{operators[],note,cites}` | `operators` 是**干员名数组非 opIds**；note 含人数复核「候选/替补、非同时上场 8 人」 |
| （第四块） | `finalPlacement:[{text,cites}]` | 散文站位规则 + 逐字 cites |
| — | `unknown[]` | 缺失项显式标未知 |
| — | `_meta.verified` | 1162/1162 逐字校验通过 |
`cites` 形状 `{postId, quote}`；与 `GroundedClaim.evidence[]`（community.tsx:12）、`SourceLinks`（:38）同源，可复用来源表 `sources-extra.json`。

**出处链路 adapter（A/B 两文件通用，最易踩的实现坑）**
- 两个新文件的逐字引文都是 **`{postId, quote}`**；但 `GroundedClaim.evidence[]`（community.tsx:12）是 `{sourceId, quote}`，`SourceLinks`（community.tsx:38-45）按 `extra.find(x=>x.id===r.sourceId)` 查 `sources-extra.json`（实测 4399 条）。**直接把 `postId` 当 `sourceId` 喂进去会全部查不到**。
- 转换规则（general-purpose-1 对 skland/bili/skimg 三前缀实测通过，`skimg` 必须保留 `_页序号`）：`sourceId = 'src-' + postId.replace(':','-')`。例 `skland:6478084`→`src-skland-6478084`、`bili:BV15KWb6NE4E`→`src-bili-BV15KWb6NE4E`、`skimg:6478319_1`→`src-skimg-6478319_1`。
- **覆盖率实测**：A 文件引用 59 个不同 postId，54 个命中 sources-extra.json 拿到 url/name/version；**5 个未命中**：`bili:BV1CUWU6TEAu`、`bili:BV1cyWG6NEcX`、`skland:6474611`、`skland:6480412`、`skland:6480520`。这 5 条在 `raw/community/corpus/corpus_index.json`（**按 postId 建键**的对象，每条 `{url,title,author,date,text}`）里都有完整 url（如 `https://www.skland.com/article?id=6474611`、`https://www.bilibili.com/video/BV1CUWU6TEAu`），**不需编造**。兜底**以 corpus_index 按 postId 直取为准**；「由 postId 模板推导 url」的写法（易漏 `https://www.`、host 不确定）已被产出方作废，勿采用。
- 兜底：`SourceLinks` 查不到时本就降级显示 sourceId 文本（community.tsx:45 `s?.name ?? r.sourceId`），不会造假。建议实现层对这 5 条 fallback 到 `corpus_index.json` 按 postId 直取的 url，或由 team-lead 补进 `sources-extra.json`；注意 corpus_index 在 `raw/`、同样不在加载树内（见落差1）。

**阿戈尔数据边界（见 §3）**：`aegirPositioning = {summary, rules[8], specialPosts(按 postId 键，4 帖齐), mapRefs(B 级解包字段，只列不推断), grade}`；`rules[].{text,cites}` 覆盖大鱼吃小鱼数值表、箭头=朝向、食物链方向防阻挡骤减、道中 2吞/3吞、衔尾蛇/一字长蛇、鱼头鱼尾、吞噬顺序、克莱门莎坑位/口字阵最左鱼尾等。阿戈尔流派明细：community.018 最终阵容 8 人（克莱门莎/浊心斯卡蒂/水月/歌蕾蒂娅/乌尔比安/斯卡蒂/安哲拉/帕拉斯）、community.014 6 人、community.006 仅「克莱门莎」且无 placement。**没有 opIds/坐标/pairs/朝向角度**，`PlacementBoard` 只能算示意（§3）。

**分级**：全 D；`mapRefs` 标 B 且注明来源文件、明确不作站位推断 —— 符合 §7 两层分离。

**待 team-lead 确认项（两位产出方均只授权「写一个新文件」，不自行复制/改名/reshape/补字段）**：
1. 两文件落点/命名统一（落差1，三选一）；`corpus_index.json` 是否纳入 loader。
2. 是否要产出方 reshape：B 加 `byArchetypeId`/字段别名/opIds，A 补 `sourceId`/`url` —— 纯查表/改名、不产生新事实，但会偏离既定 schema、且 A 需重跑 111 条 verbatim 校验；**否则建议实现层用 adapter 消化**（`archetypes[]→byArchetypeId` 一行、`postId→sourceId` 一行），保持 D 级逐字引文与已校验结果原样。
3. 5 个未命中 sources-extra.json 的帖子：补进 `sources-extra.json`，还是实现层 fallback 到 `corpus_index.json` 按 postId 直取的现成 url（**模板推导已作废**；`SourceLinks` 本就降级显示 sourceId，不会造假）。两者都依赖落差1 解决 `raw/` 不在加载树的问题。

---

## 6. 导航 / 入口 / sitemap

- `src/components/SiteNav.tsx:8-10`：分组常量 `WIKI_LINKS / GUIDE_LINKS / TOOL_LINKS`；`NAV_GROUPS`(:20-24) 消费它们；`ALL_SEASON_KEYS`(:16-18) 用于切赛季保留当前分区（`switchTo` :36-40）。
  → 新增入口：在 `GUIDE_LINKS` 追加 `['guides/run','道中运营']`（及可选 `['guides/core-stacks','大盟约叠层']`）；**必须同步把新键加入 `ALL_SEASON_KEYS`**（否则切赛季丢分区）。
- `src/app/[season]/guides/page.tsx`：入口区可加一条 banner（仿 ban 位 :51-58、社区流派 :78-81）或 `QuickCard`(:14-27)，`<Section code="…">` 现有 01~05(:83,107,123,132,145) 后追加新 `Section`。
- `src/app/sitemap.ts:9` `SECTIONS` 数组：追加 `'guides/run/'`（及 `'guides/core-stacks/'`）；明细页按 :18-27 的循环模式追加（bonds/strategies/maps 那样逐条 push）。
- 可选：`src/app/search-index/[file]/route.ts`（:1-…）若要让新页可被搜索，按现有 `buildSearchIndex(d)` 追加 doc；`src/components/SeasonHome.tsx:47-51` 的 GUIDES 卡片文案可补一句，非必须。
- 入口链接遵守 `trailingSlash: true`（next.config.mjs:5），用 `/[season]/guides/run/<slug>/` 形式；`href` 生成器见 `src/lib/format.ts:135-140`（仅 bond/op/strat/equip，新路由可手写或用 `communityHref` 风格）。

---

## 7. 分级护栏惯例（B/C 与 D 分开，file:line 举例）

1. **tab 级分隔**：`DetailTabs` play 面板固定 D 级警告框（`src/components/DetailTabs.tsx:65-68`）+ 详情页 note「解包 / PRTS · B/C」vs「攻略（D）· 引擎推导」（`src/app/[season]/bonds/[slug]/page.tsx:234-235`）。
2. **数据侧标记**：`ConfidenceBadge`（`src/components/ui.tsx:34-38`，B/C 级 + 交叉核实）、`GuessBadge`（ui.tsx:40-42，C 级「推测」，用于 bonds/[slug]/page.tsx:156,169）、`DevData`（ui.tsx:118-130）折叠原始解包键名。
3. **攻略侧标记**：`EngineNote`（`src/components/analysis/common.tsx:22-31`，`D` 角标 +「引擎推导，未经实测」）、`GradeTag`（common.tsx:47-50，组合评分分级 S/A/B/C = D 级攻略评分）、`<span className="cb D">`（blocks.tsx:140,208；community.tsx:133）。
4. **逐字引文/注记**：`GuideArticle.tsx` 的 `Refs`(:56-62)、`SectionNotes` `<details className="ref-note">`(:72-85)、`#cr-n` credits(:153-162)；`GroundedList`（community.tsx:89-125）逐条 claim + `evidence[].quote` + `数值已核对`。
5. **最佳先例（A 两层分离直接照抄）**：`src/engine/banPlan.ts:4-17` HONESTY CONTRACT —— 正式排序只用 B/C 解包证据链、D 级社区内容进默认折叠面板；对应 UI `src/components/BanPlanner.tsx:15-29` `EvidenceList`（每行 `<span className={'cb '+e.grade}>` B/C + 逐字 text）、`:32-…` `ScanCardView`（`<span className="tg w">D 级</span>` + 缺失→`Unknown`）、`:211-212`「排序依据：B/C 解包数据 · 评分为引擎推导（D，可解释）」、`:287-297` 社区说法默认折叠。

**结论**：A/B 的 D 层一律 `cb D` / `EngineNote` / `ref-note` 三件套 + 逐字引文 + 缺失标未知（遵数据准确性优先）；A 的 B/C 层用 `cb B`/`cb C` + `ConfidenceBadge`/`GuessBadge`，两层用类似 tab / 分区 / 折叠面板物理隔开，禁止把 D 级 grade/score 混入 B/C 区。

---

## 推荐集成方案（小结）

**A 大盟约→适合叠层（10 个 core）**
- 挂点：**盟约详情页 `[season]/bonds/[slug]/page.tsx`**（仅 `kind==='core'` 渲染），两层用现有 `DetailTabs` 物理隔开：
  - B/C 机制层 → **data tab**，紧邻 Section 05 新增「适合叠层的小盟约（B/C）」：数据来自 `getView().r.bondOverlap` + `analyzePair(d,core,add).sharedOpIds/crossStackers` + `stackersForBond(d,add)`（§2 确定性关系，不带 grade/score）。
  - D 社区共识层 → **play tab / `BondAnalysis`**（blocks.tsx:55），新增 `Sub`「社区共识 · 适合叠层（逐字引文）」，读 `core_bond_stacks.json`（按 10 个 `bond.*` id 建键、pairs[]、quotes[{postId,quote}]，见 §5.1），`cb D` + `Refs`/`ref-note`；`evidenceLevel` 只作 D 级共识内部强弱标注、勿误标 B/C；`postId→sourceId` 走 §5.1 adapter。
  - D 引擎推荐列表 → 直接复用 `loadDerived().bonds[id].bestAdditional`（guides.ts:112-113，已算好），与共识层并排但标「引擎推导（D）」。
- 可选 additive 总览 `/[season]/guides/core-stacks/`（10 盟约矩阵入口，照 `/[season]/wiki/`）。
- 复用函数：`analyzePair`/`analyzeAllPairs`（synergy.ts:75,137）、`stackersForBond`（stacking.ts:282）、`bondGuide.bestAdditional`（guides.ts:147）；复用组件：`BondLink`/`GradeTag`/`EngineNote`（common.tsx）、`StackerTable`（blocks.tsx:30）、`CommunityPairing`（community.tsx:199）。
- **确定性(B/C)**：成员重叠、共享干员、叠层干员、事件链路 → 现场算；**必须走语料(D)**：社区共识逐字引文、引擎 S/A/B/C 评分排序。

**B 道中运营攻略（33 篇 + 社区语料，D 级）**
- 挂点：**新增 additive 路由 `/[season]/guides/run/`（总览）+ `/[season]/guides/run/[slug]/`（单流派结构化页）**；不改 `guides/community/[slug]/` 与 `GuideArticle`，只在其 :28 旁加一个 additive 入口链接。理由：结构化四块（停留回合/分阶段抓位/最终阵容/最终站位）尤其阿戈尔站位配图与散文文章职责不同（P14 分拆教训），且需总览入口。
- 数据：产出方写的是 `raw/community/research/run_guides.json`，**需 team-lead 先统一到 `data/curated/regulation-s1/` 或改 loader**（§5.1 落差1），之后用**服务端 `loadCurated` 直接读**（静态导出 build 期）；形状是 `archetypes[]` 数组，加载时转 `byArchetypeId` map（§5.1 落差2）。不需要客户端 JSON 路由（除非做交互筛选）。
- **直接消费 `run_guides.json` 的真实字段**（§5.1）：`stayRounds`/`phaseGrabs`/`finalLineup`/`finalPlacement`/`unknown` + 每行 `cites`。**不要**重跑 `scanCard()` 抽 guides.json（会丢 cites）；`ScanCard`/`ScanCardView`（banPlan.ts:37-47、BanPlanner.tsx:32）只借形状/护栏，cites 另用 `Refs`/`ref-note` 渲染。`LineupCard`/`Routes`（common.tsx:61-145）需先把 `finalLineup.operators`（名字数组、候选池）映射成 opIds，否则用名字卡 + note 更诚实。
- 阿戈尔最终站位：`PlacementBoard`+`suggestPlacement`（placement.ts:29，:88-89 内置大鱼吃小鱼）+ `MapField→FieldLite` 投影（blocks.tsx:91-94），但**格子是 `suggestPlacement` 算的示意**（§3 数据边界）：opIds 经名字映射、`isEgir` 派生，坐标/pairs/朝向一律不来自语料；`aegirPositioning.rules[].text+cites` 作 `ref-note` 附旁。
- 逐字引文护栏复用 `GuideArticle` 的 `Refs`/`SectionNotes`/`#cr-n`（GuideArticle.tsx:56-85,153-162）+ `SourceLinks`（community.tsx:38-50）。
- 全部 **D 级**：逐字引文 + `cb D`/`ref-note` + `unknown[]` 缺失标未知；`mapRefs` 标 B 且不作站位推断；最终站位图标「示意，不考虑攻击范围」（blocks.tsx:96 既有措辞）。

**新增文件清单（实现阶段，不在本次调研）**
- 数据（**⚠ 落点/命名待 team-lead 统一，见 §5.1 落差1**）：两文件均已落盘 `raw/community/research/`——`run_guides.json`（B，下划线，476KB，`archetypes[]`）与 `core_bond_stacks.json`（A，下划线，51KB，按 10 个 `bond.*` id 建键）。目标应为 `data/curated/regulation-s1/` 下由 `loadCurated` 读取的两个 `*.json`，文件名在实现阶段定（连字符 vs 下划线二选一并前后一致）；`raw/community/corpus/corpus_index.json`（出处索引）若用于兜底 url，需一并纳入 loader 决策。
- **实现阶段前置决策（最高优先）**：(1) 两文件落点/命名统一；(2) `archetypes[] → byArchetypeId` 的 adapter（或产出方 reshape，需 team-lead 点头）；(3) 阿戈尔 `PlacementBoard` 是否出示意图及如何标注「示意」。
- 组件（建议）：`src/components/analysis/CoreBondStacks.tsx`（A 两层区块）、`src/components/analysis/RunGuide.tsx`（B 结构化页）；阿戈尔站位用现成 `PlacementBoard`。
- 页面（additive）：`src/app/[season]/guides/run/page.tsx`、`…/run/[slug]/page.tsx`；可选 `…/core-stacks/page.tsx`。
- 改动（非新增）：bonds/[slug]/page.tsx（注入 A 区块）、blocks.tsx（BondAnalysis 注入 D 共识 Sub）、community/[slug]/page.tsx:28（加 B 链接）、SiteNav.tsx:9,16-18、guides/page.tsx（加 Section/banner）、sitemap.ts:9、可选 search-index/[file]/route.ts。
- 分级铁律：B/C 层不出现 grade/score；D 层一律逐字引文 + 未知标注；两层物理隔开（参照 banPlan HONESTY CONTRACT）。
