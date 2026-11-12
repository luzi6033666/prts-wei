# P1 阶段报告：数据采集

> 日期：2026-11-12｜状态：**已完成**（当前赛季）

## 采集结果

| 实体 | 数量 | 主源 | 校验源 | 可信度 |
|---|---|---|---|---|
| 核心盟约 | 10 | 解包 bondInfoDict | PRTS 记录页（成员、人数、公式数值） | 全部 B |
| 附加盟约 | 16 | 同上 | 同上 | 全部 B |
| 干员 | 143（含 2 名特殊单位） | 解包 charShopChessDatas / charChessDataDict + character_table | PRTS（阶级、盟约、特质） | 全部 B |
| 干员原本技能 | 143 名 × 普通/精锐 | 解包 skill_table（默认技能，按阶级对应的技能等级填入数值） | — | B（单源，与模式无关的通用数据） |
| 模组 | 默认模组名 | 解包 uniequip_table | — | B |
| 策略 | 61 | 解包 bandDataListDict / skillInfoDataDict | PRTS（效果、初始生命、发起人） | 全部 B |
| 装备 | 70（基础 + 进阶） | 解包 trapShopChessDatas / trapChessDataDict / effectInfoDataDict | PRTS（等阶、售价、文本） | 全部 B |
| 机变阶段事件 | 146 | PRTS 记录页 | 解包 effectInfoDataDict（按名称 + 文本匹配） | 145 条 B；1 条 C（圆仔·悬赏，两源文本不一致） |
| 模式 | 26 | 解包 modeDataDict / shopLevelDataDict | PRTS 主页 | B |
| 赛季元数据 | — | 官方公告、PRTS、解包 | — | 逐项标注（A/B/C/未公布） |
| 上赛季（盟约上、下半） | 18 / 23 盟约 | 解包 2026-10-24 快照 | PRTS 历史页 | 一致的为 B，不一致的为 C（PRTS 跨多个子版本） |

```
conf Counter({'B': 445, 'C': 1})
comp kinds [('add_layers', 83), ('scale_self_by_layers', 15), ('equipment_gain', 10), ('unit_gain', 5), ('damage_type', 4), ('economy_price', 4), ('sp_support', 4), ('stack_cap_modifier', 4), ('economy_refresh', 3), ('scale_by_layers', 3), ('convert_temp_layers', 2), ('economy_gold', 2), ('summon_from_deck', 2), ('scale_area_by_layers', 2), ('stat_bonus', 2), ('debuff', 1), ('merge_rule', 1), ('grant_trait', 1), ('redeploy', 1), ('copy_trait', 1), ('retrigger_on_gain', 1), ('bond_enhance', 1)]
ops with stacking 82
strat comps 4 equip comps 3
```

## 新增的交叉核实

- **盟约公式**：PRTS 带公式的文本，例如“(23+0.9×层数)%”，与解包 blackboard 的 base / perStack 数值逐项比对，**全部一致**（bonds.json 的 `effect.formulaCheck` 字段）。
- **特质叠层数值**：从特质文本解析出的叠层数与每回合上限，与解包 garrison blackboard 的 `bond_add_count` / `max_add_count_per_battle` 比对，**0 差异**。
- **机变事件**：145/146 条与解包文本一致。

## 未采集或不采集

- **领袖与特训敌人的数值**：低优先级，暂未入库。PRTS 有 10 名领袖，解包有 16 条，含隐藏和变体，尚未逐条对应。
- **图标与头像**：涉及版权，按约定不使用。
- **修订期禁用策略名单、序列Ⅰ内容更新**：目前尚不存在，需等官方或游戏更新。
