# 第 10 阶段（P15）：ban 位决策器 + 第 9 轮复查缺陷收口 + UI/IA 收尾

- 日期：2026-11-14
- 基线：`b16e9f3`（Phase 9，已部署）
- 本阶段目标（用户诉求）：
  1. **核心**：「自选多个重要大盟约 + 小盟约模拟 ban 位，快速推荐指令/策略，并在攻略里快速看到『重点抓位是谁 / 多少回合升什么本 / 靠谁核心叠层』」。
  2. 延续每阶段「独立复查 → 缺陷进入下一阶段」循环：收口第 9 轮 3 份独立复查报告（data / IA / visual）的缺陷与建议。
  3. UI/IA 收尾（导航 aria、历史赛季死端、可读性护栏等）。
- 铁律（数据准确性 > 一切）：B/C 解包数据才进正式排序；D 级社区内容只进默认折叠参考区与速览卡；未核实标未知；不虚报完成；本站不模拟 ban 规则。

---

## 1. ban 位数据缺口复核（上线前硬门槛）

沿用 P14 待办 #1，本阶段先复核 `autoChessData` 是否存在 B/C 级「每局随机禁用哪些盟约、禁用几个」的规则：

| 数据 | 结论 |
|---|---|
| `data/seasons/regulation-s1/modes.json` → `activeBondIds` | B 级：**各模式的固定盟约池**（18/22/26 三档），非 ban 规则 |
| `raw/gamedata/autochess_current.json` 含 "ban" 命中 | 绝大多数是 `bandDataListDict`（队伍/分队）子串误命中；`trainingConstData.trBannedBondIds` 是训练关卡数据；`inactiveBondIdList: []` |
| 逐局随机禁用的数量/规则 | **客户端解包数据中不存在**；只有 D 级社区帖谈「被 ban 了」 |

**决策**：本站**不模拟 ban 规则**。功能语义改为「用户声明本局可用盟约集合 → 站点基于 B/C 解包数据给出可解释的指令亲和度排序」。模式池仅作 B 级预设，明确标注「不是 ban 规则」。免责声明写入数据载荷 `disclaimer` 并在页面顶部醒目原样展示。每回合资金、ban 位数量等未知项不猜测填充。

---

## 2. ban 位决策器实现

### 2.1 引擎（B/C 证据链 + D 级可解释评分）

- `src/engine/banPlan.ts`（新建）：
  - `strategyAffinity(d, s)`：证据链**只**来自解包字段 —— `declaredBondIds`（relateBondList，B）、`components[].bondIds` / `target.bondIds`（B）、`bondEffectReplacements[].bondId`（B）、`relatedBondIds` 中未被强证据覆盖的文本点名（C）。按 `declared > component > replacement > text` 去重，每盟约保留最强证据，附 grade + 逐字 text。
  - `scanCard(g)`：**纯摘录** playbook 的 `key_operators`（重点抓位 / 靠谁核心叠层）与 `timeline`（多少回合升什么本），缺失即空数组（速览卡显示「未知」），绝不编造。
  - `buildBanPlan(...)`：产出客户端载荷 `BanPlanData`（bonds / modes / strategies / scanByStrategy / communityNotes / disclaimer / grade）。D 级社区 ban 说法逐字摘录进 `communityNotes`，**只进折叠参考区，不参与排序**。
  - `rankStrategies(plan, available)`：确定性纯函数，按 `W{declared:3, component:2, replacement:2, text:1}` 对「可用盟约」求和；score=0 的策略不隐藏（诚实列出）。
  - 评分本身标注「引擎推导（D，可解释；依据 B/C 解包数据）」。
- `scripts/build/build-analysis.ts`：新增 `w('strategy-affinity.json', buildBanPlan(d, strategies, playbooks, community))`，随 prebuild 生成到 `data/derived/regulation-s1/`。
- 实测载荷（独立对照源表复核）：`strategies=61`（与 strategies.json 一致）、`bonds=26`（10 核心 / 16 附加）、`modes=26`、`scanByStrategy` 链接 25 个策略共 37 张速览卡、`communityNotes=28`、18 条证据（17 declared + 1 component，全部 B；`relatedBondIds` 均被更强证据覆盖故 0 条 C/text，**已独立核验非漏检**）、43 个 score=0 通用策略确为无 B/C 关联。

