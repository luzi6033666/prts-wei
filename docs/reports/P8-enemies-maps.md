# P8 阶段报告：领袖与敌人资料、地图资料

> 日期：2026-11-12｜赛季：regulation-s1（解包提交 6f63c14e27b847ef74b53b00fe51fc322b3cd7ff，数据版本 26-11-06-12-56-09）

## 1. 交付内容

| 类别 | 文件 | 数量 |
|---|---|---|
| 领袖 | data/seasons/regulation-s1/bosses.json | 16 条（10 名领袖 + 6 个“隐秘核心”形态） |
| 敌人 | data/seasons/regulation-s1/enemies.json（`{types, enemies}`） | 9 个特训类型；261 种敌人（特训 179 种，其中 28 种同时出现在悬赏中；仅在悬赏中出现的 82 种） |
| 地图 | data/seasons/regulation-s1/maps.json | 10 张战场（#01–#06、#09–#12），每张 3 个场地，共 30 张格子图 |
| 页面 | /[season]/enemies/、/[season]/enemies/[slug]/、/[season]/maps/、/[season]/maps/[slug]/ | 新增 277 个敌人/领袖详情页和 10 个地图详情页 |
| 图标 | public/img/enemy/*.webp（data/assets/regulation-s1.json） | 277/277 |

## 2. 数据来源与可复现性

- **固化原始数据**：`scripts/build/fetch_enemy_map_raw.py`。它从固定提交下载数据（优先使用 /tmp/agd 缓存），只保留本赛季用到的部分：
  - `raw/gamedata/enemy_subset.json`：
    - enemy_handbook_table 与 enemy_database 中 287 个敌人的条目；
    - level_autochess_enemy_data 的覆写值；
    - 预置装置名称（取自 character_table）。
  - `raw/gamedata/levels/level_act3autochess_mXX_sub_YY.json`：30 个场地关卡。保留 mapData、routes、预置装置。
  - `raw/gamedata/levels/_composites.json`：10 个合成关卡，只保留 tileKey 网格。
  - `raw/gamedata/levels/_boss_levels.json`：32 个领袖回合关卡的 enemyDbRefs。

  裁剪时只去掉 `m_defined=false` 的字段，build 读取的内容没有损失。
- **构建**：`scripts/build/build_enemies.py`。只读 raw/ 和 build_data.py 的产物（modes.json、events.json）。已接入 `npm run build:data`，CI 的“重建数据并检查无差异”步骤中也加入了这个脚本。重复运行时输出逐字节一致。
- **PRTS**：
  - raw/guicheng_record.wiki 的“敌方资料”章节，包括领袖属性的两张表（含红色“隐秘核心”数值）和战术特训敌人分组；
  - raw/guicheng_battlefield.wiki 的战场一览。

## 3. 交叉核对结果

| 项目 | 核对方式 | 结果 |
|---|---|---|
| 领袖 HP（常规） | bloodDataDict 与 PRTS 两张领袖表逐模式比对：标准 / 险境 / 绝境 / 终极 / 极速 / 规程等级 1–20 | 10 名 × 25 个模式 = **250/250 一致** |
| 领袖 HP（隐秘核心） | 解包 isHidingBoss 形态（boss_8/9/10/14/15/16）与 PRTS 红色数值比对 | 6 × 19 = **114/114 一致**。隐秘核心数值在解包中就有，不属于 PRTS 独有，因此记 B 级而不是 C 级 |
| 隐秘核心配对 | 按图鉴同名配对 | 胄 / 铳 / 管 / 械 / 茧 / 鳍 各有一个隐秘核心形态；昆图斯、阿利斯泰尔、萨米的意志、矩兽没有 |
| 隐秘核心出场 | battleDataDict | 只在第 15 回合出场，模式为险境 / 绝境 / 终极模拟和规程等级 5–20，与 PRTS“险境模拟及以上 / 规程等级 5～20”的说明一致 |
| 特训敌人分组 | enemyInfoDict[type] 的图鉴名称集合与 PRTS 分组名单比对 | 9 组完全一致：特异 35、飞行 14、频次 10、元素 18、持续 12、隐匿 18、折射 15、致命 33、复苏 32 |
| 悬赏敌人 | 115 条“敌人轮选”事件 → effectBuffInfoDataDict 中的 enemy_id → 检查事件效果文本是否写到该敌人名 | 110 种敌人，基础效果的链接全部与文本一致 |
| 战场可出现模式 | stageDatasDict.mode 与 PRTS“该地图是/可出现于……”的说明比对 | 10/10 一致 |
| 场地数 | 解包 sub 关卡数与 PRTS 场地页签数比对 | 10/10 均为 3 |
| 特殊地形 | 每张图唯一的特殊 tileKey 与 PRTS 列出的唯一特殊地形对应 | #04 tile_infection = 活性源石；#06 tile_mire = 沼泽地段；#09 tile_duel_grassland = 隐匿模块；#12 tile_speedup = 优化模块 |
| 地图方向 | 30 个场地关卡中共 10 条路线 | 按“行号自上而下”换算后，全部从出发点或传送出口走到防守点；不换算则终点均落在禁区格。PRTS 截图中整备区在画面下方，与换算结果一致 |

关于等级：PRTS 页面同样取自客户端数据，所以以上核对证明的是“提取正确”，不是“游戏内实测”。可信度最高定为 B。

## 4. 未知或未核实，页面已如实标注

1. **三个场地的使用场景**：场地 1 有 1 段整备区和 1 段装备区；场地 2 有 2 段整备区、没有装备区，只有 1 个防守点；场地 3 有 2 段整备区、2 段装备区、2 个防守点，上方是共用的敌人区域。客户端数据没有说明各场地在哪些模式或回合使用。
2. **玩家分区**：所有格子的 playerSideMask 都是 ALL，关卡文件没有标注哪些格子属于哪名玩家。页面只把“整备区段数”作为推断的玩家数（每段 10 格，等于整备区上限 10）。
3. **合成关卡**：mXX 主关卡为 55×36。按格子精确匹配，它包含 4 个场地 1、1 个场地 2、2 个场地 3，用途未知。
4. **轮次关卡与战场的关系**：轮次关卡（level_act3autochess_01…h08）自带很小的地图，比如 01 是 9×5。轮次关卡和战场 mXX 在一局中如何组合未核实。
5. **字段含义未核实**：
   - isInFirstHalf：页面直译为“前半/后半”并标为推测；
   - specialEnemyRandomTypeDict 的 count / countSingle；
   - randomEnemyAttributeDict 的 enemyBattleEffectivenessFactor；
   - 悬赏效果 `_e` 变体：它指向另一种敌人，事件文本没有提及，仅作为“变体”列出。
6. **敌人属性**：
   - 攻击、防御、法抗等取自 enemy_database 等级 0，是单一来源，PRTS 敌方资料没有属性数据；
   - 卫戍协议是否再按模式或回合缩放未核实（season.modeFactorInfo 和 difficultyFactorInfo 都是空表）；
   - 领袖回合关卡对部分属性有覆写（昆图斯、阿利斯泰尔、萨米的意志、矩兽），已单独列出；
   - 领袖页隐藏了数据库中的生命值，以 bloodDataDict 为准。
7. **入门协议的领袖生命值**：第 4 回合出场萨米的意志，使用 ACT1 关卡，但 bloodDataDict 中没有该模式，所以未收录。
8. **领袖抽取规则**：第 14 回合（极速模拟为第 9 回合）有 10 名候选、第 15 回合有 6 名候选，weight 都是 10。抽取方式没有实测。
9. **战场抽取概率**：页面给出“本图 weight / 该模式全部候选 weight 之和”，并注明这是假设按权重随机抽取，未实测。

## 5. maps.json 格子结构（供站位推荐使用）

- **坐标**：`grid[r][c]`。r 是从画面**上方**数起的行号（0 起），c 是从左数起的列号。关卡文件的 `position.row = height - 1 - r`。field 内的 units、routes、spawns、goals 等坐标已全部换算成 r/c。
- **palette**：每种不同的格子签名占一项，字段为：
  - `ch`：grid 中使用的字符；
  - `tileKey`；
  - `kind`：bench / equip / spawn / goal / tele_in / tele_out / blocked / void / floor / road / fence / wall / terrain；
  - `deploy`：any / melee / ranged / none，由 buildableType 映射；
  - `buildableType`、`heightType`、`passableMask`；
  - `blackboard`：地形参数；
  - `terrainName`。
- **可部署规则**：
  - 本赛季地面可部署格的 buildableType 都是 ALL，近战和远程都能放，与 PRTS“远程单位可部署于近战位”一致；
  - tile_wall 是 RANGED，只能放远程；
  - road 是敌人通行的路；fence 可以部署，但地面敌人不能通行；
  - bench 是 tile_achand（整备区，推断），equip 是 tile_acbag（装备区，推断），这两类不属于战场部署位。
- **场地级字段**：
  - spawns / goals / teleIn / teleOut；
  - benchSegments / equipSegments（{r,c0,c1,size}）；
  - deployCounts（按 `deploy:heightType` 计数，不含 bench 和 equip）；
  - units（预置装置，hidden=true 的在 #02 中不绘制）；
  - routes；
  - options（部署上限 8、初始生命 15）；
  - playerSideMasks。
- **战场级字段**：modeIds、weight、weightShare、prts（devices / terrain / modeText / modesMatch）、specialTerrain、composite.placements。

## 6. 校验与测试

- `npm run validate:data`：0 错误。新增以下检查：
  - Boss / Enemy / EnemyTypeGroup / GameMap 的 schema；
  - 来源是否登记；
  - 模式、事件、领袖、敌人类型的引用完整性；
  - 领袖 HP 与 PRTS 是否不一致；
  - 网格尺寸以及网格字符是否都在 palette 中；
  - 坐标是否越界；
  - 路线是否从出发点走到防守点（用来回归检查地图方向）。
- `npm run typecheck`、`npm test`、`npm run build` 均通过。页面体积：
  - /enemies/ 222KB（原为 386KB，已把“随行”和“仅悬赏”两类敌人改成文字链接）；
  - 地图详情最大 122KB；
  - 领袖详情约 56KB。
- e2e：smoke.mjs 新增 7 个页面，共 56 次加载，全部通过（无溢出、无控制台错误）。

## 7. 复查发现 → 下一阶段

- 场地的使用场景和玩家分区目前未知。做站位推荐前，最好能拿到一局实战录像或截图，确认单人模式用的是哪个场地。
- 敌人属性是否按模式缩放未知，引擎暂时不应把这些属性用于伤害推算。
- 悬赏 `_e` 变体的用途未知。
