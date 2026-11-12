# P5 网站报告：图鉴与浏览部分（site-builder）

> 日期：2026-11-12｜范围：src/app/**（不含 guides/、calculator/）、src/components/**、src/lib/view.ts、src/lib/search.ts、src/lib/format.ts
> 构建：`npm run typecheck` 通过；`npm run build` 通过（含 lead 的攻略/计算器页共 850 个静态路由，out/ 中 843 个 HTML + 3 个搜索索引 JSON）。

## 1. 路由清单

| 路由 | 说明 | 静态页数 |
|---|---|---|
| / | 当前赛季（index.current）首页 | 1 |
| /[season]/ | 赛季首页：名称/序列/阶段；开放时间表（计划与实际分列，带可信度与备注，未公布显示“未公布”）；数据规模；核心/附加盟约卡片；推荐体系入口卡（只链接 guides/，不展示结论）；数据完整性（校验报告各级计数 + buildIssues）；最近更新（数据版本、客户端版本、解包提交、最近核实日期）；高关联度干员/策略（注明排序依据，不是使用率） | 3 |
| /[season]/bonds/ | 盟约图鉴 | 3 |
| /[season]/bonds/[slug]/ | 盟约详情 | 67（26+23+18） |
| /[season]/operators/ | 干员图鉴 | 3 |
| /[season]/operators/[slug]/ | 干员详情 | 360（143+121+96） |
| /[season]/strategies/ | 策略图鉴 | 3 |
| /[season]/strategies/[slug]/ | 策略详情 | 131 |
| /[season]/equipment/ | 装备图鉴 | 3 |
| /[season]/equipment/[slug]/ | 装备详情 | 175 |
| /[season]/events/ | 机变阶段，按 group 分组，全部显示 C 徽章；每条有锚点（#event.xxx），供搜索结果跳转 | 3 |
| /[season]/modes/ | 模式一览 + 商店等级表 | 3 |
| /[season]/graph/ | 数据关系图（支持 ?focus=<id>） | 3 |
| /search/ | 全站搜索（支持 ?q= / ?tag= / ?season=） | 1 |
| /search-index/<season>.json | 构建时生成的精简搜索索引（静态 Route Handler） | 3 |
| /sources/ | 来源清单 + A/B/C/D 等级说明 | 1 |
| /data-status/ | 校验报告分赛季统计、未解析叠层特质干员列表、data-completeness.md §3“尚未获取的数据”常量表 | 1 |
| /methodology/ | 数据来源、可信度、“评分≠游戏内属性”、版权说明；算法说明留给 lead 补充 | 1 |
| 404 | not-found.tsx | 1 |

所有动态路由都设了 `dynamicParams = false`，generateStaticParams 覆盖 data/index.json 中的全部赛季。历史赛季（alliance-1/2）的页面完整可用；[season]/layout.tsx 在非当前赛季顶部显示醒目的“历史版本”横幅（season.note）。

## 2. 页面内容要点（与需求逐项对应）

- **盟约详情**：激活人数、phaseCounts（标注为 bondPhaseCountList 原值，不作解释）、activeCondition 原值 + 中文解释（带“推测”徽章）、activeType/activeInDeck/noStack 原值；效果以 PRTS 公式文本为主、游戏原文次之；params 表（base/perStack/max，max 为空时显示“表内未写明”）+ formulaCheck（“公式已与游戏数值核对 n/n”）；blackboard 原值折叠表；层数里程碑；成员干员（按阶级排序，含星级/职业/特质类型/其它盟约）；叠层干员（bondStackers，显示命中该盟约的组件原文，区分成员/外部）；干员重合（bondOverlap，列出共享干员）；关联策略（区分“解包声明”和“文本点名”）；关联装备（区分主题/文本引用，主题注明推测）；机制未知项区块；启用该盟约的模式；来源与可信度。
- **干员详情**：严格分区——①卫戍协议专属特质（普通/精锐原文；结构化组件表：效果类型、触发时机、事件、目标模式与目标盟约、数量、上限、需已激活、临时、每次事件、整备区生效、原文片段；注明“由特质文本解析，已与游戏 blackboard 数值核对”；如果校验报告标记 trait-unparsed，会显示警示）②所属盟约 ③干员原本技能（普通/精锐默认技能、技能等级、技力、回复方式、持续、默认模组）④养成状态与价格 ⑤关联策略 ⑥特质涉及装备 ⑦`<section id="analysis">` + AnalysisSlot ⑧来源。
- **策略详情**：发起人、初始生命、通用/盟约关联、主动/被动、消耗、可用次数（ROUND_RESET → “每回合可用 N 次”；ALL_LIMIT/COOLDOWN 显示原值并标“推测”）、目标、解锁条件（null 显示“表内无解锁条件”）、效果、关联盟约、点名干员/装备、禁用模式（inactiveModeIds → 模式名 + 代码）、解包参数原值、AnalysisSlot、来源。
- **装备详情**：等阶、售价、商店隐藏、基础/进阶效果、PRTS 原文、合成（with/result，以及反查“由哪些装备合成而来”）、主题盟约（themeBondId，注明“解包字段 giveBondId，语义为推测：装备的盟约归属”）、赋予盟约（canGiveBond）、产出/引用该装备的干员特质原文、关联策略、AnalysisSlot、参数原值、来源。
- **高关联度**（首页）：干员 = 所属盟约数 + 特质点名叠层的盟约数 + 点名该干员的策略数 + 特质涉及装备数；策略 = 关联盟约数 + 点名干员数 + 涉及装备数。页面写明了这不是使用率，并说明本站没有使用率数据。

## 3. 组件清单（src/components）

| 组件 | 类型 | 用途 |
|---|---|---|
| ui.tsx | server/client 通用 | Panel（斜切角线框卡片）、Section、ConfidenceBadge（A/B/C/D 配色，title 显示含义；crossVerified → “已交叉核实”）、GuessBadge（“推测”）、Missing（统一的“未知/未公布/未收录”）、ProfBadge、TierBadge（卫戍阶级）、Rarity（星级）、Tag、Stat、KV、TableWrap（横向滚动）、GameText（保留换行，高亮【盟约】与 <条件>）、PageHead |
| BondChip.tsx | 通用 | BondChip / BondBlock（盟约首字色块，代替官方图标）、EntityLink |
| Sources.tsx | server | SourceList（按 sources.json 解析 sourceId）、Provenance |
| AnalysisSlot.tsx | server | lead 实现（读 data/derived），site-builder 不修改；盟约/干员/策略/装备详情页均在 #analysis 区块渲染 |
| MechanicsBlock.tsx | server | 读取 mechanics.json（{_meta, items}）：MechanicsBlock（盟约页）、MechList（通用列表，含证据/影响/来源折叠）、mechFor（按 subjectIds 筛选）；文件不存在时显示“机制语义研究进行中” |
| SeasonHome.tsx | server | 首页与赛季首页 |
| SiteNav.tsx | client | 顶部导航、赛季切换器（切到历史赛季时选择框变为橙色；切换时保留当前栏目）、手机端折叠菜单 |
| filters.tsx | client | SearchBox、Seg、Select、FilterBar、ResultCount |
| BondsBrowser / OperatorsBrowser / StrategiesBrowser / EquipmentBrowser | client | 各图鉴的筛选与列表（只接收精简字段） |
| GraphExplorer.tsx | client | SVG 关系图 |
| SearchClient.tsx | client | 搜索界面 |

颜色配置：src/lib/format.ts 的 CORE_BOND_COLORS（核心盟约固定颜色，含历史赛季的拉特兰）；附加盟约统一使用中性灰。全站不使用任何官方图片或外链字体，只用系统字体栈。

## 4. 筛选与搜索能力

- **盟约图鉴**：全部/核心/附加 tab；名称 + 效果文本关键词搜索；激活人数；有无层数里程碑（every_layers/reach_layers）。卡片显示成员数、叠层干员数、关联策略数。
- **干员图鉴**：职业；卫戍阶级 Ⅰ–Ⅵ；星级（单独筛选，页面说明两者无关）；盟约；特质类型；叠层能力（有/无）；叠层目标盟约；名称/英文代号/特质文本搜索；表格/卡片视图（手机默认卡片）。
- **策略图鉴**：通用/盟约关联；主动/被动/无；关联盟约；有无禁用模式；名称/发起人/效果搜索。
- **装备图鉴**：等阶；主题盟约（含“无主题”）；可合成；有无干员产出；名称/效果搜索。
- **全站搜索**：可选赛季；中文子串匹配，多个词用空格分隔且须全部命中；结果按 盟约/干员/策略/装备/机变 分组，可按类型过滤；排序为 名称命中（完全 > 前缀 > 包含）> 标签命中（完全/别名 > 部分）> 副标题 > 效果文本；关键词高亮。
- **机制标签**（词表见 src/lib/search.ts 的 TAG_RULES，UI 可点击多选，hover 显示规则）：叠层、临时层数、叠层上限、随层数成长、经济、装备产出、干员产出、技力、弱点伤害、召唤、再部署、特质复制/赋予。干员按特质组件 kind 打标；没有解析组件的干员，以及盟约/策略/装备/机变，按效果文本正则打标。别名：“层数/叠加/加层”→叠层，“资金/金币/售价”→经济，“sp”→技力，“上场”→召唤。实测（规程）：搜“叠层”或“层数”，82 名含 add_layers/convert_temp_layers 组件的干员全部命中。
- **关系图**：中心可以是盟约/干员/策略/装备（四个下拉框，或点击外围节点切换）。盟约中心的分组为 成员干员 / 外部叠层干员 / 关联策略 / 关联装备 / 重合盟约（×共享数）；干员中心为 所属盟约 / 叠层目标盟约 / 点名策略 / 涉及装备；策略中心为 关联盟约 / 点名干员 / 涉及装备；装备中心为 盟约 / 产出干员 / 关联策略 / 合成。全部来自 relations，数据在 server 端预计算，只传 {名称, 类型, 盟约类别, 阶级} 和邻接 ID。右侧同时给出分组列表，方便手机使用。

## 5. 性能

- view.ts 按赛季缓存 loadSeason + buildRelations，每个赛季在构建进程中只计算一次。
- 页面中没有 O(n²) 计算（bondOverlap 直接读 relations；装备“由谁合成”是 O(n) 扫描）。
- 构建 850 页约 75 秒（本机）。out/ 约 100 MB、约 1700 个文件（每页包含 RSC 载荷），在 Cloudflare Pages 的限制之内。

## 6. 已知限制

1. 机制研究层（data/curated/<season>/mechanics.json，{_meta, items}）已接入：盟约详情“机制语义”区按 subjectIds 筛选（mech.bond.* 专属条目排在最前）；干员/策略/装备详情在有条目时显示“相关机制条目”；subjectIds 为空的通用规则显示在 /methodology/#mechanics。状态显示为 confirmed→“客户端模板确认（B，未实测）”、inferred→“推断”、unknown→“未知”。sources-extra.json 中的来源已并入来源解析和 /sources/ 页面。目前只有 regulation-s1 有该文件，历史赛季显示“研究进行中”。
2. 一些中文标签是对解包代码或解析器代码的解释：activeCondition 的含义、事件代码（EVENT_LABEL）、目标模式（TARGET_MODE_LABEL）、ALL_LIMIT/COOLDOWN。页面上同时显示原始代码；推测性质的已标“推测”。未收录在词表中的事件代码直接显示原值。
3. 模式页商店等级表的列名是解包字段直译，游戏内含义未逐项核实（页面已注明）。
4. 机变条目没有详情页，搜索结果会跳到机变页的对应锚点。
5. 本机 headless Chromium 截图只检查了首页、盟约/干员详情、关系图、搜索和手机宽度下的若干页；平板宽度、所有交互的逐页人工检查尚未完成。
6. 关系图采用简单的扇区环形布局，节点很多时（如重合盟约 ≥15）标签可能有少量重叠；右侧列表可作为替代。
7. 校验报告中的 unlisted-item 检查看起来会把特质文本中的引号片段（例如“休整期结束时”）误认作物品名。这是校验脚本的问题，不在本部分范围内，已反馈 lead。

## 7. 未完成项

- 平板宽度的逐页视觉检查、无障碍细节（键盘焦点样式）没有专门处理。
- methodology 页的算法说明由 lead 补充（页面中已标“待补充”）。
- mechanics.json 的接入等待研究员给出最终格式。

## 8. v2 改动（2026-11-12，ux-builder）

对应 lead 自查清单 13–19（19 只做署名部分）。构建：`npm run typecheck` 通过，`npm run build` 通过；`npm run test:e2e`（1440 / 390 两种宽度、20 个页面、共 40 次加载）全部通过，没有横向溢出，也没有控制台错误。

### 8.1 完成项

| # | 改动 | 位置 |
|---|---|---|
| 13 | 首页（`/` 与 `/[season]/`）首屏改为三个决策入口：「我选了一个策略」（按通用/盟约关联分组的下拉框 → 策略页 `#analysis`）、「我想玩某个盟约」（下拉框 + 10 个核心盟约快捷入口 → `/[season]/guides/bonds/<id>/`）、「我手上有这些干员」（→ 计算器）。开放时间、数据版本、校验计数压缩成一行，完整时间表、数据规模和来源放进折叠区。删除了“高关联度”两张表（methodology 中对应的说明也已删除）。历史赛季没有引擎数据，入口改为跳转数据页，并给出提示。 | SeasonHome.tsx、DecisionPickers.tsx |
| 14 | 盟约 / 干员 / 策略 / 装备详情页改为「玩法 \| 数据」两个 tab（DetailTabs，默认为玩法）。玩法 tab 只渲染 `<AnalysisSlot>`。页首保留最关键的原文（盟约公式效果、干员特质、策略效果+基本信息、装备效果）。URL hash 规则：`#analysis`/`#play` 打开玩法，`#data` 打开数据，其它锚点自动切换到包含该元素的 tab。盟约页原 05「叠层干员」区已删除，改为一句话链接到玩法 tab 的叠层排行（以引擎为准）。`/[season]/guides/bonds/<id>/` 也改用 `<AnalysisSlot kind="bond">`，与盟约页玩法 tab 是同一个组件，并设置 canonical 指向盟约页。 | DetailTabs.tsx、四个详情页 |
| 15 | 开发字段默认收进「开发者数据」`<details>`：参数原始键名、blackboard、effectId、activeCondition/activeType 等原值、charId/trapId/实体 id、chessType、技能 skillId/spType/skillType/durationType、模组 id、特质组件 kind/event 代码、策略 targetType/availType/inactiveModeIdList/relateBondList、装备 giveBondId/canGiveBond/fuse 字段。页首 kicker 不再显示 ID。面向玩家的「随层数变化的数值」：用解包的 base/perStack 在 PRTS 公式文本中定位对应句子（数值须原样或 ×100 后一致），逐字显示该句并给出“基础 X · 每层 +Y · 上限”。上限按与基础值相同的比例换算，并附上表内原值。定位不到的参数不做翻译，只说明“含义未确定”，原值放在开发者区。技能回复方式（自动/攻击/受击回复）和开启方式（手动/自动/被动）已翻译；未收录的代码（例如 spType=8）照原样显示。 | format.ts（paramFormula、SP_TYPE_LABEL、SKILL_TRIGGER_LABEL）、ui.tsx（DevData、RawKV） |
| 16 | 干员详情的特质组件由 11 列宽表改为卡片，布局为 `md:grid-cols-2`。干员图鉴改为紧凑列表（每行一名干员：阶级 · 名称 · 职业 · 盟约 · 叠层目标；md 以上加星级与特质摘要）。搜索行用 `--nav-h` 吸顶，导航高度已实测（手机 50px，lg 84px）。筛选在 md 以上内联显示，在手机上是抽屉（“筛选 n”按钮 / “完成（结果数）”）。390px 下图鉴页高约 8.8k px，原先约 16k px。所有 `.tbl` 都在 TableWrap 或 overflow-x-auto 容器中；首页折叠区里的时间表也已包上。 | OperatorsBrowser.tsx、operators/[slug] |
| 17 | 页面体积（未压缩 HTML，含 RSC 内联载荷）见下表，全站最大 212KB。主要手段：① 组合页改为客户端读取 `/derived-data/<season>/pairs.json`（新 route handler，字段已压缩），每个分级先显示 30 组，可展开全部，并可按分级和盟约筛选；② globals.css 新增短组件类（.chip/.bchip/.tg/.tier/.prof/.cb/.lnk/.src/.pnl/.sec/.kv），BondChip/EntityLink 改为普通 `<a>`，不再使用 next/link（RSC 中没有 client 引用，也不会触发数百个预取）；③ 模式页按全部盟约做差集，只列“未启用的盟约”，相同的商店等级表合并显示；④ 机变页只在可信度与多数条目不同时才单独标注；⑤ 叠层页改为概览表（引擎排行前 5 名，并链接到盟约页玩法 tab 的完整表）；⑥ 攻略中心的阵容卡改为摘要，61 行策略表改为“策略选择器 + 按首选核心盟约分组”；⑦ 来源列表把同一来源的多条 ref 合并为一行，开发者原值用单个 `<pre>` 文本输出。 | 见左 |
| 18 | 搜索：构建期由 pinyin-pro 为盟约/干员/策略/装备名称生成全拼（py）和首字母（pi），只取汉字部分。匹配顺序：别名完全匹配 > 拼音/首字母完全匹配 > 拼音前缀 > 别名包含 > 拼音包含（≥3 个字母）。新增 `data/curated/regulation-s1/aliases.json`，共 14 条，只收名字本身的前缀简称（维娜、凛御、纯烬、归溟、淬羽、涤火、承曦、浊心、耀骑士、荒芜、引星、圣聆、溯光、怒潮），等级 D，来源 src-lab-analysis，搜索结果会显示“别名”。对比度：`--color-dim` #5d666e→#7f8891（在 bg/panel/panel2 上为 5.38/5.05/4.71:1），`--color-muted` #8a949d→#9aa3ab（7.56/7.10/6.63:1），两者都 ≥4.5:1；同时补了全局 :focus-visible 样式。生成了 `/sitemap.xml`（841 个 URL）和 `/robots.txt`，域名为 https://prts.luzi66.de；layout 设置了 metadataBase。 | search.ts、search-index route、sitemap.ts、robots.ts、globals.css |
| 19 | PRTS 许可已核实：m.prts.wiki API 的 `meta=siteinfo&siprop=rightsinfo` 返回“知识共享署名-非商业性使用-相同方式共享”和 https://creativecommons.org/licenses/by-nc-sa/4.0/（2026-11-12）。全站页脚和 /sources/#license 已加上署名：“部分文本来自 PRTS，按 CC BY-NC-SA 4.0 使用”，并写明核实方式。 | layout.tsx、sources/page.tsx |
| — | 机变页页首原来写的是“全部为 C 单一来源”，与现在的数据不符（规程 146 条中 145 条为 B·已交叉核实）。现在改为从数据统计后显示。 | events/page.tsx |
| — | 浏览器回归脚本放在 `tests/e2e/smoke.mjs`，运行命令为 `npm run test:e2e`。它会检查 HTTP 200、横向溢出、控制台错误，以及以下交互：tab 默认值与切换、`#data` 锚点、首页选择器跳转、首页折叠区展开后不溢出、手机抽屉、组合列表加载、拼音搜索。可用环境变量：BASE_URL、PLAYWRIGHT_CORE、CHROME_PATH、SCREENSHOT_DIR。 | tests/e2e/smoke.mjs、package.json |

### 8.2 页面体积（规程，未压缩）

| 页面 | v1 | v2 |
|---|---|---|
| / 与 /regulation-s1/ | 121KB | 76KB |
| 盟约详情（最大 sargonShip） | 343KB（siracusaShip） | 212KB |
| 干员详情 char_4055_bgsnow | 98KB | 73KB |
| 策略详情 band_dance | 221KB | 160KB |
| 装备详情 trap_1041_acarm041 | — | 42KB |
| 干员图鉴 | — | 187KB |
| guides/ | 546KB | 194KB |
| guides/combos/ | 1033KB | 16KB（另 pairs.json 159KB，按需加载） |
| guides/stacking/ | 323KB | 118KB |
| guides/bonds/sargonShip/ | — | 120KB |
| modes/ | 736KB | 75KB |
| events/ | 342KB | 134KB |

v2 中盟约页和策略页的下降，部分来自 lead 同时对 analysis 组件做的精简。

### 8.3 未完成 / 已知限制

1. 不执行 JS 时，详情页只能看到「玩法」tab（数据 tab 带 `hidden` 属性）。HTML 中包含全部内容，但没有 noscript 回退。tab 栏不吸顶。
2. pinyin-pro 可能把多音字读错，没有逐个人工核对；别名只收了前缀简称，社区昵称等 lead 检索后再追加。
3. `test:e2e` 依赖仓库外的 playwright-core（默认 /tmp/pw）和 Chromium，因为 package.json 按约定只新增了 pinyin-pro。计算器的交互不在本脚本中，由 lead 负责。
4. 平板宽度（768–1023px）只在测量导航高度时看过，没有逐页检查截图。
5. 「随层数变化的数值」只能定位“(a+b×层数)”这种格式的公式；其他格式的参数显示“含义未确定”。上限换算假设它与基础值使用同一单位，页面上同时给出了原值。
6. 叠层页（guides/stacking/）现在只是概览，完整排行（保底/上限/一次性/可靠性）只在各盟约页的玩法 tab 中。