### 2.2 UI（DOM 契约 + 分级诚信）

- `src/app/[season]/guides/ban/page.tsx`（服务端）：`seasonParams()` 生成 3 赛季；历史赛季无 derived → `Missing「历史版本不提供 ban 位决策」`。
- `src/components/BanPlanner.tsx`（'use client'）：勾选本局可用盟约（核心/附加分组、默认全选、`#ban-mode` 模式预设、`#ban-all`/`#ban-none`）；`#ban-ranking` 排序含 B/C 证据链、本局不可用、score=0「通用」区；`data-scan-card` 三小块（重点抓位 / 多少回合升什么本 / 靠谁核心叠层，缺失→「未知」）；`#ban-community-notes` 默认折叠、标注「D 级，不参与排序」；fetch 失败诚实提示不伪造数据；流派链接只指向保证存在的社区列表页，不臆造详情页 URL。
- `src/app/ban-data/[season]/[file]/route.ts`：静态 JSON 路由，仅给有 derived 的赛季生成 `/ban-data/regulation-s1/strategy-affinity.json`（137 KB，客户端按需取，ban 页 HTML 仅 15 KB）。
- `src/app/[season]/guides/page.tsx`：Section「D」上方新增全宽醒目 banner 入口（带 D 级角标），不改 3 列网格 / Sections 01-05 / picker 深链。
- `src/app/sitemap.ts`：SECTIONS 增加 `guides/ban/`。
- 未引入 node:fs 依赖到客户端（common.tsx 是服务端专用，BanPlanner 内联复刻 D 级样式）。

---

## 3. 第 9 轮独立复查缺陷收口

三份复查报告：`docs/reports/review-phase9-data.md`（0/1/3）、`review-phase9-ia.md`（0/0/5）、`review-phase9-visual.md`（0/2/3）。

### 3.1 一般缺陷（全部修复）

**发现 1（data 一般）：`cap_full` / 测试只认精确 `ISO_NOTE`，guide.021 实有 2 条长注却判 PASS**
- `scripts/research/agy_guides.py`：常量 `ISO_NOTE/ISO_SHORT` 提升为模块级并新增 `ISO_LONG_RE` 模式；以 `cap_full_notes()` 取代旧精确串 `cap_full`。关键修复（general-purpose-1 caveat）：**首条长注保留原文匹配段、绝不用常量重建**，因此改写版长注里的唯一有据事实（「转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」」/「转乌萨斯用「乌萨斯呼吸器」」）不丢失；纯重复的标准注才转短引用；顺序无关（纯注在前也不会吞掉改写版）。
- `scripts/build/test_guides.py`：从 `agy_guides` import 同一常量/正则（消除措辞漂移静默失效），`test_mechanism_note_once_per_guide` 改模式匹配 + 「至少命中 1 次」自检；新增 `test_cap_full_notes_preserves_rewritten_facts_and_dedupes`（构造改写版+精确版并存、顺序颠倒、单条）；`test_triage_notes...` 加 checked 自检（S1）。
- `agy_guides.py verify`（非 dry）重建 `guides.json` / `checks.json`：314/314 override 应用、0 stale、0 invalidGameRefs。guide.021 现只剩 1 条长注（改写版逐字保留）且第 2 条纯重复注已转短；guide.025 的「乌萨斯呼吸器」事实保留；1813/1813 逐字 + 48/48 gameRefs 不变。
- 分级处理：D3（发现 3，建议）2 处「」短引改为真正逐字 —— `overrides.json` 的 `community.002`「大丑终极70% 胜率」（据 `skland:6480937` 补空格）、`community.006` 拆分回「完美作战4回合」「中间断个两回合」（据 `bili:BV1BeWm6ZEX9`），改的是修正后 prose 非 match 键。

