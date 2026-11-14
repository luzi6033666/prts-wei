# Phase8 攻略独立复查 — 第三组（guide.020/021/022/024/025/026/027/028）

复查人：general-purpose-4（独立复查，不假设任何既往复查正确）
原则：数据准确性 > 一切。D 级社区攻略：正文为「整理改写」，可能有理解偏差；`cites[].quote` 为逐字原文。
证据来源：`raw/community/corpus/corpus_index.json`（934 帖，按 id 索引，正文在 .text）、`operators.json`（B 级：bondIds / trait / tier / gameSkill）、`bonds/strategies/equipment.json`、`bili_videos.json`、`aliases.json`、`overrides.json`。

## 复查范围与方法
- 逐篇核对 FULL corrected text：summary / applicable / core_idea / lineups / timeline / key_operators / equipment / placement / variants / cautions / videos / credits。
- 引文逐字核对：对本组 8 篇的全部 `cites[].quote`（共 403 条）与对应帖子 .text 做子串/HTML 反转义比对 → **403/403 逐字命中，0 处不符**（`&amp;` 等按 HTML 反转义视为逐字一致；如 guide.021 视频标题 `&amp;`）。这满足「spot-check ≥10」并远超之。
- 数据源交叉核对：盟约归属、trait 归属、tier、策略发起人/效果、装备 giveBondId / themeBondId / tier、昵称消歧、视频相关性与作者/日期。
- 分级：严重（误导玩家/编造/自相矛盾）/ 一般（理解偏差、出处错位）/ 建议（措辞、可补强）。每条给出 guide id + 字段路径 + 证据（逐字引文带 post id，或游戏数据原文）+ override 风格修正建议。

## 结论总览

| guide | 名称 | 判定 | 严重 | 一般 | 建议 |
|---|---|---|---|---|---|
| 020 | 精灵奥莱塔尼亚 | minor | 0 | 2 | 3 |
| 021 | 萨尔贡体系 | minor | 0 | 3 | 2 |
| 022 | 变形者维多利亚 | minor | 0 | 1 | 3 |
| 024 | 小盟约拼多多流 | ok | 0 | 0 | 0 |
| 025 | 乌萨斯体系 | minor | 0 | 3 | 3 |
| 026 | 芬开局 | ok | 0 | 0 | 0 |
| 027 | 森蚺跳本流 | **severe** | 1 | 2 | 2 |
| 028 | 大帝不屈流派 | minor | 0 | 1 | 1 |

合计：**严重 1 / 一般 12 / 建议 14**。403 条引文逐字命中、所有干员名/id、gameRefs、视频元数据、credits 作者/日期/url/title 均与真值一致；未发现编造干员名/装备名、引文造假、作者张冠李戴（详见各篇「已核实」）。最重要发现：**guide.027 华法琳/霍尔海雅的特质互换只改了正文 role，没同步换 cites，导致两条逐字引文仍挂在对方干员名下并自相矛盾**。

---

## guide.020 精灵奥莱塔尼亚 — 判定 minor

已核实：全部 44 条引文逐字命中；9 名干员名/id、tier、bondIds 与 operators.json 一致（云迹 灵巧/奇迹、承曦格雷伊 精准/灵巧、空弦 精准/远见、车尔尼 莱塔尼亚/坚守、黑键 莱塔尼亚/精准、艾雅法拉 莱塔尼亚/奥术、华法琳 灵巧/聚合、霍尔海雅 奥术/精准）；`applicable`「大变（策略「变形同构」）」=`strat.band_damaztic 变形同构 / 变形者集群` ✓；`equipment/2`「每5回合给一件变形同构体」= strategies.json `strat.band_damaztic` effect「每5回合获得1件特殊装备<变形同构体>」✓；视频 2 条相关且元数据一致；`variants/2` 已带「单件主题装备不提供盟约，须与「变形同构体」同时携带」机制注 ✓。

### [一般] cautions/0 —「ban 精灵奥莱塔尼亚阵容」把盟约组合误作阵容，且与 applicable 自相矛盾
- 字段：`cautions[0].text`
- 现文：「开局禁选注意：绝不能ban奥术与精准盟约，**也不能ban精灵奥莱塔尼亚阵容**，否则打法无法成立。」
- 证据：`bili:BV1b4Wd6vEae`（首充198）逐字「最难的点就是精灵奥不被ban」；`aliases.json` `alias.combo.precise-skill-arcane`「精灵奥」= `[bond.preciShip, bond.skillfulShip, bond.arcaneShip]`（精准/灵巧/奥术），是 **3 个小盟约的组合**，不是「阵容」；`bonds.json` 无「精灵奥莱塔尼亚」实体。本攻略 `applicable` 自己也写「"最难的点就是精灵奥不被ban"（精准、灵巧、奥术）」——正确；cautions 却把「精灵奥」当成一个可整体 ban 的「精灵奥莱塔尼亚**阵容**」，且只提「奥术与精准」两盟约、漏了灵巧，与 applicable 对「精灵奥=三盟约」的解释自相矛盾。语料中被 ban 的对象是具体盟约/干员（如「ban 突袭」「精准未被ban」「大盟约天天被ban」「精准之中霍尔海雅被禁用」），把三盟约组合写成「阵容」不利于玩家理解到底哪些 ban 位会破坏打法。
- 建议修正（override 风格）：
```json
{"guide":"community.020","section":"cautions","op":"edit","match":{"text":"开局禁选注意"},
 "set":{"text":"开局禁选注意：组成「精灵奥」的精准、灵巧、奥术三盟约都尽量不能被ban（原文「最难的点就是精灵奥不被ban」；LvZH 另说「别ban奥术和精准」）；任一关键盟约被ban都会让叠层与输出打折。"},
 "reason":"「精灵奥」是精准/灵巧/奥术三盟约组合（alias.combo.precise-skill-arcane），不是可ban的「阵容」；cautions 的「ban 精灵奥莱塔尼亚阵容」与 applicable 对「精灵奥」的解释自相矛盾，且漏掉灵巧",
 "evidence":["bili:BV1b4Wd6vEae","bili:BV1bFWu6qERE","skland:6480464","alias.combo.precise-skill-arcane"]}
```

