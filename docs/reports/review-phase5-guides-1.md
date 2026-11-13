# 第 5 阶段复查：社区攻略（第 1 组）

- 复查时间：2026-11-13；复查人：guide-review-1（只读，除本报告外未改任何项目文件）
- 范围：guide.004、005、006、007、009、010、012、013（对应 overrides.json 中的 community.004 等）
- 方法：逐条读 raw/community/guides/community.NNN.out（覆盖层作用的原始稿），打开每条引用的帖子原文（corpus_index.json）核对含义；干员盟约、阶级、特质与策略效果以 data/seasons/regulation-s1/{operators,strategies,equipment,diy}.json 为准，昵称以 aliases.json 为准。
- 覆盖条目校验：下列 55 条建议条目已与现有 40 条合并，用 scripts/research/agy_guides.py 的 verify(dry=True) 在临时目录试跑（覆盖文件路径指向 /tmp，未写 guides.json）：**95 条全部生效、0 stale、0 无效 gameRef，新增引文全部逐字通过**；bond_count_short_flagged 由 7 降为 6（guide.007 的旗标消失）。

## 0. 结论

| 攻略 | 结论 | 建议条目数 | 主要问题 |
| --- | --- | --- | --- |
| guide.004 森蚺机甲维多利亚 | **minor** | 7 | “免控6阶装”误读成推荐、“险胜”与原文相反、误写名、凭空的“分歧” |
| guide.005 电表倒转 | **severe** | 9 | “银灰”被解析成自选银灰（实为凛御银灰）；克隆变种把渡桥/夕的**策略**当成干员特质和“盟约” |
| guide.006 速本歌蒂阿戈尔 | **minor** | 4 | 把标题里“8回合手上多了克莱门莎”的惊喜写成固定节奏；歌蒂策略未说明 |
| guide.007 杜遥夜走地炎 | **minor** | 6 | 前期1–3本阵容放了Ⅴ阶塞雷娅（自动旗标属实）；题外话的逻各斯当关键干员；注意事项与正文矛盾 |
| guide.009 渡桥策略一波流 | **severe** | 7 | 主线（渡桥+空弦叠层阵容）与“渡桥策略”（策略「专享情报」）混为一谈；编造“三本渡桥玩法”变种 |
| guide.010 百炼嘉维尔卡西米尔 | **ok** | 1 | 只有一句原文，内容无误；仅补策略名 |
| guide.012 维多利亚体系 | **severe** | 9 | “水灯心/阿米娅叠奥术”盟约归属错误；“白铁进阶出终极重锤”；塞雷娅对位机制写错；同一作者被拆成“分歧” |
| guide.013 复奏莱塔尼亚 | **severe** | 12 | 把莱塔尼亚盟约的召唤物安到黑键身上；空弦被写成“回技力”；奥术法阵转莱塔尼亚说反；霍尔海雅被写成大C（原文“输出核心是小羊”） |

合计：severe 4 篇（005、009、012、013），minor 3 篇（004、006、007），ok 1 篇（010）；建议覆盖条目 55 条。

### 自动检查（guides.json checkIssues）

本组只有 1 条：guide.007 lineups[0]「前期（第1-7回合 / 1-3本）」bond-count：坚守 声称 3、实数 2。**属实，是真错误**：原稿给前期阵容列了塞雷娅（Ⅴ阶，1–3本拿不到）和罗比多，原文 5t6t 只说“也没抓3坚守保住战力”，没点名任何干员。按 R1-007a 改为不列干员后旗标消失。其余 7 篇没有自动旗标。

---

## guide.004 森蚺机甲维多利亚（community.004）

**verdict: minor**

- R1-004a 全篇：正文写着“水灯月”“缪尔赛斯”“奥数法阵”。本赛季没有水灯月，“抓水灯月凑灵巧”（skland:6479147）与水灯心【维多利亚/独行/灵巧】吻合；阵容卡片已被纠错为水灯心，但正文仍是误写。缪尔赛斯→缪尔赛思；奥数法阵→装备“奥术法阵”。
- R1-004b equipment[1]：“高阶免控装（如6阶免控装）可防止被控制翻车”。原文 skland:6480911“甚至只有一件免控是6阶装。幸好不是终极模拟，不然可能翻车了”是在说装备差，不是推荐。
- R1-004c cautions[3]：“也有作者在普通模拟中险胜”。同帖原文“20秒秒杀BOSS，一个人扛下了80％”，是碾压而非险胜。
- R1-004d lineups[0].note / placement[0]：“小车……吸收伤害”“在前排抗伤”。原文只有“渡桥的车放大丑前面，战力很高”。
- R1-004e cautions[4]：“防具选择分歧……有作者认为”。这是同一位作者的同一句话，不是分歧。
- R1-004f key_operators[5]（缪尔赛思）：原稿只说“所寻找的关键干员”。按游戏数据补充：寻呼模块按携带者第一盟约刷人（暴躁铁皮、缪尔赛思都是协防干员）；缪尔赛思获得时给“变形同构体”；一图流 skimg:6467449_2 写明维式重锤系列→维多利亚、灵巧涡轮手套→灵巧。原文的“魔丸”“转职机甲”“电话”“流形”“镰刀”“复活甲”具体对应什么都**未确认**，条目里标为未知。
- 视频（覆盖层改不了，需改选片逻辑或手工处理）：BV1o8WR6CErt「不屈灵巧大丑」、BV1R3WM6gEwE「乌萨斯卡西米尔……灵巧突袭不屈盟约森蚺分队」属于其他流派，不是维多利亚；BV1AJWo6FEDn「灵巧森蚺兜底」标题和简介都没提维多利亚，相关性**未知**。

建议条目（7 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.004",
 "section": null,
 "op": "replaceAll",
 "replace": [
  [
   "水灯月",
   "水灯心"
  ],
  [
   "缪尔赛斯",
   "缪尔赛思"
  ],
  [
   "奥数法阵",
   "奥术法阵"
  ]
 ],
 "reason": "R1-004a：原文误写统一为正式名。本赛季没有“水灯月”，“抓水灯月凑灵巧”与水灯心【维多利亚/灵巧】一致（阵容卡片已按单字纠错解析为水灯心）；“缪尔赛斯”即缪尔赛思；“奥数法阵”即装备奥术法阵（equipment.json trap_1048_acarm048）",
 "evidence": [
  "op.char_4177_brigid",
  "op.char_249_mlyss",
  "skland:6479147"
 ]
},
{
 "guide": "community.004",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "武器与防具"
 },
 "replace": [
  [
   "text",
   "；高阶免控装（如6阶免控装）可防止被控制翻车。",
   "。"
  ]
 ],
 "dropCites": [
  "甚至只有一件免控是6阶装"
 ],
 "reason": "R1-004b：skland:6480911“甚至只有一件免控是6阶装。幸好不是终极模拟，不然可能翻车了”是说装备一般（只有一件6阶），不是推荐带高阶免控装",
 "evidence": [
  "skland:6480911"
 ]
},
{
 "guide": "community.004",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "终极难度适用性分歧"
 },
 "set": {
  "text": "终极难度适用性：xiaoguzi 称这是他个人野排终极模拟胜率最高的玩法（skland:6475924）；通灵九尾猫这局不是终极模拟，大丑20秒秒杀BOSS、一个人扛下80%，但装备里只有一件免控是6阶装，作者认为如果是终极模拟可能会翻车（skland:6480911）。"
 },
 "addCites": [
  {
   "post_id": "skland:6480911",
   "quote": "维多利亚大丑真就力大砖飞，20秒秒杀BOSS，一个人扛下了80％"
  }
 ],
 "reason": "R1-004c：原稿“在普通模拟中险胜”与原文相反——原文是20秒秒杀BOSS、一人承担80%",
 "evidence": [
  "skland:6480911",
  "skland:6475924"
 ]
},
{
 "guide": "community.004",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "前期"
 },
 "replace": [
  [
   "note",
   "利用渡桥召唤的小车置于暴躁铁皮前吸收伤害",
   "渡桥的车放在暴躁铁皮前面（原文：战力很高）"
  ]
 ],
 "reason": "R1-004d：原文只说“渡桥的车放大丑前面，战力很高”，“吸收伤害”是添加的",
 "evidence": [
  "skland:6479147"
 ]
},
{
 "guide": "community.004",
 "section": "placement",
 "op": "edit",
 "match": {
  "text": "站位细节"
 },
 "replace": [
  [
   "text",
   "，利用小车在前排抗伤并打出极高战力",
   "（原文：战力很高）"
  ]
 ],
 "reason": "R1-004d：同上，“在前排抗伤”不见于原文",
 "evidence": [
  "skland:6479147"
 ]
},
{
 "guide": "community.004",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "防具选择分歧"
 },
 "set": {
  "text": "镰刀与复活甲：同一位作者（幽民）说镰刀可以拿，没有镰刀就用复活甲，但他觉得伤害够高就用不到。“镰刀”“复活甲”具体对应哪件装备，原文没有说明。"
 },
 "reason": "R1-004e：这是同一位作者的一句话，不是“有作者认为”的分歧；镰刀也未必是防具",
 "evidence": [
  "skland:6479147"
 ]
},
{
 "guide": "community.004",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "缪尔赛"
 },
 "set": {
  "role": "后期目标：原文“可以在找到寻呼模块后直接升6本再装给大丑找缪尔赛斯”。游戏数据：缪尔赛思（Ⅵ阶）与暴躁铁皮同属协防干员，寻呼模块会刷出拥有携带者第一盟约的干员供免费选取；缪尔赛思获得时给一个“变形同构体”（携带者获得额外盟约，由另一件携带装备而定；一图流 skimg:6467449_2：维式重锤系列→维多利亚，灵巧涡轮手套→灵巧）。原文的“魔丸”“转职机甲”具体指什么，原文没有说明，本站未确认。"
 },
 "addCites": [
  {
   "post_id": "skimg:6467449_2",
   "quote": "“维式重锤”系列装备→【维多利亚】盟约"
  },
  {
   "post_id": "skimg:6467449_2",
   "quote": "“灵巧涡轮手套” →【灵巧】盟约"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_249_mlyss",
   "field": "trait.base",
   "quote": "<获得时>获得一个“变形同构体”"
  }
 ],
 "reason": "R1-004f：原稿只写“寻找的关键干员”，没交代为什么找她；按游戏数据补上寻呼模块与变形同构体的关系，未知的昵称标未知",
 "evidence": [
  "op.char_249_mlyss",
  "op.char_618_acrbot",
  "skland:6479147",
  "skimg:6467449_2"
 ]
}
```

---

## guide.005 电表倒转（community.005）

**verdict: severe**

- R1-005a 全篇（lineups[1]、lineups[2]、key_operators[6]）：“银灰”被解析成 diy.char_172_svrash（自选候选银灰，只有谢拉格，无特质）。原文 skland:6472273“BOSS战可以拿银灰对着云迹。是可以+75%叠层上限的”与凛御银灰特质“身前一格【谢拉格】【灵巧】干员每场战斗的叠层上限+75%”逐字吻合，他还属于灵巧/投资人。阵容卡片指错了人。（全库只有 guide.005 链接到 diy 银灰。）
- R1-005b key_operators[2] 渡桥、variants[0]、equipment[3]：原稿说渡桥“后期特质可用于刷新牌池外干员进行克隆”、“用骰子刷出渡桥特质与夕盟约”。按 strategies.json，渡桥发起的策略「专享情报」是“特殊刷新，此次刷新出现的干员优先为已部署在场上的干员”，夕发起的「幻画为真」是“获得他的复制体，包括精锐状态和携带的装备”；投机骰子“从3个指令中选择1个替换当前指令”。原文的“渡桥盟约/夕盟约/渡桥特质”指的都是**策略**。干员渡桥的特质是休整期结束时叠层。属于“策略发起人当成干员”。
- R1-005c core_idea[1]：“青枳与水灯心负责叠加奇迹与灵巧盟约”。水灯心的特质是伤害变为弱点伤害，不叠层；原文是“水灯心兜底很强”。
- R1-005d key_operators[5]/[6]：可露希尔、凛御银灰、Mon3tr 都是Ⅴ阶，原稿写成“四本投资人核心”“四本抓取”。
- R1-005e variants[1]：“以应对隐秘BOSS等高压战局”是误读；原文“但是我这边也比较非，经典隐秘BOSS最后一会回启动”是在说自己运气差。
- R1-005f equipment[1]：“工牌：每回合提供+1收益……累积资源”。原文只有“工牌每回合+1也不错的”，没说是经济；游戏里卫戍推荐信是“休整期结束时……盟约层数+1”，是否就是它**未确认**。
- 另记（不改）：“金博士头”对应哪件装备未确认；“小罗”按上下文（“黍和小罗”对应前句“黍与罗哥”）应是逻各斯，与原稿一致。

建议条目（9 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.005",
 "section": null,
 "op": "replaceAll",
 "replace": [
  [
   "银灰",
   "凛御银灰"
  ]
 ],
 "reason": "R1-005a：原文“BOSS战可以拿银灰对着云迹。是可以+75%叠层上限的”与凛御银灰特质逐字吻合（身前一格【谢拉格】【灵巧】干员叠层上限+75%），他也属于灵巧/投资人；单写“银灰”被解析成了自选候选银灰（diy，只有谢拉格、没有特质），阵容卡片指错了人",
 "evidence": [
  "op.char_1045_svash2",
  "diy.char_172_svrash",
  "skland:6472273"
 ]
},
{
 "guide": "community.005",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "渡桥"
 },
 "set": {
  "role": "二本核心经济牌（远见），原文“空弦渡桥越早出越好。很早就开始打钱会滚雪球”。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_4147_mitm",
   "field": "trait.base",
   "quote": "<休整期结束时>使自身及身前一格干员已激活的盟约层数+2"
  }
 ],
 "reason": "R1-005b：原稿“后期特质可用于刷新牌池外干员进行克隆”——克隆视频里的“渡桥特质/渡桥盟约”是渡桥发起的策略「专享情报」（特殊刷新，优先出现已部署在场上的干员），不是干员渡桥的特质（休整期结束时叠层）",
 "evidence": [
  "op.char_4147_mitm",
  "strat.band_high",
  "bili:BV1mmWX6sE5b"
 ]
},
{
 "guide": "community.005",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "无限克隆"
 },
 "set": {
  "difference": "电表倒转成型、赚够钱后，把想克隆的干员一直抓到牌池里刷不出来；准备几个“金博士头”，看见骰子就拿，用来刷出渡桥和夕的策略（原文写作“渡桥盟约”“夕盟约”）。游戏数据：名字带骰子的装备只有投机骰子（装备时销毁，从3个指令中选1个替换当前指令）；渡桥的策略「专享情报」进行一次特殊刷新，刷出的干员优先为已部署在场上的干员；夕的策略「幻画为真」选择一名我方干员，获得他的复制体（包括精锐状态和携带的装备）。作者做法：只把要克隆的干员放到场上，用渡桥的刷新（原文“渡桥的特质刷出来的干员是不在牌池之内的”），刷出来后不要三碰一，用金博士头晋升，再用夕对精锐克隆干员使用。“金博士头”对应哪件装备，原文没有说明。"
 },
 "gameRefs": [
  {
   "entityId": "strat.band_high",
   "field": "effect",
   "quote": "此次刷新出现的干员优先为已部署在场上的干员"
  },
  {
   "entityId": "strat.band_copy",
   "field": "effect",
   "quote": "选择一名我方干员，获得他的复制体，包括精锐状态和携带的装备"
  }
 ],
 "reason": "R1-005b：原稿把“渡桥盟约/夕盟约/渡桥特质”当成干员与盟约；按游戏数据这是两人发起的策略（指令）",
 "evidence": [
  "strat.band_high",
  "strat.band_copy",
  "bili:BV1mmWX6sE5b"
 ]
},
{
 "guide": "community.005",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "金博士头与骰子"
 },
 "set": {
  "text": "金博士头与骰子（克隆变种用）：原文“准备几个金博士头，看见骰子就拿，要拿来刷渡桥和夕盟约”。这里的“渡桥”“夕”指两人发起的策略「专享情报」「幻画为真」；游戏里名字带骰子的装备只有投机骰子（从3个指令中选1个替换当前指令）。“金博士头”用来晋升干员，具体是哪件装备原文没有说明。"
 },
 "reason": "R1-005b：同上，不是“盟约”",
 "evidence": [
  "strat.band_high",
  "strat.band_copy",
  "bili:BV1mmWX6sE5b"
 ]
},
{
 "guide": "community.005",
 "section": "core_idea",
 "op": "edit",
 "match": {
  "text": "道中过渡核心"
 },
 "replace": [
  [
   "text",
   "青枳与水灯心负责叠加奇迹与灵巧盟约",
   "青枳叠奇迹与灵巧、水灯心兜底"
  ]
 ],
 "reason": "R1-005c：水灯心的特质是伤害变为弱点伤害，不叠层；原文是“青枳叠奇迹与灵巧”“水灯心兜底很强”",
 "evidence": [
  "op.char_4177_brigid",
  "skland:6473395",
  "skland:6472273"
 ]
},
{
 "guide": "community.005",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "可露希尔"
 },
 "replace": [
  [
   "role",
   "四本投资人核心",
   "投资人核心（Ⅴ阶；作者升4本后开始找投资人）"
  ]
 ],
 "reason": "R1-005d：可露希尔是Ⅴ阶，不是“四本”卡；原文只说“8到9回合可以升4本找投资人……开投资人与可露希尔后”",
 "evidence": [
  "op.char_4228_closur",
  "skland:6473395"
 ]
},
{
 "guide": "community.005",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "银灰"
 },
 "replace": [
  [
   "role",
   "四本抓取配合Mon3tr",
   "Ⅴ阶，与Mon3tr配合"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_1045_svash2",
   "field": "trait.base",
   "quote": "<战斗中>身前一格【谢拉格】【灵巧】干员每场战斗的叠层上限+75%"
  }
 ],
 "reason": "R1-005d：凛御银灰与 Mon3tr 都是Ⅴ阶，“四本抓取”不对；原文“有银老板和M3继续配合叠奇迹与灵巧”",
 "evidence": [
  "op.char_1045_svash2",
  "op.char_4179_monstr",
  "skland:6473395"
 ]
},
{
 "guide": "community.005",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "快速升四本"
 },
 "replace": [
  [
   "difference",
   "加快成型节奏以应对隐秘BOSS等高压战局。",
   "作者自述运气差，这局到隐秘BOSS前最后一回合才启动（原文“经典隐秘BOSS最后一会回启动”）。"
  ]
 ],
 "addCites": [
  {
   "post_id": "skland:6473395",
   "quote": "但是我这边也比较非，经典隐秘BOSS最后一会回启动"
  }
 ],
 "reason": "R1-005e：“以应对隐秘BOSS等高压战局”是误读，原文是说自己运气差、到隐秘BOSS才启动",
 "evidence": [
  "skland:6473395"
 ]
},
{
 "guide": "community.005",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "工牌"
 },
 "set": {
  "text": "工牌：原文只说“工牌每回合+1也不错的”，没说加的是什么。游戏里“卫戍推荐信”的效果是休整期结束时使携带者所属的已激活盟约层数+1，可能就是它，未确认。"
 },
 "reason": "R1-005f：原稿“每回合提供+1收益，前期拿到可稳定累积资源”把+1写成了经济收益，原文没有这个意思",
 "evidence": [
  "skland:6472273"
 ]
}
```