**G1（visual 一般）：断点** — `src/app/globals.css` 把 `--nav-h` 的 `1024px`→`64rem`、`.tbl-stack` 的 `639px`→`39.99rem`，与 Tailwind 断点同源。
> **重要订正（实测）**：第 9 轮 G1 报告的前提「17px 根字号使 rem 断点右移到 680/1088」**不成立**。CSS 媒体查询里的 `rem` 基于浏览器**初始字号 16px**，不受 `html{font-size:106.25%}`(17px) 影响。本机 headless chromium 实测 `--nav-h` 在 **1024px** 由 50→84（lg nav 行同步出现），639→640 即 `.tbl-stack` 边界。故硬编码 1024/639px 本就对齐；本阶段改 rem 是「无论引擎取 16/17 都保证与 Tailwind 同源对齐」的**稳健化**，非「修复真实回归」。已在 P14 报告追加订正小节如实说明，e2e 断言改为校验「`--nav-h` 与 lg nav 行是否同步」这一不变量，不硬编码 680/1088。

**G2（visual 一般）：GuideArticle 折叠注记陈旧说明 + 更正标记不可点** — `src/components/analysis/GuideArticle.tsx`：陈旧句改为如实描述折叠设计；`noteLines` 的 corrected 项改为真实可点击 `<a href="#corrections">`；`noteLines` 由 `string[]`→`ReactNode[]`，`SectionNotes` 用带 key 的 span 渲染保留「；」分隔；8 处调用与 `[n]` 锚点未破坏。

### 3.2 建议（分级收口）

| 建议 | 处理 |
|---|---|
| data 发现 2：grounded_branches 第 3 来源 id 无 grounded 命中 | `raw/community/grounded_branches.json` 加嵌套 `_note`（2/3 有命中，第 3 个防御性保留）；已验证 `build_community.py` 忽略、重建 community.json 无 diff |
| data 发现 4：triage 工单计数口径 | `docs/reports/phase9-triage.md` 改为「55 精确 p9 + 2 改写 p9 + 20 内嵌 = 77 新增（237+77=314）」 |
| visual S1：「新增护栏」措辞 + 硬编码字面量 | P14 追加订正；test_guides.py 改 import 常量 + 自检 |
| IA 建议 1/2：SiteNav aria-label 随 open 切换、ALL_SEASON_KEYS 补 6 键 | `src/components/SiteNav.tsx` 已改，URL/高亮零副作用 |
| IA 建议 3：wiki hub 真实计数 | `src/app/[season]/wiki/page.tsx` 地图补 `d.maps?.length`（regulation-s1=10，`|| null` 避免历史赛季误显示 0）；敌人/自选/关系图**保持「数据页」**（无单一诚实计数 / `d` 无 diy 字段 / 派生视图无条目数，绝不猜测；自选计数来自含 D 级语料的独立 loader，注入会破坏 wiki 的 B/C 纯度）→ 6/10 → 7/10，如实说明 |
| IA 建议 4：历史赛季 GUIDES 死端 | `src/components/SeasonHome.tsx` 在 `!hasGuides` 隐藏 02 卡、去半宽空位 |
| IA 建议 5 / visual S3-1：弱断言 / 标题限定语分离 | smoke.mjs 补 details `open` 强断言；`src/app/methodology/page.tsx` ④ 标题与「（205 组）」合并，正文逐字保留 |

---

## 4. 验证（全绿）