### [一般] cautions/2 —「作者间节奏分歧」实为同一作者的两种表述
- 字段：`cautions[2].text`
- 现文：「**作者间节奏分歧**：有作者主打结算四本且在2本安逸停留至第7回合；也有作者指出其实可以升至5本或6本……」
- 证据：两条 cites 均为 `bili:BV1b4Wd6vEae`（首充198）——「结算四本卫戍协议大变策略几乎全程兜底且有播报」是该帖**标题**，「其实可以升5本或者6本」是该帖**正文**；「7回合还呆在2本也非常安逸」也出自同一帖。全帖只有一个作者，不存在「作者间分歧」。本组其余 4 个帖（bili:BV1bFWu6qERE / skland:6474760 / skland:6480464 / skland:6480607）均无「结算四本」或「升5/6本」表述。
- 建议修正：
```json
{"guide":"community.020","section":"cautions","op":"edit","match":{"text":"作者间节奏分歧"},
 "set":{"text":"节奏弹性（同一作者首充198）：该大变视频标题主打「结算四本」，正文同时说明可安逸停留在2本到第7回合、「其实可以升5本或者6本」，并非绝对卡在四本。"},
 "reason":"「结算四本」（标题）、「7回合还呆在2本」「其实可以升5本或者6本」（正文）全部出自 bili:BV1b4Wd6vEae 同一帖同一作者，不是两位作者的分歧",
 "evidence":["bili:BV1b4Wd6vEae"]}
```

### [建议] equipment/2 —「魔丸」属 aliases.json `_meta.unresolved`，未保持待确认
- 字段：`equipment[2].text`
- 现文：「魔丸：社区对转职道具的叫法……（该策略每5回合给一件变形同构体）。」括号内把「魔丸」与「变形同构体」直接挂钩，未标 待确认。
- 证据：`aliases.json` `_meta.unresolved`「魔丸 | 待确认 | guide.004 对转职道具的社区叫法，不是干员昵称；**具体对应装备未确认**」。同为 D 级 rewrite 的 `community.004`（overrides）对「魔丸」明确写「本站未确认」。建议补「具体对应装备未确认/待确认」。
- 建议修正：在 `equipment[2].text` 末尾加「（'魔丸'在昵称词典中记为待确认，具体对应装备未确认）」，evidence: `["alias...unresolved:魔丸","skland:6480607","skland:6474760","bili:BV1b4Wd6vEae"]`。

### [建议] 转职机制注覆盖面
`summary / core_idea[0] / core_idea[1] / timeline[2] / key_operators[0]` 均有「转职灵巧」「转职精准」表述，但机制注只出现在 `variants[2]`。按本轮检查项 7，建议在首个「转职灵巧」处（如 `core_idea[0]`）也补一句「单件主题装备不提供盟约，须与「变形同构体」同时携带」，避免读者以为单件即可转职。

### [建议] cautions 中「转职灵巧 → 灵巧涡轮手套」链路未点明
`skland:6474760` 逐字「这把ban了格雷伊找不到狙击镜了」说明转职精准依赖「精准狙击镜」（`equip.trap_1063_acarm063`，themeBondId `bond.preciShip`）。`equipment/1` 已写狙击镜但未点出它必须和变形同构体同装。属措辞补强，不单独计缺陷。

---

## guide.021 萨尔贡体系 — 判定 minor

已核实：73 条引文逐字命中；23 个干员/DIY 名与 id 全对（含 `新约能天使`=`diy.char_1041_angel2`、`娜仁图亚`=`diy.char_4138_narant`）；`key_operators[2] 莎草`、`equipment[2] 异客` gameRefs 与 operators.json `trait.base` 逐字一致；`霍尔海雅`「精准与奥术核心双户口」= `bondIds ['奥术','精准']` ✓；`卡密=异客`、`卡姐=卡涅利安`（`alias.char_472_pasngr_kami` / `alias.char_426_billro`）、`拟态物质不是转职道具` ✓；`大姨=娜仁图亚` + 「沙洲梦魇」=`strat.band_sargon`（获得3名【萨尔贡】后升级消耗-3）✓、克莱门莎「崇高牺牲」与升本无关 ✓；`老奶`「指谁未确认」与 `_meta.unresolved` 一致 ✓；`成型` 8 人阵容 note 明确标「Mintchoc 一局胡局、靠特别多缪缪转职才凑成六萨」，与 `skimg:6480399_0`「二重奏后期抓到了特别多缪缪……最终转职成了六萨」一致 ✓；`佩佩`=`op.char_4058_pepe`（萨尔贡/灵巧）；视频 5 条全相关且元数据一致；credits 14 条全对。

### [一般] equipment/2 + variants/1 — 单件「变形同构体/转职球」转职表述缺机制注，且主题装备被隐去
- 字段：`equipment[2].text`、`variants[1].difference`
- 现文（`equipment/2`）：「转职道具（转职球，即缪缪给的变形同构体）为刚需……**用于把外援高阶干员转成萨尔贡或精准**。」（`variants/1`）：「利用转职球将其转为萨尔贡与精准，**装配变形同构体、双模机械臂等装备**」。
- 证据：`equipment.json` `equip.trap_1073_acarm073 变形同构体` effect.base =「携带者获得额外盟约（**由另一件携带装备而定**）」；主题装备 `萨尔贡浓茶`(themeBondId `bond.sargonShip`)、`精准狙击镜`(`bond.preciShip`) 的 `giveBondId` 均为 null。即**单靠变形同构体不能指定转成萨尔贡/精准**，必须同时携带对应主题装备；`skland:6473408` 逐字「巨丑：变形异构体，**萨尔贡浓茶**，双模机械臂，简易通讯机，**精准狙击镜**」把两件主题装备列全了，variants/1 却用「双模机械臂等」把它们隐去。guide.020 已有标准机制注，本篇缺。
- 建议修正：
```json
{"guide":"community.021","section":"equipment","op":"edit","match":{"text":"转职道具"},
 "replace":[["text","用于把外援高阶干员转成萨尔贡或精准。","用于把外援高阶干员转成萨尔贡或精准（机制注：单件主题装备不提供盟约，须与「变形同构体」同时携带才视为对应盟约成员；转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」——解包数据，B）。"]],
 "reason":"变形同构体的额外盟约由同干员携带的另一件主题装备决定；单件转职球不能指定盟约，萨尔贡浓茶/精准狙击镜必须与变形同构体同装",
 "evidence":["equip.trap_1073_acarm073","equip.trap_1050_acarm050","equip.trap_1063_acarm063","skland:6473408","skland:6468200"]}
```
并同步把 `variants[1].difference` 的「装配变形同构体、双模机械臂等装备」补回「萨尔贡浓茶、精准狙击镜」。