---

## guide.006 速本歌蒂阿戈尔（community.006）

**verdict: minor**（只有 1 个实质来源，已是 partial）

- R1-006b lineups[2]、summary、key_operators[0]：把“第8回合到手克莱门莎”写成固定节奏。标题“什么叫我8回合手上多了克莱门莎？！”是惊喜语气，原文没有说每局都能。
- R1-006a applicable：补上“歌蒂策略”= 歌蕾蒂娅发起的策略「猎人战法」（调度中心4级解锁，消耗1获得1名阿戈尔干员，等阶不高于当前调度中心），说明“速本”与拿高阶阿戈尔的关系，用的是游戏数据原文。
- 另记（不改）：timeline[1]「第5-7回合」的回合数是从“完美作战4回合，中间断个两回合”推出来的，原文没有直接写，但与“真空期只有两到三回合”一致，保留。

建议条目（4 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.006",
 "section": "applicable",
 "op": "set",
 "value": "歌蒂策略即歌蕾蒂娅发起的策略「猎人战法」：调度中心4级解锁，点击使用（消耗1）获得1名【阿戈尔】干员（等阶不高于当前调度中心）。前提是本局没有ban阿戈尔。",
 "reason": "R1-006a：补清“歌蒂策略”是哪个策略及其效果（游戏数据），说明速本与获取高阶阿戈尔的关系",
 "evidence": [
  "strat.band_egir",
  "alias.char_474_glady",
  "bili:BV1BeWm6ZEX9"
 ]
},
{
 "guide": "community.006",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "replace": [
  [
   "stage",
   "成型（第8回合）",
   "成型（克莱门莎到手后）"
  ],
  [
   "note",
   "第8回合抓取并部署克莱门莎",
   "拿到并部署克莱门莎（作者有一局第8回合就拿到了，标题“什么叫我8回合手上多了克莱门莎？！”表达的是意外，不是固定节奏）"
  ]
 ],
 "reason": "R1-006b：标题的“8回合手上多了克莱门莎”是惊喜，原文没有说每局第8回合都能拿到",
 "evidence": [
  "bili:BV1BeWm6ZEX9"
 ]
},
{
 "guide": "community.006",
 "section": "summary",
 "op": "replace",
 "replace": [
  [
   "后期依靠第8回合到手的克莱门莎一轮技能爆发消灭BOSS取胜",
   "后期依靠克莱门莎一轮技能爆发打飞BOSS（作者有一局第8回合就拿到了她）"
  ]
 ],
 "reason": "R1-006b：同上",
 "evidence": [
  "bili:BV1BeWm6ZEX9"
 ]
},
{
 "guide": "community.006",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "克莱门莎"
 },
 "replace": [
  [
   "role",
   "第8回合到手发力",
   "到手后发力（作者有一局第8回合就到手）"
  ]
 ],
 "reason": "R1-006b：同上",
 "evidence": [
  "bili:BV1BeWm6ZEX9"
 ]
}
```

---

## guide.007 杜遥夜走地炎（community.007）

**verdict: minor**

- R1-007a lineups[0]（自动旗标属实）：前期1–3本列了塞雷娅（Ⅴ阶）和罗比多。原文 bili:BV1teWU6mEdb“5t6t……也没抓3坚守保住战力”没点名干员，塞雷娅对罗比多是 12T 的事。改为不列干员，并改写说明（避免“3坚守”字样再触发计数）。
- R1-007b key_operators[7] 逻各斯：“全模式公认第一通用终端”。这是作者的题外话（“宇宙的尽头是逻各斯”），逻各斯属奥术/远见，不在作者的理想 BOSS 阵容“余+仇白+ff0+风絮+坚守*2+火陈*2”里，删掉。
- R1-007c applicable、variants[1]：把示范局的 ban 位当成适用条件（ban 灵巧时主线的“2灵巧”根本开不了）；“ban灵巧速升4-5本变种”的“差异”其实就是主线节奏，原文没说 ban 灵巧后怎么补。
- R1-007d cautions[4]：“组排玩炎必须挂火陈并激活投资人”与本篇“走地不需要叠投资人”矛盾；“可通过机制让队友放血阵亡来降低通关难度”是把吐槽写成未经核实的机制，改为如实转述并标“未核实”。
- R1-007e 全篇：“罗比多”统一为罗比菈塔（管线 MANUAL 已有此映射；“塞雷娅对罗比多叠点坚守”与罗比菈塔【坚守】、“休整期结束时”特质一致，塞雷娅正是复制身前一格的“休整期结束时”特质）。
- 核对通过：理想阵容 余+仇白+华法琳+风絮+坚守×2+火陈×2 → 炎（余、仇白、风絮、赤刃明霄陈）≥3、灵巧（仇白、华法琳）2、聚合（华法琳、风絮）2、坚守（余+2）3，与“3炎2灵巧3坚守2聚合”吻合。塞雷娅对罗比菈塔叠坚守、对风絮叠炎聚合，与两人特质一致。

建议条目（6 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.007",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "前期"
 },
 "set": {
  "operators": [],
  "note": "原文没有点名前期用哪些干员。速3速4：3升4是有钱且底下没啥需要买的就能上；5–6回合要么卖血上本，要么抓坚守凑满三个保住战力，不要两头都不做。"
 },
 "reason": "R1-007a：原稿把塞雷娅（Ⅴ阶）列进1–3本阵容；原文 5t6t 只说“也没抓3坚守保住战力”，没点名干员，塞雷娅、罗比菈塔是12T才出现的。这也是自动检查“坚守 声称3/实数2”的来源",
 "evidence": [
  "op.char_202_demkni",
  "bili:BV1teWU6mEdb",
  "bili:BV1C1WU6uE4e"
 ]
},
{
 "guide": "community.007",
 "section": "key_operators",
 "op": "delete",
 "match": {
  "name": "逻各斯"
 },
 "reason": "R1-007b：“逻各斯是卫戍协议 规程 的第一终端”是作者的题外话；逻各斯属奥术/远见，不在作者的理想BOSS阵容（余+仇白+ff0+风絮+坚守*2+火陈*2）里，“全模式公认”也是夸大",
 "evidence": [
  "op.char_4133_logos",
  "bili:BV1vRWG64E8c"
 ]
},
{
 "guide": "community.007",
 "section": "applicable",
 "op": "set",
 "value": "作者的实战示范分别是 ban 精灵奥、ban 灵巧 的对局（ban 灵巧时主线的2灵巧开不了，原文没说用什么补）；组排时复奏、森蚺、杰西卡这几个热门分队一般不会盯着炎玩，可以避开卡牌重叠。",
 "reason": "R1-007c：原稿“适用于ban精灵奥或ban灵巧对局”把示范局的ban位当成适用条件，并与主线“2灵巧”冲突",
 "evidence": [
  "bili:BV1vRWG64E8c",
  "bili:BV1teWU6mEdb",
  "bili:BV1C1WU6uE4e"
 ]
},
{
 "guide": "community.007",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "ban灵巧"
 },
 "set": {
  "difference": "作者这局 ban 了灵巧，主线的“2灵巧”开不了。原文只讲了节奏：速3速4，3升4是有钱且底下没啥需要买的就能上；在4本5本可以呆很久，完全不需要上6本，经济压力很小，道中兜底能力特别强。灵巧被ban时用什么补，原文没有说明。"
 },
 "reason": "R1-007c：原稿把主线通用节奏写成这个变种的“差异”，没说出 ban 灵巧带来的真正区别",
 "evidence": [
  "bili:BV1C1WU6uE4e"
 ]
},
{
 "guide": "community.007",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "隐秘通关与排位协作"
 },
 "set": {
  "text": "组排与隐秘：作者在 ban 灵巧局吐槽组排队友“第一次玩炎也没挂火陈 投资人也没开”（主线里投资人是顺手拿、不刻意叠）。作者两局都提到弱势队友阵亡后才过了隐秘（“善意放血把两个野排的区队友放血放死了，不然隐秘还是过不了”“还好叙拉古队友死了 不然真过不了隐秘了”），其中机制原文没有解释，本站未核实，不作为推荐操作。"
 },
 "addCites": [
  {
   "post_id": "bili:BV1teWU6mEdb",
   "quote": "还好叙拉古队友死了 不然真过不了隐秘了"
  }
 ],
 "reason": "R1-007d：原稿“组排玩炎必须挂火陈并激活投资人”与本篇“走地不需要叠投资人”矛盾；“通过机制让队友放血阵亡”是把吐槽写成了未经核实的机制",
 "evidence": [
  "bili:BV1C1WU6uE4e",
  "bili:BV1teWU6mEdb",
  "bili:BV1vRWG64E8c"
 ]
},
{
 "guide": "community.007",
 "section": null,
 "op": "replaceAll",
 "replace": [
  [
   "罗比多",
   "罗比菈塔"
  ]
 ],
 "reason": "R1-007e：原文“罗比多”即罗比菈塔（管线 MANUAL 映射已把卡片解析为罗比菈塔；“塞雷娅对罗比多叠点坚守”与罗比菈塔【坚守】及“休整期结束时”特质一致），正文同步正式名",
 "evidence": [
  "op.char_484_robrta",
  "bili:BV1teWU6mEdb"
 ]
}
```

