# P14 阶段报告：第 9 轮（复查缺陷全收口 + wiki/攻略分区 + 可读性/视觉重构）

- 日期：2026-11-14；基线 `7ed0255`（Phase 7）→ 本阶段提交。
- 依据：用户批准的 `/root/.codebuddy/plans/swift-nebula-newton-IcHvBgTx.md`（6 项决策）。
- 铁律：数据准确性 > 一切；未核实标「未知」；D 级不进正式推荐/不混进 wiki；未完成不标完成。

## Context

第 8 轮 5 份独立复查报告发现 77 项缺陷（2 严重 / 25 一般 / 50 建议），其中 2 严重会直接误导玩家；同时用户反馈「全是字、菜单太多」，提出「wiki 是 wiki，攻略是攻略」，并要求 logo / 字体一并优化。本轮交付：A 缺陷分级全收口；B 拆两个一级区 + 整体可读性与视觉重构。ban 位决策器按用户指定留到下一阶段（本轮只设计 seam）。

## A. 缺陷全收口（分级处理）

**机制化 triage**：`docs/reports/phase9-triage.md` —— 先对当前数据逐条复核，过时/编号错误的标 VERIFY-PASS-CLOSE，再按渠道分流，逐条标「已修 / 不成立 / 保持未知」。

- **2 严重**：
  - guide.008「开启9伊比利亚盟约」把视频标题难度「规程9」误读成盟约档位（`bonds.json` 里程碑只有 3/6）→ 改「规程9 难度」+ 标未知。逐字证明通过。
  - guide.027 华法琳/霍尔海雅特质互换只改正文没换 cites → 两条 `edit` 对调 cites 并补 gameRefs；各自与 `op.char_171_bldsk` / `op.char_4027_heyak` 的 `trait.elite` 对应、引文逐字命中 `skimg:6480258_1`。
- **F1 系列（P13 遗留，本轮收口）**：
  - F1-a：`raw/community/grounded_branches.json`（按证据源 id，非下标）+ `build_community.py` 给 009 的 24 条 grounded 打 `branch`（6 条属渡桥策略分支）+ `community.tsx` `GroundedList` 主线/分支分区渲染（分支收进 `<details>`、逐条「分支」角标）+ claims 页说明。33 id 稳定、24 条仍挂载。
  - F1-b：删 `curated_bili.json` 主线·后期无逐字出处的「输出终端视 ban 位调整」。
  - F1-c/d：agreement 如实写 7 条来源构成（4 video + 3 grounded 回填）、点明分支归属；分支段改用视频逐字措辞、标注「专享情报」为解包策略名、声明整理改写非逐字。
  - F2-a：`test_triage_notes_have_no_fake_verbatim_quotes` docstring 写明覆盖边界；cite 逐字由 verify 保证。
  - F6-a：新增 `setBranch` videoOverride op + guide.009 两条分支视频打「分支」角标（不用 setVariant 避免错标变种）。
- **25 一般 + 50 建议（批量规则化）**：18 条报告内嵌 edit（清洗 `postId→post_id`、过滤非法 evidence）+ 3 份 agent 提案 `p9-a/b/c.json`（57 条 edit + 3 条 videoOverride）。按 6 类规则：未确认昵称标注、转职机制注（主题装须与「变形同构体」同装）、正式名 vs 原帖写法、人数/盟约数三件套口径、无关视频清理、D 级社区说法标未知。
- **明确「不成立 / 保持未知」**（不虚报）：022 奥数/奥术异体在逐字引文内（改则破坏）、010「芬/协力共进」检查项系指令笔误（实为 026）、guide.004 剩余视频均贴题、20 条未确认昵称保持「待确认」、转职球/聚合医疗箱等不在游戏表的名称标未知、025 2迅捷/031 三莱三叙等缺失人数不补名、guide.033 塞雷娅「3技能钙质化」为 D 级社区说法（赛季数据为「急救」）。

**护栏与根目录修复**：
- 合并过程中 F2 护栏实际拦下 2 处非逐字「」（007 双赤刃明霄陈、025 转职终端推荐表），已改明文。
- 修复 `alias_dupes` 两处假阳性：把「替代方案」标签里的「替代」误判为别名冲突、把「暴躁铁皮/铁皮」当两名干员导致整条 variant 被删（对比词现限定在两 surface 之间的 gap）。
- 新增机制长注去重护栏：手工加的第 2+ 条完整机制注自动转短引用，保证「每篇至多 1 条长注」不变量。