### [一般] applicable —「佩佩开局」与 key_operators/lineups 的「佩佩」是两个表面，无消歧注
- 字段：`applicable`、`key_operators[7] 佩佩`、`lineups[1]/[2]`
- 证据：`applicable`「推荐佩佩开局」出自 `skland:6469167`「策略选择：……所以本攻略推荐**佩佩开局**」，此处「佩佩」=`strat.band_pepe 博学多通` 的**发起人**（策略）；而 `key_operators[7]` / `lineups` 的「佩佩」=`op.char_4058_pepe`（**干员**，萨尔贡/灵巧，tier 5）。两者同名不同实体，全篇无消歧说明；`cautions[2]` 又把「佩佩」当队友选的「指令『博学多通』」讨论。读者可能把「开局选佩佩」误读成抓干员佩佩。
- 建议修正：`applicable` 改为「推荐**佩佩策略（「博学多通」，发起人佩佩；与干员佩佩 op.char_4058_pepe 同名但不同）**开局或任意策略」，并给 `key_operators[7]` 补注「此处为干员佩佩」。evidence: `["strat.band_pepe","op.char_4058_pepe","skland:6469167","skland:6479013"]`。

### [一般] cautions[1] — 次选盟约里补入「迅捷」及干员举例，与所引原文不符
- 字段：`cautions[1].text`
- 现文：「精准被禁时次选奥术（霍尔海雅/艾雅法拉）、**迅捷（卡涅利安/冻河）**或聚合；避雷突袭与不屈」。
- 证据：所引 `skland:6479013` 逐字「**首选：精准、迅捷**…… **次选：奥术、坚守、聚合**」「避雷：突袭、不屈」；`skland:6473408`「精准被ban了就找**聚合/奥术/萨尔贡**」。即「迅捷」是**首选**而非「精准被禁时的次选」，「坚守/萨尔贡」被漏掉，括号里的干员举例（霍尔海雅/艾雅法拉、卡涅利安/冻河，其中冻河是乌萨斯/迅捷不属萨尔贡）也不在所引两条原文里。
- 建议修正：改为「副盟约首选精准、迅捷；精准被ban时按 skland:6473408 找聚合/奥术/萨尔贡，或按 skland:6479013 取次选奥术/坚守/聚合；避雷突袭、不屈」。evidence: `["skland:6479013","skland:6473408"]`。

### [建议] cautions/3 —「卡羊（原文昵称，疑为卡涅利安，未确认）」的猜测无词典依据
`aliases.json` `_meta.unresolved`「卡羊 | 待确认 | guide.023/020 出现的叫法，**未确认对应干员**」。现文已标「未确认」（合规），但「疑为卡涅利安」是无出处的猜测，且与「卡姐=卡涅利安」「卡密=异客」并存易混。建议删「疑为卡涅利安」，只保留「『卡羊』（原文昵称，昵称词典未确认对应干员）」。evidence: `["skland:6480607","alias...unresolved:卡羊"]`。

### [建议] applicable —「或任意策略」把两位作者的前提合并
「推荐佩佩开局」出自 `skland:6469167`（POTATO02，明确指定策略）；「任意策略」出自 `skland:6479013`「本攻略基于**任意策略**下的萨尔贡盟约发展制作」（多索雷斯女王）。两句来自不同作者、不同适用前提，并列成「佩佩开局或任意策略」语义含混。建议注明各自出处。

---

## guide.022 变形者维多利亚 — 判定 minor

已核实：64 条引文逐字命中；17 名干员/DIY 全对（`Miss.Christine`=`op.char_4198_christ`、`澄闪`=`diy.char_377_gdglow`）；`placement[1]` gameRefs 空弦 `trait.base`「<进入休整期时>使自身及身前一格干员已激活的盟约层数+3」与 operators.json 一致 ✓；`key_operators[4] 空弦`「精准/远见」= bondIds ✓、「远见每叠10层获得2资金」= `bond.visiShip` effect「<每叠加10层>获得一次2资金」✓；`cautions[1]`「人才盲盒」=`strat.band_harold`（第4回合起每2回合获得1名【维多利亚】干员）✓ 且「按语境推断」标注 ✓；`cautions[4]` 已用正式名「烛煌」（`op.char_1040_blaze2`）✓；**图片表格修复已验证**：`lineups[2] 成型` 的 10 人是 `skimg:6478319_1`「成型角色阵容」两行表格（「| III<br>60<br>水灯心 | II<br>55<br>哈洛德 |…」）的全部列名，note 明写「不是同时上场的阵容」，III/60/55/1 等阶级/等级数值**未被读成站位**，`checkIssues` headcount n=10 ✓；`placement` 已删除「成型站位遵循前排部署」✓。