---

## guide.009 渡桥策略一波流（community.009）

**verdict: severe**

- R1-009a applicable、cautions[1]：本篇主线全部来自泰拉生鲜研究所的渡桥+空弦叠层阵容，其一图流 skimg:6470056_0 推荐策略是“阿米娅 / 小贾斯汀 / “变形者集群” / 华法琳 / 昆图斯 / 大嘴莫布 / 雅拉 / 风丸”，**没有渡桥的策略**。而“渡桥策略”（止肾宝、星河依尘的视频）指渡桥发起的策略「专享情报」。原稿写“开局选择渡桥策略”，把两者当成同一个东西。条目改写 applicable，并在 cautions[1] 注明讨论对象是策略。
- R1-009b variants[1]「三本渡桥玩法」：原文只有“孩子们等我研发三本渡桥玩法[doge]”，玩法还没出；“在三本停留搜空弦升金、保下限”是编的，删除。
- R1-009c variants[0]：“碰三连跳本”不见于原文；改为作者原话加策略效果。
- R1-009d key_operators[4] 黍：替代干员写成伺夜。原文“中期可以找伺夜和任意重装来过渡”，伺夜是中期过渡（Ⅲ阶远程先锋），不是黍（Ⅴ阶抗伤前排）的替代。
- R1-009e key_operators[0]/[1]：渡桥“+4”、空弦“+6”都是精锐后的数值（未精锐为 +2、+3）。
- 需 lead 处理（覆盖层改不了）：community.json 里 community.009 的名称「渡桥策略一波流」和 strategies=[strat.band_high] 本身就混了两类内容，建议拆成“渡桥空弦叠层阵容”与“渡桥策略（专享情报）”，或至少改名。
- 另记（不改）：equipment[0]（动能轰击弩）和 placement[1]（ff0朝向）来自另一位作者的通用攻略 skland:6479409，内容与原文一致，只是和本阵容关系不大。

建议条目（7 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.009",
 "section": "applicable",
 "op": "set",
 "value": "本篇混合了两类内容：主线是泰拉生鲜研究所的渡桥+空弦叠层阵容，其一图流推荐的策略是阿米娅、小贾斯汀、“变形者集群”、华法琳、昆图斯、大嘴莫布、雅拉、风丸，不含渡桥的策略；“渡桥策略”指渡桥发起的策略「专享情报」，见变种与注意事项（星河依尘称其联机可用）。",
 "reason": "R1-009a：原稿“开局选择渡桥策略（或一图流推荐的…）”把渡桥的策略说成主线阵容的首选；主线来源 skimg:6470056_0 的推荐策略里没有渡桥",
 "evidence": [
  "skimg:6470056_0",
  "strat.band_high",
  "bili:BV1PMWD6VEdC"
 ]
},
{
 "guide": "community.009",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "关于渡桥策略强度的分歧"
 },
 "replace": [
  [
   "text",
   "关于渡桥策略强度的分歧：",
   "关于渡桥策略（渡桥发起的策略「专享情报」，不是渡桥+空弦叠层阵容）强度的分歧："
  ]
 ],
 "reason": "R1-009a：两位视频作者讨论的是策略「专享情报」，和本篇主线阵容不是一回事",
 "evidence": [
  "strat.band_high",
  "bili:BV1xHWL62EkM",
  "bili:BV1PMWD6VEdC"
 ]
},
{
 "guide": "community.009",
 "section": "variants",
 "op": "delete",
 "match": {
  "name": "三本渡桥玩法"
 },
 "reason": "R1-009b：原文只有“孩子们等我研发三本渡桥玩法[doge]”，玩法还没发布；“在三本停留搜空弦升金、保下限”是编出来的",
 "evidence": [
  "bili:BV1xHWL62EkM"
 ]
},
{
 "guide": "community.009",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "一本囤卡流"
 },
 "set": {
  "difference": "开局选渡桥的策略「专享情报」（点击使用，消耗3：进行一次特殊刷新，刷出的干员优先为已部署在场上的干员，每场模拟限1次）。作者原话：“九回合，七个六阶”“无视bp无倒转，不吸血，好上手，不费手。联机可用，甚至能兜前期，能搜信标。”具体怎么囤卡、何时升本，视频简介没有写。"
 },
 "gameRefs": [
  {
   "entityId": "strat.band_high",
   "field": "effect",
   "quote": "此次刷新出现的干员优先为已部署在场上的干员"
  }
 ],
 "reason": "R1-009c：原稿“碰三连跳本”不见于原文；补上策略本身的效果",
 "evidence": [
  "strat.band_high",
  "bili:BV1PMWD6VEdC"
 ]
},
{
 "guide": "community.009",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "黍"
 },
 "listRemove": {
  "substitutes": [
   "伺夜"
  ]
 },
 "reason": "R1-009d：原文“中期可以找伺夜和任意重装来过渡”，伺夜（Ⅲ阶远程先锋）是中期过渡，不是黍（Ⅴ阶抗伤前排）的替代",
 "evidence": [
  "op.char_427_vigil",
  "op.char_2025_shu",
  "skimg:6470056_1"
 ]
},
{
 "guide": "community.009",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "渡桥"
 },
 "replace": [
  [
   "role",
   "休整期结束时使自身及身前一格干员已激活的盟约层数+4",
   "休整期结束时使自身及身前一格干员已激活的盟约层数+2（精锐后+4，一图流写的是精锐数值）"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_4147_mitm",
   "field": "trait.base",
   "quote": "<休整期结束时>使自身及身前一格干员已激活的盟约层数+2"
  },
  {
   "entityId": "op.char_4147_mitm",
   "field": "trait.elite",
   "quote": "<休整期结束时>使自身及身前一格干员已激活的盟约层数+4"
  }
 ],
 "reason": "R1-009e：+4 是精锐后的数值，未精锐为+2",
 "evidence": [
  "op.char_4147_mitm",
  "skimg:6470056_1"
 ]
},
{
 "guide": "community.009",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "空弦"
 },
 "replace": [
  [
   "role",
   "进入休整期时使自身及身前一格干员已激活的盟约层数+6",
   "进入休整期时使自身及身前一格干员已激活的盟约层数+3（精锐后+6，一图流写的是精锐数值）"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_332_archet",
   "field": "trait.base",
   "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
  },
  {
   "entityId": "op.char_332_archet",
   "field": "trait.elite",
   "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+6"
  }
 ],
 "reason": "R1-009e：+6 是精锐后的数值，未精锐为+3",
 "evidence": [
  "op.char_332_archet",
  "skimg:6470056_1"
 ]
}
```

---

## guide.010 百炼嘉维尔卡西米尔（community.010）

**verdict: ok**（原文只有一句话，内容没有错；已是 partial，标注“来源少于 2 个、没有阶段阵容、没有时间线”）

- R1-010a applicable：“百炼嘉维尔分队”就是百炼嘉维尔发起的策略「意志鼓舞」（下次战斗开始时立即击倒并复活，并获得额外2次复活次数），补上策略名与效果。百炼嘉维尔本人在本赛季只是自选候选（萨尔贡），不是可抽的干员。

建议条目（1 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.010",
 "section": "applicable",
 "op": "set",
 "value": "策略「意志鼓舞」（发起人百炼嘉维尔，原文称“百炼嘉维尔分队”）：拖拽使用，选择一名我方干员，下次战斗开始时立即击倒并复活，并获得额外2次复活次数。作者称可随便打致命难度。",
 "reason": "R1-010a：“百炼嘉维尔分队”是策略，补上策略名与效果（游戏数据）",
 "evidence": [
  "strat.band_survive",
  "skland:6479845"
 ]
}
```

---

## guide.012 维多利亚体系（community.012）

**verdict: severe**

- R1-012a variants[0]「哈洛德奥术运营流」：“前期靠水灯心与克里斯汀小姐激活奥术”“中后期抓溯光星源与阿米娅叠奥术”。operators.json：水灯心是维多利亚/独行/灵巧，阿米娅只属于奇迹，都**不属于奥术**；原文 skimg:6467779_1 是“中期可以选择阿米娅，放在杰西卡身后协助叠层”。同时补上“哈洛德盟约……推荐保底”= 哈洛德发起的策略「人才盲盒」（从第4回合开始每2回合获得1名维多利亚干员）。
- R1-012b lineups[2]：“白铁协助进阶出终极重锤”。白铁特质只是“使自身携带的装备变为精锐版本”；终极维式重锤是另一件Ⅵ阶装备（精锐凯瑟琳获得时小概率给）。
- R1-012c placement[0]、key_operators[4]：对位理由写成“使杰西卡享受到坚守加成”“双向叠加”。实际是塞雷娅复制身前一格的“休整期结束时”特质（即涤火杰西卡的叠层特质），青枳给身后一格叠层，所以要背对杰西卡。
- R1-012d equipment[2]：把吐槽帖（skland:6480149）里的“专职蛋”认定为变形者的核心道具。按游戏数据写清：变形者策略「变形同构」每5回合给1件变形同构体，配维式重锤→维多利亚；“专职蛋”是不是它**未确认**。
- R1-012e cautions[3]：把同一作者梦弈笑 11-08（可带风笛、琴柳、号角、澄闪）和 11-12（推王、琴柳、风笛不推荐）的前后说法写成“一图流作者 vs 部分玩家”的分歧。
- R1-012f applicable：三条思路各自的前提被写成同时成立的一句。
- R1-012g placement[2]：“水灯心部署在接敌前线”无出处，她是远程狙击。
- R1-012h timeline[3]：“第9/10回合升5本”出自小贾斯汀变种作者（skland:6480077），主线作者没给回合数；“向6本迈进”“摸出高级重锤”不见于原文。（timeline[1]「第3/4回合拉3级」同样出自该变种作者，改动较大，本条只改了 timeline[3]，建议 lead 决定是否把 timeline 整体标注来源。）
- 视频（覆盖层改不了）：BV1bGW46pEdA「机甲维多利亚」是 guide.004 的流派，放在维多利亚总篇里尚可，但不是本篇任一思路的示范。
- 核对通过：cautions[2]“死芒、焰影苇草不属于维多利亚”与 diy.json 一致（两人 bondIds 为协防干员，维多利亚只在 altBondIds）。