| 项 | 结果 |
|---|---|
| `npm run validate:data` | **0 errors**, 3 warnings（既有 not-cross-verified / trait-unparsed）, 147 info |
| `npx vitest run` | **72/72**（原 57 + 新增 `tests/banPlan.test.ts` 15：证据链/去重/纯摘录/载荷形状/排序不变量/真实数据） |
| `npm run test:py` | **27/27**（原 26 + cap_full 构造用例） |
| `npx tsc --noEmit -p .` | **0 错误** |
| `npm run build` | 成功，1216 个 index.html / 2983 文件；`/ban-data/regulation-s1/strategy-affinity.json` 生成；最大 HTML 240,448 B（未变，无页 >250KB）；无路由级 404；sitemap 含 guides/ban/ |
| `npm run test:e2e`（本地静态服务器 + CJK 字体） | **96 次加载全通过**，含 ban 交互（全选/清空/模式/折叠/disclaimer/无溢出）、detail-tabs、picker、combos、search、calculator、IA-5 强断言 |
| G1 六档断点扫描（640/680/768/1024/1080/1088） | 3 页 × 6 档，`--nav-h`↔lg nav 行同步、`scroll-padding-top` 对齐、0 横向溢出、0 console error |
| 截图复核（ViewImage） | desktop / mobile ban 页、640 社区页、1024/1088 ban 页：无溢出、无重叠、勾选区可读、分级/免责清晰 |

**ban 位决策器数据诚信抽查**：把每条 strategy 的 evidence 与 `strategies.json` 原始字段独立重算对照，18/18 完全一致、0 误加、0 漏加、0 越界 bondId、0 grade 错标；D 级 ban 主张不进 evidence（只进折叠区）；禁用 5 个盟约的模拟下排序确实响应。

---

## 5. 独立复查结果 → 下一阶段处理

本阶段结束启动 2 份独立复查（均 READ-ONLY，逐条自己取数/读码/跑只读脚本，不采信本报告自述）：

| 报告 | 严重 | 一般 | 建议 | 总判定 |
|---|---|---|---|---|
| `docs/reports/review-phase10-data.md`（数据正确性） | **0** | **0** | 5 | 9 项数据改动全部正确、诚信，可交付 |
| `docs/reports/review-phase10-ui.md`（UI/IA/视觉） | **0** | **1** | 3 | 四条红线均无，11 项全过、5 张截图达标，可验收 |

**四条红线（会误导玩家的分级错误 / 断链 / D 级伪装成 B/C / 臆造 URL）逐条核验均为「无」。** 关键独立证据：
- 数据侧：独立 Python 重算 `strategy-affinity.json` 证据链与源表 0 误差（strategies 61/61、bonds 26/26、modes 26/26，missing/extra/grade/kind/bondId 错误全 0）；43 条 score=0 经三脚本确认真无 B/C 关联；`guides.json` 相对 HEAD 仅 4 个字段值变化且改写版长注事实逐字保留；1813/1813 cites + 48/48 gameRefs + 314/0/0 护栏成立；D 级未渗入排序；速览卡/社区注字段 0 编造、28/28 quote 逐字命中。
- UI 侧：`rankStrategies` 从不读 `scanByStrategy`/`communityNotes`（D 级确不参与排序）；`guideId`(archetypeId) 与 community item id 不同 ID 空间，速览卡刻意只用保证存在的列表页、无臆造 URL；历史季 ban 页返回 200 的 Missing；fetch 失败诚实提示；5 张截图无溢出/重叠/截断、D/B-C 分级视觉清晰。

### 本阶段已就地修复（严重/一般）

- **M1（UI 一般）**：`tests/e2e/smoke.mjs` 模式预设原仅断言 `modeOpts>=2`（存在），未验行为。已补：从 `/ban-data/regulation-s1/strategy-affinity.json` 取一个 pool<26 的受限 mode（如 `mode.mode_multi_funny` 标准模拟 18 项），`selectOption` 后断言勾选集恰等于该 mode 的 `activeBondIds`，再点全选复位。修复后 e2e 96 次加载重跑全绿。
- **S1（UI 建议，顺手修）**：`smoke.mjs` G1 注释「OR 680/1088 depending on the engine」沿用错误前提，改为确定性表述（媒体查询 rem 恒按初始 16px → sm/lg 恒 640/1024；本扫描防的是「未来有人只改一处断点」的分叉）。
- **G1 结论订正**：本项目两处独立复查 + headless 实测三方确认，第 9 轮 G1「17px 使断点右移到 680/1088」前提不成立 —— 媒体查询 rem 按浏览器初始 16px，`lg:` 在 1024px 切换。故 `globals.css` 的 64rem/39.99rem 改动是**稳健化（面向非默认浏览器字号时与 Tailwind 断点同源同步）而非修复真实回归**。已在 P14 追加订正小节、本报告 §3.1 如实记载，e2e 断言改为不变量而非硬编码像素。

