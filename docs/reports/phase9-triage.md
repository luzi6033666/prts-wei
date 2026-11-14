# Phase 9 · 第 8 轮复查缺陷 triage 工单

- 日期：2026-11-14
- 输入：`docs/reports/review-phase8-{fixes,guides-1,guides-2,guides-3,guides-4}.md`（5 份，共 77 项：2 严重 / 25 一般 / 50 建议）
- 原则：数据准确性 > 一切；每条先对当前数据复核，再处置；逐条标「已修 / 不成立 / 保持未知」，禁止虚报。
- 复核基准：`data/curated/regulation-s1/guides.json`、`community.json`、`raw/community/corpus/corpus_index.json`、`data/seasons/regulation-s1/{operators,bonds,strategies,equipment}.json`、`raw/community/guides/*.out`、`overrides.json`。

## 复核中发现的报告口径问题（不当缺陷改）

| 项 | 报告说法 | 当前实测 | 处置 |
|---|---|---|---|
| F1-c 部分 | `community.009.sources` "omits BV1PMWD6VEdC" | 实测 7 条来源已含该 id | 该子说法 VERIFY-PASS-CLOSE；agreement 仍按 F1-c 如实改写 |
| guides-2 编号 | 检查项「芬 / 协力共进 (strat.band_fang)」在 guide.010 | guide.010 是「百炼嘉维尔 / 意志鼓舞 (strat.band_survive)」；芬是 guide.026 | 系 lead 指令笔误，非数据缺陷；VERIFY-PASS-CLOSE |
| 各报告快照 | 部分 `match`/`replace` 按 `guides.json`（后处理态）写 | overrides 实际应用到 `.out` 且按序叠加 | 以 `verify --dry` 的 `overrides_stale` 为唯一判据，不按报告字面 match 判定 |

## 渠道分流（channel）

| 渠道 | 文件 | 说明 |
|---|---|---|
| A | `raw/community/guides/overrides.json` `edits[]` | 正文/cites/机制注/未确认昵称/人数标注等；每条带 `reason=phase8-*` + `evidence` |
| B | 同上 `videoOverrides[]` | 无关视频 drop、分支视频 setBranch、variant 标签 |
| C | `raw/community/curated_bili.json`（item #9） | F1-b/c/d（时间线、agreement、分支段措辞） |
| D | `scripts/build/build_community.py` + `raw/community/grounded_branches.json`（新增） | F1-a grounded 分支标注 |
| E | `scripts/build/test_guides.py` | F2-a 护栏边界 docstring |
| F | `src/components/analysis/community.tsx`、`.../claims/page.tsx`、`src/components/analysis/GuideArticle.tsx`、`scripts/research/agy_guides.py` | F1-a 分组渲染、F6-a 分支角标 + setBranch op |
| G | 生成物（仅重建，禁手改） | `guides.json` / `community.json` / `checks.json` / `data/derived/*` |

## 逐报告处置

### review-phase8-fixes.md（0 严重 / 2 一般 / 4 建议）

| 编号 | 级别 | 处置 | 状态 |
|---|---|---|---|
| F1-a | 一般 | 24 条 grounded 按证据源 id 打 `branch`（6 条分支），claims 页主线/分支分区渲染；`grounded_branches.json` + `build_community.py` + `community.tsx` + claims 页 | 已修（待构建产物复核） |
| F1-b | 一般 | 删 curated #9「主线·后期」的「，输出终端视 ban 位调整」（无逐字出处），保留有据句 | 已修 |
| F1-c | 建议 | agreement 如实写 7 条来源构成、点明 4 video + 3 grounded 回填、BV1PMWD6VEdC 属分支 | 已修 |
| F1-d | 建议 | 分支段改用视频逐字措辞、标注「专享情报」为解包策略名、删「在组排中」、声明整理改写非逐字 | 已修 |
| F2-a | 建议 | `test_triage_notes_have_no_fake_verbatim_quotes` docstring 写明覆盖边界（仅 lineups 标记后段落 / post 全文基准 / 单字平凡通过）；不收紧以免误伤；cite 逐字由 verify 保证 | 已修（边界文档化） |
| F6-a | 建议 | `setBranch` op + guide.009 两条分支视频打「分支」角标（不用 setVariant 避免错标变种） | 已修 |