### [一般] 全篇「转职维多利亚」无机制注，且未点名变形同构体
- 字段：`core_idea[1]`、`lineups[0]/[1]/[2].note`、`timeline[0]/[1]`、`key_operators[3]/[4]/[5]/[9]`、`variants[1]`
- 证据：全篇 10+ 处「转职维多利亚/转职奥术或精准」，但**通篇没有出现「变形同构体」**，也没有「主题装备须与变形同构体同装」的机制注。本攻略策略是 `strat.band_damaztic 变形同构`（每5回合给 1 件变形同构体），转维多利亚实际需「变形同构体 + 维式重锤系列（themeBondId `bond.victoriaShip`）」同装。guide.020/guide.027 已有标准机制注，本篇缺，读者会以为「变形者策略自动把人转职」。
- 建议修正：在 `core_idea[1].text` 末尾追加「（机制注：变形者策略每5回合给 1 件「变形同构体」；单件主题装备不提供盟约，须与「变形同构体」同时携带才视为对应盟约成员——解包数据，B）」。evidence: `["strat.band_damaztic","equip.trap_1073_acarm073","equip.trap_1041_acarm041","skimg:6478319_1"]`。

### [建议] applicable —「且精准/奥术盟约未禁用霍尔海雅」中的「奥术」为无出处扩展
`skland:6478319` 逐字「如果**精准之中**霍尔海雅被禁用了，变形者这个套路建议不使用」。原文只说「精准」，霍尔海雅虽属奥术/精准，但「奥术」不是该禁用条件。建议改「且精准盟约未禁用霍尔海雅」。evidence: `["skland:6478319","op.char_4027_heyak"]`。

### [建议] checkIssues / lineup note 的部署上限口径与 guide.027 不一致
`guide.022 lineups[2].note`「最大可部署人数默认不到10，人事部文档也只到9」、`checkIssues cap=9`；`guide.027 checkIssues cap=8`、`note`「不是同时上场的 8 人」。`data/derived/regulation-s1/strategy-guides.json` 注「表中9人……9人同时上场需人事部文档」表明默认 8、人事部文档 +1 到 9。建议统一口径（默认 8，注明「有『人事部文档』可到 9」），避免同站两篇互相矛盾。

### [建议] 「奥数/奥术」异体
`core_idea[1]`、`lineups[2]` 的逐字引文里出现「奥数」（`skimg:6478319_1` 原文如此，属逐字引用，合规）；正文改写处应统一为「奥术」。仅措辞提示。

---

## guide.024 小盟约拼多多流 — 判定 ok

已核实：28 条引文逐字命中；4 名干员全对；`黑键`「Ⅳ阶，莱塔尼亚/精准、不属奥术」= operators.json `tier=4, bondIds ['莱塔尼亚','精准']` ✓；`逻各斯`「Ⅵ阶」= tier 6 ✓；`成型` lineup 把 `skland:6472850`（三本碰黑键雅雅、不用升6）与 `skland:6472973`（三精准三奥术、罗哥莱塔尼亚转职）明确拆成两条路线，并写「两帖都没有列出凑齐三精准三奥术的其余干员」「逻各斯是Ⅵ阶，那一局与『不用升6』不是同一条路线」，`bond-count` 缺口保持未知 ✓（符合数据准确性优先）；`variants[0]`「复奏……本赛季没有名为「复奏」的盟约」与 `bonds.json` 一致，`复奏`=`strat.band_bonus 二重奏` 发起人兼 `op.char_4031_liesel` 干员 ✓；`cautions[2]`「佩佩（指令「博学多通」的发起人，升级调度中心后优先刷新萨尔贡）」=`strat.band_pepe` ✓；`videos` 为空（诚实）；credits 5 条全对。无缺陷。

---

## guide.025 乌萨斯体系 — 判定 minor

已核实：63 条引文逐字命中；14 名干员全对；`key_operators` 的 `塔露拉`（trait.base 4/6 层、trait.elite 6/8 层）、`维伊`（base 每2层+1、elite 每1层+1）、`霍尔海雅`（base +4/12、elite +8/24）6 条 gameRefs 与 operators.json **逐字一致** ✓（修正记录中的 A6/S4 已落实）；`冻河` trait「攻击范围内敌人被击倒使【乌萨斯】【迅捷】层数+1」✓；`怒潮凛冬`「每10层」✓；`装备[2] 变形同构体` 名称正式 ✓；`variants/0`「穿戴**呼吸器与同构体**转乌萨斯」是**双件同装**的正确表述 ✓；3 条「森蚺大丑不屈自杀流」variant 标签已恢复（BV1X3WK6aE7u / BV1CgW86nE5V / BV1AhWK6SEcV）✓；5 条视频全相关且元数据一致；credits 13 条全对；`cautions` 的「主C选择分歧/阵容纯度分歧/赫拉格与突袭分歧」均如实并列两方原文 ✓。

