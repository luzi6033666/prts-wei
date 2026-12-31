# 数据质量检查报告

生成时间：2026-12-31T22:28:03.113Z

| 赛季 | 盟约 | 干员 | 策略 | 装备 | 机变 | 模式 |
|---|---|---|---|---|---|---|
| regulation-s1 | 26 | 144 | 61 | 70 | 135 | 26 |
| regulation-s1-1108 | 26 | 143 | 61 | 70 | 146 | 26 |
| alliance-2 | 23 | 121 | 40 | 59 | 173 | 9 |
| alliance-1 | 18 | 96 | 30 | 46 | 93 | 7 |

**错误 0 · 警告 1475 · 提示 181**

## info · regulation-s1 · phase-unknown（1）

- 修订期日期未公布：上线后需关注官方公告并更新 season 定义

## warn · regulation-s1 · not-cross-verified（15）

- `bond.miraShip` single-source entity
- `op.char_1037_amiya3` single-source entity
- `strat.band_dance` single-source entity
- `strat.band_breakaway` single-source entity
- `strat.band_kjerag2` single-source entity
- `map.act3autochess_m01` single-source entity
- `map.act3autochess_m02` single-source entity
- `map.act3autochess_m03` single-source entity
- `map.act3autochess_m04` single-source entity
- `map.act3autochess_m05` single-source entity
- `map.act3autochess_m06` single-source entity
- `map.act3autochess_m09` single-source entity
- `map.act3autochess_m10` single-source entity
- `map.act3autochess_m11` single-source entity
- `map.act3autochess_m12` single-source entity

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

## warn · regulation-s1-1108 · stale（733）

- `bond.egirShip` verifiedAt 2026-11-12 older than 45 days
- `bond.iberiaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.kazimierzShip` verifiedAt 2026-11-12 older than 45 days
- `bond.kjeragShip` verifiedAt 2026-11-12 older than 45 days
- `bond.lethaniaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.sargonShip` verifiedAt 2026-11-12 older than 45 days
- `bond.siracusaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.ursusShip` verifiedAt 2026-11-12 older than 45 days
- `bond.victoriaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.yanShip` verifiedAt 2026-11-12 older than 45 days
- `bond.arcaneShip` verifiedAt 2026-11-12 older than 45 days
- `bond.deputShip` verifiedAt 2026-11-12 older than 45 days
- `bond.docShip` verifiedAt 2026-11-12 older than 45 days
- `bond.emptyShip` verifiedAt 2026-11-12 older than 45 days
- `bond.indomShip` verifiedAt 2026-11-12 older than 45 days
- `bond.investShip` verifiedAt 2026-11-12 older than 45 days
- `bond.maniShip` verifiedAt 2026-11-12 older than 45 days
- `bond.miraShip` verifiedAt 2026-11-12 older than 45 days
- `bond.preciShip` verifiedAt 2026-11-12 older than 45 days
- `bond.raidShip` verifiedAt 2026-11-12 older than 45 days
- `bond.skillfulShip` verifiedAt 2026-11-12 older than 45 days
- `bond.soloShip` verifiedAt 2026-11-12 older than 45 days
- `bond.steadShip` verifiedAt 2026-11-12 older than 45 days
- `bond.suntShip` verifiedAt 2026-11-12 older than 45 days
- `bond.swiftShip` verifiedAt 2026-11-12 older than 45 days
- `bond.visiShip` verifiedAt 2026-11-12 older than 45 days
- `op.char_127_estell` verifiedAt 2026-11-12 older than 45 days
- `op.char_140_whitew` verifiedAt 2026-11-12 older than 45 days
- `op.char_143_ghost` verifiedAt 2026-11-12 older than 45 days
- `op.char_183_skgoat` verifiedAt 2026-11-12 older than 45 days
- `op.char_185_frncat` verifiedAt 2026-11-12 older than 45 days
- `op.char_193_frostl` verifiedAt 2026-11-12 older than 45 days
- `op.char_194_leto` verifiedAt 2026-11-12 older than 45 days
- `op.char_199_yak` verifiedAt 2026-11-12 older than 45 days
- `op.char_219_meteo` verifiedAt 2026-11-12 older than 45 days
- `op.char_325_bison` verifiedAt 2026-11-12 older than 45 days
- `op.char_328_cammou` verifiedAt 2026-11-12 older than 45 days
- `op.char_347_jaksel` verifiedAt 2026-11-12 older than 45 days
- `op.char_367_swllow` verifiedAt 2026-11-12 older than 45 days
- `op.char_4041_chnut` verifiedAt 2026-11-12 older than 45 days
- …另有 693 条，见 report.json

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

## warn · alliance-2 · stale（416）

