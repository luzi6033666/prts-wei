# P24 · 阿戈尔细化：吞噬明细

本阶段主要由 agy 完成（解包研究：Claude Sonnet 4.6，额度用尽后实现由 Gemini 3.8 Flash 接手），我写规格、审查改动并验证。

## 从解包数据查到的（buff_template_autochess_subset.json / autochess_current.json）

- 每名阿戈尔有 1 次吞噬机会（共享黑板 `eat_calculated` 初始 1，吞一次 -1）；模板没有检查“自己是否已被吞”，所以被吞的阿戈尔仍可吞噬。
- 转移：被吞者的原始攻击力（`FINAL_ADDITION`）与阻挡数（`ADDITION`）；生命值只在装备标记 `egir_band_equip_extra` 时转移；层数 `by_charlevel` = 被吞者等阶；本赛季伤害 5000。
- 被吞造成的死亡与普通被击倒走同一路径，会计入“前 3 名复活”（全局计数 `free_respawn_cnt`，本赛季上限 3）。也就是说，吞 3 次就用完了这场的复活。
- 多名阿戈尔谁先吞：模板里没有排序键，仍然未知。

## 改动

- 新增 `raw/gamedata/char_attr_subset.json`（由 `raw/gamedata/_tools/make_char_attr_subset.py` 从固定提交 6f63c14 的 character_table / char_patch_table 截取）和 `scripts/build/op_base_stats.py`（`npm run build:stats`），生成 `data/derived/regulation-s1/op-base-stats.json`：143 名干员在卫戍协议初始 / 精锐状态下的基础攻击力与阻挡（按精英化与等级插值，未计潜能、信赖、模组）。
- `bondEffects.devourRows`：列出阵容里安排的吞噬（层数、攻击力、阻挡、是否用掉复活）和可选的非阿戈尔吞噬对象。
- 阿戈尔攻略页新增“吞噬明细”表（`DevourTable`）：安排的吞噬 + 用掉几次复活；“也可以吞（本站不替你安排）”列出吞其他干员能拿到什么，并写明代价。
- 阵容说明补充：被吞也算“被击倒”，会用掉复活次数。
- 机制条目 `mech.deploy.egir_devour` 追加上述解包结论。

## 验证

tsc；vitest 99（新增 2）；test:py 35；next build；e2e 118 次页面加载全过；目检吞噬明细表。

## 仍未知

谁先吞、连锁先后；被吞的阿戈尔复活后的状态；调和干员是否吞噬。这些客户端数据里没有。