### review-phase8-guides-1.md（1 严重 / 3 一般 / 12 建议，002–008）

| 编号 | 级别 | 处置 | 状态 |
|---|---|---|---|
| 严重-1 008「9伊比利亚」 | 严重 | variants[1] 改「规程9 难度」+ 标未知（内嵌 edit，证据 bili:BV19eWu65EFY / skland:6469767 / bond.iberiaShip） | 已修（verify 命中） |
| 一般-1 002 霍尔海雅单件法阵 | 一般 | key_operators role 补机制注（内嵌 edit） | 已修 |
| 一般-2 002 成型 3精准 | 一般 | 补〔盟约人数复核〕（内嵌 edit） | 已修 |
| 一般-3 004 残留视频 | 一般 | videoOverrides drop BV1uzWT6AELx（内嵌） | 已修 |
| 建议 1–12 | 建议 | 未确认昵称标注 / 单件转职机制注 / 正式名-原帖写法 / 人数口径 / 无关视频 / partial 来源不足标注 —— 交 `p9-a.json` 批量 | 进行中（agent） |

### review-phase8-guides-2.md（0 严重 / 3 一般 / 8 建议，010/012–019）

| 编号 | 级别 | 处置 | 状态 |
|---|---|---|---|
| 一般-1 012 空弦叠灵巧 | 一般 | timeline 改「叠精准与远见」（内嵌 edit） | 已修 |
| 一般-2 014 6阿戈尔/3不屈 | 一般 | 补〔盟约数复核〕（内嵌 edit） | 已修 |
| 一般-3 016 叙拉古衣服单件转职 | 一般 | equipment 改「须与变形同构体同装」（内嵌 edit） | 已修 |
| 其余 8 内嵌 edit | 一般/建议 | 013 3聚合、015 叔叔、016 斥罪、017 人数三件套、019 专职蛋等（内嵌） | 已修 |
| 建议 1–8 其余 | 建议 | 机制注覆盖 / 优等生调和 / 无关视频 / 斥罪坚守 / variant 标签 —— 交 `p9-b.json` 批量 | 进行中（agent） |

### review-phase8-guides-3.md（1 严重 / 12 一般 / 14 建议，020–028）

| 编号 | 级别 | 处置 | 状态 |
|---|---|---|---|
| 严重 027 cites 互换 | 严重 | 华法琳/霍尔海雅 key_operators 对调 cites + 补 gameRefs（2 条内嵌 edit） | 已修（verify 命中，待专项逐字证明） |
| 一般 020/021/022/025/027/028 + 7 内嵌 edit | 一般 | ban 表述 / 作者分歧 / 转职道具 / applicable / 大帝策略 等 | 已修（内嵌部分） |
| 其余一般/建议 | 一般/建议 | 转职机制注覆盖、未确认昵称、佩佩消歧、迅捷补入、checkIssues 口径、森蚺消歧、电话别名等 —— 交 `p9-b.json`（020-022）/ `p9-c.json`（024-028） | 进行中（agent） |

### review-phase8-guides-4.md（0 严重 / 5 一般 / 12 建议，029–033 + 未知项审计）

| 编号 | 级别 | 处置 | 状态 |
|---|---|---|---|
| G-033-1 塞雷娅钙质化 | 一般 | 标「未知 / D（skland:6479900 社区主张）」（赛季数据为「急救」）—— 交 `p9-c.json` | 进行中（agent） |
| G-029-1 / G-030-1 / G-031-1 | 一般 | 视频标题误记 / ban 条件矛盾 / 三莱三叙人数 —— 交 `p9-c.json` | 进行中（agent） |
| G-030/031-2 转职球标未知 | 一般 | 标未知 + 短引用 —— 交 `p9-c.json` | 进行中（agent） |
| 其余建议 | 建议 | 乐部攻速 / 黑键召唤物 / variant 标签 / 奥数异体 / 短引用一致性 —— 交 `p9-c.json` | 进行中（agent） |
| 未知项审计（5 UNKNOWN 行 + 20 未解昵称） | — | 复核全部 PASS，保持「未知」不改 | 保持未知（符合要求） |

## 完成判据（Stage A 收尾前必须全绿）