建议条目（9 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.012",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "哈洛德奥术运营流"
 },
 "set": {
  "difference": "梦弈笑的哈洛德奥术运营思路，适用于前期抽到水灯心和克里斯汀的局。原文称“哈洛德盟约可以抽一些维多利亚盟约的牌，因此推荐保底使用”，对应哈洛德发起的策略「人才盲盒」（从第4回合开始每2回合获得1名维多利亚干员）。奥术由克里斯汀小姐（维多利亚/奥术）叠，有机会再抓溯光星源帮助叠奥术；阿米娅放在杰西卡身后协助叠层（阿米娅属于奇迹，不属于奥术）；水灯心带加速/灼燃维式重锤清怪海（水灯心也不属于奥术）。奥术叠起来后，中期可用澄闪输出，后期换成塔露拉，灼燃维式重锤提供攻击力和爆条帮她清图。"
 },
 "addCites": [
  {
   "post_id": "skimg:6467779_1",
   "quote": "有机会可以抓取溯光星源帮助叠加奥术"
  },
  {
   "post_id": "skimg:6467779_1",
   "quote": "中期可以选择阿米娅，放在杰西卡身后协助叠层"
  }
 ],
 "gameRefs": [
  {
   "entityId": "strat.band_harold",
   "field": "effect",
   "quote": "从第4回合开始每2回合获得1名【维多利亚】干员"
  }
 ],
 "reason": "R1-012a：原稿“前期靠水灯心与克里斯汀小姐激活奥术”“中后期抓溯光星源与阿米娅叠奥术”——按 operators.json 水灯心是维多利亚/独行/灵巧、阿米娅只属于奇迹，都不属于奥术；原文阿米娅是放在杰西卡身后协助叠层",
 "evidence": [
  "op.char_4177_brigid",
  "op.char_1037_amiya3",
  "op.char_4198_christ",
  "strat.band_harold",
  "skimg:6467779_1",
  "skland:6467779"
 ]
},
{
 "guide": "community.012",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "replace": [
  [
   "note",
   "白铁协助进阶出终极重锤",
   "白铁携带维式重锤将其进阶为精锐版本"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_4072_ironmn",
   "field": "trait.base",
   "quote": "<进入休整期时>使自身携带的装备变为精锐版本"
  },
  {
   "entityId": "op.char_4162_cathy",
   "field": "trait.elite",
   "quote": "获得一件特殊维式重锤，小概率获得终极维式重锤"
  }
 ],
 "reason": "R1-012b：白铁的特质只是把自身携带的装备变为精锐版本，“进阶出终极重锤”不对；终极维式重锤是另一件Ⅵ阶装备（精锐凯瑟琳获得时小概率给）",
 "evidence": [
  "op.char_4072_ironmn",
  "op.char_4162_cathy",
  "skimg:6478319_2"
 ]
},
{
 "guide": "community.012",
 "section": "placement",
 "op": "edit",
 "match": {
  "text": "塞雷娅/青枳对位"
 },
 "set": {
  "text": "青枳/塞雷娅对着杰西卡叠（原文）。游戏数据：涤火杰西卡的特质是休整期结束时场上每有一名携带装备的干员，使已激活的【维多利亚】【坚守】层数+2；塞雷娅的特质是“身前一格干员若为‘休整期结束时’特质，本干员的特质与其相同”，所以塞雷娅面对杰西卡就复制了这条叠层特质；青枳是进入休整期时给自身及身后一格干员叠层，要让杰西卡在自己身后（另一位作者的说法是“青枳是屁股对着人”）。"
 },
 "addCites": [
  {
   "post_id": "skland:6472273",
   "quote": "别忘了青枳是屁股对着人"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_1034_jesca2",
   "field": "trait.base",
   "quote": "场上每有一名携带装备的干员，使已激活的【维多利亚】【坚守】层数+2"
  },
  {
   "entityId": "op.char_202_demkni",
   "field": "trait.base",
   "quote": "身前一格干员若为“休整期结束时”特质，本干员的特质与其相同"
  },
  {
   "entityId": "op.char_488_buildr",
   "field": "trait.base",
   "quote": "使自身及身后一格干员已激活的盟约层数+3"
  }
 ],
 "reason": "R1-012c：原稿说对位是“使杰西卡享受到坚守加成”“双向叠加”，与三人特质不符",
 "evidence": [
  "op.char_1034_jesca2",
  "op.char_202_demkni",
  "op.char_488_buildr",
  "skimg:6476106_2"
 ]
},
{
 "guide": "community.012",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "塞雷娅"
 },
 "set": {
  "role": "坚守干员（Ⅴ阶，坚守/协防干员）：面对涤火杰西卡时复制她“休整期结束时”的叠层特质，一起叠坚守与维多利亚；原文“中期杰西卡和塞雷娅都可以吃到前期叠加坚守的加成，也可以快速叠坚守和核心盟约”。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_202_demkni",
   "field": "trait.base",
   "quote": "身前一格干员若为“休整期结束时”特质，本干员的特质与其相同"
  }
 ],
 "reason": "R1-012c：同上，“继承坚守加成”“双向叠加”不是塞雷娅的机制",
 "evidence": [
  "op.char_202_demkni",
  "op.char_1034_jesca2",
  "skimg:6478319_1"
 ]
},
{
 "guide": "community.012",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "转职道具"
 },
 "set": {
  "text": "转职（变形同构体）：变形者策略（“变形者集群”发起的策略「变形同构」）每5回合给1件变形同构体，与特定装备一同装备时装备者视为特定盟约成员（维式重锤系列→维多利亚）。原文推荐转维多利亚的有云迹（第一批）、霍尔海雅（四本）、空弦、异格星源、逻各斯，以及配灼燃维式重锤和奥术的高阶塔露拉。社区帖里的“专职蛋”是不是变形同构体，原文没有说明。"
 },
 "addCites": [
  {
   "post_id": "skland:6468206",
   "quote": "推荐转职维多的卡有空弦，异格星源，罗哥等"
  },
  {
   "post_id": "skimg:6467449_2",
   "quote": "“维式重锤”系列装备→【维多利亚】盟约"
  }
 ],
 "gameRefs": [
  {
   "entityId": "strat.band_damaztic",
   "field": "effect",
   "quote": "每5回合获得1件特殊装备<变形同构体>"
  }
 ],
 "reason": "R1-012d：原稿把吐槽帖里的“专职蛋”直接认定为变形者的核心道具；按游戏数据写清变形同构体，未知的叫法标未知",
 "evidence": [
  "strat.band_damaztic",
  "skland:6480149",
  "skland:6468206",
  "skimg:6467449_2"
 ]
},
{
 "guide": "community.012",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "外援功能卡携带分歧"
 },
 "set": {
  "text": "外援（自选）选择：同一位作者梦弈笑，11-08 的帖子说物资调配处可以把风笛、琴柳、号角、澄闪加入队伍（号角建议放五费卡）；11-12 的详解改为从功能性上推王、琴柳、风笛都不推荐，号角是纯破隐卡、但杰西卡模组自带破隐所以功能有限，澄闪推荐高阶转奥术或精准。作者也说明维多利亚不借这些角色也能正常玩。"
 },
 "addCites": [
  {
   "post_id": "skland:6467779",
   "quote": "物资调配处可以把风笛，琴柳，号角，澄闪加入队伍"
  },
  {
   "post_id": "skimg:6478319_2",
   "quote": "澄闪携带后推荐高阶转奥术或者精准，确保伤害"
  },
  {
   "post_id": "skimg:6478319_2",
   "quote": "首先申明，维多利亚阵营无需借用这些角色也可以正常体验"
  }
 ],
 "reason": "R1-012e：原稿把同一作者前后两篇帖子的说法写成“一图流作者 vs 部分玩家”的分歧",
 "evidence": [
  "skland:6467779",
  "skimg:6478319_2"
 ]
},
{
 "guide": "community.012",
 "section": "applicable",
 "op": "set",
 "value": "三条思路的前提不同：哈洛德奥术运营适用于前期抽到水灯心和克里斯汀小姐的局；变形者维多利亚在精准里的霍尔海雅被ban时作者建议不用、转哈洛德保底；小贾斯汀精灵奥维思路的核心是叠精准、奥术、维多利亚。",
 "reason": "R1-012f：原稿把三条思路各自的条件写成同时成立的一句",
 "evidence": [
  "skimg:6467779_1",
  "skland:6478319",
  "skland:6480077"
 ]
},
{
 "guide": "community.012",
 "section": "placement",
 "op": "edit",
 "match": {
  "text": "白铁与克里斯汀小姐站场"
 },
 "replace": [
  [
   "text",
   "；水灯心部署在接敌前线清理怪海。",
   "。"
  ]
 ],
 "reason": "R1-012g：原文没有水灯心的站位要求，她是远程狙击，“接敌前线”是编的",
 "evidence": [
  "op.char_4177_brigid",
  "skimg:6467779_1"
 ]
},
{
 "guide": "community.012",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第9-10回合"
 },
 "replace": [
  [
   "do",
   "建议在第9/10回合升到5本并向6本迈进。",
   "小贾斯汀思路的作者（skland:6480077）建议无论牌运如何都在第9/10回合升到5本。"
  ],
  [
   "do",
   "利用白铁协助进阶维式重锤摸出高级重锤；",
   "让白铁携带维式重锤将其进阶（获取更高盟约加成与装备数值）；"
  ]
 ],
 "reason": "R1-012h：第9/10回合升5本出自小贾斯汀变种的作者，主线（梦弈笑）没有给回合数；“向6本迈进”“摸出高级重锤”不见于原文",
 "evidence": [
  "skland:6480077",
  "skimg:6478319_2",
  "op.char_4072_ironmn"
 ]
}
```

---

## guide.013 复奏莱塔尼亚（community.013）

**verdict: severe**

- R1-013a key_operators[3] 黑键：“本家控制与阻挡支柱，提供亡语召唤物阻挡吸收伤害”。黑键是Ⅳ阶远程术师，特质是击倒敌人时叠【莱塔尼亚】【精准】；“一个小节”召唤物来自莱塔尼亚盟约本身（敌人被击倒时召唤）。属于“一个对象的效果安到另一个干员身上”。
- R1-013b key_operators[2] 空弦、placement[1]：“技力辅助”“对准霍尔海雅充电”“充能回技”。空弦特质是给自身和身前一格**叠盟约层数**，不回技力；另外“凤絮可替代空弦”没有原文依据。
- R1-013c key_operators[1] 霍尔海雅、summary：“阵容绝对核心大C与控制枢纽”“霍尔海雅控制”。原文 skland:6477720“输出核心是小羊”，“控制”无出处；她的特质是开技能叠自身层数。
- R1-013d key_operators[4] 纯烬艾雅法拉：“有效抬高阵容的叠层上限”。她的特质是击倒叠【莱塔尼亚】【聚合】；抬上限的是薇薇安娜（+7）和 Mon3tr（+30%）。
- R1-013e equipment[1]：“若已有3奥术则给霍尔海雅转职莱塔尼亚”被写成用奥术法阵。变形同构体对应表 skimg:6467449_2：奥术法阵→奥术，莱塔尼亚小鼓→莱塔尼亚；原文的转职道具是“缪缪那变形同构体”。
- R1-013f placement[2]：“将亡语召唤物布置于前线”——召唤物是自动生成的，玩家不能布置；不是站位，删除（意思已在 core_idea[0]）。
- R1-013g variants[0]：“不走纯精准奥术体系”与标题“复奏神力390精准192奥术”矛盾。
- R1-013h lineups[1].note、timeline[2]：一图流“次选vvan 小猫 溯光星源”里的“小猫”被直接换成 Mon3tr（M3 出自另一位作者 skland:6477720）。“小猫”词典里没有，标未确认；“源源”同样仍是待确认昵称（aliases.json _meta.unresolved）。
- R1-013i 全篇：“凤絮”统一为风絮（阵容卡片已纠错，“前期抓聚合精准”与风絮【聚合】一致）。
- 核对通过：车尔尼获得时给莱塔尼亚小鼓（“给个小鼓直接起飞”）；承曦格雷伊获得时给精准狙击镜（“有格雷伊就拿一个搞到精准装备”）；艾雅法拉Ⅳ阶、纯烬艾雅法拉Ⅴ阶，与“四本找小羊、五星优先奶羊”一致；“瑶”=遥、“卡姐”=卡涅利安、“缪缪”=缪尔赛思与词典一致。

建议条目（12 条，按此顺序粘贴到 overrides.json 的 edits 末尾）：

```json
{
 "guide": "community.013",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "黑键"
 },
 "set": {
  "role": "莱塔尼亚/精准的Ⅳ阶术师（远程，不是阻挡位）：攻击范围内每有一名敌人被击倒，使已激活的【莱塔尼亚】【精准】层数+1（精锐后+2）。原文“找雅雅和黑键，没有就车尔尼和卡姐”。亡语召唤物来自莱塔尼亚盟约本身（敌人被击倒时在附近召唤“一个小节”），不是黑键的能力。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_4046_ebnhlz",
   "field": "trait.base",
   "quote": "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】【精准】层数+1"
  }
 ],
 "reason": "R1-013a：原稿“控制与阻挡支柱，提供亡语召唤物阻挡吸收伤害”把莱塔尼亚盟约效果安到了黑键身上；黑键是远程术师",
 "evidence": [
  "op.char_4046_ebnhlz",
  "skland:6477720",
  "bili:BV11CWU66E33"
 ]
},
{
 "guide": "community.013",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "空弦"
 },
 "set": {
  "role": "三本核心：前期在三本住下，找三只空弦，同时对出黑键、小羊、霍尔海雅；站位对着霍尔海雅（原文“空弦对着霍尔海雅放”）。游戏数据：空弦进入休整期时使自身及身前一格干员已激活的盟约层数+3（精锐后+6），这是叠层，不是回技力。缺三奥术时可给空弦转奥术。"
 },
 "listRemove": {
  "substitutes": [
   "凤絮",
   "风絮"
  ]
 },
 "gameRefs": [
  {
   "entityId": "op.char_332_archet",
   "field": "trait.base",
   "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
  }
 ],
 "reason": "R1-013b：原稿“技力辅助”“对准霍尔海雅充电”与空弦特质不符；“凤絮（风絮）可替代空弦”无原文依据",
 "evidence": [
  "op.char_332_archet",
  "skimg:6477836_0",
  "skland:6477836"
 ]
},
{
 "guide": "community.013",
 "section": "placement",
 "op": "edit",
 "match": {
  "text": "干员站位朝向"
 },
 "set": {
  "text": "空弦对着霍尔海雅放（原文）。游戏数据：空弦给自身及身前一格干员叠盟约层数（进入休整期时+3，精锐后+6），面对霍尔海雅就是给她叠层，并不回复技力。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_332_archet",
   "field": "trait.base",
   "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
  }
 ],
 "reason": "R1-013b：同上，“稳定为霍尔海雅充能回技”不对",
 "evidence": [
  "op.char_332_archet",
  "skland:6477836"
 ]
},
{
 "guide": "community.013",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "霍尔海雅"
 },
 "set": {
  "role": "四本主要目标（原文“四本也可以住很久，主要找霍尔海雅”），属于奥术/精准：开启技能时使自身已激活的盟约层数+4（精锐后+8）；原文“出雅雅直接解锁boss”。输出核心是小羊（艾雅法拉）而不是她；凑齐三奥术后可给她转莱塔尼亚。"
 },
 "addCites": [
  {
   "post_id": "skland:6477720",
   "quote": "之后就一直四本玩泥巴，输出核心是小羊"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_4027_heyak",
   "field": "trait.base",
   "quote": "<战斗中>每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加12层）"
  }
 ],
 "reason": "R1-013c：原稿“阵容绝对核心大C与控制枢纽”——原文写明输出核心是小羊，“控制”无出处",
 "evidence": [
  "op.char_4027_heyak",
  "skland:6477720",
  "skimg:6477836_0"
 ]
},
{
 "guide": "community.013",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "纯烬艾雅法拉"
 },
 "set": {
  "role": "四本对出的五星里优先拿奶羊（纯烬艾雅法拉，Ⅴ阶，聚合/莱塔尼亚/远见）：攻击范围内每有一名敌人被击倒，使已激活的【莱塔尼亚】【聚合】层数+2（精锐后+4）；也是凑三聚合保生存的奶。原文“主要是争叠层上限和三奥术”说的是这一档的整体取向，抬叠层上限的是薇薇安娜（同盟约干员叠层上限+7）和 Mon3tr（周围八格叠层上限+30%）。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_1016_agoat2",
   "field": "trait.base",
   "quote": "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】【聚合】层数+2"
  },
  {
   "entityId": "op.char_4098_vvana",
   "field": "trait.base",
   "quote": "场上其他与自身拥有相同盟约的干员在本回合战斗期的叠层上限+7"
  },
  {
   "entityId": "op.char_4179_monstr",
   "field": "trait.base",
   "quote": "周围八格干员每场战斗的叠层上限+30%"
  }
 ],
 "reason": "R1-013d：原稿说纯烬艾雅法拉“有效抬高阵容的叠层上限”，她的特质是击倒叠层，不加上限",
 "evidence": [
  "op.char_1016_agoat2",
  "op.char_4098_vvana",
  "op.char_4179_monstr",
  "skimg:6477836_0"
 ]
},
{
 "guide": "community.013",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "奥术法阵"
 },
 "set": {
  "text": "转职与备用装备：原文“胡局可看情况升5对6抓缪缪那变形同构体，若没有三奥术就给空弦转奥术，有三奥术就给霍尔海雅转莱塔尼亚”“其余装备留奥术法阵备用即可”。转职靠缪尔赛思获得时给的变形同构体，再配一件对应装备：奥术法阵→奥术，莱塔尼亚小鼓→莱塔尼亚（skimg:6467449_2）。所以给霍尔海雅转莱塔尼亚要配小鼓，不是奥术法阵。"
 },
 "addCites": [
  {
   "post_id": "skimg:6467449_2",
   "quote": "“奥术法阵” →【奥术】盟约"
  },
  {
   "post_id": "skimg:6467449_2",
   "quote": "“莱塔尼亚小鼓” →【莱塔尼亚】盟约"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_249_mlyss",
   "field": "trait.base",
   "quote": "<获得时>获得一个“变形同构体”"
  }
 ],
 "reason": "R1-013e：原稿说用奥术法阵把霍尔海雅转莱塔尼亚，按变形同构体对应表奥术法阵只能转奥术；原文的转职道具是缪缪给的变形同构体",
 "evidence": [
  "op.char_249_mlyss",
  "skimg:6477836_0",
  "skimg:6467449_2"
 ]
},
{
 "guide": "community.013",
 "section": "placement",
 "op": "delete",
 "match": {
  "text": "阵线阻挡布置"
 },
 "reason": "R1-013f：莱塔尼亚的召唤物是敌人被击倒时在附近自动召唤的，玩家不能“布置于前线”；这条不是站位，原文意思已在 core_idea[0]",
 "evidence": [
  "bili:BV11CWU66E33"
 ]
},
{
 "guide": "community.013",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "6叙拉古3莱塔尼亚"
 },
 "set": {
  "difference": "忍冬侍的野排绝境局（标题原话）：复奏神力，390精准、192奥术，6叙拉古3莱塔尼亚。仍然大量叠精准与奥术，区别是大盟约开到6叙拉古；具体阵容与节奏简介没有写。"
 },
 "reason": "R1-013g：原稿“不走纯精准奥术体系”与标题“390精准192奥术”矛盾",
 "evidence": [
  "bili:BV11CWU66E33"
 ]
},
{
 "guide": "community.013",
 "section": "summary",
 "op": "replace",
 "replace": [
  [
   "中期靠霍尔海雅控制与艾雅法拉输出",
   "中期靠霍尔海雅叠层与艾雅法拉（小羊）输出"
  ]
 ],
 "reason": "R1-013c：霍尔海雅的作用是叠层，“控制”无出处",
 "evidence": [
  "op.char_4027_heyak",
  "skland:6477720"
 ]
},
{
 "guide": "community.013",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "中期"
 },
 "replace": [
  [
   "note",
   "次选薇薇安娜、Mon3tr、溯光星源",
   "次选vvan（薇薇安娜）、“小猫”（原文昵称，对应干员未确认）、溯光星源；另一位作者（skland:6477720）写的是先找小鹿、奶羊，没有就找m3（Mon3tr）和“源源”（未确认），再没有就迷迭香"
  ]
 ],
 "reason": "R1-013h：一图流写的是“次选vvan 小猫 溯光星源”，原稿把“小猫”直接换成了 Mon3tr（M3 出自另一位作者），昵称“小猫”在词典里没有依据",
 "evidence": [
  "skimg:6477836_0",
  "skland:6477720",
  "alias.char_4179_monstr"
 ]
},
{
 "guide": "community.013",
 "section": null,
 "op": "replaceAll",
 "replace": [
  [
   "凤絮",
   "风絮"
  ]
 ],
 "reason": "R1-013i：本赛季没有“凤絮”；阵容卡片已按单字纠错解析为风絮（Ⅲ阶，炎/聚合），“前期抓聚合精准”与风絮【聚合】一致；正文同步正式名",
 "evidence": [
  "op.char_4222_taraxa",
  "skland:6477720",
  "skland:6472850"
 ]
},
{
 "guide": "community.013",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第6-10回合"
 },
 "replace": [
  [
   "do",
   "次选薇薇安娜、Mon3tr、溯光星源（无则选迷迭香）",
   "次选vvan（薇薇安娜）、“小猫”（原文昵称，未确认）、溯光星源（另一位作者的次选是m3即Mon3tr、“源源”（未确认），再没有就迷迭香）"
  ]
 ],
 "reason": "R1-013h：同 lineups[1]，“小猫”不能直接换成 Mon3tr",
 "evidence": [
  "skimg:6477836_0",
  "skland:6477720",
  "alias.char_4179_monstr"
 ]
}
```

---

## 需要 lead 处理、覆盖层做不到的事

1. 视频选片：guide.004 的 BV1o8WR6CErt、BV1R3WM6gEwE 属于其他流派（不屈灵巧大丑、乌萨斯卡西米尔森蚺），BV1AJWo6FEDn 相关性未知；guide.012 的 BV1bGW46pEdA 属于 guide.004 的流派。overrides 不能改 videos，需要调 pick_videos 或加黑名单。
2. community.009 原型本身混了“渡桥空弦叠层阵容”和“渡桥策略（专享情报）”，名字与 strategies 字段需要在 community.json 里拆分或改名。
3. 昵称：单写“银灰”默认解析为自选候选银灰（diy），但本赛季可抽的只有凛御银灰；建议在出现特质描述（+75% 叠层上限、灵巧）时不要回退到 diy。全库目前只有 guide.005 受影响。
4. 待确认的昵称/叫法（本次都按“未确认”处理，没有映射）：小猫（013）、源源（013，已在 unresolved）、魔丸 / 转职机甲 / 电话 / 流形 / 镰刀 / 复活甲（004）、金博士头 / 工牌（005）、专职蛋（012）。目前没有装备昵称词典。
5. guide.012 的 timeline[1]、timeline[2] 的回合数也出自小贾斯汀变种作者，是否整体标注来源由 lead 决定。

## 全部建议条目（55 条，可直接并入 overrides.json 的 edits）

```json
[
 {
  "guide": "community.004",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "水灯月",
    "水灯心"
   ],
   [
    "缪尔赛斯",
    "缪尔赛思"
   ],
   [
    "奥数法阵",
    "奥术法阵"
   ]
  ],
  "reason": "R1-004a：原文误写统一为正式名。本赛季没有“水灯月”，“抓水灯月凑灵巧”与水灯心【维多利亚/灵巧】一致（阵容卡片已按单字纠错解析为水灯心）；“缪尔赛斯”即缪尔赛思；“奥数法阵”即装备奥术法阵（equipment.json trap_1048_acarm048）",
  "evidence": [
   "op.char_4177_brigid",
   "op.char_249_mlyss",
   "skland:6479147"
  ]
 },
 {
  "guide": "community.004",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "武器与防具"
  },
  "replace": [
   [
    "text",
    "；高阶免控装（如6阶免控装）可防止被控制翻车。",
    "。"
   ]
  ],
  "dropCites": [
   "甚至只有一件免控是6阶装"
  ],
  "reason": "R1-004b：skland:6480911“甚至只有一件免控是6阶装。幸好不是终极模拟，不然可能翻车了”是说装备一般（只有一件6阶），不是推荐带高阶免控装",
  "evidence": [
   "skland:6480911"
  ]
 },
 {
  "guide": "community.004",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "终极难度适用性分歧"
  },
  "set": {
   "text": "终极难度适用性：xiaoguzi 称这是他个人野排终极模拟胜率最高的玩法（skland:6475924）；通灵九尾猫这局不是终极模拟，大丑20秒秒杀BOSS、一个人扛下80%，但装备里只有一件免控是6阶装，作者认为如果是终极模拟可能会翻车（skland:6480911）。"
  },
  "addCites": [
   {
    "post_id": "skland:6480911",
    "quote": "维多利亚大丑真就力大砖飞，20秒秒杀BOSS，一个人扛下了80％"
   }
  ],
  "reason": "R1-004c：原稿“在普通模拟中险胜”与原文相反——原文是20秒秒杀BOSS、一人承担80%",
  "evidence": [
   "skland:6480911",
   "skland:6475924"
  ]
 },
 {
  "guide": "community.004",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期"
  },
  "replace": [
   [
    "note",
    "利用渡桥召唤的小车置于暴躁铁皮前吸收伤害",
    "渡桥的车放在暴躁铁皮前面（原文：战力很高）"
   ]
  ],
  "reason": "R1-004d：原文只说“渡桥的车放大丑前面，战力很高”，“吸收伤害”是添加的",
  "evidence": [
   "skland:6479147"
  ]
 },
 {
  "guide": "community.004",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "站位细节"
  },
  "replace": [
   [
    "text",
    "，利用小车在前排抗伤并打出极高战力",
    "（原文：战力很高）"
   ]
  ],
  "reason": "R1-004d：同上，“在前排抗伤”不见于原文",
  "evidence": [
   "skland:6479147"
  ]
 },
 {
  "guide": "community.004",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "防具选择分歧"
  },
  "set": {
   "text": "镰刀与复活甲：同一位作者（幽民）说镰刀可以拿，没有镰刀就用复活甲，但他觉得伤害够高就用不到。“镰刀”“复活甲”具体对应哪件装备，原文没有说明。"
  },
  "reason": "R1-004e：这是同一位作者的一句话，不是“有作者认为”的分歧；镰刀也未必是防具",
  "evidence": [
   "skland:6479147"
  ]
 },
 {
  "guide": "community.004",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "缪尔赛"
  },
  "set": {
   "role": "后期目标：原文“可以在找到寻呼模块后直接升6本再装给大丑找缪尔赛斯”。游戏数据：缪尔赛思（Ⅵ阶）与暴躁铁皮同属协防干员，寻呼模块会刷出拥有携带者第一盟约的干员供免费选取；缪尔赛思获得时给一个“变形同构体”（携带者获得额外盟约，由另一件携带装备而定；一图流 skimg:6467449_2：维式重锤系列→维多利亚，灵巧涡轮手套→灵巧）。原文的“魔丸”“转职机甲”具体指什么，原文没有说明，本站未确认。"
  },
  "addCites": [
   {
    "post_id": "skimg:6467449_2",
    "quote": "“维式重锤”系列装备→【维多利亚】盟约"
   },
   {
    "post_id": "skimg:6467449_2",
    "quote": "“灵巧涡轮手套” →【灵巧】盟约"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_249_mlyss",
    "field": "trait.base",
    "quote": "<获得时>获得一个“变形同构体”"
   }
  ],
  "reason": "R1-004f：原稿只写“寻找的关键干员”，没交代为什么找她；按游戏数据补上寻呼模块与变形同构体的关系，未知的昵称标未知",
  "evidence": [
   "op.char_249_mlyss",
   "op.char_618_acrbot",
   "skland:6479147",
   "skimg:6467449_2"
  ]
 },
 {
  "guide": "community.005",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "银灰",
    "凛御银灰"
   ]
  ],
  "reason": "R1-005a：原文“BOSS战可以拿银灰对着云迹。是可以+75%叠层上限的”与凛御银灰特质逐字吻合（身前一格【谢拉格】【灵巧】干员叠层上限+75%），他也属于灵巧/投资人；单写“银灰”被解析成了自选候选银灰（diy，只有谢拉格、没有特质），阵容卡片指错了人",
  "evidence": [
   "op.char_1045_svash2",
   "diy.char_172_svrash",
   "skland:6472273"
  ]
 },
 {
  "guide": "community.005",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "渡桥"
  },
  "set": {
   "role": "二本核心经济牌（远见），原文“空弦渡桥越早出越好。很早就开始打钱会滚雪球”。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_4147_mitm",
    "field": "trait.base",
    "quote": "<休整期结束时>使自身及身前一格干员已激活的盟约层数+2"
   }
  ],
  "reason": "R1-005b：原稿“后期特质可用于刷新牌池外干员进行克隆”——克隆视频里的“渡桥特质/渡桥盟约”是渡桥发起的策略「专享情报」（特殊刷新，优先出现已部署在场上的干员），不是干员渡桥的特质（休整期结束时叠层）",
  "evidence": [
   "op.char_4147_mitm",
   "strat.band_high",
   "bili:BV1mmWX6sE5b"
  ]
 },
 {
  "guide": "community.005",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "无限克隆"
  },
  "set": {
   "difference": "电表倒转成型、赚够钱后，把想克隆的干员一直抓到牌池里刷不出来；准备几个“金博士头”，看见骰子就拿，用来刷出渡桥和夕的策略（原文写作“渡桥盟约”“夕盟约”）。游戏数据：名字带骰子的装备只有投机骰子（装备时销毁，从3个指令中选1个替换当前指令）；渡桥的策略「专享情报」进行一次特殊刷新，刷出的干员优先为已部署在场上的干员；夕的策略「幻画为真」选择一名我方干员，获得他的复制体（包括精锐状态和携带的装备）。作者做法：只把要克隆的干员放到场上，用渡桥的刷新（原文“渡桥的特质刷出来的干员是不在牌池之内的”），刷出来后不要三碰一，用金博士头晋升，再用夕对精锐克隆干员使用。“金博士头”对应哪件装备，原文没有说明。"
  },
  "gameRefs": [
   {
    "entityId": "strat.band_high",
    "field": "effect",
    "quote": "此次刷新出现的干员优先为已部署在场上的干员"
   },
   {
    "entityId": "strat.band_copy",
    "field": "effect",
    "quote": "选择一名我方干员，获得他的复制体，包括精锐状态和携带的装备"
   }
  ],
  "reason": "R1-005b：原稿把“渡桥盟约/夕盟约/渡桥特质”当成干员与盟约；按游戏数据这是两人发起的策略（指令）",
  "evidence": [
   "strat.band_high",
   "strat.band_copy",
   "bili:BV1mmWX6sE5b"
  ]
 },
 {
  "guide": "community.005",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "金博士头与骰子"
  },
  "set": {
   "text": "金博士头与骰子（克隆变种用）：原文“准备几个金博士头，看见骰子就拿，要拿来刷渡桥和夕盟约”。这里的“渡桥”“夕”指两人发起的策略「专享情报」「幻画为真」；游戏里名字带骰子的装备只有投机骰子（从3个指令中选1个替换当前指令）。“金博士头”用来晋升干员，具体是哪件装备原文没有说明。"
  },
  "reason": "R1-005b：同上，不是“盟约”",
  "evidence": [
   "strat.band_high",
   "strat.band_copy",
   "bili:BV1mmWX6sE5b"
  ]
 },
 {
  "guide": "community.005",
  "section": "core_idea",
  "op": "edit",
  "match": {
   "text": "道中过渡核心"
  },
  "replace": [
   [
    "text",
    "青枳与水灯心负责叠加奇迹与灵巧盟约",
    "青枳叠奇迹与灵巧、水灯心兜底"
   ]
  ],
  "reason": "R1-005c：水灯心的特质是伤害变为弱点伤害，不叠层；原文是“青枳叠奇迹与灵巧”“水灯心兜底很强”",
  "evidence": [
   "op.char_4177_brigid",
   "skland:6473395",
   "skland:6472273"
  ]
 },
 {
  "guide": "community.005",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "可露希尔"
  },
  "replace": [
   [
    "role",
    "四本投资人核心",
    "投资人核心（Ⅴ阶；作者升4本后开始找投资人）"
   ]
  ],
  "reason": "R1-005d：可露希尔是Ⅴ阶，不是“四本”卡；原文只说“8到9回合可以升4本找投资人……开投资人与可露希尔后”",
  "evidence": [
   "op.char_4228_closur",
   "skland:6473395"
  ]
 },
 {
  "guide": "community.005",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "银灰"
  },
  "replace": [
   [
    "role",
    "四本抓取配合Mon3tr",
    "Ⅴ阶，与Mon3tr配合"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_1045_svash2",
    "field": "trait.base",
    "quote": "<战斗中>身前一格【谢拉格】【灵巧】干员每场战斗的叠层上限+75%"
   }
  ],
  "reason": "R1-005d：凛御银灰与 Mon3tr 都是Ⅴ阶，“四本抓取”不对；原文“有银老板和M3继续配合叠奇迹与灵巧”",
  "evidence": [
   "op.char_1045_svash2",
   "op.char_4179_monstr",
   "skland:6473395"
  ]
 },
 {
  "guide": "community.005",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "快速升四本"
  },
  "replace": [
   [
    "difference",
    "加快成型节奏以应对隐秘BOSS等高压战局。",
    "作者自述运气差，这局到隐秘BOSS前最后一回合才启动（原文“经典隐秘BOSS最后一会回启动”）。"
   ]
  ],
  "addCites": [
   {
    "post_id": "skland:6473395",
    "quote": "但是我这边也比较非，经典隐秘BOSS最后一会回启动"
   }
  ],
  "reason": "R1-005e：“以应对隐秘BOSS等高压战局”是误读，原文是说自己运气差、到隐秘BOSS才启动",
  "evidence": [
   "skland:6473395"
  ]
 },
 {
  "guide": "community.005",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "工牌"
  },
  "set": {
   "text": "工牌：原文只说“工牌每回合+1也不错的”，没说加的是什么。游戏里“卫戍推荐信”的效果是休整期结束时使携带者所属的已激活盟约层数+1，可能就是它，未确认。"
  },
  "reason": "R1-005f：原稿“每回合提供+1收益，前期拿到可稳定累积资源”把+1写成了经济收益，原文没有这个意思",
  "evidence": [
   "skland:6472273"
  ]
 },
 {
  "guide": "community.006",
  "section": "applicable",
  "op": "set",
  "value": "歌蒂策略即歌蕾蒂娅发起的策略「猎人战法」：调度中心4级解锁，点击使用（消耗1）获得1名【阿戈尔】干员（等阶不高于当前调度中心）。前提是本局没有ban阿戈尔。",
  "reason": "R1-006a：补清“歌蒂策略”是哪个策略及其效果（游戏数据），说明速本与获取高阶阿戈尔的关系",
  "evidence": [
   "strat.band_egir",
   "alias.char_474_glady",
   "bili:BV1BeWm6ZEX9"
  ]
 },
 {
  "guide": "community.006",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "stage",
    "成型（第8回合）",
    "成型（克莱门莎到手后）"
   ],
   [
    "note",
    "第8回合抓取并部署克莱门莎",
    "拿到并部署克莱门莎（作者有一局第8回合就拿到了，标题“什么叫我8回合手上多了克莱门莎？！”表达的是意外，不是固定节奏）"
   ]
  ],
  "reason": "R1-006b：标题的“8回合手上多了克莱门莎”是惊喜，原文没有说每局第8回合都能拿到",
  "evidence": [
   "bili:BV1BeWm6ZEX9"
  ]
 },
 {
  "guide": "community.006",
  "section": "summary",
  "op": "replace",
  "replace": [
   [
    "后期依靠第8回合到手的克莱门莎一轮技能爆发消灭BOSS取胜",
    "后期依靠克莱门莎一轮技能爆发打飞BOSS（作者有一局第8回合就拿到了她）"
   ]
  ],
  "reason": "R1-006b：同上",
  "evidence": [
   "bili:BV1BeWm6ZEX9"
  ]
 },
 {
  "guide": "community.006",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "克莱门莎"
  },
  "replace": [
   [
    "role",
    "第8回合到手发力",
    "到手后发力（作者有一局第8回合就到手）"
   ]
  ],
  "reason": "R1-006b：同上",
  "evidence": [
   "bili:BV1BeWm6ZEX9"
  ]
 },
 {
  "guide": "community.007",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期"
  },
  "set": {
   "operators": [],
   "note": "原文没有点名前期用哪些干员。速3速4：3升4是有钱且底下没啥需要买的就能上；5–6回合要么卖血上本，要么抓坚守凑满三个保住战力，不要两头都不做。"
  },
  "reason": "R1-007a：原稿把塞雷娅（Ⅴ阶）列进1–3本阵容；原文 5t6t 只说“也没抓3坚守保住战力”，没点名干员，塞雷娅、罗比菈塔是12T才出现的。这也是自动检查“坚守 声称3/实数2”的来源",
  "evidence": [
   "op.char_202_demkni",
   "bili:BV1teWU6mEdb",
   "bili:BV1C1WU6uE4e"
  ]
 },
 {
  "guide": "community.007",
  "section": "key_operators",
  "op": "delete",
  "match": {
   "name": "逻各斯"
  },
  "reason": "R1-007b：“逻各斯是卫戍协议 规程 的第一终端”是作者的题外话；逻各斯属奥术/远见，不在作者的理想BOSS阵容（余+仇白+ff0+风絮+坚守*2+火陈*2）里，“全模式公认”也是夸大",
  "evidence": [
   "op.char_4133_logos",
   "bili:BV1vRWG64E8c"
  ]
 },
 {
  "guide": "community.007",
  "section": "applicable",
  "op": "set",
  "value": "作者的实战示范分别是 ban 精灵奥、ban 灵巧 的对局（ban 灵巧时主线的2灵巧开不了，原文没说用什么补）；组排时复奏、森蚺、杰西卡这几个热门分队一般不会盯着炎玩，可以避开卡牌重叠。",
  "reason": "R1-007c：原稿“适用于ban精灵奥或ban灵巧对局”把示范局的ban位当成适用条件，并与主线“2灵巧”冲突",
  "evidence": [
   "bili:BV1vRWG64E8c",
   "bili:BV1teWU6mEdb",
   "bili:BV1C1WU6uE4e"
  ]
 },
 {
  "guide": "community.007",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "ban灵巧"
  },
  "set": {
   "difference": "作者这局 ban 了灵巧，主线的“2灵巧”开不了。原文只讲了节奏：速3速4，3升4是有钱且底下没啥需要买的就能上；在4本5本可以呆很久，完全不需要上6本，经济压力很小，道中兜底能力特别强。灵巧被ban时用什么补，原文没有说明。"
  },
  "reason": "R1-007c：原稿把主线通用节奏写成这个变种的“差异”，没说出 ban 灵巧带来的真正区别",
  "evidence": [
   "bili:BV1C1WU6uE4e"
  ]
 },
 {
  "guide": "community.007",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "隐秘通关与排位协作"
  },
  "set": {
   "text": "组排与隐秘：作者在 ban 灵巧局吐槽组排队友“第一次玩炎也没挂火陈 投资人也没开”（主线里投资人是顺手拿、不刻意叠）。作者两局都提到弱势队友阵亡后才过了隐秘（“善意放血把两个野排的区队友放血放死了，不然隐秘还是过不了”“还好叙拉古队友死了 不然真过不了隐秘了”），其中机制原文没有解释，本站未核实，不作为推荐操作。"
  },
  "addCites": [
   {
    "post_id": "bili:BV1teWU6mEdb",
    "quote": "还好叙拉古队友死了 不然真过不了隐秘了"
   }
  ],
  "reason": "R1-007d：原稿“组排玩炎必须挂火陈并激活投资人”与本篇“走地不需要叠投资人”矛盾；“通过机制让队友放血阵亡”是把吐槽写成了未经核实的机制",
  "evidence": [
   "bili:BV1C1WU6uE4e",
   "bili:BV1teWU6mEdb",
   "bili:BV1vRWG64E8c"
  ]
 },
 {
  "guide": "community.007",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "罗比多",
    "罗比菈塔"
   ]
  ],
  "reason": "R1-007e：原文“罗比多”即罗比菈塔（管线 MANUAL 映射已把卡片解析为罗比菈塔；“塞雷娅对罗比多叠点坚守”与罗比菈塔【坚守】及“休整期结束时”特质一致），正文同步正式名",
  "evidence": [
   "op.char_484_robrta",
   "bili:BV1teWU6mEdb"
  ]
 },
 {
  "guide": "community.009",
  "section": "applicable",
  "op": "set",
  "value": "本篇混合了两类内容：主线是泰拉生鲜研究所的渡桥+空弦叠层阵容，其一图流推荐的策略是阿米娅、小贾斯汀、“变形者集群”、华法琳、昆图斯、大嘴莫布、雅拉、风丸，不含渡桥的策略；“渡桥策略”指渡桥发起的策略「专享情报」，见变种与注意事项（星河依尘称其联机可用）。",
  "reason": "R1-009a：原稿“开局选择渡桥策略（或一图流推荐的…）”把渡桥的策略说成主线阵容的首选；主线来源 skimg:6470056_0 的推荐策略里没有渡桥",
  "evidence": [
   "skimg:6470056_0",
   "strat.band_high",
   "bili:BV1PMWD6VEdC"
  ]
 },
 {
  "guide": "community.009",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "关于渡桥策略强度的分歧"
  },
  "replace": [
   [
    "text",
    "关于渡桥策略强度的分歧：",
    "关于渡桥策略（渡桥发起的策略「专享情报」，不是渡桥+空弦叠层阵容）强度的分歧："
   ]
  ],
  "reason": "R1-009a：两位视频作者讨论的是策略「专享情报」，和本篇主线阵容不是一回事",
  "evidence": [
   "strat.band_high",
   "bili:BV1xHWL62EkM",
   "bili:BV1PMWD6VEdC"
  ]
 },
 {
  "guide": "community.009",
  "section": "variants",
  "op": "delete",
  "match": {
   "name": "三本渡桥玩法"
  },
  "reason": "R1-009b：原文只有“孩子们等我研发三本渡桥玩法[doge]”，玩法还没发布；“在三本停留搜空弦升金、保下限”是编出来的",
  "evidence": [
   "bili:BV1xHWL62EkM"
  ]
 },
 {
  "guide": "community.009",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "一本囤卡流"
  },
  "set": {
   "difference": "开局选渡桥的策略「专享情报」（点击使用，消耗3：进行一次特殊刷新，刷出的干员优先为已部署在场上的干员，每场模拟限1次）。作者原话：“九回合，七个六阶”“无视bp无倒转，不吸血，好上手，不费手。联机可用，甚至能兜前期，能搜信标。”具体怎么囤卡、何时升本，视频简介没有写。"
  },
  "gameRefs": [
   {
    "entityId": "strat.band_high",
    "field": "effect",
    "quote": "此次刷新出现的干员优先为已部署在场上的干员"
   }
  ],
  "reason": "R1-009c：原稿“碰三连跳本”不见于原文；补上策略本身的效果",
  "evidence": [
   "strat.band_high",
   "bili:BV1PMWD6VEdC"
  ]
 },
 {
  "guide": "community.009",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "黍"
  },
  "listRemove": {
   "substitutes": [
    "伺夜"
   ]
  },
  "reason": "R1-009d：原文“中期可以找伺夜和任意重装来过渡”，伺夜（Ⅲ阶远程先锋）是中期过渡，不是黍（Ⅴ阶抗伤前排）的替代",
  "evidence": [
   "op.char_427_vigil",
   "op.char_2025_shu",
   "skimg:6470056_1"
  ]
 },
 {
  "guide": "community.009",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "渡桥"
  },
  "replace": [
   [
    "role",
    "休整期结束时使自身及身前一格干员已激活的盟约层数+4",
    "休整期结束时使自身及身前一格干员已激活的盟约层数+2（精锐后+4，一图流写的是精锐数值）"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_4147_mitm",
    "field": "trait.base",
    "quote": "<休整期结束时>使自身及身前一格干员已激活的盟约层数+2"
   },
   {
    "entityId": "op.char_4147_mitm",
    "field": "trait.elite",
    "quote": "<休整期结束时>使自身及身前一格干员已激活的盟约层数+4"
   }
  ],
  "reason": "R1-009e：+4 是精锐后的数值，未精锐为+2",
  "evidence": [
   "op.char_4147_mitm",
   "skimg:6470056_1"
  ]
 },
 {
  "guide": "community.009",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "空弦"
  },
  "replace": [
   [
    "role",
    "进入休整期时使自身及身前一格干员已激活的盟约层数+6",
    "进入休整期时使自身及身前一格干员已激活的盟约层数+3（精锐后+6，一图流写的是精锐数值）"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_332_archet",
    "field": "trait.base",
    "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
   },
   {
    "entityId": "op.char_332_archet",
    "field": "trait.elite",
    "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+6"
   }
  ],
  "reason": "R1-009e：+6 是精锐后的数值，未精锐为+3",
  "evidence": [
   "op.char_332_archet",
   "skimg:6470056_1"
  ]
 },
 {
  "guide": "community.010",
  "section": "applicable",
  "op": "set",
  "value": "策略「意志鼓舞」（发起人百炼嘉维尔，原文称“百炼嘉维尔分队”）：拖拽使用，选择一名我方干员，下次战斗开始时立即击倒并复活，并获得额外2次复活次数。作者称可随便打致命难度。",
  "reason": "R1-010a：“百炼嘉维尔分队”是策略，补上策略名与效果（游戏数据）",
  "evidence": [
   "strat.band_survive",
   "skland:6479845"
  ]
 },
 {
  "guide": "community.012",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "哈洛德奥术运营流"
  },
  "set": {
   "difference": "梦弈笑的哈洛德奥术运营思路，适用于前期抽到水灯心和克里斯汀的局。原文称“哈洛德盟约可以抽一些维多利亚盟约的牌，因此推荐保底使用”，对应哈洛德发起的策略「人才盲盒」（从第4回合开始每2回合获得1名维多利亚干员）。奥术由克里斯汀小姐（维多利亚/奥术）叠，有机会再抓溯光星源帮助叠奥术；阿米娅放在杰西卡身后协助叠层（阿米娅属于奇迹，不属于奥术）；水灯心带加速/灼燃维式重锤清怪海（水灯心也不属于奥术）。奥术叠起来后，中期可用澄闪输出，后期换成塔露拉，灼燃维式重锤提供攻击力和爆条帮她清图。"
  },
  "addCites": [
   {
    "post_id": "skimg:6467779_1",
    "quote": "有机会可以抓取溯光星源帮助叠加奥术"
   },
   {
    "post_id": "skimg:6467779_1",
    "quote": "中期可以选择阿米娅，放在杰西卡身后协助叠层"
   }
  ],
  "gameRefs": [
   {
    "entityId": "strat.band_harold",
    "field": "effect",
    "quote": "从第4回合开始每2回合获得1名【维多利亚】干员"
   }
  ],
  "reason": "R1-012a：原稿“前期靠水灯心与克里斯汀小姐激活奥术”“中后期抓溯光星源与阿米娅叠奥术”——按 operators.json 水灯心是维多利亚/独行/灵巧、阿米娅只属于奇迹，都不属于奥术；原文阿米娅是放在杰西卡身后协助叠层",
  "evidence": [
   "op.char_4177_brigid",
   "op.char_1037_amiya3",
   "op.char_4198_christ",
   "strat.band_harold",
   "skimg:6467779_1",
   "skland:6467779"
  ]
 },
 {
  "guide": "community.012",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "note",
    "白铁协助进阶出终极重锤",
    "白铁携带维式重锤将其进阶为精锐版本"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_4072_ironmn",
    "field": "trait.base",
    "quote": "<进入休整期时>使自身携带的装备变为精锐版本"
   },
   {
    "entityId": "op.char_4162_cathy",
    "field": "trait.elite",
    "quote": "获得一件特殊维式重锤，小概率获得终极维式重锤"
   }
  ],
  "reason": "R1-012b：白铁的特质只是把自身携带的装备变为精锐版本，“进阶出终极重锤”不对；终极维式重锤是另一件Ⅵ阶装备（精锐凯瑟琳获得时小概率给）",
  "evidence": [
   "op.char_4072_ironmn",
   "op.char_4162_cathy",
   "skimg:6478319_2"
  ]
 },
 {
  "guide": "community.012",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "塞雷娅/青枳对位"
  },
  "set": {
   "text": "青枳/塞雷娅对着杰西卡叠（原文）。游戏数据：涤火杰西卡的特质是休整期结束时场上每有一名携带装备的干员，使已激活的【维多利亚】【坚守】层数+2；塞雷娅的特质是“身前一格干员若为‘休整期结束时’特质，本干员的特质与其相同”，所以塞雷娅面对杰西卡就复制了这条叠层特质；青枳是进入休整期时给自身及身后一格干员叠层，要让杰西卡在自己身后（另一位作者的说法是“青枳是屁股对着人”）。"
  },
  "addCites": [
   {
    "post_id": "skland:6472273",
    "quote": "别忘了青枳是屁股对着人"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_1034_jesca2",
    "field": "trait.base",
    "quote": "场上每有一名携带装备的干员，使已激活的【维多利亚】【坚守】层数+2"
   },
   {
    "entityId": "op.char_202_demkni",
    "field": "trait.base",
    "quote": "身前一格干员若为“休整期结束时”特质，本干员的特质与其相同"
   },
   {
    "entityId": "op.char_488_buildr",
    "field": "trait.base",
    "quote": "使自身及身后一格干员已激活的盟约层数+3"
   }
  ],
  "reason": "R1-012c：原稿说对位是“使杰西卡享受到坚守加成”“双向叠加”，与三人特质不符",
  "evidence": [
   "op.char_1034_jesca2",
   "op.char_202_demkni",
   "op.char_488_buildr",
   "skimg:6476106_2"
  ]
 },
 {
  "guide": "community.012",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "塞雷娅"
  },
  "set": {
   "role": "坚守干员（Ⅴ阶，坚守/协防干员）：面对涤火杰西卡时复制她“休整期结束时”的叠层特质，一起叠坚守与维多利亚；原文“中期杰西卡和塞雷娅都可以吃到前期叠加坚守的加成，也可以快速叠坚守和核心盟约”。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_202_demkni",
    "field": "trait.base",
    "quote": "身前一格干员若为“休整期结束时”特质，本干员的特质与其相同"
   }
  ],
  "reason": "R1-012c：同上，“继承坚守加成”“双向叠加”不是塞雷娅的机制",
  "evidence": [
   "op.char_202_demkni",
   "op.char_1034_jesca2",
   "skimg:6478319_1"
  ]
 },
 {
  "guide": "community.012",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "转职道具"
  },
  "set": {
   "text": "转职（变形同构体）：变形者策略（“变形者集群”发起的策略「变形同构」）每5回合给1件变形同构体，与特定装备一同装备时装备者视为特定盟约成员（维式重锤系列→维多利亚）。原文推荐转维多利亚的有云迹（第一批）、霍尔海雅（四本）、空弦、异格星源、逻各斯，以及配灼燃维式重锤和奥术的高阶塔露拉。社区帖里的“专职蛋”是不是变形同构体，原文没有说明。"
  },
  "addCites": [
   {
    "post_id": "skland:6468206",
    "quote": "推荐转职维多的卡有空弦，异格星源，罗哥等"
   },
   {
    "post_id": "skimg:6467449_2",
    "quote": "“维式重锤”系列装备→【维多利亚】盟约"
   }
  ],
  "gameRefs": [
   {
    "entityId": "strat.band_damaztic",
    "field": "effect",
    "quote": "每5回合获得1件特殊装备<变形同构体>"
   }
  ],
  "reason": "R1-012d：原稿把吐槽帖里的“专职蛋”直接认定为变形者的核心道具；按游戏数据写清变形同构体，未知的叫法标未知",
  "evidence": [
   "strat.band_damaztic",
   "skland:6480149",
   "skland:6468206",
   "skimg:6467449_2"
  ]
 },
 {
  "guide": "community.012",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "外援功能卡携带分歧"
  },
  "set": {
   "text": "外援（自选）选择：同一位作者梦弈笑，11-08 的帖子说物资调配处可以把风笛、琴柳、号角、澄闪加入队伍（号角建议放五费卡）；11-12 的详解改为从功能性上推王、琴柳、风笛都不推荐，号角是纯破隐卡、但杰西卡模组自带破隐所以功能有限，澄闪推荐高阶转奥术或精准。作者也说明维多利亚不借这些角色也能正常玩。"
  },
  "addCites": [
   {
    "post_id": "skland:6467779",
    "quote": "物资调配处可以把风笛，琴柳，号角，澄闪加入队伍"
   },
   {
    "post_id": "skimg:6478319_2",
    "quote": "澄闪携带后推荐高阶转奥术或者精准，确保伤害"
   },
   {
    "post_id": "skimg:6478319_2",
    "quote": "首先申明，维多利亚阵营无需借用这些角色也可以正常体验"
   }
  ],
  "reason": "R1-012e：原稿把同一作者前后两篇帖子的说法写成“一图流作者 vs 部分玩家”的分歧",
  "evidence": [
   "skland:6467779",
   "skimg:6478319_2"
  ]
 },
 {
  "guide": "community.012",
  "section": "applicable",
  "op": "set",
  "value": "三条思路的前提不同：哈洛德奥术运营适用于前期抽到水灯心和克里斯汀小姐的局；变形者维多利亚在精准里的霍尔海雅被ban时作者建议不用、转哈洛德保底；小贾斯汀精灵奥维思路的核心是叠精准、奥术、维多利亚。",
  "reason": "R1-012f：原稿把三条思路各自的条件写成同时成立的一句",
  "evidence": [
   "skimg:6467779_1",
   "skland:6478319",
   "skland:6480077"
  ]
 },
 {
  "guide": "community.012",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "白铁与克里斯汀小姐站场"
  },
  "replace": [
   [
    "text",
    "；水灯心部署在接敌前线清理怪海。",
    "。"
   ]
  ],
  "reason": "R1-012g：原文没有水灯心的站位要求，她是远程狙击，“接敌前线”是编的",
  "evidence": [
   "op.char_4177_brigid",
   "skimg:6467779_1"
  ]
 },
 {
  "guide": "community.012",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第9-10回合"
  },
  "replace": [
   [
    "do",
    "建议在第9/10回合升到5本并向6本迈进。",
    "小贾斯汀思路的作者（skland:6480077）建议无论牌运如何都在第9/10回合升到5本。"
   ],
   [
    "do",
    "利用白铁协助进阶维式重锤摸出高级重锤；",
    "让白铁携带维式重锤将其进阶（获取更高盟约加成与装备数值）；"
   ]
  ],
  "reason": "R1-012h：第9/10回合升5本出自小贾斯汀变种的作者，主线（梦弈笑）没有给回合数；“向6本迈进”“摸出高级重锤”不见于原文",
  "evidence": [
   "skland:6480077",
   "skimg:6478319_2",
   "op.char_4072_ironmn"
  ]
 },
 {
  "guide": "community.013",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "黑键"
  },
  "set": {
   "role": "莱塔尼亚/精准的Ⅳ阶术师（远程，不是阻挡位）：攻击范围内每有一名敌人被击倒，使已激活的【莱塔尼亚】【精准】层数+1（精锐后+2）。原文“找雅雅和黑键，没有就车尔尼和卡姐”。亡语召唤物来自莱塔尼亚盟约本身（敌人被击倒时在附近召唤“一个小节”），不是黑键的能力。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_4046_ebnhlz",
    "field": "trait.base",
    "quote": "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】【精准】层数+1"
   }
  ],
  "reason": "R1-013a：原稿“控制与阻挡支柱，提供亡语召唤物阻挡吸收伤害”把莱塔尼亚盟约效果安到了黑键身上；黑键是远程术师",
  "evidence": [
   "op.char_4046_ebnhlz",
   "skland:6477720",
   "bili:BV11CWU66E33"
  ]
 },
 {
  "guide": "community.013",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "空弦"
  },
  "set": {
   "role": "三本核心：前期在三本住下，找三只空弦，同时对出黑键、小羊、霍尔海雅；站位对着霍尔海雅（原文“空弦对着霍尔海雅放”）。游戏数据：空弦进入休整期时使自身及身前一格干员已激活的盟约层数+3（精锐后+6），这是叠层，不是回技力。缺三奥术时可给空弦转奥术。"
  },
  "listRemove": {
   "substitutes": [
    "凤絮",
    "风絮"
   ]
  },
  "gameRefs": [
   {
    "entityId": "op.char_332_archet",
    "field": "trait.base",
    "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
   }
  ],
  "reason": "R1-013b：原稿“技力辅助”“对准霍尔海雅充电”与空弦特质不符；“凤絮（风絮）可替代空弦”无原文依据",
  "evidence": [
   "op.char_332_archet",
   "skimg:6477836_0",
   "skland:6477836"
  ]
 },
 {
  "guide": "community.013",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "干员站位朝向"
  },
  "set": {
   "text": "空弦对着霍尔海雅放（原文）。游戏数据：空弦给自身及身前一格干员叠盟约层数（进入休整期时+3，精锐后+6），面对霍尔海雅就是给她叠层，并不回复技力。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_332_archet",
    "field": "trait.base",
    "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
   }
  ],
  "reason": "R1-013b：同上，“稳定为霍尔海雅充能回技”不对",
  "evidence": [
   "op.char_332_archet",
   "skland:6477836"
  ]
 },
 {
  "guide": "community.013",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "霍尔海雅"
  },
  "set": {
   "role": "四本主要目标（原文“四本也可以住很久，主要找霍尔海雅”），属于奥术/精准：开启技能时使自身已激活的盟约层数+4（精锐后+8）；原文“出雅雅直接解锁boss”。输出核心是小羊（艾雅法拉）而不是她；凑齐三奥术后可给她转莱塔尼亚。"
  },
  "addCites": [
   {
    "post_id": "skland:6477720",
    "quote": "之后就一直四本玩泥巴，输出核心是小羊"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_4027_heyak",
    "field": "trait.base",
    "quote": "<战斗中>每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加12层）"
   }
  ],
  "reason": "R1-013c：原稿“阵容绝对核心大C与控制枢纽”——原文写明输出核心是小羊，“控制”无出处",
  "evidence": [
   "op.char_4027_heyak",
   "skland:6477720",
   "skimg:6477836_0"
  ]
 },
 {
  "guide": "community.013",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "纯烬艾雅法拉"
  },
  "set": {
   "role": "四本对出的五星里优先拿奶羊（纯烬艾雅法拉，Ⅴ阶，聚合/莱塔尼亚/远见）：攻击范围内每有一名敌人被击倒，使已激活的【莱塔尼亚】【聚合】层数+2（精锐后+4）；也是凑三聚合保生存的奶。原文“主要是争叠层上限和三奥术”说的是这一档的整体取向，抬叠层上限的是薇薇安娜（同盟约干员叠层上限+7）和 Mon3tr（周围八格叠层上限+30%）。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_1016_agoat2",
    "field": "trait.base",
    "quote": "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】【聚合】层数+2"
   },
   {
    "entityId": "op.char_4098_vvana",
    "field": "trait.base",
    "quote": "场上其他与自身拥有相同盟约的干员在本回合战斗期的叠层上限+7"
   },
   {
    "entityId": "op.char_4179_monstr",
    "field": "trait.base",
    "quote": "周围八格干员每场战斗的叠层上限+30%"
   }
  ],
  "reason": "R1-013d：原稿说纯烬艾雅法拉“有效抬高阵容的叠层上限”，她的特质是击倒叠层，不加上限",
  "evidence": [
   "op.char_1016_agoat2",
   "op.char_4098_vvana",
   "op.char_4179_monstr",
   "skimg:6477836_0"
  ]
 },
 {
  "guide": "community.013",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "奥术法阵"
  },
  "set": {
   "text": "转职与备用装备：原文“胡局可看情况升5对6抓缪缪那变形同构体，若没有三奥术就给空弦转奥术，有三奥术就给霍尔海雅转莱塔尼亚”“其余装备留奥术法阵备用即可”。转职靠缪尔赛思获得时给的变形同构体，再配一件对应装备：奥术法阵→奥术，莱塔尼亚小鼓→莱塔尼亚（skimg:6467449_2）。所以给霍尔海雅转莱塔尼亚要配小鼓，不是奥术法阵。"
  },
  "addCites": [
   {
    "post_id": "skimg:6467449_2",
    "quote": "“奥术法阵” →【奥术】盟约"
   },
   {
    "post_id": "skimg:6467449_2",
    "quote": "“莱塔尼亚小鼓” →【莱塔尼亚】盟约"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_249_mlyss",
    "field": "trait.base",
    "quote": "<获得时>获得一个“变形同构体”"
   }
  ],
  "reason": "R1-013e：原稿说用奥术法阵把霍尔海雅转莱塔尼亚，按变形同构体对应表奥术法阵只能转奥术；原文的转职道具是缪缪给的变形同构体",
  "evidence": [
   "op.char_249_mlyss",
   "skimg:6477836_0",
   "skimg:6467449_2"
  ]
 },
 {
  "guide": "community.013",
  "section": "placement",
  "op": "delete",
  "match": {
   "text": "阵线阻挡布置"
  },
  "reason": "R1-013f：莱塔尼亚的召唤物是敌人被击倒时在附近自动召唤的，玩家不能“布置于前线”；这条不是站位，原文意思已在 core_idea[0]",
  "evidence": [
   "bili:BV11CWU66E33"
  ]
 },
 {
  "guide": "community.013",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "6叙拉古3莱塔尼亚"
  },
  "set": {
   "difference": "忍冬侍的野排绝境局（标题原话）：复奏神力，390精准、192奥术，6叙拉古3莱塔尼亚。仍然大量叠精准与奥术，区别是大盟约开到6叙拉古；具体阵容与节奏简介没有写。"
  },
  "reason": "R1-013g：原稿“不走纯精准奥术体系”与标题“390精准192奥术”矛盾",
  "evidence": [
   "bili:BV11CWU66E33"
  ]
 },
 {
  "guide": "community.013",
  "section": "summary",
  "op": "replace",
  "replace": [
   [
    "中期靠霍尔海雅控制与艾雅法拉输出",
    "中期靠霍尔海雅叠层与艾雅法拉（小羊）输出"
   ]
  ],
  "reason": "R1-013c：霍尔海雅的作用是叠层，“控制”无出处",
  "evidence": [
   "op.char_4027_heyak",
   "skland:6477720"
  ]
 },
 {
  "guide": "community.013",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期"
  },
  "replace": [
   [
    "note",
    "次选薇薇安娜、Mon3tr、溯光星源",
    "次选vvan（薇薇安娜）、“小猫”（原文昵称，对应干员未确认）、溯光星源；另一位作者（skland:6477720）写的是先找小鹿、奶羊，没有就找m3（Mon3tr）和“源源”（未确认），再没有就迷迭香"
   ]
  ],
  "reason": "R1-013h：一图流写的是“次选vvan 小猫 溯光星源”，原稿把“小猫”直接换成了 Mon3tr（M3 出自另一位作者），昵称“小猫”在词典里没有依据",
  "evidence": [
   "skimg:6477836_0",
   "skland:6477720",
   "alias.char_4179_monstr"
  ]
 },
 {
  "guide": "community.013",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "凤絮",
    "风絮"
   ]
  ],
  "reason": "R1-013i：本赛季没有“凤絮”；阵容卡片已按单字纠错解析为风絮（Ⅲ阶，炎/聚合），“前期抓聚合精准”与风絮【聚合】一致；正文同步正式名",
  "evidence": [
   "op.char_4222_taraxa",
   "skland:6477720",
   "skland:6472850"
  ]
 },
 {
  "guide": "community.013",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第6-10回合"
  },
  "replace": [
   [
    "do",
    "次选薇薇安娜、Mon3tr、溯光星源（无则选迷迭香）",
    "次选vvan（薇薇安娜）、“小猫”（原文昵称，未确认）、溯光星源（另一位作者的次选是m3即Mon3tr、“源源”（未确认），再没有就迷迭香）"
   ]
  ],
  "reason": "R1-013h：同 lineups[1]，“小猫”不能直接换成 Mon3tr",
  "evidence": [
   "skimg:6477836_0",
   "skland:6477720",
   "alias.char_4179_monstr"
  ]
 }
]
```