### [一般] applicable —「亦可选雅拉或怒潮凛冬」在本篇 0 条引文支撑，且与「怒潮凛冬=干员」无消歧
- 字段：`applicable`
- 现文：「策略首选杰西卡（寻呼模块定向找卡，**亦可选雅拉或怒潮凛冬**）；……适用于各难度及终极模拟/规程20。」
- 证据：遍历本篇 13 个 cited post 全文，`雅拉` **0 次**；`怒潮凛冬` 只作为**干员**出现（`skimg:6475969_0`「怒潮凛冬不是必需品——她是战力卡不是拼图卡」、`skimg:6467370_0`/`skimg:6470145_0` 推荐干员表），`凛冬` 作「凛冬带三技能」也指干员。唯一「策略选择：杰西卡」是 `skimg:6477950_0`。该推荐并非无据，但支撑材料**都不在本篇 sources/credits**：语料 `skimg:6476353_2`（同一作者「灵巧奥尔佳攻略」第 3 张图，本篇只引 `_0`/`_1`）「## 策略选择：凛冬 / 杰西卡 / 雅拉……雅拉可以卡2本找3本」、`skland:6467374`「玩乌萨斯选个雅拉速找小皇帝和塔露拉」；派生数据 `strategy-guides.json` 中 `strat.band_ursus`（凛冬）「首选【乌萨斯】」，但 `strat.band_support`（雅拉）首选是【叙拉古】，并非乌萨斯联动。且 `怒潮凛冬` 在本篇 `lineups[2]`/`key_operators[4]` 是干员 `op.char_1051_headb2`，作策略时应为 `strat.band_ursus 无惧风雪` 的发起人——`aliases.json` `alias.char_1051_headb2` 的 note 专门提醒过这一区分。`applicable` 未补出处、未加消歧，「亦可选雅拉」也缺直接依据。另「适用于各难度」无出处（语料只有「规程等级20」「单人 n20」「终极模拟」）。
- 建议修正：
```json
{"guide":"community.025","section":"applicable","op":"replace",
 "replace":[["亦可选雅拉或怒潮凛冬","亦可选雅拉（「人才锁定」）或凛冬策略（「无惧风雪」，发起人怒潮凛冬，与干员怒潮凛冬区分；见 skimg:6476353_2）"]],
 "addCites":[],
 "reason":"「雅拉/怒潮凛冬」作开局策略的出处是 skimg:6476353_2 与 skland:6467374（均不在本篇 sources）；且怒潮凛冬在本篇另有干员义项，须消歧避免与 strat.band_ursus 发起人混淆。「适用于各难度」无出处",
 "evidence":["skimg:6476353_2","skland:6467374","strat.band_support","strat.band_ursus","op.char_1051_headb2","skimg:6475969_0"]}
```

### [一般] equipment/2 — 单件「变形同构体」转乌萨斯表述缺机制注
- 字段：`equipment[2].text`
- 现文：「变形同构体（缪尔赛思精锐获得或自选）：**提供阵营转职能力，可将非本家强力干员转为乌萨斯**以凑齐6乌萨斯或享受击杀叠层效果。」
- 证据：所引 `skland:6477329` 逐字「如果有多余的同构体，可以装备给玛恩纳和耀骑士临光，组成六乌萨斯盟约，**乌萨斯呼吸器有奥尔佳送，不会缺**」——原文点明了「乌萨斯呼吸器」。`equipment.json` `变形同构体` effect「携带者获得额外盟约（由另一件携带装备而定）」、`乌萨斯呼吸器`(themeBondId `bond.ursusShip`) giveBondId=null。即转成乌萨斯必须「变形同构体 + 乌萨斯呼吸器」同装，单件不行。本篇 `variants[0]` 已写对（呼吸器与同构体），但 `equipment[2]` 单独看是单件转职误导，且未带机制注。
- 建议修正：在 `equipment[2].text` 补「（机制注：单件主题装备不提供盟约，须与「变形同构体」同时携带才视为对应盟约成员；转乌萨斯用「乌萨斯呼吸器」，由奥尔佳获得时赠送——解包数据，B）」。evidence: `["equip.trap_1073_acarm073","equip.trap_1138_acarm138","op.char_4245_alga","skland:6477329"]`。

### [一般] lineups[2] 成型 —「2迅捷」列出的干员凑不出，且无 bond-count 标记
- 字段：`lineups[2].note`
- 现文：「凑齐6乌萨斯、3奥术与2迅捷。」
- 证据：按 operators.json 统计该 8 人 bondIds：`乌萨斯` 6（塔露拉/冻河/维伊/乌啾/怒潮凛冬/赫拉格）✓、`奥术` 4 ✓，但 **`迅捷` 仅 1（冻河）**。`bond.swiftShip` activation.count=2，1 名迅捷干员连盟约都激活不了，更谈不上「2迅捷」。所引 `skimg:6477950_0` 确有「最终阵容为6乌萨斯3奥术2迅捷」，但同帖另有「### 转职终端推荐：迅捷 | 奥术 | 协防干员」表——第 2 个迅捷依赖**转职终端**，note 未交代。对照 guide.028 对「不屈 3 vs 2」已打 `bond-count` 标记，本篇缺一致性标记。
- 建议修正：在 `lineups[2].note` 追加「〔人数复核〕所列干员中仅冻河属迅捷（1 名）；『2迅捷』需按原图『转职终端推荐：迅捷』把 1 名终端转职为迅捷，或另补迅捷干员，原文未点名该干员，保持未知。」并补 `issues: [{"check":"bond-count","short":[{"bond":"迅捷","claimed":2,"counted":1}]}]`。evidence: `["skimg:6477950_0","op.char_4244_tocka","bond.swiftShip"]`。

### [建议] variants/0 — 正文用简称「同构体」，非正式名
`variants[0].difference`「穿戴呼吸器与**同构体**转乌萨斯」应写「变形同构体」（与本篇 `equipment[2]`、guide.020/027 口径一致）。属措辞。

### [建议] 中期 lineup note「利用青枳或空弦配合维伊加速叠层」——空弦未列入该阶段
`lineups[1].note` 写「利用青枳或空弦配合维伊加速叠层」，但 `lineups[1].operators` 只有青枳、无空弦；「空弦正对/青枳背对维伊」出自 `skimg:6477950_0` 的抓牌建议。建议注明「空弦为可选替补，未列入本阶段」。属措辞。

### [建议] variants/2「小皇帝」未落地
`skimg:6470145_0` 逐字「地面可以凑迅捷凛冬，最佳的是**小皇帝**和引星棘刺」，`小皇帝=冻河`（`alias.char_4244_tocka`）。`variants[1]`「地面搭配引星棘刺等迅捷叠层手」把小皇帝（冻河）略去。因冻河已是全篇核心、不另列不算错，但建议补「（小皇帝即冻河，已为核心）」以免读者以为漏人。

---

## guide.026 芬开局 — 判定 ok（partial 标记诚实）