- `bond.egirShip` verifiedAt 2026-11-12 older than 45 days
- `bond.kazimierzShip` verifiedAt 2026-11-12 older than 45 days
- `bond.kjeragShip` verifiedAt 2026-11-12 older than 45 days
- `bond.lateranoShip` verifiedAt 2026-11-12 older than 45 days
- `bond.sargonShip` verifiedAt 2026-11-12 older than 45 days
- `bond.siracusaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.victoriaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.yanShip` verifiedAt 2026-11-12 older than 45 days
- `bond.arcaneShip` verifiedAt 2026-11-12 older than 45 days
- `bond.deputShip` verifiedAt 2026-11-12 older than 45 days
- `bond.emptyShip` verifiedAt 2026-11-12 older than 45 days
- `bond.indomShip` verifiedAt 2026-11-12 older than 45 days
- `bond.investShip` verifiedAt 2026-11-12 older than 45 days
- `bond.maniShip` verifiedAt 2026-11-12 older than 45 days
- `bond.miraShip` verifiedAt 2026-11-12 older than 45 days
- `bond.preciShip` verifiedAt 2026-11-12 older than 45 days
- `bond.raidShip` verifiedAt 2026-11-12 older than 45 days
- `bond.skillfulShip` verifiedAt 2026-11-12 older than 45 days
- `bond.soloShip` verifiedAt 2026-11-12 older than 45 days
- `bond.steadShip` verifiedAt 2026-11-12 older than 45 days
- `bond.suntShip` verifiedAt 2026-11-12 older than 45 days
- `bond.swiftShip` verifiedAt 2026-11-12 older than 45 days
- `bond.visiShip` verifiedAt 2026-11-12 older than 45 days
- `op.char_102_texas` verifiedAt 2026-11-12 older than 45 days
- `op.char_107_liskam` verifiedAt 2026-11-12 older than 45 days
- `op.char_127_estell` verifiedAt 2026-11-12 older than 45 days
- `op.char_145_prove` verifiedAt 2026-11-12 older than 45 days
- `op.char_183_skgoat` verifiedAt 2026-11-12 older than 45 days
- `op.char_196_sunbr` verifiedAt 2026-11-12 older than 45 days
- `op.char_199_yak` verifiedAt 2026-11-12 older than 45 days
- `op.char_253_greyy` verifiedAt 2026-11-12 older than 45 days
- `op.char_258_podego` verifiedAt 2026-11-12 older than 45 days
- `op.char_290_vigna` verifiedAt 2026-11-12 older than 45 days
- `op.char_306_leizi` verifiedAt 2026-11-12 older than 45 days
- `op.char_337_utage` verifiedAt 2026-11-12 older than 45 days
- `op.char_4100_caper` verifiedAt 2026-11-12 older than 45 days
- `op.char_4137_udflow` verifiedAt 2026-11-12 older than 45 days
- `op.char_4151_tinman` verifiedAt 2026-11-12 older than 45 days
- `op.char_469_indigo` verifiedAt 2026-11-12 older than 45 days
- `op.char_494_vendla` verifiedAt 2026-11-12 older than 45 days
- …另有 376 条，见 report.json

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

## info · alliance-2 · trait-combat-only（10）

- `op.char_4100_caper` base trait parsed to no component (combat-only?): 攻击无人机敌人时攻击力提升至150%
- `op.char_4100_caper` elite trait parsed to no component (combat-only?): 攻击无人机敌人时攻击力提升至200%
- `op.char_4137_udflow` base trait parsed to no component (combat-only?): 攻击海怪敌人时攻击力提升至150%
- `op.char_4137_udflow` elite trait parsed to no component (combat-only?): 攻击海怪敌人时攻击力提升至200%
- `op.char_616_pithst` base trait parsed to no component (combat-only?): 攻击力和生命值+20%
- `op.char_616_pithst` elite trait parsed to no component (combat-only?): 攻击力和生命值+40%
- `op.char_4040_rockr` base trait parsed to no component (combat-only?): <获得时>随机制造1件洛洛的定制品
- `op.char_4040_rockr` elite trait parsed to no component (combat-only?): <获得时>随机制造2件洛洛的定制品
- `op.char_4163_rosesa` base trait parsed to no component (combat-only?): <售出时>触发场上一名拥有“休整期结束时”的干员的特质（优先触发部署位置更靠上的和更靠右的）
- `op.char_4163_rosesa` elite trait parsed to no component (combat-only?): <售出时>触发场上一名拥有“休整期结束时”的干员的特质（优先触发部署位置更靠上的和更靠右的）

## warn · alliance-2 · trait-unparsed（11）