**Stage A 判据全绿**：`overrides_applied=314, overrides_stale=0, invalidGameRefs=[]`；33 id 稳定；**1813/1813 cites 逐字命中**；validate errors 0；vitest 57/57 + python 26/26；tsc 0。

## B. wiki / 攻略分区 + 可读性与视觉

**URL 策略：纯导航层拆分，零既有 URL 变更**（静态导出下物理拆前缀会牵动 31 页面 + 25 链接消费者 + sitemap/search-index/canonical/hash 锚点，风险不匹配）。仅新增 1 个 additive 路由 `/[season]/wiki/`（3 季各 1 页）。

- `SiteNav.tsx`：18 平铺 → 3 组共 12 链接（图鉴 WIKI / 攻略 GUIDES / 工具 TOOLS + 全局 4）；保留 `switchTo` 赛季切换、`guides/community` active 特例、hash 锚点；`linkCls` 改可缩放类。修复 17px 根字号导致的 2px 移动端溢出（header `gap-2 lg:gap-3`）。
- `SeasonHome.tsx`：混排 hub → 两个大入口（01 WIKI 图鉴 B/C 可核实 / 02 GUIDES 攻略 D 决策导向），带真实计数。
- 新增 `wiki/page.tsx`：10 类图鉴网格（计数 + B/C 徽章）+ 迁入 B 级核心盟约网格与数据状态；历史赛季只列数据链接。
- `guides/page.tsx`：复用为 GUIDES hub，顶部「快捷决策 · 怎么玩（D）」+ 3 个 Picker；D 级明示。
- **`DetailTabs.tsx` + 4 详情页**：默认 tab 从 D 级「玩法」翻转为 B/C「数据 · 图鉴」；玩法降为第二 tab，加 D 级围栏 + 「到攻略区 →」CTA；**完整保留 `#analysis` 深链仍能打开玩法**（12 文件锚点零破坏）。`guides/bonds/[slug]` canonical 改自引用。
- **可读性 `globals.css`**：`--spacing:4px` 钉死间距、`html` 17px、`body` line-height 1.7、dim 对比度提高（`7f8891→96a0a9`）、表格/徽章/章节标题放大、去 `antialiased`、新增 `.ref-note`。
- **原创图形 logo**：`src/app/icon.svg`（favicon，App Router 自动注入 + `metadata.icons`）+ `public/brand/logo.svg`（nav `<img>`）—— 切角方框 + 三层叠层人字，纯 `<path>` 无 CJK/位图/官方标识，16/32px 栅格化复核可辨。
- **4 处文字墙结构化**（事实零改动）：`GuideArticle.tsx` 每 `<li>` 最多 6 个 10px 内联徽章 → 紧凑 `[n]` 上标 + 每个 Section 一个折叠「注记与出处」；`methodology` ①–⑦ 提升为真实 `<h3>` + `space-y-5`；`community` sub 拆成「语料与口径」Section；`sources` 许可段拆 3 段（逐字 verbatim）。

## 验证

| 项 | 结果 |
|---|---|
| `agy_guides.py verify` | 314 edits / 0 stale / 0 invalidGameRef；33 guides；1813/1813 引文逐字；headcount 16 / bond-count 4 / 机制注 32 |
| `validate:data` | errors 0，warnings 3（往期遗留） |
| `npm test` | vitest 57/57、python 26/26 |
| `npx tsc --noEmit` | 0 错误 |
| `npm run build` | 1225 静态页 / 1213 index.html，无路由 404，逐页 < 245KB（最大 240KB） |
| `npm run test:e2e` | 76 次加载全 200、无横向溢出、无 console 错误；默认 tab / `#analysis` / `#data` 断言通过 |
| 截图人工复核（桌面 1280 + 手机 390，9 页） | 首页两入口、wiki hub 10 类图鉴网格、guides hub 快捷决策、盟约详情默认「数据」、`#analysis` D 级围栏、009 claims 主线/分支分区、攻略正文注记折叠、methodology 子标题、sources 分段；字号/行高/导航分组/新 logo 均正常，无溢出 |

## 复查发现 → 下一阶段

