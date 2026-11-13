# P9 阶段报告：自选干员（DIY）+ 玩家昵称词典

> 日期：2026-11-13｜负责：diy-nickname｜按“阶段完成 → 复查 → 缺陷进入下一阶段”推进

## 1. 自选干员规则（data/seasons/regulation-s1/diy.json，scripts/build/build_diy.py）

| 规则 | 结论 | 状态 / 等级 | 依据 |
|---|---|---|---|
| 槽位 | Ⅴ、Ⅵ阶各 6 个，共 12 个 | 确认 B | charShopChessDatas chessType=DIY；PRTS 总览页 |
| 每局人数 | 开局时每阶选 0~2 名，至多 4 名；在选完开局策略之后 | 确认 B | constData.diyCharLimitForLevels = {5:2, 6:2}；PRTS |
| 谁能被自选 | **规则不是名单**：玩家自身持有的 6★ 干员，Ⅴ、Ⅵ两阶都只收 6★ | 确认 B | diyChessDict 12 个槽位值均为 TIER_6；PRTS“自身持有的6★干员” |
| 排除 | 已在本赛季固定名单中的干员不可自选（固定名单含 76 名 6★） | 确认 C | PRTS |
| 系统干员 | 9 名“罗德岛特派高级资深干员”无需持有也可自选 | 确认 B | constData.systemCustomChar；PRTS |
| 养成状态 | 初始 精英2 Lv.1 / 技能4 / 无模组；精锐 精英2 Lv.60 / 技能7 / 模组 Stg.1（Ⅴ）或 Stg.3（Ⅵ）；装备栏 2；3 合 1 | 确认 B | charChessDataDict（与 PRTS 等阶表一致） |
| 价格 | 没有单独字段；按阶价，Ⅴ/Ⅵ 均为买 4 卖 1 | 推导 B | shopCharChessInfoData |
| 特质 | 没有卫戍特质 | 确认 B | 解包 desc 为占位值 "error"；PRTS“甄选加入的干员不会拥有任何特质” |
| 自持有加成 | 按实际养成给攻/防/生命加成，推断适用于自选干员 | 推导 C | PRTS |
| 盟约归属 | 只分配核心盟约；没有匹配时分配【协防干员】 | 推导 C | PRTS 原文 + constData.fallbackBondId = emptyShip |
| 盟约被禁用 | 核心盟约被禁用则不能选；有两个核心盟约时只禁一个能否选：**未知** | 确认 C | PRTS |
| 技能/模组选择 | **未知**（diyChessInfoDict 为空，由服务器下发） | 未知 | — |

**盟约匹配方式**（本站推导）：对 character_table 的 mainPower 和每个 subPower，取最具体的一级（teamId > groupId > nationId），去 bondInfoDict.powerIdList 中找本赛季启用的核心盟约，可以得到多个盟约。

- **为什么不用“各级字段都参与匹配”**：两种写法在 6 名干员上结果不同。
  - 企鹅物流（penguin）：能天使、新约能天使、莫斯提马、缄默德克萨斯；
  - 塔拉（tara）：死芒、焰影苇草。
  - 两篇独立的森空岛帖子（6456357、6467449）都没有把这些干员算进炎或维多利亚。另有帖子 6478319 写明“焰影苇草都不属于维多利亚阵营”。
- **处理方式**：采用“最具体一级”的写法，另一种写法的结果写进 altBondIds，页面标为“存疑”。
- **核对结果**：
  - 帖子 6467449 列出 32 人，与本站一致 31 人。唯一不一致的是缇缇：该帖未列出她（帖子末尾说“其余均为协防”），本站推导为萨尔贡，6456357 也把她列在萨尔贡。
  - 固定名单中的 6★ 用同一规则复算，只有克莱门莎不一致（表中指定为阿戈尔，推导结果为阿戈尔/伊比利亚）。固定名单的盟约由设计者指定，这项比对仅作参考。
- **候选数量**：75 名，即可获得的 6★ 66 名加系统干员 9 名。
  - 按盟约分：炎 15、维多利亚 7、萨尔贡 3、叙拉古 3、乌萨斯 4、谢拉格 1、莱塔尼亚 1、协防干员 43。弑君者属于叙拉古和乌萨斯，煌属于炎和维多利亚，因此这些分组数加起来多于 75。
  - 实装核对：66 名可获得干员全部在 PRTS「分类:干员」中有页面（raw/prts_operator_pages.json），说明都已在国服实装。
- **固化数据**：raw/gamedata/diy_subset.json（character_table 中 6★ 干员的阵营字段和攻击范围，带 _meta）。build:data 已追加调用 build_diy.py；用 `--refresh` 可从 /tmp/agd 重新固化。
- **页面**：/[season]/diy/，包括规则（含状态、可信度、来源）、槽位表，以及按盟约分组的候选列表（可按名称、英文代号、昵称搜索，可按职业、盟约、存疑/系统干员筛选）和核对说明。
  - 导航新增“自选”，sitemap 已加入。
  - 全站搜索新增“自选干员”类型，搜“火陈”会命中赤刃明霄陈。
- **与 engine-diy 的接口**：diy.json 中的 candidates 字段和顶层 ranges 已告知 engine-diy。为避免与 CalcData.diy 冲突，SeasonData 不挂 diy，页面通过 `loadDiy()` 读取。