- `op.char_381_bubble` base trait names bonds or layers but parsed to no component: 【萨尔贡】【坚守】每叠加3层，本干员防御力+1%
- `op.char_381_bubble` elite trait names bonds or layers but parsed to no component: 【萨尔贡】【坚守】每叠加3层，本干员防御力+2%
- `op.char_4134_cetsyr` base trait names bonds or layers but parsed to no component: <战斗中>战斗中当本干员身前一格的干员因特质使层数提升时，使其额外层数+1
- `op.char_4134_cetsyr` elite trait names bonds or layers but parsed to no component: <战斗中>战斗中当本干员身前一格的干员因特质使层数提升时，使其额外层数+2
- `op.char_4194_rmixer` base trait names bonds or layers but parsed to no component: 【拉特兰】【坚守】每叠加3层，本干员防御力+1%
- `op.char_4194_rmixer` elite trait names bonds or layers but parsed to no component: 【拉特兰】【坚守】每叠加3层，本干员防御力+2%
- `op.char_4039_horn` stacking trait without parsed stacking component
- `op.char_4039_horn` base trait names bonds or layers but parsed to no component: <休整期结束时>当前已激活且层数最多的盟约每有1名不同阶干员在场，层数+2
- `op.char_4039_horn` elite trait names bonds or layers but parsed to no component: <休整期结束时>当前已激活且层数最多的盟约每有1名不同阶干员在场，层数+4
- `op.char_4082_qiubai` base trait names bonds or layers but parsed to no component: 【炎】【突袭】每叠加3层，本干员攻击束缚和停顿状态的敌人造成的伤害提升1%
- `op.char_4082_qiubai` elite trait names bonds or layers but parsed to no component: 【炎】【突袭】每叠加3层，本干员攻击束缚和停顿状态的敌人造成的伤害提升2%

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

## warn · alliance-1 · stale（283）

- `bond.egirShip` verifiedAt 2026-11-12 older than 45 days
- `bond.kjeragShip` verifiedAt 2026-11-12 older than 45 days
- `bond.lateranoShip` verifiedAt 2026-11-12 older than 45 days
- `bond.sargonShip` verifiedAt 2026-11-12 older than 45 days
- `bond.victoriaShip` verifiedAt 2026-11-12 older than 45 days
- `bond.yanShip` verifiedAt 2026-11-12 older than 45 days
- `bond.deputShip` verifiedAt 2026-11-12 older than 45 days
- `bond.emptyShip` verifiedAt 2026-11-12 older than 45 days
- `bond.indomShip` verifiedAt 2026-11-12 older than 45 days
- `bond.investShip` verifiedAt 2026-11-12 older than 45 days
- `bond.maniShip` verifiedAt 2026-11-12 older than 45 days
- `bond.miraShip` verifiedAt 2026-11-12 older than 45 days
- `bond.preciShip` verifiedAt 2026-11-12 older than 45 days
- `bond.raidShip` verifiedAt 2026-11-12 older than 45 days
- `bond.skillfulShip` verifiedAt 2026-11-12 older than 45 days
- `bond.steadShip` verifiedAt 2026-11-12 older than 45 days
- `bond.swiftShip` verifiedAt 2026-11-12 older than 45 days
- `bond.visiShip` verifiedAt 2026-11-12 older than 45 days
- `op.char_102_texas` verifiedAt 2026-11-12 older than 45 days
- `op.char_109_fmout` verifiedAt 2026-11-12 older than 45 days
- `op.char_133_mm` verifiedAt 2026-11-12 older than 45 days
- `op.char_140_whitew` verifiedAt 2026-11-12 older than 45 days
- `op.char_143_ghost` verifiedAt 2026-11-12 older than 45 days
- `op.char_150_snakek` verifiedAt 2026-11-12 older than 45 days
- `op.char_198_blackd` verifiedAt 2026-11-12 older than 45 days
- `op.char_215_mantic` verifiedAt 2026-11-12 older than 45 days
- `op.char_230_savage` verifiedAt 2026-11-12 older than 45 days
- `op.char_290_vigna` verifiedAt 2026-11-12 older than 45 days
- `op.char_306_leizi` verifiedAt 2026-11-12 older than 45 days
- `op.char_4004_pudd` verifiedAt 2026-11-12 older than 45 days
- `op.char_4100_caper` verifiedAt 2026-11-12 older than 45 days
- `op.char_498_inside` verifiedAt 2026-11-12 older than 45 days
- `op.char_616_pithst` verifiedAt 2026-11-12 older than 45 days
- `op.char_108_silent` verifiedAt 2026-11-12 older than 45 days
- `op.char_199_yak` verifiedAt 2026-11-12 older than 45 days
- `op.char_237_gravel` verifiedAt 2026-11-12 older than 45 days
- `op.char_271_spikes` verifiedAt 2026-11-12 older than 45 days
- `op.char_279_excu` verifiedAt 2026-11-12 older than 45 days
- `op.char_304_zebra` verifiedAt 2026-11-12 older than 45 days
- `op.char_337_utage` verifiedAt 2026-11-12 older than 45 days
- …另有 243 条，见 report.json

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