按循环规则，本阶段结束后应由独立复查开始下一轮。待办：
1. **ban 位决策器（用户核心诉求，下一阶段实现）**：落 GUIDES 区 `/[season]/guides/ban/`；输入 `selected {core[], additional[]}` = 用户勾选本局可用盟约（复用 Calculator 多选）；输出 ① 指令亲和度排序（**只由 B/C 解包数据驱动 + 每条 evidence 链**）② 选中指令后的速览卡。速览卡是纯抽取：`lineups[].stage/note`（重点抓位）、`timeline[].when/do`（第几回合升几本）、`key_operators[].role` 含「叠层/核心」者（靠谁叠层），缺则标未知、不造数据。D 级社区 playbooks / consensus / ban 主张绝不进 ranking，只放独立、默认折叠、明示「D · 未经实测」的对照面板。
   - **唯一必须先解决的数据缺口**：客户端数据里没有 B/C 级 ban 规则（ban 掉几个大/小盟约、固定还是随机）。开工前须复查 `autoChessData` 是否有 ban 位表：有则把「可用盟约」升级为可核实输入；无则正式把功能限定为「给定用户声明的可用盟约 → 解包数据可解释的指令亲和度排序」并显式声明「本站不模拟 ban 规则（解包数据无此信息）」。缺口不解决就上线会重演「把 D 当 B/C 用」。
2. 本轮 314 条 override 与 UI 重构的独立复查（严重/一般/建议分级）。
3. 20 条未确认昵称、5 类长期未知保持「未知」；`001/011/023/027` 之外攻略若有新一轮更正继续抽检。
4. `GuideArticle` 折叠注记在移动端的展开体验、17px 字号下其余长表格（min-w 固定值）可再做一轮移动端截图普查。

## 订正（第 10 轮）

本小节为第 10 轮独立复查后的如实订正，保留上文全部原有内容、不改动上述结论，也不把未达成或未复核的部分标为已完成。

### 「新增护栏」措辞订正

- 上文「新增机制长注去重护栏」易被读成「新增了两个测试」。据逐文件 diff：Phase 9 实际是在 `scripts/research/agy_guides.py` **强化已有的 `cap_full` 去重逻辑**（把第 2+ 条完整 `ISO_NOTE` 长注转为短引用）；`scripts/build/test_guides.py` 仅增加了约 6 行覆盖边界 docstring 注释。`test_triage_notes_have_no_fake_verbatim_quotes` 与 `test_mechanism_note_once_per_guide` 两个测试在 Phase 7 即已存在，并非 Phase 9 新增。
- 该 Phase 9 护栏与测试只按精确 `ISO_NOTE` 常量串匹配，漏掉改写版长注：`community.021` 实有 2 条长机制注（见第 9 轮数据复查「发现 1」），故上文「保证『每篇至多 1 条长注』不变量」在 Phase 9 并未真正成立，不应视为已达成、也不据此标为全绿。
- 第 10 轮才把护栏改为「长注模式匹配」（识别 `（机制注：单件主题装备不提供盟约…——解包数据，B）` 这类长注），并补一条「护栏字面量在数据中至少出现 1 次」的自检，以收口该缺口；此处的实现与验证结果以第 10 轮对应脚本 / 测试的实际状态为准，本订正不预先标为已完成。

### CSS 规格订正（断点口径）

- 第 9 轮视觉复查 G1 把 `html{font-size:106.25%}`（17px 根字号）当作媒体查询 rem 的基准，换算出 `sm=680px / lg=1088px`，并据此判断硬编码 `1024px / 639px` 与 Tailwind 断点错位。此换算不成立：**媒体查询中的 `rem`/`em` 基于浏览器初始字号（默认 16px），不受根元素 `font-size` 影响**；故 Tailwind 的 `sm`(40rem)=`640px`、`lg`(64rem)=`1024px` 始终未变，并非 680 / 1088px。Phase 7/9 的硬编码 `1024px`、`639px` 本就与 `lg:`/`sm:` 精确对齐，G1 所述「1024–1088px / 640–679px 两段响应式空档」并非真实回归。
- 第 10 轮把 `globals.css` 里硬编码的 `1024px` / `639px` 改为 `64rem` / `39.99rem`，是让自定义断点与 Tailwind 的 rem 断点**同源对齐**的稳健化（两者现为同一 rem 表达式，无论 rem 按 16px 还是 17px 解析都保持一致），**不是把断点右移**、也不是修复 34px 偏移。
- 如实注明以免后续截图 / e2e 断言写错断点：桌面 / 移动断言仍应取 `640 / 1024px`（及 `sm` 互补的 `639px`），不要按 680 / 1088px 取档。