### 进入第 11 阶段工作清单（建议级，均非 P15 缺陷、不阻塞本轮交付）

**数据侧（review-phase10-data.md 第五节，S1–S5）**
1. S1：`relatedBondIds` 文本点名证据本季 0 次触发（60/61 与 declared 相同，`strat.band_pith` 的 `bond.maniShip` 被 component/B 捕获）→ 方法页补一句口径说明，或回查上游 `relatedBondIds` 生成口径（是否本就应等于 declared）。属机制休眠、非数据错误。
2. S2：`scripts/build/build_community.py:413-414` 非幂等，`sources-extra.json` 每次运行累加一层 `src-skland-*` 重复（HEAD 已 21×、本轮验证跑又 +1 层到 22×；`src/lib/view.ts:32` 按 id 去重、玩家无感）。**本轮已把验证产生的那一层 revert 回 HEAD**，未提交噪声；修复留作独立清理：改按 id 的 dict 去重并重建一次去重后的文件（会产生较大去重 diff，宜单独成 commit）。
3. S3：`community.json` 的 `_meta.notes[15]` 用 `set` 拼接、顺序受 `PYTHONHASHSEED` 影响（仅 `_meta` 文案、玩家无感）→ 拼前 `sorted(...)` 使构建逐字节可复现。
4. S4：`test_guides.py` 长注不变量的 section 白名单不含 `applicable`（当前 16 条长注全在已覆盖 section，无漏检）→ 改递归遍历整篇或补 `applicable`，使不变量覆盖全部字符串字段。
5. S5：`ISO_LONG_RE` 的 `[^）]*?` 若改写注在「——解包数据」前嵌入全角 `）` 会提前截断（当前 2 条改写注均无内嵌 `）`、未触发）→ 未来改写注可能含括号时改 `.*?——解包数据，B）` 锚点并加单测。

**UI 侧（review-phase10-ui.md 第五节，S2–S3）**
6. S2：`sitemap.ts` 把 `guides/ban/` 列入 3 个赛季，历史两季为「历史版本不提供」200 空页。**本轮决定保留**：这与既有 `guides/`、`guides/combos/`、`guides/stacking/`、`calculator/` 在历史赛季的处理完全一致（均列出且均返回诚实 Missing 页），单独给 ban 加 `filter(loadDerived)` 会破坏一致性；已在本报告如实说明「历史 ban 页为诚实缺失页而非内容页」。若后续要改，须连同这 4 个既有 section 一起统一，而非只改 ban。
7. S3：本季 18 条证据全为 B 级、0 条 C 级，`BanPlanner.tsx` 文案「B/C 解包数据 / B/C 证据链」是**分级能力描述**（排序可用 B 或 C 证据），非虚标；可选在「本季无 C 级证据」时补脚注「（本季证据均为 B 级）」。纯精度优化、不构成分级错误。

**本阶段已知、有意留待后续（非复查新增）**
8. 43 个 score=0「通用」策略诚实单列但信息量低；如需更多解释须先有解包依据，不猜测。
9. wiki hub 自选/敌人/关系图仍显示「数据页」（7/10 真实计数）；补到 10/10 须逐项确认口径与 B/C 纯度，不引入 D 级耦合或编造数字。
10. 速览卡 1/37 张三项全空（显示 3×未知）、5 张无 stackers：如实摘录结果、非缺陷，随社区语料补充自然改善。

> 依据项目约定，部署（Cloudflare）与 GitHub 同步已获授权，本阶段验证全绿、复查 0 严重且唯一一般已修复，故执行交付。
