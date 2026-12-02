# 数据质量检查报告

生成时间：2026-12-02T11:51:15.313Z

| 赛季 | 盟约 | 干员 | 策略 | 装备 | 机变 | 模式 |
|---|---|---|---|---|---|---|
| regulation-s1 | 26 | 144 | 61 | 70 | 146 | 26 |
| regulation-s1-1108 | 26 | 143 | 61 | 70 | 146 | 26 |
| alliance-2 | 23 | 121 | 40 | 59 | 173 | 9 |
| alliance-1 | 18 | 96 | 30 | 46 | 93 | 7 |

**错误 0 · 警告 60 · 提示 155**

## info · regulation-s1 · phase-unknown（1）

- 修订期日期未公布：上线后需关注官方公告并更新 season 定义

## warn · regulation-s1 · not-cross-verified（49）

- `op.char_140_whitew` single-source entity
- `op.char_143_ghost` single-source entity
- `op.char_219_meteo` single-source entity
- `op.char_325_bison` single-source entity
- `op.char_328_cammou` single-source entity
- `op.char_4169_caledo` single-source entity
- `op.char_135_halo` single-source entity
- `op.char_195_glassb` single-source entity
- `op.char_4078_bdhkgt` single-source entity
- `op.char_499_kaitou` single-source entity
- `op.char_174_slbell` single-source entity
- `op.char_308_swire` single-source entity
- `op.char_4066_highmo` single-source entity
- `op.char_1023_ghost2` single-source entity
- `op.char_2026_yu` single-source entity
- `op.char_206_gnosis` single-source entity
- `op.char_4046_ebnhlz` single-source entity
- `op.char_4226_veen` single-source entity
- `op.char_1047_halo2` single-source entity
- `op.char_358_lisa` single-source entity
- `op.char_4009_irene` single-source entity
- `op.char_1038_whitw2` single-source entity
- `op.char_4193_lemuen` single-source entity
- `strat.band_dance` single-source entity
- `strat.band_breakaway` single-source entity
- `strat.band_bonus` single-source entity
- `strat.band_kjerag2` single-source entity
- `strat.band_siracusa` single-source entity
- `strat.band_iberia` single-source entity
- `event.115` single-source entity
- `boss.boss_1` single-source entity
- `boss.boss_2` single-source entity
- `boss.boss_3` single-source entity
- `boss.boss_6` single-source entity
- `boss.boss_7` single-source entity
- `boss.boss_11` single-source entity
- `boss.boss_13` single-source entity
- `boss.boss_17` single-source entity
- `enemy.enemy_1401_pogpro_2` single-source entity
- `map.act3autochess_m01` single-source entity
- …另有 9 条，见 report.json

## warn · regulation-s1 · trait-unparsed（1）

- `op.char_4169_caledo` stacking trait without parsed stacking component

## warn · regulation-s1 · diy-no-prts（1）

- `diy.char_4152_morphs` no PRTS operator page (may be unreleased on CN server)

## warn · regulation-s1 · diy-community-mismatch（1）

- `diy.char_4152_morphs` derived bond differs from every community image (D): 社区两图均与推导不同（6467449 未列，6456357 未列）

## info · regulation-s1 · diy-community-split（1）

- `diy.char_4056_titi` community images disagree with each other; derived bond matches at least one (D): 社区两图有分歧（6456357 列萨尔贡，6467449 未列）

## info · regulation-s1 · diy-disputed（6）

- `diy.char_1028_texas2` bond assignment depends on the matching rule
- `diy.char_103_angel` bond assignment depends on the matching rule
- `diy.char_450_necras` bond assignment depends on the matching rule
- `diy.char_213_mostma` bond assignment depends on the matching rule
- `diy.char_1020_reed2` bond assignment depends on the matching rule
- `diy.char_1041_angel2` bond assignment depends on the matching rule

## warn · regulation-s1 · diy-build-issue（1）

- 莫菲丝: no PRTS operator page (may be unreleased on CN)

