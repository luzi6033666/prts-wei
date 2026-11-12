# 游戏解包数据源调查：卫戍协议（autochess）

- 调查人：gamedata-scout
- 访问时间：2026-11-12 16:57–17:02 (UTC+8)
- 数据等级：A（游戏解包表，社区仓库自动导出）
- 复现脚本：\`scripts/extract_autochess.py\`（从固定提交下载，原样抽取子树，只额外加一个 \`_meta\` 头）

## 1. 结论

**Kengxxiao/ArknightsGameData 已包含当前赛季「卫戍协议:规程」的数据。**

| 项 | 值 |
|---|---|
| 仓库 | https://github.com/Kengxxiao/ArknightsGameData |
| 提交 | \`6f63c14e27b847ef74b53b00fe51fc322b3cd7ff\` |
| 提交时间 | 2026-11-09T11:35:37Z |
| 提交信息 | \`[CN UPDATE] Client:2.7.91 Data:26-11-06-12-56-09-07186384\` |
| data_version.txt | \`Stream://torappu-data/v079/rel79.0 / Change:127796 on 2026/11/05 / VersionControl:79.2.0\` |
| 文件 | \`zh_CN/gamedata/excel/activity_table.json\`（15,140,874 B），\`character_table.json\`（15,587,673 B） |
| 活动 ID | \`act3autochess\`，type=\`AUTOCHESS\`，name=\`卫戍协议:规程\` |
| 开始 / 结束 | 1794124800 = **2026-11-08 16:00** / 4092580799 = 2099-09-09 23:59（UTC+8） |
| 版本 | \`autoChessData.versionInfoDict.V3_1\`：seasonName=规程，seasonYear=year#1，periodType=SEASON，startTime=1794124800，endTime=4092580799 |

- basicInfo 的 endTime 写的是 2099 年，是常驻占位值。PRTS 写的赛季结束时间是 2027-11-07 03:59，但游戏表里查不到这个时间，**本数据源无法核对，标为未确认**。
- 本提交还新增或修改了 \`[uc]lua/hotfixes/AutoChess*Hotfixer.lua\`（共 10 个），并新增了 \`trap_1126~1158_acarm*\`、\`enemy_9024~9040_ac*\` 等 bakemuzzle 数据，确认是这次规程更新的配套内容。

### 交叉验证

- **yuanyan3060/ArknightsGameResource**，提交 \`62fe51e6cd7faa5c1698e05f8cf63ed61cf6a7ac\`（2026-11-08T09:40:09Z，"auto update"）。它的 \`gamedata/excel/data_version.txt\` 和 Kengxxiao 完全一样（Change:127796）。
  - 我逐字段比较了两边的 \`activity.AUTOCHESS\` 和 \`autoChessData\`，**所有值都一致**。
  - 差异只在序列化方式：yuanyan 把枚举写成整数（如 \`chessType: 2\` 对应 \`"PRESET"\`），并把空列表写成 \`[]\`（Kengxxiao 写成 \`null\`）。
  - 所以两个仓库可以互相作 A 级校验。**Kengxxiao 的枚举是字符串，更容易读，作为主源。**
- **Kengxxiao/ArknightsGameData_YoStar**（EN/JP/KR）：最后提交在 2025-11-13，没有覆盖规程，不可用。
- ArknightsAssets/ArknightsGamedata（pushed 2026-11-08T15:05Z）、fexli/ArknightsResource（pushed 2026-11-08T08:04Z）：只查了仓库元数据，没有下载比对，**内容未确认**。
- 与 PRTS 抽查：本赛季全部 143 个干员 charId 对应的中文名，以及 70 件商店装备名，都能在 \`raw/guicheng.wiki\` 或 \`raw/guicheng_record.wiki\` 中找到，没有缺失。
- 映射核实：band 就是 PRTS 的「策略」。证据是 \`band_amiya\` 的 effectName「众志合一」与 PRTS 里的 \`|策略=众志合一\` 一致；PRTS 模板字段 发起人/策略/血量 分别对应 bandName/effectName/totalHp。

## 2. 上一赛季（盟约）

- 2026-11-01 的提交 \`08ba2aea0e\` 起，activity_table 里已经删掉了 \`act1autochess\` 和 \`act2autochess\`。
- 我用二分查找确定最后一个还保留盟约数据的提交：**\`fe7d8d05edc36cf5678a24bfe9e84e891f6cf7ad\`**（2026-10-24T13:42:28Z，\`Client:2.7.81 Data:26-10-22-14-02-11-51447808\`）。

| 活动 ID | type | 名称 | 开始 | 结束（basicInfo） |
|---|---|---|---|---|
| act1autochess | AUTOCHESS_SEASON | 卫戍协议:盟约（上半） | 2025-11-14 16:00 | 2025-12-12 03:59 |
| act2autochess | AUTOCHESS_SEASON | 卫戍协议:盟约（下半） | 2026-03-14 16:00 | 2026-04-25 03:59 |
| act1vautochess | AUTOCHESS_VERIFY1 | 卫戍协议（测试） | 2024-11-15 16:00 | 2024-11-29 03:59 |

- 盟约的 versionInfoDict 有 V1_1(2025-11-14)、V1_2(2025-11-26)、V2_1(2026-03-14)、V2_2(2026-03-27) 四个版本。保存的是 V2_2 之后的最终快照。
- 局限：2026-03-14 的提交 \`1457587e48\` 中，act2 的 charShopChessDatas 是 120 条；最终快照是 133 条。说明下半赛季中途加过棋子。**单一快照不能反映赛季中的逐版本变化。**

## 3. 输出文件（\`raw/gamedata/\`）

| 文件 | 内容 | sha256 前 16 位 |
|---|---|---|
| autochess_current.json | \`_meta\` + \`season\` = \`activity.AUTOCHESS.act3autochess\`（含 V3_1）+ \`global\` = \`autoChessData\` | d168c102283b25f8 |
| autochess_mengyue_act1autochess.json | 盟约上半：\`activity.AUTOCHESS_SEASON.act1autochess\` | abcfa7f436b266bf |
| autochess_mengyue_act2autochess.json | 盟约下半：\`activity.AUTOCHESS_SEASON.act2autochess\` + 该快照的 \`autoChessData\` | 604855b4db5dd5ba |
| char_map.json | 规程 V3_1：chessId↔charId↔中文名/稀有度/职业/盟约/层级/默认技能/模组；装备 itemId↔trapId↔中文名/等级/价格/赋予盟约 | ee97fa925f8416fb |
| char_map_mengyue.json | 同上，盟约 act1 和 act2 | 501725c7e41f470a |

## 4. 抽取的 key

- \`activity_table.basicInfo.act3autochess\`
- \`activity_table.activity.AUTOCHESS.act3autochess.V3_1\`，共 37 个子键：
  - modeDataDict, modeGroupDataDict, chessNormalIdLookupDict, diyChessDict, diyChessInfoDict, shopLevelDisplayDataDict
  - stageDatasDict, enemyInfoDict, specialEnemyRandomTypeDict, enemyRewardTypeDict, enemyRewardTextFormatDict, milestoneList
  - periodicalRewards, modeFactorInfo, difficultyFactorInfo, playerTitleDataDict, shopCharChessInfoData, constData, seasonShop
  - bandDataListDict, bondInfoDict, garrisonDataDict, effectDescParamDataDict, effectInfoDataDict, skillInfoDataDict, effectBuffInfoDataDict
  - shopLevelDataDict, charChessDataDict, charShopChessDatas, trapChessDataDict, trapShopChessDatas, effectChoiceInfoDict
  - battleDataDict, bossInfoDict, specialEnemyInfoDict, trainingNpcList, trainingData
- \`activity_table.autoChessData\`（全局）：
  - versionInfoDict, bandDataDict, bondInfoDict, bossInfoDict, effectTypeDataDict, enemyTypeDatas, shopStateTokenDict
  - skillTriggerDataList, skillRangeDict, randomEnemyAttributeDict, turnInfoDataDict, medalDataList, constData, skin* 等
- 结构变化：盟约放在 \`activity.AUTOCHESS_SEASON.<actId>\`，没有版本子层；规程改成 \`activity.AUTOCHESS.<actId>.<versionId>\`。
  - 规程新增的子键：trainingData, effectDescParamDataDict, skillInfoDataDict, modeGroupDataDict, seasonShop, periodicalRewards, enemyRewardTypeDict, enemyRewardTextFormatDict, diyChessInfoDict。
  - 规程删除的子键：baseRewardDataList。

## 5. 统计

| 项目 | 规程 V3_1 | 盟约 act2（下半，最终快照） | 盟约 act1（上半） |
|---|---|---|---|
| 盟约 bondInfoDict | **26**（25 个有棋子，「绝技」chessIdList 为空，靠精锐状态激活） | 23（22 有棋子） | 18 |
| 商店棋子条目 charShopChessDatas | 155 = NORMAL 67 + PRESET 76 + DIY 12 | 133 = 55+74+4 | 100 = 67+29+4 |
| 干员（唯一 charId） | **143**：141 个可见 + 2 个 isHidden（「盟约·辅助干员」「“暴躁铁皮”」） | 121：112 可见 + 9 个仅隐藏 | 96 |
| 各层级干员数（chessLevel 1–6，不含 DIY） | 19/24/27/27/26/20 | 20/19/21/26/23/20 | 15/15/14/18/18/16 |
| 策略 bandDataListDict | **61** = GENERAL 44 + BONDRELEVANT 17 | 40 | 30 |
| 装备（商店 trapShopChessDatas） | **70**，全部 EQUIP；等级 1–6 分别 7/10/16/14/12/11 | 59 = EQUIP 56 + MAGIC 3 | 46 = 43+3 |
| 装备棋子 trapChessDataDict（含金色/升级版） | 116 = 普通 65 + 金色 51 | 115 | 89 |
| 模式 modeDataDict | 26 | 9 | 7 |
| Boss | 16 | 10 | 9 |
| 驻守效果 garrisonDataDict | 335 | 320 | 198 |
| 效果 effectInfoDataDict | 465 | 361 | 281 |
| 抉择事件 effectChoiceInfoDict | 95 | 109 | 89 |
| 特殊敌人 specialEnemyInfoDict | 93 | 67 | 60 |

- 盟约（规程 vs 盟约下半）：
  - 新增 4 个：乌萨斯、伊比利亚、莱塔尼亚、聚合。
  - 移出 1 个：拉特兰。\`lateranoShip\` 仍在全局 \`autoChessData.bondInfoDict\` 和 \`trainingData\` 中，但不在 V3_1 正式盟约表里。
- 干员（按可见干员，阿米娅不同形态按 tmplId 区分）：保留 66，新增 75，移出 46。完整名单可以对比 char_map.json 和 char_map_mengyue.json 得出。
- 规程 26 个盟约：
  - 势力类（全局 bondType=SEASON），各 10 名干员，3 人激活：炎、萨尔贡、维多利亚、谢拉格、阿戈尔、叙拉古、卡西米尔、乌萨斯、伊比利亚、莱塔尼亚。
  - 特质类（bondType=REGULAR），括号内为干员数：精准12、迅捷12、灵巧12、坚守13、助力9、远见9、奇迹10、投资人5、突袭10、不屈11、调和2、协防干员8、独行3、绝技0、聚合12、奥术14。
- 模式（26 个）：入门协议、标准/险境/绝境/终极模拟（MULTI）、极速模拟、规程等级1–20（SINGLE）。
- 30 个策略的 \`inactiveModeIdList\` 非空，大多数是在「极速模拟」(mode_single_funny) 中禁用。\`band_protect\`（信仰搅拌机·献身护卫）在所有单人模式中都禁用。

## 6. 字段结构

下表中「（推测）」表示根据字段名或数值推断，没有游戏内核实。

| 路径 / 字段 | 含义 |
|---|---|
| bondInfoDict.{bondId}.name / desc | 盟约名 / 效果描述，富文本标签 \`<@ba.vup>\` 等 |
| .activeCount / activeParamList | 激活所需的人数阈值 |
| .activeCondition | BOARD = 场上；BOARD_AND_DECK = 场上加备战席（推测）；BOARD_ALL_CHESS = 所有棋子的精锐态（推测，对应「绝技」描述） |
| .activeType | BATTLE / ALL / MANI。生效时机为战斗中、全程或调和特殊（推测） |
| .effectId → effectBuffInfoDataDict[effectId] | 实际数值 blackboard，例如炎：atk_base=0.23, atk_per_stack=0.009 |
| effectDescParamDataDict[effectId] | 描述参数与层数公式，descParamBase/PerStack；bondPhaseCountList 为阶段人数，如炎为 [3,6] |
| .chessIdList | 属于该盟约的棋子 id，普通 \`_a\` 和金色 \`_b\` 各算一条 |
| 全局 autoChessData.bondInfoDict.{id}.bondType / powerIdList | SEASON 为势力盟约，REGULAR 为特质盟约；powerIdList 是对应的阵营 id，例如炎包括 yan/sui/lungmen/lee/lgd |
| charShopChessDatas.{chessId} | 商店棋子：charId、tmplId（阿米娅形态）、chessLevel = 商店层级 1–6、chessType（NORMAL/PRESET/DIY，PRESET 可能是固定技能和模组配置（推测））、defaultSkillIndex、defaultUniEquipId、backup*（替换干员，推测）、isHidden |
| charChessDataDict.{chessId} | 棋子实体：status（精英化/等级/技能等级/模组等级）、upgradeChessId 与 upgradeNum=3（3 合 1 升级为金色，推测）、equipSlotNum、bondIds、garrisonIds、desc（驻守效果文本） |
| shopCharChessInfoData.{tier} | 各层级普通和金色棋子的养成状态与价格。例如 1 级普通为精一 55 级、技能 4 级、售价 2；3 级起普通为精二 1 级；金色为精二、技能 7 级、模组 1 级（6 级金色模组 3 级） |
| garrisonDataDict.{garrisonId} | 驻守效果：eventType（IN_BATTLE 等）、effectType（ADD_BOND 等）、blackboard |
| bandDataListDict.{bandId} | 策略：bandType（GENERAL 通用 / BONDRELEVANT 关联盟约）、totalHp = 初始生命值、effectId → effectInfoDataDict.effectName = 策略名、inactiveModeIdList、victorCount/masterVictorCount（奖励或结算相关，推测）、relateBondList |
| 全局 bandDataDict.{bandId}.bandName / unlockDesc | 策略发起人名 / 解锁条件 |
| trapShopChessDatas / trapChessDataDict | 装备：itemLevel、purchasePrice、giveBondId（携带后赋予的盟约，推测，需配合 canGiveBond）、canFuse/fuseWith/fuseResult（合成）、trapId 对应 character_table 中的装备中文名 |
| shopLevelDataDict.{modeId}.{lvl} | 各模式商店等级：initialUpgradePrice（升级价）、charChessCount（刷新的干员数）、itemCount |
| constData | shopRefreshPrice=1、maxDeckChessCnt=10、maxBattleChessCnt=8、maxDeckEquipmentChessCnt=5、storeCntMax=6、borrowCount=30、contentUpdateTime=2026-11-08 16:00 等 |
| bossInfoDict.bloodDataDict | 各模式下 Boss 的血量 |
| modeDataDict | 模式名、代码（AC-MP-x / AC-SP-x）、modeType、activeBondIdList（该模式启用的盟约） |

## 7. 局限

1. 数据导出于客户端 2.7.91 / 资源 Change:127796 (2026-11-05)，打包时间 26-11-06，**早于** 2026-11-08 开服。开服后如有热更或数值修正，要等仓库下一次 CN UPDATE。截至访问时，最新提交仍是 11-09 这一个。
2. 表里只有配置数值，看不到实际战斗逻辑（buff 模板在 \`battle/buff_template_data.json\`，lua 热修在 \`[uc]lua/hotfixes/\`）。这些我没有抽取，部分机制只能从 blackboard 推断。
3. 字段含义除名称明确的外，都是推测（见第 6 节标注）。
4. 盟约数据只是 2026-10-24 的最终快照。盟约上半和下半赛季期间的数值调整没有逐版本保存。
5. ArknightsAssets、fexli 等仓库没有逐项比对。