## info · alliance-1 · trait-combat-only（16）

- `op.char_4100_caper` base trait parsed to no component (combat-only?): 攻击无人机敌人时攻击力提升至150%
- `op.char_4100_caper` elite trait parsed to no component (combat-only?): 攻击无人机敌人时攻击力提升至200%
- `op.char_616_pithst` base trait parsed to no component (combat-only?): 攻击力和生命值+20%
- `op.char_616_pithst` elite trait parsed to no component (combat-only?): 攻击力和生命值+40%
- `op.char_271_spikes` base trait parsed to no component (combat-only?): 攻击无人机敌人时攻击力提升至150%
- `op.char_271_spikes` elite trait parsed to no component (combat-only?): 攻击无人机敌人时攻击力提升至200%
- `op.char_4040_rockr` base trait parsed to no component (combat-only?): <获得时>随机制造1件洛洛的定制品
- `op.char_4040_rockr` elite trait parsed to no component (combat-only?): <获得时>随机制造2件洛洛的定制品
- `op.char_4137_udflow` base trait parsed to no component (combat-only?): 攻击海怪敌人时攻击力提升至150%
- `op.char_4137_udflow` elite trait parsed to no component (combat-only?): 攻击海怪敌人时攻击力提升至200%
- `op.char_218_cuttle` base trait parsed to no component (combat-only?): 攻击海怪敌人时攻击力提升至150%
- `op.char_218_cuttle` elite trait parsed to no component (combat-only?): 攻击海怪敌人时攻击力提升至200%
- `op.char_422_aurora` base trait parsed to no component (combat-only?): <战斗中>每当范围内1名敌人进入冻结时，回复数次1.5%最大生命值
- `op.char_422_aurora` elite trait parsed to no component (combat-only?): <战斗中>每当范围内1名敌人进入冻结时，回复数次2.5%最大生命值
- `op.char_4163_rosesa` base trait parsed to no component (combat-only?): <售出时>触发场上一名拥有“休整期结束时”的干员的特质（优先触发部署位置更靠上的和更靠右的）
- `op.char_4163_rosesa` elite trait parsed to no component (combat-only?): <售出时>触发场上一名拥有“休整期结束时”的干员的特质（优先触发部署位置更靠上的和更靠右的）

## warn · alliance-1 · trait-unparsed（9）

- `op.char_304_zebra` base trait names bonds or layers but parsed to no component: 【萨尔贡】和【坚守】每叠加3层，本干员防御力+1%
- `op.char_304_zebra` elite trait names bonds or layers but parsed to no component: 【萨尔贡】和【坚守】每叠加3层，本干员防御力+2%
- `op.char_422_aurora` stacking trait without parsed stacking component
- `op.char_017_huang` base trait names bonds or layers but parsed to no component: <售出时>变为烛煌（或对应的原型干员）
烛煌同时为【炎】【维多利亚】盟约形态
- `op.char_017_huang` elite trait names bonds or layers but parsed to no component: <售出时>变为2个烛煌（或对应的原型干员）
烛煌同时为【炎】【维多利亚】盟约形态
- `op.char_4194_rmixer` base trait names bonds or layers but parsed to no component: 【拉特兰】和【坚守】每叠加3层，本干员防御力+1%
- `op.char_4194_rmixer` elite trait names bonds or layers but parsed to no component: 【拉特兰】和【坚守】每叠加3层，本干员防御力+2%
- `op.char_4134_cetsyr` base trait names bonds or layers but parsed to no component: <战斗中>战斗中当本干员身前一格的干员因特质使层数提升时，使其额外层数+1
- `op.char_4134_cetsyr` elite trait names bonds or layers but parsed to no component: <战斗中>战斗中当本干员身前一格的干员因特质使层数提升时，使其额外层数+2

## info · alliance-1 · unlisted-item（6）

- `op.char_306_leizi` trait mentions item “当前调度中心等级” not in shop equipment table (generated-only item)
- `op.char_306_leizi` trait mentions item “当前调度中心等级” not in shop equipment table (generated-only item)
- `op.char_1021_kroos2` trait mentions item “开启技能时使已激活【精准】层数+1” not in shop equipment table (generated-only item)
- `op.char_1021_kroos2` trait mentions item “开启技能时使已激活【精准】层数+2” not in shop equipment table (generated-only item)
- `op.char_171_bldsk` trait mentions item “开启技能时使自身所属已激活盟约层数+1” not in shop equipment table (generated-only item)
- `op.char_171_bldsk` trait mentions item “开启技能时使自身所属已激活盟约层数+2” not in shop equipment table (generated-only item)