已核实：36 条引文逐字命中；`completeness:"partial"` + `completenessReasons:["没有阶段阵容"]` 与 3 个 stage 的 `operators:[]` 完全一致 ✓（线索/不完整标记诚实）；**芬是策略发起人而非干员**：`applicable`「策略「协力共进」（发起人芬）开局」、`lineups[0].strategies[0]` `{entityId:"strat.band_fang",kind:"strategy",original:"芬",note:"策略「协力共进」（发起人芬），不是干员"}`、`key_operators[0].op` 同样为 strategy、`gameRefs` `strat.band_fang.effect`「第8、10、12、14回合进入休整期时获得1个<信标>」与 strategies.json 逐字一致 ✓；`塔露拉/冻河/夕/烛煌/魔王` 5 名干员名/id 与 operators.json 一致（`烛煌` original「浊煌」出自 `skland:6467044`「1个夕1个浊煌1个魔王」，非编造）✓；`videos:[]` 诚实；credits 2 条全对。无缺陷。

---

## guide.027 森蚺跳本流 — 判定 **severe**

已核实：77 条引文逐字命中；28 名干员/DIY 全对（`暴躁铁皮`=`op.char_618_acrbot`、`赤刃明霄陈`=`diy.char_1050_chen3`、`望`=`diy.char_2027_wang`）；`key_operators` 的 `承曦格雷伊`（获得时送精准狙击镜）、`缪尔赛思`（base 1 / elite 2 个变形同构体）已按 operators.json 修正 ✓；`equipment[3]`「法术抗性+20，攻击使目标失去特殊能力5秒」= `equip.trap_1048_acarm048 奥术法阵`(tier 3) base ✓；`cautions[2]`「无法被友方治疗……未知」保持未知 ✓；「霜月……指谁未知」✓；「大丑不能被友方治疗」与 `虹彩活血饮料`「携带者无法被治疗，每秒回复75点生命值」已并列存疑 ✓；`cautions[5]`「变形同构体必须与转职装备装在同一名干员身上」=`skland:6480258`「同构体必须和呼吸器装在同一个人（大丑）身上」✓（本篇机制注到位）；`〔人数复核〕` 两处（前期 10 人 / 成型 14 人）均有 `skimg:6480258_1`「下面的拿一个就行，不要对子」与 `skimg:6470062_0`「这个打法适合任意盟约……这里只以大炎做示范」支撑 ✓；作者归因 `mirara米拉 / 因月 / 冰雪糕红豆沙 / 小死神sh / 璃亓` 与 credits + 逐字引文一致 ✓；视频 2 条相关且元数据一致；`oldSeasonNames` 见下。

### [严重] key_operators — 华法琳 / 霍尔海雅 的特质互换只改了正文，cites 仍挂在对方名下（自相矛盾）
- 字段：`key_operators[4] 华法琳.cites[0]`、`key_operators[5] 霍尔海雅.cites[0]`
- 现文：
  - `华法琳.role`：「特质：战斗开始时使身前一格干员获得"开启技能时使自身已激活的盟约层数+1（每回合至多7层）"，精锐后为+2（每回合至多14层）」——**正确**（= operators.json `op.char_171_bldsk` trait.base/elite）。
  - `华法琳.cites[0]` = `skimg:6480258_1`「<战斗中>每次开启技能时使自身已激活的盟约层数+8（每场战斗至多叠加24层）」——**这是霍尔海雅精锐特质**（`op.char_4027_heyak` trait.elite 逐字一致），**不是华法琳的**。
  - `霍尔海雅.role`：「特质：战斗中每次开启技能时使自身已激活的盟约层数+4（每场战斗至多12层），精锐后+8（每场至多24层）」——**正确**（= `op.char_4027_heyak`）。
  - `霍尔海雅.cites[0]` = `skimg:6480258_1`「<战斗开始时>使身前一格干员获得特质"<开启技能时>使自身已激活的盟约层数+2（每回合至多叠加14层）"」——**这是华法琳精锐特质**（`op.char_171_bldsk` trait.elite 逐字一致），**不是霍尔海雅的**。
- 证据：`operators.json`：`op.char_171_bldsk` base「<战斗开始时>使身前一格干员获得特质"<开启技能时>使自身已激活的盟约层数+1（每回合至多叠加7层）"」/ elite「+2（每回合至多叠加14层）」；`op.char_4027_heyak` base「<战斗中>每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加12层）」/ elite「+8（每场战斗至多叠加24层）」。`corrections` 自述「原稿把华法琳与霍尔海雅的特质互换了（转录图把华法琳的特质文字排在霍尔海雅格子里）……两人是搭档，不是替补」——修正只 `set` 了 role，**没有 swap/dropCites**。结果玩家点开「华法琳」的引文看到「+8/24」，与正文「+1/+2」直接冲突，恰好把已修正的张冠李戴又带了回来。
- 建议修正（把两条 cites 对调并补 gameRefs，与 guide.025 霍尔海雅的做法一致）：
```json
[
 {"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"华法琳"},
  "dropCites":["<战斗中>每次开启技能时使自身已激活的盟约层数+8（每场战斗至多叠加24层）"],
  "addCites":[{"post_id":"skimg:6480258_1","quote":"<战斗开始时>使身前一格干员获得特质“<开启技能时>使自身已激活的盟约层数+2（每回合至多叠加14层）”"}],
  "gameRefs":[{"entityId":"op.char_171_bldsk","field":"trait.base","quote":"<战斗开始时>使身前一格干员获得特质“<开启技能时>使自身已激活的盟约层数+1（每回合至多叠加7层）”"}],
  "reason":"特质互换修正只改了 role，cites[0] 仍是霍尔海雅精锐特质「+8/24」；华法琳应为「<战斗开始时>给身前一格 +1/+2」",
  "evidence":["op.char_171_bldsk","op.char_4027_heyak","skimg:6480258_1","skland:6479409"]},
 {"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"霍尔海雅"},
  "dropCites":["<战斗开始时>使身前一格干员获得特质“<开启技能时>使自身已激活的盟约层数+2（每回合至多叠加14层）”"],
  "addCites":[{"post_id":"skimg:6480258_1","quote":"<战斗中>每次开启技能时使自身已激活的盟约层数+8（每场战斗至多叠加24层）"}],
  "gameRefs":[{"entityId":"op.char_4027_heyak","field":"trait.base","quote":"<战斗中>每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加12层）"},{"entityId":"op.char_4027_heyak","field":"trait.elite","quote":"<战斗中>每次开启技能时使自身已激活的盟约层数+8（每场战斗至多叠加24层）"}],
  "reason":"cites[0] 是华法琳精锐特质；霍尔海雅应为「开技能自身 +4/12，精锐 +8/24」",
  "evidence":["op.char_4027_heyak","op.char_171_bldsk","skimg:6480258_1"]}
]
```