- `agy_guides.py verify`：`overrides_stale=0`、`invalidGameRefs=[]`、`overrides_applied` = 合并后 edit 总数。
- 33 个 `community.NNN` id 稳定；`community.009.grounded` 仍 24 条（其中 6 条 `branch`）。
- 5 份报告涉及的全部 `cites[].quote` 逐字仍 PASS；新增 `set.cites`/`addCites` 逐字命中。
- 专项证明：008「9伊比利亚」消失；027 两条 cites 各与其 `gameRefs.entityId` 的 `trait.elite` 对应且逐字命中 `skimg:6480258_1`；F1-a claims 页出现主线/分支两个分组、6 条带角标且不在主线组；F1-b「输出终端视 ban 位调整」消失。
- unknown-items 审计（data-status 5 行 / aliases 20 条）仍 PASS 且保持「未知」。
- `validate:data` errors 0、`npm test`（vitest + python，含护栏）通过、`tsc` 0 错误。

## 逐条状态图例

- **已修**：已有 edit / 源数据 / 脚本 / UI 改动落地，`verify --dry` 0 stale。
- **进行中（agent）**：3 个 agent 正在写 `p9-a/b/c.json`，合并后再跑 verify。
- **VERIFY-PASS-CLOSE**：报告描述与当前数据不符或系指令笔误，不改。
- **保持未知**：数据无 B/C 依据，按铁律显式标注「未知」，不当缺陷消除。
- **不成立**：待 agent 复核后标注（如有）。

> 本工单随 Stage A 收尾更新最终状态；「进行中」项在合并 3 份 `p9-*.json` 后逐条改为最终状态，禁止在完成前标「已修」。


---

## Stage A 收尾状态（最终）

3 份 agent 提案 `p9-a.json`(15+1) / `p9-b.json`(11+1) / `p9-c.json`(31+1) 已全部合并进 `overrides.json`。
最终：**314 edits + 14 videoOverrides**，`agy_guides.py verify` → `overrides_applied=314, overrides_stale=0, invalidGameRefs=[]`。

- 2 严重：008「9伊比利亚」→「规程9 难度」+标未知；027 华法琳/霍尔海雅 cites 对调+gameRefs。均逐字证明通过。
- F1-a/b/c/d、F2-a、F6-a：全部按结构性方案落地（grounded 分支标注 6 条、claims 页分区、F1-b 删无源句、agreement 如实、护栏 docstring、setBranch 分支视频角标）。
- 25 一般 + 50 建议：55 精确 p9 + 2 合并改写 p9 + 20 内嵌 = 77 新增（237+77=314）+ 视频清理，按 6 类规则批量化；逐条标「已修 / 不成立 / 保持未知」。
- 明确「不成立」：022 奥数/奥术异体(在逐字引文内，改则破坏)、010「芬/协力共进」检查项(指令笔误，实为 026)、029 同构体简称/奥数异体(报告误指)、024/028 转职机制注无缺口、guide.004 剩余无关视频(其余 3 条均贴题)。
- 明确「保持未知」：电话/流形/魔丸/转职机甲/专职蛋/叔叔 等 20 条未确认昵称、汲取者之镰刀/聚合医疗箱/转职球 等未在游戏表的名称、025 2迅捷/031 三莱三叙/004 6维多利亚 等缺失人数、guide.033 塞雷娅钙质化(D级社区说法)、027 引文中裸「森蚺」所指。
- unknown-items 审计（data-status 5 行 + aliases 20 条）复核 PASS，保持「未知」。

完成判据全部达成：
- `overrides_stale=0`、`invalidGameRefs=[]`、33 个 community id 稳定、009 grounded 24 条（6 条 branch）。
- 全库 **1813/1813 cites 逐字命中**（HTML 反转义后归一化比对）。
- validate:data errors 0；npm test vitest 57/57 + python 26/26；tsc 0 错误。
- F2 护栏在合并过程中实际拦下 2 处非逐字「」（007 双赤刃明霄陈、025 转职终端推荐表），已改为明文；并修复 `alias_dupes` 把「替代方案」标签误判为别名冲突、把「暴躁铁皮/铁皮」当两名干员导致整条 variant 被删的假阳性（对比词限定在两 surface 之间的 gap）。