## warn · regulation-s1 · curated-ref-archived（5）

- community.json: op.char_455_nothin is only in an archived version (left the roster in an in-season update)
- guides.json: op.char_455_nothin is only in an archived version (left the roster in an in-season update)
- guides.json: op.char_4221_ju is only in an archived version (left the roster in an in-season update)
- run-guides.json: op.char_455_nothin is only in an archived version (left the roster in an in-season update)
- run-guides.json: op.char_4221_ju is only in an archived version (left the roster in an in-season update)

## info · regulation-s1-1108 · not-cross-verified（1）

- `event.115` single-source entity

## info · regulation-s1-1108 · diy-community-split（1）

- `diy.char_4056_titi` community images disagree with each other; derived bond matches at least one (D): 社区两图有分歧（6456357 列萨尔贡，6467449 未列）

## info · regulation-s1-1108 · diy-disputed（6）

- `diy.char_1028_texas2` bond assignment depends on the matching rule
- `diy.char_103_angel` bond assignment depends on the matching rule
- `diy.char_450_necras` bond assignment depends on the matching rule
- `diy.char_213_mostma` bond assignment depends on the matching rule
- `diy.char_1020_reed2` bond assignment depends on the matching rule
- `diy.char_1041_angel2` bond assignment depends on the matching rule

## info · alliance-2 · not-cross-verified（72）

- `bond.kjeragShip` single-source entity
- `bond.lateranoShip` single-source entity
- `bond.sargonShip` single-source entity
- `bond.siracusaShip` single-source entity
- `bond.arcaneShip` single-source entity
- `bond.deputShip` single-source entity
- `bond.emptyShip` single-source entity
- `bond.indomShip` single-source entity
- `bond.miraShip` single-source entity
- `bond.soloShip` single-source entity
- `bond.visiShip` single-source entity
- `op.char_183_skgoat` single-source entity
- `op.char_290_vigna` single-source entity
- `op.char_4151_tinman` single-source entity
- `op.char_173_slchan` single-source entity
- `op.char_4051_akkord` single-source entity
- `op.char_254_vodfox` single-source entity
- `op.char_4036_forcer` single-source entity
- `op.char_4196_reckpr` single-source entity
- `strat.band_dusk` single-source entity
- `strat.band_narant` single-source entity
- `equip.trap_1040_acarm040` single-source entity
- `equip.trap_1046_acarm046` single-source entity
- `equip.trap_1048_acarm048` single-source entity
- `equip.trap_1055_acarm055` single-source entity
- `equip.trap_1073_acarm073` single-source entity
- `equip.trap_1108_acdisney` single-source entity
- `equip.trap_1110_accopy` single-source entity
- `equip.trap_1111_acchal` single-source entity
- `equip.trap_1117_acarm117` single-source entity
- `event.012` single-source entity
- `event.023` single-source entity
- `event.032` single-source entity
- `event.047` single-source entity
- `event.049` single-source entity
- `event.051` single-source entity
- `event.054` single-source entity
- `event.056` single-source entity
- `event.057` single-source entity
- `event.058` single-source entity
- …另有 32 条，见 report.json

## warn · alliance-2 · trait-unparsed（1）

- `op.char_4039_horn` stacking trait without parsed stacking component

## info · alliance-2 · unlisted-item（11）

