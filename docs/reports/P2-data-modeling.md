# P2 阶段报告：数据建模

> 日期：2026-11-12｜状态：**已完成**

## 架构

```
raw/（原始存档：PRTS wikitext、解包子树、官方页面）
  └─ scripts/build/build_data.py + traits.py      ← 唯一的数据生成入口（npm run build:data）
       └─ data/seasons/<seasonId>/*.json          ← 数据层（禁止手工修改）
       └─ data/index.json、data/sources.json      ← 赛季索引、来源注册表
data/curated/<seasonId>/                          ← 人工/研究层（机制研究），每条带 confidence 与 sources
data/derived/<seasonId>/                          ← 引擎推导层（npm run build:analysis），整体为 D 级
src/lib/schema.ts                                 ← zod schema，同时导出 TS 类型（单一事实来源）
src/lib/data.ts / relations.ts                    ← 数据访问层与双向关系索引（页面只能经由这里读数据）
scripts/validate/validate-data.ts                 ← npm run validate:data
```

## ID 与版本体系

- **实体 ID 带类型前缀**：`bond.yanShip`、`op.char_4207_branch`（阿米娅等多形态干员使用模板 ID）、`strat.band_amiya`、`equip.trap_1041_acarm041`、`event.001`、`mode.mode_single_1`。
- 前缀后面的部分直接取自游戏内部 ID，因此跨赛季也稳定，便于做版本对比。
- **版本隔离**：每个赛季一个目录（`regulation-s1`、`alliance-2`、`alliance-1`）。所有实体都带 `seasonId`，校验脚本会检查它与所在目录一致。
- **season.json** 记录：序列、阶段、数据版本、客户端版本、各日期及其可信度、模式常量（战场 8 / 整备 10 / 装备区 5 / 助战 30 / 自选每阶 2）、各阶价格表。

## 关联关系（全部基于 ID）

| 关系 | 来源 | 方向 |
|---|---|---|
| 盟约 ⇄ 干员 | 解包 chessIdList ⇄ 干员 bondIds | 双向；校验脚本检查对称性 |
| 盟约 ← 叠层干员 | 特质组件 target.bondIds | 反向索引 bondStackers |
| 盟约 ⇄ 盟约 | 共享干员 | bondOverlap，按共享干员分组 |
| 策略 → 盟约 | 解包 relateBondList，以及策略文本点名的盟约 | 反向索引 bondStrategies |
| 策略 → 干员 / 装备 | 策略文本点名 | opStrategies、equipStrategies |
| 干员 / 盟约 → 装备 | 特质或效果文本中点名的装备 | equipOperators、equipBonds |
| 装备 → 主题盟约 | 解包 giveBondId（语义为推测） | themeBondId |
| 装备 ⇄ 装备 | 合成规则 fuse.with / result | 双向 |

## 机制数据化

盟约效果没有只存文字，而是结构化为：

- `params`：基础值 + 每层增量，取自游戏 blackboard；
- `milestones`：人数阶段、每 N 层、达到 N 层；
- `activation`：激活人数、阶段人数、激活条件原始值。

干员特质、策略、装备效果都解析为 `components`，字段包括：触发、事件、目标、层数、上限、是否需已激活、临时层数、在整备区是否生效。

无法从数据确定的语义（加算/乘算等），不放进数据层，而是由 `data/curated/<season>/mechanics.json` 逐条记录，并标注 status 与 confidence。

## 校验（npm run validate:data）

检查项：

- zod 结构；
- 重复 ID；
- 缺名称、缺效果；
- seasonId 错误；
- 来源缺失、来源未注册；
- 过期（超过 45 天）；
- D 级实体；
- 未交叉核实；
- 盟约公式与数值不符；
- 盟约 ⇄ 干员不对称；
- 悬空引用（递归扫描全部 ID 字段）；
- 叠层特质未解析出组件；
- 原始技能缺失；
- curated 文件的悬空引用、缺 confidence 或 sources、来源未注册。

当前结果：**错误 0**。当前赛季的警告只有 1 条：圆仔·悬赏为单一来源。历史赛季有 18 条特质未解析的警告，因为上赛季的部分特质措辞不同，这不影响当前赛季。

报告输出到 `reports/validation/report.md` 与 `report.json`。