### [一般] 森蚺（策略）vs 森蚺（干员）缺消歧注，placement/cautions 的「森蚺」易被读成干员
- 字段：`applicable`、`placement[0].text`、`cautions[1].text`（及其逐字引文）
- 现文：`applicable`「开局选择森蚺（暴躁铁皮）策略」；`placement[0]`「暴躁铁皮需与己方主力/**森蚺**隔离站位……开技能前必须确认自家核心输出与**森蚺**不在其攻击范围内」；`cautions[1]`「严禁将脆弱核心干员与铁皮同列部署」前句「确认己方后排主力及**森蚺**不在其攻击射程内」。
- 证据：`strategies.json` `strat.band_mech` = 「暴躁铁皮」，发起人 **森蚺**，effect「第1回合获得1名可以装备4件装备的特殊干员<"暴躁铁皮">」；`operators.json` 另有干员 **森蚺** `op.char_416_zumama`（萨尔贡/不屈，tier 4，guide.021 中作为干员出现）。`applicable` 已用「森蚺（暴躁铁皮）策略」做了部分注解（可算部分消歧），但 `core_idea[0]`「森蚺策略开局」、`variants[2]`「最好玩森蚺防暴毙」、`cautions[0]`「因月与红豆沙等作者主张……」以及 `placement[0]`/`cautions[1]` 逐字引用中的裸「森蚺」都未再区分。社区口语「森蚺」多指策略（`skland:6474821`「致敬最有操作……的传奇**策略森蚺**」、`skland:6479409`「森蚺是稳血很厉害的**策略**」），但 `skland:6480258` 逐字「确认自家主力/**森蚺**不在他攻击范围内」里的「森蚺」指谁原文未定义。值得注意的是：`data/derived/regulation-s1/strategy-guides.json` 对同一流派 `community.027` 已写有 `notes:["流派名中的"森蚺"指策略「暴躁铁皮」（发起人森蚺），不是同名干员。"]`——**站点派生数据有消歧，curated guide 反而没有**，应补齐。
- 建议修正：在 `applicable` 末尾把部分注解补全为「〔消歧〕此处及全篇『森蚺』指策略「暴躁铁皮」的发起人森蚺（strat.band_mech），**不是干员森蚺（op.char_416_zumama，萨尔贡/不屈）**；placement/cautions 中逐字引用的『自家主力/森蚺』沿用原文写法，具体所指原文未说明，未知。」evidence: `["strat.band_mech","op.char_416_zumama","skland:6480258","skland:6474821","skland:6479409","derived:strategy-guides.json community.027 notes"]`。

### [一般] variants/1 — 「电话」被确定为「简易通讯机」，但别名词典仍记 待确认
- 字段：`variants[1].difference`
- 现文：「……与装备表中Ⅱ阶"简易通讯机"一致」。
- 证据：`equipment.json` `简易通讯机`(tier 2) base「装备时销毁，随机获得1名拥有该干员第一盟约的干员」与 `skimg:6480258_1` 逐字一致——就**因月这一处的效果文字**而言判为简易通讯机是**对的**；但 `aliases.json` `_meta.unresolved`「电话 | 待确认 | guide.004/032 对**寻呼模块**的社区叫法，未确认」把「电话」保留为待确认且关联到另一件装备（`寻呼模块` tier 4，`strat.band_jesica` 产出，effect「在调度中心出现至多3名……免费获取其中1名」）。两处口径冲突，本篇未标待确认/未提示歧义。按「unresolved 昵称须保持待确认」，建议补注。
- 建议修正：在 `variants[1].difference` 补「（'电话'在昵称词典中记为待确认；此处仅按因月转录的效果文字对应Ⅱ阶「简易通讯机」，与别处把'电话'指代「寻呼模块」的用法不同）」。evidence: `["skimg:6480258_1","equip...简易通讯机","equip...寻呼模块","alias...unresolved:电话"]`。

### [建议] cautions/0 — `oldSeasonNames: ["红豆"]` 为疑似误报残留
`cautions[0]` 带 `oldSeasonNames:["红豆"]`。「红豆」出自作者名「**冰雪糕红豆沙**」的缩略「红豆沙」，语料全文无「红豆」干员，`operators.json`/`aliases.json` 也无「红豆」实体，`bili:BV1BwWQ6KEed`「5只大拉狗加人事部上限局」另有「人事部」语境。该字段疑似自动检查把作者名子串当旧赛季干员名。建议删除或改注，避免玩家以为场上有个叫「红豆」的旧干员。

### [建议] 成型 lineup 混用两位作者的名单
`lineups[2]` 14 人 = `skimg:6470062_0`（mirara 大炎示范「推荐干员」12 人）+ `skimg:6480258_2`（因月「VI本强卡」缪尔赛思/逻各斯/帕拉斯）。note 已标「示范性候选与可转职外援，非固定同时上场 8 人」，符合数据准确性优先；建议再点明「前 12 人出自 mirara、后 3 人出自因月」以便溯源。不计为缺陷。

---

## guide.028 大帝不屈流派 — 判定 minor

已核实：18 条引文逐字命中；4 名干员全对；`史尔特尔`(42)=`op.char_350_surtr`（突袭/不屈）、`耀骑士临光`(174)=`op.char_1014_nearl2`（卡西米尔/突袭）与 `alias.char_350_surtr` / `alias.char_1014_nearl2` 一致 ✓；**「五卡西米尔」误读已修正**：`core_idea[2]` 现为「二突袭三不屈之后**剩下的位置只能上五卡西米尔**（限制），除非找到六本的42或174……腾出位置」，`lineups[1].note` 同，`cautions`「11回合前切禁开六卡西米尔」——与 `skland:6475053` 逐字「二突袭三不屈剩下的只能上五卡西米尔，除非你找到六本的42或者174」「你反复送掉砾去叠不屈是不能开六卡西米尔的」一致 ✓；`bond-count` 标记（不屈 3 vs 2）属实且已 flagged ✓；`variants[1] 维新派卡西米尔`「具体阵容与运营简介未说明（未知）」✓；`cautions[0]` 并列沢田饭「万一ban掉突袭或者不屈，你大帝流就玩不了了」与 nuit_etoilee「但那是弱者的思维」，立场双向如实 ✓；视频 2 条相关且元数据一致；credits 2 条全对。

### [一般] applicable —「大帝策略/盟约」把策略写成（或并列）盟约
- 字段：`applicable`
- 现文：「**大帝策略/盟约**，且突袭与不屈盟约未被ban」。
- 证据：`strategies.json` `strat.band_emperor` =「加急调派」，发起人 **大帝**（被动：我方干员每次部署后使自身再部署时间-50%，正是「反复送砾」的机制来源）；`bonds.json` 26 个盟约中**无「大帝」**；`bili:BV1VgWb6aEQi` 标题逐字「**大帝策略**，不屈卡西米尔，狂砍80%输出」；`skland:6475053`「你选**大帝**基本前9回合你是查无此人了」。即「大帝」是策略，不是盟约；「/盟约」易让玩家去找一个不存在的「大帝盟约」。本篇的盟约是「不屈/突袭/卡西米尔」（后面「且突袭与不屈盟约未被ban」已写）。
- 建议修正：
```json
{"guide":"community.028","section":"applicable","op":"set",
 "value":"大帝策略（「加急调派」，发起人大帝）开局，且突袭与不屈盟约未被ban",
 "reason":"大帝是策略「加急调派」(strat.band_emperor) 的发起人，bonds.json 无「大帝」盟约；原标题「大帝策略，不屈卡西米尔」亦以大帝为策略",
 "evidence":["strat.band_emperor","bili:BV1VgWb6aEQi","skland:6475053","bonds.json"]}
```

### [建议] lineups[1] 同时列出 42 与 174，与「或者/其中之一」口径不一致
`skland:6475053` 逐字「除非你找到六本的42**或者**174」，`lineups[1].note` 也写「找到……**其中之一**」，但 `lineups[1].operators` 把史尔特尔(42)与耀骑士临光(174)**同时**列入（key_operators 里二者互为 substitutes）。note 已说明「原文没有列出其余干员……凑不齐三不屈」，不算硬错；建议补「42/174 为二选一，表中并列仅表示可选终端」。

---

## 下一阶段工作清单

按「数据准确性 > 一切」与「阶段复查循环」排序：

1. **【严重，先修】guide.027 华法琳/霍尔海雅 cites 互换**：按上文两条 override-style edit 对调 `skimg:6480258_1` 的两条特质引文并补 `gameRefs`。修后重跑「逐字引文核对」与「gameRefs ↔ operators.json」两项；这是唯一会让玩家从正文与引文读到相反特质的缺陷。
2. **【转职机制注补齐】**：guide.021 `equipment[2]`/`variants[1]`、guide.022 `core_idea[1]`、guide.025 `equipment[2]` 补「单件主题装备不提供盟约，须与「变形同构体」同时携带」并点名对应主题装备（萨尔贡浓茶/精准狙击镜/维式重锤/乌萨斯呼吸器）；统一把正文简称「同构体」改为正式名「变形同构体」（guide.025 variants/0）。对照 guide.020 variants/2 与 guide.027 cautions/5 已有机制注。
3. **【出处/消歧补正】**：guide.020 cautions/0（精灵奥=三盟约，非阵容）、cautions/2（同一作者非分歧）；guide.021 applicable + cautions（佩佩策略/干员消歧、次选盟约回贴原文）、cautions/3（删「卡羊疑为卡涅利安」猜测）；guide.022 applicable（删「奥术」扩展）、统一部署上限口径（默认 8 / 人事部文档 9，与 guide.027 对齐）；guide.025 applicable（补 雅拉/凛冬策略出处 + 怒潮凛冬消歧 + 删「各难度」）、lineups[2] 补迅捷 bond-count 标记；guide.027 applicable（森蚺策略/干员消歧注）、variants[1]（电话标待确认）、cautions[0]（清 `oldSeasonNames:["红豆"]` 残留）；guide.028 applicable（大帝是策略非盟约）、lineups[1]（42/174 二选一注）。
4. **【别名词典一致性】**：把 `aliases.json _meta.unresolved` 中「电话」「卡羊」「魔丸」「老奶」「红豆」等条目与各攻略正文再对一遍；特别是「电话」在 guide.027=简易通讯机、在别名词典=寻呼模块(待确认) 的冲突，需决定是「按语境分义」还是「统一保持待确认」，并回写别名词典 note（当前 note 只提 guide.004/032，未覆盖 guide.027）。
5. **【回归】**：修完重跑 403 条逐字引文核对、全部 gameRefs、所有 lineup 的 bond 人数统计与 `〔人数复核〕`/`checkIssues` 一致性；确认 guide.024/026 的 ok 判定不因连带编辑退化。
6. **【未决/未知项保持】**：`guide.025` 迅捷第 2 人、「霜月」、「老奶」、「卡羊」、「电话」、「森蚺(=谁，skland:6480258)」、guide.027「大丑不能被治疗是否来自虹彩活血饮料」、guide.028 维新派具体打法——均保持「未确认/未知」，不得猜测填充。