- `op.char_1021_kroos2` trait mentions item “开启技能时使已激活【精准】层数+1” not in shop equipment table (generated-only item)
- `op.char_1021_kroos2` trait mentions item “开启技能时使已激活【精准】层数+2” not in shop equipment table (generated-only item)
- `op.char_171_bldsk` trait mentions item “开启技能时使自身所属已激活盟约层数+1” not in shop equipment table (generated-only item)
- `op.char_171_bldsk` trait mentions item “开启技能时使自身所属已激活盟约层数+2” not in shop equipment table (generated-only item)
- `op.char_1045_svash2` trait mentions item “范围内1名敌人进入冻结时，有60%概率使已激活的【谢拉格】层数+1” not in shop equipment table (generated-only item)
- `op.char_1045_svash2` trait mentions item “范围内1名敌人进入冻结时，有60%概率使已激活的【谢拉格】层数+2” not in shop equipment table (generated-only item)
- `op.char_1014_nearl2` trait mentions item “【卡西米尔】每叠加3层，本干员再部署时间-1.5%，攻击速度+0.5” not in shop equipment table (generated-only item)
- `op.char_1014_nearl2` trait mentions item “【卡西米尔】每叠加3层，攻击速度+0.5” not in shop equipment table (generated-only item)
- `op.char_1014_nearl2` trait mentions item “【卡西米尔】每叠加3层，本干员再部署时间-3%，攻击速度+1” not in shop equipment table (generated-only item)
- `op.char_1014_nearl2` trait mentions item “【卡西米尔】每叠加3层，攻击速度+1” not in shop equipment table (generated-only item)
- `op.char_1038_whitw2` trait mentions item “击倒敌人时，使已激活的【叙拉古】层数+2” not in shop equipment table (generated-only item)

## info · alliance-1 · not-cross-verified（50）

- `bond.emptyShip` single-source entity
- `bond.maniShip` single-source entity
- `strat.band_bldsk` single-source entity
- `strat.band_amiya` single-source entity
- `strat.band_duyaoy` single-source entity
- `strat.band_sarkazb` single-source entity
- `strat.band_orchid` single-source entity
- `strat.band_justin` single-source entity
- `strat.band_ermengard` single-source entity
- `strat.band_lmlee` single-source entity
- `strat.band_kirara` single-source entity
- `strat.band_pepe` single-source entity
- `strat.band_harold` single-source entity
- `strat.band_sciurus` single-source entity
- `strat.band_paganini` single-source entity
- `strat.band_clementia` single-source entity
- `strat.band_emperor` single-source entity
- `strat.band_mberry` single-source entity
- `strat.band_humus` single-source entity
- `strat.band_quintus` single-source entity
- `strat.band_zumama` single-source entity
- `strat.band_yu` single-source entity
- `strat.band_doberm` single-source entity
- `strat.band_cathy` single-source entity
- `strat.band_malkie` single-source entity
- `strat.band_qalaisa` single-source entity
- `strat.band_chen` single-source entity
- `strat.band_damaztic` single-source entity
- `strat.band_pith` single-source entity
- `strat.band_dusk` single-source entity
- `strat.band_cannot` single-source entity
- `strat.band_ducklord` single-source entity
- `equip.trap_1048_acarm048` single-source entity
- `equip.trap_1042_acarm042` single-source entity
- `equip.trap_1052_acarm052` single-source entity
- `equip.trap_1066_acarm066` single-source entity
- `equip.trap_1070_acarm070` single-source entity
- `equip.trap_1108_acdisney` single-source entity
- `equip.trap_1110_accopy` single-source entity
- `equip.trap_1111_acchal` single-source entity
- …另有 10 条，见 report.json

## warn · alliance-1 · trait-unparsed（1）

- `op.char_422_aurora` stacking trait without parsed stacking component

## info · alliance-1 · unlisted-item（6）

- `op.char_306_leizi` trait mentions item “当前调度中心等级” not in shop equipment table (generated-only item)
- `op.char_306_leizi` trait mentions item “当前调度中心等级” not in shop equipment table (generated-only item)
- `op.char_1021_kroos2` trait mentions item “开启技能时使已激活【精准】层数+1” not in shop equipment table (generated-only item)
- `op.char_1021_kroos2` trait mentions item “开启技能时使已激活【精准】层数+2” not in shop equipment table (generated-only item)
- `op.char_171_bldsk` trait mentions item “开启技能时使自身所属已激活盟约层数+1” not in shop equipment table (generated-only item)
- `op.char_171_bldsk` trait mentions item “开启技能时使自身所属已激活盟约层数+2” not in shop equipment table (generated-only item)