## 2. 玩家昵称词典（data/curated/regulation-s1/aliases.json）

- **规模**：63 条、77 个昵称。其中 14 条是取自正式名的前缀（basis=name-part），其余 49 条每条都有语料依据（basis=corpus），并带 evidence 帖子 id。
  - 干员：雅雅/肥蛇/大肥蛇、小羊、奶羊/纯艾、罗哥/罗格斯、ff0、缪缪、卡姐、小鹿、大丑/铁皮、电狗、小皇帝（冻河）、马头/马恩纳、石乐（砾）、174（耀骑士临光）、42（史尔特尔）、异银、塞爹、塔姐、荒拉/异拉、浊蒂/红蒂、歌蒂、克姐/克小姐、归鲨、洁哥、老爷子、凛冬（怒潮凛冬）、瑶/瑶瑶（遥）、M3、副奏、铃兰妈；
  - 自选干员：火陈、水陈、剑陈、大姨（娜仁图亚）、百嘉、芋圆/芋圆洁（予愿安洁莉娜）、异德（缄默德克萨斯）、推王；
  - 盟约：奥数、大炎、uss、协防；
  - 组合（combo）：精灵奥、精灵；
  - 策略：小贾、大嘴、罗素、变形者、追随者。
- **收录方法**：
  1. 先统计语料（934 篇）中不属于正式名的 2~3 字高频词，并抽取“X（Y）”形式的并列；
  2. 对每个候选逐条查看上下文。只收两类：原文直接并列；或同句特征（盟约、阶级、特质、技能）只能对应一名干员。
- **未收录**（对象不唯一）：叔叔（玛恩纳/维伊）、拉狗（拉普兰德/荒芜拉普兰德）、熊大/熊二（星熊/斩业星熊无法区分）、银老板（银灰/凛御银灰）、冬将军、老奶。
- **修正**：
  - 旧词典称“小鹿”的原文为“小鹿（薇薇安娜）”，但语料中不存在这句话，已改写依据；
  - 旧词典把“暴躁铁皮”作为该单位的昵称，但它也是策略的正式名，已移除（validator 会报冲突）；
  - “瑶”补充了聚合、奇迹两处特征依据。
- **校验**：
  - `scripts/build/test_nicknames.py` 检查每个 corpus 昵称都确实出现在所引帖子中，且同一昵称不会指向两个对象；
  - validator 检查目标实体存在（含 diy.*）、昵称不与其他实体的正式名冲突、corpus 条目带 evidence。

### nicknames.py 用法
```python
import sys; sys.path.insert(0, 'scripts/build')
from nicknames import resolve, find_mentions
resolve('雅雅')      # {'entityId': 'op.char_4027_heyak', 'entityIds': [...], 'via': 'alias', 'name': '霍尔海雅'}
resolve('银灰')      # via 'diy'（自选候选正式名）
resolve('精灵奥')    # entityId None, entityIds = 精准/灵巧/奥术 三个盟约
resolve('焰尾策略')  # 发起人 + 策略/分队 → strat.*
resolve('暴躁铁皮')  # 干员优先，alsoNamed 给出同名策略
find_mentions(text)  # [(start, end, surface, result)]，≥2 字，最长匹配且不重叠
```
前端对应 `src/lib/nicknames.ts`（normName / aliasesByEntity / buildNickIndex / resolveNickname），搜索索引已改用 aliasesByEntity。combo 昵称会挂到每个成员盟约上。

## 3. 验证

- `npm run build:data`：通过，数据集不变，另新增 diy.json。
- `npm run validate:data`：0 错误。新增 1 条警告，即缇缇与社区名单不一致，属于预期结果。
- `npm test`：vitest 50 项（含新增 nicknames 3 项）全部通过，Python 测试 15 项全部通过。
- `npm run typecheck`：通过。
- `npm run build`：通过。/regulation-s1/diy/ 页面 156KB。
- e2e smoke：62 次页面加载通过（新增 diy 页 2 个、“搜索火陈” 1 个，桌面和移动端均测）。截图环境缺中文字体，与页面本身无关。

## 4. 复查发现 → 下一阶段

1. **lead 的脚本需要适配新格式**：build_community.py、agy_guides.py 直接读取 `entityId`，遇到 combo 条目会 KeyError，agy_guides 还会把 bond/diy 昵称写进干员表。已通知 lead，建议改用 nicknames.resolve。
2. **盟约匹配规则只有 D 级证据**：目前依据是两篇社区帖子。需要游戏内截图确认 6 名存疑干员（企鹅物流、塔拉）的实际盟约，以及有两个核心盟约的干员在其中一个被禁用时能否选择。
3. **自选干员的技能和模组未建模**：没有数据，引擎中自选干员的叠层按 0 计。
4. **find_mentions 跳过单字正式名**（砾、遥、W、夕、炎……），因为单字容易误判。需要上下文规则（如“X阶”“抓X”）才能安全识别。
5. **昵称覆盖不全**：熊大/熊二、叔叔等有歧义的昵称需要更多语料。新抓取的语料可以重跑 /tmp 中的统计脚本，候选词逐条人工确认后再入库。
