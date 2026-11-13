# Phase 5 攻略复查（第 3 组）：guide.024、027–033

复查人：guide-review-3 · 日期：2026-11-13 · 只读复查（只写了本报告；修正以 overrides 条目的形式提出，没有改动项目文件）

## 方法

- 逐条读 `data/curated/regulation-s1/guides.json` 中这 8 篇攻略的每个字段，打开所引帖子（`raw/community/corpus/corpus_index.json`）原文核对；核对 `data/seasons/regulation-s1/{operators,bonds,strategies,equipment}.json`（盟约归属、特质原文、等阶、装备效果、指令效果）以及 `aliases.json` 昵称。
- 提出的 override 先在内存里验证，没有写项目文件：(1) 用 `agy_guides.load_overrides` 校验格式、evidence id、addCites 是否逐字存在；(2) 在已有 40 条之后用 `apply_overrides` 对每篇 `community.0xx.out` 应用，**0 条 stale**；(3) 用合并后的 overrides 跑 `verify(dry=True)`（输出写到 /tmp），结果 103 条全部应用、0 stale、`bond_claim_contradicted_dropped`=0，所有条目都保留。
- 注意：evidence 只接受语料 id、干员/指令/自选 id 和昵称条目 id。装备、盟约 id 不被 loader 接受，所以装备表、盟约表的依据写在 reason 里。

## 汇总

| 攻略 | 结论 | 缺陷数 | 摘要 |
|---|---|---|---|
| guide.024 | minor | 5 | 5 处，其中 1 处中等（成型阵容拼接两位作者，逻各斯Ⅵ阶与“不用升6”矛盾）。 |
| guide.027 | severe | 19 | 19 处：华法琳/霍尔海雅特质互换、承曦格雷伊特质捏造、奥术法阵写成“六本神装”、莱塔尼亚被列为森蚺变种（与因月原文相反）共 5 处严重（特质互换按 2 处计）；另有主线混入锁二本变种节奏。 |
| guide.028 | minor | 5 | 5 处：核心误读“二突袭三不屈只能配五卡”的限制为成型目标（中等，3 个字段）；视频作者立场写反。 |
| guide.029 | minor | 6 | 6 处：遥被当作莱塔尼亚凑 6 莱、大变指令效果写错、ban 位应对改写原文等。 |
| guide.030 | minor | 6 | 6 处：夜莺/华法琳被写成“激活莱塔尼亚”、ban 条件“都”写成“或”等。 |
| guide.031 | minor | 8 | 8 处：复奏被写成能叠精准/远见、艾雅法拉被当作六本终端、“叠层手攻击范围内”误读等。 |
| guide.032 | minor | 6 | 6 处：同构体与炎国短刀写成“或”、虚构生存分歧、指令「黑白相易」效果算到自选干员望身上等。 |
| guide.033 | minor | 9 | 9 处：主要是原帖 skland:6479900 本身含本赛季不存在的干员/装备（克洛丝、法穿水晶、真伤药瓶、回转机），原稿照搬当事实。 |

共 **64** 处缺陷（严重 5、中等 21、次要 38），对应 **64** 条 override（一处缺陷对应一条；guide.031 的“叠层手攻击范围内”和 guide.032 的“神装”各用一条 replaceAll 覆盖多个字段）。

### checkIssues（自动 bond-count 标记）判定

| 攻略 | 位置 | 标记 | 判定 |
|---|---|---|---|
| guide.024 | lineups[1] 成型 | 精准 3 vs 2、奥术 3 vs 2 | **真问题**：拼接了两位作者的阵容，原文没有列全。#1 移除逻各斯并改写 note，dry verify 后标记消失 |
| guide.028 | lineups[1] 成型 | 不屈 3 vs 2 | **真问题**：原文没点名第三个不屈干员，史尔特尔/耀骑士临光又是“二选一”。#25 改写 note 说明原文未列全；标记会保留（属实） |
| guide.033 | lineups[1] 中期 | 奥术 3 vs 1 | **真问题**：原文只说“凑出3精准+3奥术”，没列干员。#55 在 note 里注明；标记会保留（属实） |

三条都不是误报，也都不能用转职装备来解释。

## 逐篇

### guide.024（community.024）— minor

**#0** `guide.024 summary` · 次要

- 问题：“高回转”在素材中无出处。
- 证据：skland:6478749「直接抢隐秘80播报」；skland:6472973 标题「终极隐秘80％」。全部 5 帖无“回转”。
- override：

```json
{"guide":"community.024","section":"summary","op":"replace","replace":[["靠高下限平稳过渡、高回转或高隐秘通关","靠高下限平稳过渡；有作者用精准、奥术、迅捷、灵巧加远见、奇迹的小盟约组合拿到隐秘80%播报"]],"reason":"“高回转”在素材中没有出处；隐秘80%播报出自起小鱼与不太甜的甜点2的对局","evidence":["skland:6478749","skland:6472973"]}
```

**#1** `guide.024 lineups[1]（成型）note / operators；checkIssues bond-count` · 中等

- 问题：把 skeleton2866 的“三本碰黑键雅雅、不用升6”与不太甜的甜点2 的“三精准三奥术、给罗哥莱塔尼亚转”拼成一套；逻各斯是Ⅵ阶，与“不用升6”矛盾。bond-count（精准/奥术 3 vs 2）判定：**真问题**——列出的黑键【莱塔尼亚/精准】、霍尔海雅【奥术/精准】、逻各斯【奥术/远见】凑不出 3/3，原文也没列其余干员。
- 证据：skland:6472850「主要三本碰黑键和雅雅，不用升6」；skland:6472973「三精准三奥数，带点前排和奶。给罗哥莱塔尼亚转快速回sp」；operators.json op.char_4133_logos tier 6。
- override：

```json
{"guide":"community.024","section":"lineups","op":"edit","match":{"stage":"成型"},"listRemove":{"operators":["逻各斯"]},"set":{"note":"升本可以慢慢升，主要在三本碰黑键与霍尔海雅（雅雅），不用升6（skeleton2866）。另一位作者（不太甜的甜点2）的成局是三精准三奥术，带点前排和奶，给逻各斯（罗哥）上莱塔尼亚转职快速回SP，也可以给艾雅法拉（小羊）；逻各斯是Ⅵ阶干员，那一局与“不用升6”不是同一条路线。两帖都没有列出凑齐三精准三奥术的其余干员。"},"reason":"原稿把 skland:6472850（三本碰黑键雅雅、不用升6）与 skland:6472973（三精准三奥术、罗哥莱塔尼亚转职）拼成一套阵容；逻各斯为Ⅵ阶，与“不用升6”矛盾。bond-count 标记（精准/奥术 3 vs 2）属实：原文没有列出其余干员","evidence":["skland:6472850","skland:6472973","op.char_4133_logos","op.char_4046_ebnhlz","op.char_4027_heyak"]}
```

**#2** `guide.024 key_operators[2].role` · 次要

- 问题：黑键写成“配合莱塔尼亚及奥术盟约体系”，黑键不属于奥术。
- 证据：operators.json op.char_4046_ebnhlz bondIds = 莱塔尼亚/精准。
- override：

```json
{"guide":"community.024","section":"key_operators","op":"edit","match":{"name":"黑键"},"set":{"role":"三本碰牌目标（Ⅳ阶，莱塔尼亚/精准），原文“主要三本碰黑键和雅雅”。"},"reason":"黑键属于莱塔尼亚/精准，不属于奥术；原稿“配合莱塔尼亚及奥术盟约体系”无出处","evidence":["op.char_4046_ebnhlz","skland:6472850"]}
```

**#3** `guide.024 variants[0].difference` · 次要

- 问题：“复奏盟约”——本赛季没有名为复奏的盟约；复奏是指令「二重奏」的发起人，也是Ⅱ阶干员。
- 证据：strategies.json strat.band_bonus（二重奏，发起人 复奏）；operators.json op.char_4031_liesel【莱塔尼亚/叙拉古/奇迹】；bonds.json 26 个盟约中无“复奏”。
- override：

```json
{"guide":"community.024","section":"variants","op":"edit","match":{"name":"复奏莱塔尼亚流"},"replace":[["difference","以复奏盟约配合莱塔尼亚为核心","以复奏（原文没说明是指令「二重奏」还是干员复奏；本赛季没有名为“复奏”的盟约）配合莱塔尼亚为核心"]],"reason":"“复奏”是指令「二重奏」的发起人，也是Ⅱ阶干员（莱塔尼亚/叙拉古/奇迹），不是盟约","evidence":["strat.band_bonus","op.char_4031_liesel","skland:6472850"]}
```

**#4** `guide.024 cautions[2].text` · 次要

- 问题：把“佩佩”说成“同阵营核心”干员；原文语境是队友选了佩佩指令。
- 证据：skland:6467377「队友都选佩佩了，就不玩萨尔贡了。」；strategies.json strat.band_pepe（博学多通，发起人 佩佩：升级后特殊刷新优先萨尔贡）。
- override：

```json
{"guide":"community.024","section":"cautions","op":"edit","match":{"text":"队友选牌避让"},"replace":[["text","若队友已选同阵营核心（如佩佩）需主动避让","若队友已选佩佩（指令「博学多通」的发起人，升级调度中心后优先刷新萨尔贡）就不玩萨尔贡"]],"reason":"原文“队友都选佩佩了，就不玩萨尔贡了”里的佩佩指队友选的指令，不是“同阵营核心干员”","evidence":["strat.band_pepe","skland:6467377"]}
```

### guide.027（community.027）— severe

**#5** `guide.027 key_operators[4].role（华法琳）+ substitutes` · **严重**

- 问题：华法琳的 role 写的是霍尔海雅的特质（开技能自身层数+8，每场24）；把搭档霍尔海雅列为替补。
- 证据：operators.json op.char_171_bldsk 特质「<战斗开始时>使身前一格干员获得特质“<开启技能时>…+1（每回合至多叠加7层）”」（精锐 +2/14）；op.char_4027_heyak 特质「<战斗中>每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加12层）」（精锐 +8/24）。转录 skimg:6480258_1 把两段文字排错格。skland:6479409「ff0一般朝向海雅和空弦」。
- override：

```json
{"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"华法琳"},"set":{"role":"Ⅳ本叠层辅助与聚合组件（灵巧/聚合）。特质：战斗开始时使身前一格干员获得“开启技能时使自身已激活的盟约层数+1（每回合至多7层）”，精锐后为+2（每回合至多14层）；所以要让她身前一格对准霍尔海雅或空弦（原文“ff0一般朝向海雅和空弦”）。"},"listRemove":{"substitutes":["霍尔海雅"]},"reason":"原稿把华法琳与霍尔海雅的特质互换了（转录图把华法琳的特质文字排在霍尔海雅格子里）；按 operators.json，“战斗开始时使身前一格干员获得特质”是华法琳，“开技能自身层数+8（每场24）”是霍尔海雅精锐。两人是搭档（朝向关系），不是替补","evidence":["op.char_171_bldsk","op.char_4027_heyak","skimg:6480258_1","skland:6479409"]}
```

**#6** `guide.027 key_operators[5].role（霍尔海雅）` · **严重**

- 问题：霍尔海雅的 role 写成华法琳的“战斗开始时使身前一格干员获得特质”。
- 证据：同上。
- override：

```json
{"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"霍尔海雅"},"set":{"role":"Ⅳ本奥术与精准叠层核心。特质：战斗中每次开启技能时使自身已激活的盟约层数+4（每场战斗至多12层），精锐后+8（每场至多24层）。"},"reason":"原稿写的“战斗开始时使身前一格干员获得特质”是华法琳的特质，见 operators.json","evidence":["op.char_4027_heyak","op.char_171_bldsk"]}
```

**#7** `guide.027 key_operators[2].role（承曦格雷伊）+ substitutes` · **严重**

- 问题：写成“开技能叠加盟约层数”；她的特质是获得时送精准狙击镜，没有叠层效果。转录图她格下的“+6（每回合12）”与云迹格重复。
- 证据：operators.json op.char_1027_greyy2「<获得时>获得一件精准狙击镜」（精锐两件）；skimg:6480258_1「给狙击镜<br>灵巧精准」；skland:6479409「复奏和格雷伊都属于抓1蹭户口的，只有云迹配金」。
- override：

```json
{"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"承曦格雷伊"},"set":{"role":"二本抓1张蹭精准/灵巧户口。特质是获得时获得一件精准狙击镜（精锐两件）；原文“给狙击镜 灵巧精准”指她送狙击镜，并不是开技能叠层。"},"listRemove":{"substitutes":["云迹"]},"addCites":[{"post_id":"skland:6479409","quote":"复奏和格雷伊都属于抓1蹭户口的，只有云迹配金"}],"reason":"operators.json 中承曦格雷伊特质为“<获得时>获得一件精准狙击镜”，没有叠层效果；转录图她格子下的“开启技能时层数+6”与云迹格重复。红豆沙也说格雷伊只是抓1蹭户口，不能替代云迹","evidence":["op.char_1027_greyy2","op.char_4165_ctrail","skimg:6480258_1","skland:6479409"]}
```

**#8** `guide.027 key_operators[1].substitutes（云迹）` · 次要

- 问题：承曦格雷伊列为云迹替补，但她没有叠层特质。
- 证据：同上。
- override：

```json
{"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"云迹"},"listRemove":{"substitutes":["承曦格雷伊"]},"reason":"承曦格雷伊没有叠层特质，原文“只有云迹配金”，不能作为云迹的替补","evidence":["op.char_1027_greyy2","skland:6479409"]}
```

**#9** `guide.027 key_operators[3].substitutes（空弦）` · 次要

- 问题：渡桥是空弦的搭档，不是替补（青枳作替补也无出处，原图只写“万能叠层 可不要”，未改动，标为未知）。
- 证据：skland:6479409「渡桥是配合空弦凑远见户口的，没空弦别抓」。
- override：

```json
{"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"空弦"},"listRemove":{"substitutes":["渡桥"]},"addCites":[{"post_id":"skland:6479409","quote":"渡桥是配合空弦凑远见户口的，没空弦别抓"}],"reason":"渡桥是给空弦配远见的搭档，原文明说“没空弦别抓”，不能当空弦的替补（青枳作替补也没有原文出处，原图只写“万能叠层 可不要”）","evidence":["skland:6479409","skimg:6480258_1"]}
```

**#10** `guide.027 key_operators[6].role（缪尔赛思）` · 次要

- 问题：“获得两个变形同构体”是精锐数值，基础只有一个。
- 证据：operators.json op.char_249_mlyss base「<获得时>获得一个“变形同构体”」，elite 两个。
- override：

```json
{"guide":"community.027","section":"key_operators","op":"edit","match":{"name":"缪尔赛思"},"replace":[["role","<获得时>直接获得两个“变形同构体”","<获得时>获得一个“变形同构体”（精锐后两个）"]],"reason":"operators.json：缪尔赛思基础特质获得一个，精锐获得两个；转录图写的是精锐数值","evidence":["op.char_249_mlyss","skimg:6480258_2"]}
```

**#11** `guide.027 timeline[6].do` · 次要

- 问题：同上（同构体数量）；“六本强力神装”无出处——因月的「神装」是奥术法阵效果。
- 证据：op.char_249_mlyss；skimg:6480258_2；skland:6479409「弩很难找到，六本限定」。
- override：

```json
{"guide":"community.027","section":"timeline","op":"edit","match":{"when":"第7回合及以后"},"replace":[["do","抓取缪尔赛思获取两个变形同构体","抓取缪尔赛思获取变形同构体（精锐两个）"],["do","并刷取六本强力神装","，六本可找“动能轰击弩”（六本限定）"]],"reason":"缪尔赛思基础特质只给一个同构体；“神装”在因月原图里指的是奥术法阵效果，不是六本装备","evidence":["op.char_249_mlyss","skimg:6480258_2","skland:6479409"]}
```

**#12** `guide.027 equipment[3].text` · **严重**

- 问题：把“法术抗性+20，攻击使目标失去特殊能力5秒”写成“六本神装”；这是Ⅲ阶“奥术法阵”的基础效果。
- 证据：skimg:6480258_2「「神装」主要买装备…基础效果 法术抗性+20，攻击使目标失去特殊能力5秒」；equipment.json equip.trap_1048_acarm048 奥术法阵 tier 3，base 同文。
- override：

```json
{"guide":"community.027","section":"equipment","op":"edit","match":{"text":"【终极神装与强力武器】"},"set":{"text":"【神装与强力武器】因月在「神装」栏只写了效果“法术抗性+20，攻击使目标失去特殊能力5秒”，与装备表中Ⅲ阶的“奥术法阵”一致，并不是六本装备；六本限定“动能轰击弩”自带超高攻速与独立增伤乘区，大丑带两件无需盟约即可输出爆炸。"},"reason":"“法术抗性+20，攻击使目标失去特殊能力5秒”是 equipment.json 中奥术法阵（tier 3）的基础效果，原稿写成“六本神装”","evidence":["skimg:6480258_2","skland:6479409"]}
```

**#13** `guide.027 lineups[2].note` · 次要

- 问题：“铁皮满配6神装打控制与输出”无出处。
- 证据：skimg:6470062_0「后期6格装备可以用来凑羁绊，也可以堆叠高战力装备」。
- override：

```json
{"guide":"community.027","section":"lineups","op":"edit","match":{"stage":"成型"},"replace":[["note","铁皮满配6神装打控制与输出","金铁皮的6格装备可以用来凑羁绊，也可以堆叠高战力装备"]],"reason":"“满配6神装”无出处；mirara原文是“后期6格装备可以用来凑羁绊，也可以堆叠高战力装备”","evidence":["skimg:6470062_0"]}
```

**#14** `guide.027 lineups[0].note` · 中等

- 问题：主线（mirara 跳本）的前期阵容写入了因月“锁二本、不要对子”的选人，与 timeline[2]“对子优先”直接矛盾（把变种节奏混进主线）。
- 证据：skimg:6480258_1「锁住II本…」「下面的拿一个就行，不要对子不要对子」；skimg:6470062_1「③回合：…抓2~3（对子优先）」。
- override：

```json
{"guide":"community.027","section":"lineups","op":"edit","match":{"stage":"前期"},"set":{"note":"以第1回合获得的暴躁铁皮为战力核心。下面的选人出自因月的“锁二本搜电话”路线：二本重点抓云迹（灵巧叠层手）与承曦格雷伊（送狙击镜，精准/灵巧户口）；野鬃、夏栎、复奏、褐果、莎草、瑰盐、波登可拿一个就行，不要对子。mirara的跳本路线第3回合则是“抓2~3（对子优先）”，两条路线的抓牌原则相反，不要混用。"},"reason":"原稿把因月“锁二本、不要对子”的选人写进主线，与主线时间线（mirara：第3回合对子优先）矛盾","evidence":["skimg:6480258_1","skimg:6470062_1"]}
```

**#15** `guide.027 timeline[2].do` · 次要

- 问题：“抓取云迹、承曦格雷伊等干员叠灵巧与精准”出自因月路线，mirara 第3回合原文没有。
- 证据：skimg:6470062_1 ③回合原文。
- override：

```json
{"guide":"community.027","section":"timeline","op":"edit","match":{"when":"第3回合"},"replace":[["do","；抓取云迹、承曦格雷伊等干员叠灵巧与精准",""]],"reason":"这一句出自因月的锁二本路线，mirara第3回合的原文只有“选择赏金最高的敌人，不要选空中单位，抓2~3（对子优先）”","evidence":["skimg:6470062_1","skimg:6480258_1"]}
```

**#16** `guide.027 variants[0].difference` · 中等

- 问题：“夕…通过同构体转职大炎”：夕本身就是炎；原文是夕用同构体+灵巧涡轮手套转职（灵巧）。
- 证据：operators.json op.char_2015_dusk【炎/奥术】；skimg:6470062_0「③夕推荐“同构体”+“灵巧涡轮手套”转职」。
- override：

```json
{"guide":"community.027","section":"variants","op":"edit","match":{"name":"大炎示范变种"},"replace":[["difference","夕与引星棘刺等外援通过同构体转职大炎","夕（本身就是炎/奥术）推荐“同构体”+“灵巧涡轮手套”转职，引星棘刺等外援可转职炎"]],"reason":"operators.json 中夕属于炎/奥术，不需要转职大炎；mirara原文“夕推荐‘同构体’+‘灵巧涡轮手套’转职”","evidence":["op.char_2015_dusk","skimg:6470062_0"]}
```

**#17** `guide.027 variants[2]（名称、difference、cites）` · **严重**

- 问题：“莱塔尼亚 / 精灵奥变种”：因月明确反对莱塔尼亚配暴躁铁皮；红豆沙说森蚺适配“精灵奥和炎灵”，他关于薇薇安娜/莱塔尼亚的段落介绍的是莱塔尼亚大盟约本身，与森蚺无关；“大炎被禁”“道中缺生存时转型”均无出处。
- 证据：skimg:6480258_2「别搞莱塔尼亚暴躁铁皮了」；skland:6479409「森蚺是稳血很厉害的策略，比较适配精灵奥和格子不那么缺的炎灵」；bili:BV1R3WM6gEwE「如果卡和乌萨斯都ban了，可以转精灵奥。」
- override：

```json
{"guide":"community.027","section":"variants","op":"edit","match":{"name":"莱塔尼亚 / 精灵奥变种"},"set":{"name":"精灵奥变种（精准/灵巧/奥术）","difference":"冰雪糕红豆沙：精灵奥道中弱一点，最好玩森蚺防暴毙，森蚺比较适配精灵奥和格子不那么缺的炎灵；小死神sh：卡西米尔和乌萨斯都被ban时可以转精灵奥。终端可用精2逻各斯（罗哥），吃精准、奥术双乘区。因月则明确反对莱塔尼亚配暴躁铁皮（原文“别搞莱塔尼亚暴躁铁皮了”），所以这里不把莱塔尼亚列为森蚺变种。"},"dropCites":["精灵奥莱聚合"],"addCites":[{"post_id":"skland:6479409","quote":"森蚺是稳血很厉害的策略，比较适配精灵奥和格子不那么缺的炎灵"},{"post_id":"skimg:6480258_2","quote":"别搞莱塔尼亚暴躁铁皮了"},{"post_id":"bili:BV1R3WM6gEwE","quote":"如果卡和乌萨斯都ban了，可以转精灵奥。"}],"reason":"原稿把红豆沙对莱塔尼亚大盟约的介绍（与森蚺无关）写成森蚺变种；因月原图明确反对莱塔尼亚暴躁铁皮；“大炎被禁时转型”“道中缺生存时转型”均无出处","evidence":["skland:6479409","skimg:6480258_2","bili:BV1R3WM6gEwE"]}
```

**#18** `guide.027 applicable` · 中等

- 问题：把莱塔尼亚列为适用盟约，与因月原文冲突。
- 证据：同上。
- override：

```json
{"guide":"community.027","section":"applicable","op":"replace","replace":[["（如大炎、莱塔尼亚、精灵奥等）","（mirara以大炎示范；冰雪糕红豆沙认为森蚺最适配精灵奥和炎灵；因月反对莱塔尼亚配暴躁铁皮）"]],"reason":"因月原文“别搞莱塔尼亚暴躁铁皮了”，莱塔尼亚不能列为适用盟约","evidence":["skimg:6480258_2","skland:6479409","skimg:6470062_0"]}
```

**#19** `guide.027 placement[1].text` · 次要

- 问题：“技能朝向他们”——华法琳的叠层是战斗开始时给身前一格加特质，与技能无关。
- 证据：op.char_171_bldsk 特质。
- override：

```json
{"guide":"community.027","section":"placement","op":"edit","match":{"text":"华法琳朝向叠层核心"},"replace":[["text","技能朝向他们以最大化盟约层数叠加效果","让她的身前一格对准他们（她的特质在战斗开始时作用于身前一格干员，与技能无关）"]],"reason":"华法琳的叠层效果是战斗开始时给身前一格干员加特质，不是技能朝向","evidence":["op.char_171_bldsk","skland:6479409"]}
```

**#20** `guide.027 cautions[4].text` · 次要

- 问题：“乌萨斯被禁则转6卡或精灵奥”：原文是 6卡 或 3卡三精准；卡和乌萨斯都 ban 才转精灵奥。
- 证据：bili:BV1R3WM6gEwE「如果乌萨斯被ban了可以转6卡，或者3卡三精准。如果卡和乌萨斯都ban了，可以转精灵奥。」
- override：

```json
{"guide":"community.027","section":"cautions","op":"edit","match":{"text":"BAN位应对策略"},"replace":[["text","若乌萨斯被禁则转6卡西米尔或精灵奥","若乌萨斯被禁可转6卡西米尔或3卡3精准，卡西米尔和乌萨斯都被禁再转精灵奥"]],"addCites":[{"post_id":"bili:BV1R3WM6gEwE","quote":"如果卡和乌萨斯都ban了，可以转精灵奥。"}],"reason":"原文：乌萨斯被ban转6卡或3卡三精准；卡和乌萨斯都ban了才转精灵奥","evidence":["bili:BV1R3WM6gEwE"]}
```

**#21** `guide.027 cautions[2].text` · 次要

- 问题：“或聚合盟约回血”无出处；暴躁铁皮特质里没有“无法被治疗”，而虹彩活血饮料写明“携带者无法被治疗”——限制来源未知，聚合回复同样可能无效。
- 证据：skland:6480258「大丑不能被友方治疗」；op.char_618_acrbot 特质仅攻击/生命+60%（精锐120%）；equipment.json 虹彩活血饮料「携带者无法被治疗，每秒回复75点生命值」。
- override：

```json
{"guide":"community.027","section":"cautions","op":"edit","match":{"text":"无法被友方常规治疗"},"set":{"text":"无法被友方治疗：因月原文“大丑不能被友方治疗，不要把奶位放在他身上”。暴躁铁皮的特质里没有这一条；他前期常带的“虹彩活血饮料”写明“携带者无法被治疗，每秒回复75点生命值”。这条限制是不是来自饮料，原文没说，未知。"},"reason":"原稿“或聚合盟约回血”无出处；聚合的回复也属于治疗，若限制来自虹彩活血饮料则同样无效。operators.json 中暴躁铁皮特质仅为攻击力和生命上限+60%（精锐+120%）","evidence":["skland:6480258","op.char_618_acrbot","skimg:6470062_1"]}
```

**#22** `guide.027 cautions[3].text` · 次要

- 问题：“霜月”不在本赛季名单，原稿当作确定干员。
- 证据：bili:BV1R3WM6gEwE「霜月和云迹打的还可以」；operators.json 无“霜月”。
- override：

```json
{"guide":"community.027","section":"cautions","op":"edit","match":{"text":"防空短板"},"replace":[["text","若遇到飞行敌人需依靠霜月或云迹应对","打空中敌人时，小死神sh说“霜月和云迹打的还可以”（本赛季名单没有“霜月”，指谁未知）"]],"reason":"“霜月”不在本赛季干员名单中，原稿当成确定干员","evidence":["bili:BV1R3WM6gEwE"]}
```

**#23** `guide.027 variants[1]（名称、difference）` · 次要

- 问题：“电话（大哥大）”把璃亓另一帖的“大哥大”等同于电话，原文无此说法；电话的效果文字与Ⅱ阶“简易通讯机”逐字一致，可标注。
- 证据：skimg:6480258_1「装备时销毁，随机获得1名拥有该干员第一盟约的干员」；equipment.json equip.trap_1114_acarm114 简易通讯机 tier 2 同文；skland:6474821「你用大哥大如果没有其他目标…」。
- override：

```json
{"guide":"community.027","section":"variants","op":"edit","match":{"name":"二本搜电话"},"set":{"name":"二本搜电话速金变种"},"replace":[["difference","无脑刷取装备“电话”（装备时销毁，随机获得1名拥有该干员第一盟约的干员）","无脑刷取装备“电话”（因月转录的效果“装备时销毁，随机获得1名拥有该干员第一盟约的干员”与装备表中Ⅱ阶“简易通讯机”一致）"]],"reason":"“大哥大”出自璃亓的另一帖，原文没说它等于“电话”；电话的效果文字与 equipment.json 简易通讯机（tier 2）一致","evidence":["skimg:6480258_1","skland:6474821"]}
```

### guide.028（community.028）— minor

**#24** `guide.028 core_idea[2].text` · 中等

- 问题：把作者抱怨的限制（“二突袭三不屈剩下只能上五卡，除非找到42/174”）写成“成型追求五卡西米尔”。42/174 的作用是用双盟约腾位置。
- 证据：skland:6475053「二突袭三不屈剩下的只能上五卡西米尔，除非你找到六本的42或者174。」；alias 42=史尔特尔【突袭/不屈】，174=耀骑士临光【卡西米尔/突袭】。
- override：

```json
{"guide":"community.028","section":"core_idea","op":"edit","match":{"text":"成型追求二突袭三不屈"},"set":{"text":"原作者的判断：二突袭三不屈之后剩下的位置只能上五卡西米尔，除非找到六本的42（史尔特尔，突袭/不屈）或174（耀骑士临光，卡西米尔/突袭）这类双盟约干员腾出位置；三不屈叠起来并且找到174、42或者转职就啥都好，叠起来的玛恩纳输出爆炸——但难点也在这。"},"reason":"原文“二突袭三不屈剩下的只能上五卡西米尔，除非你找到六本的42或者174”是在说限制，原稿写成“成型追求五卡西米尔”","evidence":["skland:6475053","op.char_350_surtr","op.char_1014_nearl2","alias.char_350_surtr","alias.char_1014_nearl2"]}
```

**#25** `guide.028 lineups[1].note；checkIssues bond-count` · 中等

- 问题：同上；bond-count（不屈 3 vs 2）判定：**真问题**——原文没点名第三个不屈干员，且史尔特尔/耀骑士临光是“或者”关系，被并列写入。改后仍会被标记，但 note 已说明原文未列全。
- 证据：同上。
- override：

```json
{"guide":"community.028","section":"lineups","op":"edit","match":{"stage":"成型"},"set":{"note":"二突袭三不屈之后只能上五卡西米尔；找到六本的史尔特尔（42）或耀骑士临光（174）其中之一，就能用双盟约腾出位置。原文没有列出其余的突袭、不屈与卡西米尔干员，所以这里列出的干员凑不齐三不屈。"},"reason":"同上；bond-count 标记（不屈 3 vs 2）属实：原文没有点名第三个不屈干员，且史尔特尔与耀骑士临光是“或者”关系","evidence":["skland:6475053","op.char_350_surtr","op.char_1014_nearl2"]}
```

**#26** `guide.028 timeline[2].do` · 中等

- 问题：同上。
- 证据：同上。
- override：

```json
{"guide":"community.028","section":"timeline","op":"edit","match":{"when":"第11回合后"},"replace":[["do","升至六本寻找史尔特尔或耀骑士临光以成型二突袭三不屈五卡西米尔（或获取转职）","升至六本寻找史尔特尔（42）或耀骑士临光（174），或者转职装备，用双盟约干员突破“二突袭三不屈只能配五卡西米尔”的限制"]],"reason":"同上","evidence":["skland:6475053"]}
```

**#27** `guide.028 cautions[0].text` · 次要

- 问题：“突袭和不屈都被ban通常不建议强玩卡西米尔”只取了视频简介的前半句，立场与作者相反。
- 证据：bili:BV1PwWU6zEgu「突袭和不屈都被ban了，一般来说不会玩卡西米尔，但那是弱者的思维。」
- override：

```json
{"guide":"community.028","section":"cautions","op":"edit","match":{"text":"ban位限制"},"replace":[["text","若突袭和不屈都被ban，通常不建议强玩卡西米尔","视频作者nuit_etoilee则说“突袭和不屈都被ban了，一般来说不会玩卡西米尔，但那是弱者的思维”，主张照样玩（维新派卡西米尔），具体打法简介没写"]],"reason":"原稿只取了视频简介的前半句，立场与作者相反","evidence":["bili:BV1PwWU6zEgu"]}
```

**#28** `guide.028 variants[1].difference` · 次要

- 问题：简介无任何打法细节，应标未知。
- 证据：同上。
- override：

```json
{"guide":"community.028","section":"variants","op":"edit","match":{"name":"维新派卡西米尔"},"set":{"difference":"视频简介只有一句：突袭和不屈都被ban了，一般来说不会玩卡西米尔，但那是弱者的思维；本期是传统派卡西米尔对维新派卡西米尔。具体阵容与运营简介未说明（未知）。"},"reason":"原文没有任何打法细节，标明未知","evidence":["bili:BV1PwWU6zEgu"]}
```

### guide.029（community.029）— minor

**#29** `guide.029 lineups[0].stage` · 次要

- 问题：“1-2本”里列了Ⅲ阶的车尔尼、空弦；原文第4回合升三级终端。
- 证据：skimg:6467193_0「3 回合升二级终端，4 回合升三级终端。」；op.char_4047_pianst / op.char_332_archet tier 3。
- override：

```json
{"guide":"community.029","section":"lineups","op":"edit","match":{"stage":"前期（1-4回合"},"set":{"stage":"前期（1-4回合 / 一至三本）"},"reason":"鸱鸺“3回合升二级终端，4回合升三级终端”；本格列出的车尔尼、空弦是Ⅲ阶","evidence":["skimg:6467193_0","op.char_4047_pianst","op.char_332_archet"]}
```

**#30** `guide.029 key_operators[2].role（艾雅法拉）` · 次要

- 问题：“每叠加1层”是精锐数值，基础为每2层。
- 证据：operators.json op.char_180_amgoat base「每叠加2层…」，elite「每叠加1层…」。
- override：

```json
{"guide":"community.029","section":"key_operators","op":"edit","match":{"name":"艾雅法拉","role":"四本法术伤害大核心"},"replace":[["role","莱塔尼亚与奥术每叠加1层即提升自身技力自然回复与攻击力","莱塔尼亚与奥术每叠加2层（精锐后每1层）提升技力自然回复+0.02/秒、攻击力+1%"]],"reason":"operators.json：艾雅法拉基础特质为每叠加2层，精锐为每1层；一图流引用的是精锐数值","evidence":["op.char_180_amgoat","skimg:6467193_0"]}
```

**#31** `guide.029 key_operators[8].substitutes（逻各斯）` · 次要

- 问题：锏不是逻各斯的替补：原文是逻各斯有转职时可以不要锏。
- 证据：skimg:6479702_0「罗哥有转的情况下可以不要锏 换其他的开羁绊干员或者直接三精准」。
- override：

```json
{"guide":"community.029","section":"key_operators","op":"edit","match":{"name":"逻各斯"},"listRemove":{"substitutes":["锏"]},"reason":"原文“罗哥有转的情况下可以不要锏”：两人不是互相替补，而是逻各斯有转职时可以省掉锏的位置","evidence":["skimg:6479702_0"]}
```

**#32** `guide.029 variants[2].difference` · 中等

- 问题：“大变直接定向转化所需核心干员”与指令效果不符：「变形同构」只是每5回合给一件变形同构体。
- 证据：strategies.json strat.band_damaztic「每5回合获得1件特殊装备<变形同构体>…与特定装备一同装备时装备者将视为特定盟约成员」；skland:6473204「想变谁就变谁！」。
- override：

```json
{"guide":"community.029","section":"variants","op":"edit","match":{"name":"变形者集群流"},"replace":[["difference","利用大变策略直接定向转化所需核心干员与转职组件","利用大变（指令「变形同构」：每5回合获得1件“变形同构体”，与特定装备一同装备时视为特定盟约成员）解决转职组件不够的问题；它不会把干员变成别的干员，原文“想变谁就变谁”按指令效果应理解为想给谁转职就给谁转职"]],"reason":"strategies.json 中「变形同构」只提供变形同构体，没有转化干员的效果","evidence":["strat.band_damaztic","skland:6473204","skland:6470330"]}
```

**#33** `guide.029 cautions[1].text` · 中等

- 问题：“升至六本抓锏与遥凑6莱塔尼亚”：遥属于聚合/奇迹，不能凑莱塔尼亚；没有作者把锏、遥一起用来凑6莱。
- 证据：op.char_4202_haruka【聚合/奇迹】；skimg:6470330_1「9回合升5本<br>11回合升6本」+ 锏/纯烬/薇薇安娜；遥只出现在 skland:6477720「拿瑶搞个好点的奶凑三聚合」、skland:6475855「对6找logos和遥提高上限」。
- override：

```json
{"guide":"community.029","section":"cautions","op":"edit","match":{"text":"升本与成型分歧"},"replace":[["text","部分作者推荐按部就班升至六本抓锏与遥凑6莱塔尼亚","爆爆_明日方舟的一图流按9回合升5本、11回合升6本推进，后期上锏、纯烬艾雅法拉、薇薇安娜"]],"addCites":[{"post_id":"skimg:6470330_1","quote":"9回合升5本<br>11回合升6本"}],"reason":"遥属于聚合/奇迹，不属于莱塔尼亚，不能“凑6莱塔尼亚”；素材中没有作者把锏和遥放在一起凑6莱，遥出现在微尘无影、彡丿丷卜的聚合位","evidence":["op.char_4202_haruka","skimg:6470330_1","skland:6477720","skland:6475855"]}
```

**#34** `guide.029 cautions[3].text` · 中等

- 问题：“精准被ban仍可用莱塔尼亚配合奥术与聚合”——原文阵容仍是 3 精准；“华法琳被ban用夜莺替代”无出处。
- 证据：skland:6476351「禁精准，但6莱3精3奥2聚合」；skimg:6467193_0「被BAN有一定影响，但仍然可以玩」；skland:6475855「夜莺(最好)/华法琳」。
- override：

```json
{"guide":"community.029","section":"cautions","op":"edit","match":{"text":"Ban位应对与弱点"},"replace":[["text","若精准被ban仍可用莱塔尼亚配合奥术与聚合通关","葬送的芙萤的标题写“禁精准”，但阵容仍是6莱3精3奥2聚合（这里的“禁”指什么原文没交代，未知）"],["text","华法琳被ban可用夜莺替代","华法琳被ban“有一定影响，但仍然可以玩”（鸱鸺），彡丿丷卜的阵容里夜莺排在华法琳前面"]],"addCites":[{"post_id":"skimg:6467193_0","quote":"被BAN有一定影响，但仍然可以玩"},{"post_id":"skland:6475855","quote":"夜莺(最好)/华法琳"}],"reason":"原文阵容里仍有3精准，原稿改写成“不用精准”；“华法琳被ban用夜莺替代”无出处","evidence":["skland:6476351","skimg:6467193_0","skland:6475855"]}
```

### guide.030（community.030）— minor

**#35** `guide.030 lineups[0]（operators、note）` · 次要

- 问题：前期（1-3本）列入Ⅳ阶的黑键、华法琳；“聚合干员（华法琳）”是原稿补的。
- 证据：skland:6475855「升到四本后找黑键…夜莺(最好)/华法琳」「尽量找到聚合词条」；黑键、华法琳 tier 4。
- override：

```json
{"guide":"community.030","section":"lineups","op":"edit","match":{"stage":"前期（1-3本）"},"listRemove":{"operators":["黑键","华法琳"]},"set":{"note":"一本没对子就升本，用剩下的一块钱发动大嘴莫布技能精英一个干员；找精准配合黑键激活词条，空弦是第一选择（顺便激活远见拿钱、提升逻各斯战力），尽量找到聚合词条（原文没点名前期的聚合干员）。"},"reason":"黑键、华法琳都是Ⅳ阶，原文到四本才找；“聚合干员（华法琳）”是原稿补的","evidence":["skland:6475855","op.char_4046_ebnhlz","op.char_171_bldsk"]}
```

**#36** `guide.030 lineups[1].note` · 中等

- 问题：“抓夜莺或华法琳凑齐聚合二人组激活莱塔尼亚盟约”：夜莺、华法琳属于聚合不属于莱塔尼亚；“二人组”指两人一起，与“或”矛盾（盟约归属错误）。
- 证据：op.char_179_cgbird【聚合/协防干员】、op.char_171_bldsk【灵巧/聚合】；skland:6479409「ff0和夜莺还是最常用的聚合二人组」。
- override：

```json
{"guide":"community.030","section":"lineups","op":"edit","match":{"stage":"中期（4本）"},"set":{"note":"升四本后找黑键、艾雅法拉（小羊）、霍尔海雅（雅雅），聚合位优先夜莺、其次华法琳（原文“夜莺(最好)/华法琳”），并激活莱塔尼亚盟约；此时精准、聚合、奥术、莱塔尼亚都已开启，奥术叠不动可以上薇薇安娜。"},"reason":"原稿“抓夜莺或华法琳凑齐聚合二人组激活莱塔尼亚盟约”：夜莺、华法琳属于聚合，不属于莱塔尼亚；“聚合二人组”（红豆沙）指两人一起，与“或”矛盾","evidence":["skland:6475855","op.char_179_cgbird","op.char_171_bldsk","skland:6479409"]}
```

**#37** `guide.030 key_operators[6].role（空弦）` · 次要

- 问题：“优先叠灵巧攻速”取自红豆沙的通用卡评，本套原文让空弦放黑键后面。
- 证据：skland:6475855「空弦/华法琳放黑键后面」。
- override：

```json
{"guide":"community.030","section":"key_operators","op":"edit","match":{"name":"空弦"},"replace":[["role","优先叠灵巧攻速，","放在黑键后面帮黑键叠层，"]],"reason":"“空弦优先叠灵巧”是红豆沙在通用卡评里说的；这套原文是“空弦/华法琳放黑键后面”","evidence":["skland:6475855"]}
```

**#38** `guide.030 key_operators[8].role（遥）` · 次要

- 问题：“高上限终端干员”无出处；遥是聚合/奇迹叠层干员，完全体里用来凑 3 聚合。
- 证据：op.char_4202_haruka 特质（击倒敌人叠聚合/奇迹）；skland:6475855 完全体「黑键，小羊，奶羊，夜莺，遥，雅雅，logos(转职)，任意精准」。
- override：

```json
{"guide":"community.030","section":"key_operators","op":"edit","match":{"name":"遥"},"set":{"role":"五本碰六本抓取（原文“对6找logos和遥提高上限”）。遥属于聚合/奇迹，战斗中攻击范围内敌人被击倒时叠聚合、奇迹层数；在完全体里与纯烬艾雅法拉、夜莺凑3聚合，不是终端输出。"},"reason":"“高上限终端干员”无出处；operators.json 中遥为聚合/奇迹叠层干员","evidence":["op.char_4202_haruka","skland:6475855"]}
```

**#39** `guide.030 cautions[1].text` · 次要

- 问题：“莱塔尼亚或逻各斯被ban”→原文是“都被ban”。
- 证据：skland:6479409「莱塔尼亚和罗哥都被ban的最优替代选项，灵巧炎」。
- override：

```json
{"guide":"community.030","section":"cautions","op":"edit","match":{"text":"BAN位应对"},"set":{"text":"BAN位应对：逻各斯被ban时叠奥术的意义就不大了；莱塔尼亚和逻各斯都被ban时，作者建议的最优替代方案是转玩灵巧炎体系。"},"reason":"原文“莱塔尼亚和罗哥都被ban的最优替代选项，灵巧炎”是“都”，原稿写成“或”","evidence":["skland:6479409"]}
```

**#40** `guide.030 cautions[2].text` · 次要

- 问题：把啊噗噜派丶算作“推荐复奏一本流”，其帖只是战报，未提一本流。
- 证据：skland:6477672 全文。
- override：

```json
{"guide":"community.030","section":"cautions","op":"edit","match":{"text":"策略选择分歧"},"replace":[["text","而冰雪糕红豆沙与啊噗噜派推荐复奏一本流碰核心","冰雪糕红豆沙推荐复奏一本流碰核心，啊噗噜派丶也用复奏打出了莱塔尼亚成局"]],"reason":"啊噗噜派丶的帖子只是复奏莱塔尼亚战报，没有提一本流","evidence":["skland:6477672","skland:6479409"]}
```

### guide.031（community.031）— minor

**#41** `guide.031 core_idea[1]、key_operators[1][2].role、placement[0][1]` · 次要

- 问题：“在叠层手攻击范围内敌人死亡时叠层”——把一图流的标签“叠层手”和说明连读；按特质是黑键/纯烬艾雅法拉自身攻击范围。
- 证据：skimg:6479427_0「黑键 / 叠层手攻击范围内 / 敌人死亡叠层」；op.char_4046_ebnhlz、op.char_1016_agoat2「攻击范围内每有一名敌人被击倒…」。
- override：

```json
{"guide":"community.031","section":null,"op":"replaceAll","replace":[["在叠层手攻击范围内敌人死亡时叠层","在自身攻击范围内有敌人被击倒时叠层"],["需使叠层手攻击范围内有敌人死亡","需使黑键自身攻击范围内有敌人被击倒"],["部署需确保叠层手攻击范围内有敌人死亡","部署需确保纯烬艾雅法拉自身攻击范围内有敌人被击倒"]],"reason":"一图流里“叠层手”是标签、“攻击范围内敌人死亡叠层”是说明，原稿把两行连读成“叠层手攻击范围内”；按 operators.json，黑键、纯烬艾雅法拉都是自身攻击范围内敌人被击倒时叠层","evidence":["op.char_4046_ebnhlz","op.char_1016_agoat2","skimg:6479427_0"]}
```

**#42** `guide.031 core_idea[0].text` · 中等

- 问题：“抓复奏同时激活并叠加莱塔尼亚、叙拉古与精准盟约”：复奏不属于精准，特质只叠莱/叙（盟约归属错误）。
- 证据：op.char_4031_liesel【莱塔尼亚/叙拉古/奇迹】，特质「若为本回合首次主动刷新，使已激活的【莱塔尼亚】【叙拉古】层数+2」；skland:6479713「核心是复奏…和精准（空弦，伺夜，黑键）」。
- override：

```json
{"guide":"community.031","section":"core_idea","op":"edit","match":{"text":"莱塔尼亚与叙拉古双大盟约配合极佳"},"set":{"text":"莱塔尼亚与叙拉古双大盟约配合极佳：复奏属于莱塔尼亚/叙拉古/奇迹，特质是本回合首次主动刷新时叠莱塔尼亚、叙拉古层数；精准由空弦、伺夜、黑键提供（原文“核心是复奏……和精准（空弦，伺夜，黑键）”）。作者还“顺手叠了远见”，但自己也不确定是怎么叠的。"},"reason":"原稿说复奏能“同时激活并叠加莱塔尼亚、叙拉古与精准盟约”；复奏不属于精准，特质也不叠精准","evidence":["op.char_4031_liesel","skland:6479713"]}
```

**#43** `guide.031 key_operators[5].role（空弦）` · 中等

- 问题：把作者的猜测“是空弦加复奏吗”写成“与复奏联动叠出远见盟约”；复奏不属于远见。
- 证据：skland:6479713「甚至还顺手叠了远见（不知道拿到钱了没）（咋叠的啊，是空弦加复奏吗）」；op.char_4031_liesel。
- override：

```json
{"guide":"community.031","section":"key_operators","op":"edit","match":{"name":"空弦"},"set":{"role":"精准盟约挂件：作者为黑键准备精准而抓了空弦。空弦属于精准/远见；作者“顺手叠了远见”时自问“是空弦加复奏吗”，复奏不属于远见、特质也不叠远见，具体怎么叠的未知。"},"reason":"原稿把作者的猜测写成“与复奏联动叠出远见盟约”，与 operators.json 中复奏的盟约和特质不符","evidence":["op.char_332_archet","op.char_4031_liesel","skland:6479713"]}
```

**#44** `guide.031 timeline[3].do` · 中等

- 问题：“碰六本终端（艾雅法拉、予愿安洁莉娜）”：艾雅法拉是Ⅳ阶，原图“压力小升五本碰六本终端”未点名。
- 证据：op.char_180_amgoat tier 4；skimg:6479427_0。
- override：

```json
{"guide":"community.031","section":"timeline","op":"edit","match":{"when":"五至六本"},"replace":[["do","可选择升五本碰六本终端（艾雅法拉、予愿安洁莉娜）作为Boss战终结手","可选择升五本碰六本终端（原文没点名；图中“可拿”栏有Ⅵ阶叙拉古终端荒芜拉普兰德、自选的予愿安洁莉娜，以及Ⅳ阶的艾雅法拉作为boss战终端）"]],"reason":"艾雅法拉是Ⅳ阶，不是六本终端；原图只写“压力小升五本碰六本终端”，没有点名","evidence":["op.char_180_amgoat","op.char_1038_whitw2","skimg:6479427_0"]}
```

**#45** `guide.031 variants[0].difference` · 中等

- 问题：同上。
- 证据：同上。
- override：

```json
{"guide":"community.031","section":"variants","op":"edit","match":{"name":"高本终端流"},"replace":[["difference","（艾雅法拉、予愿安洁莉娜）","（原文没点名具体干员）"]],"reason":"同上","evidence":["op.char_180_amgoat","skimg:6479427_0"]}
```

**#46** `guide.031 timeline[0].do` · 次要

- 问题：安洁莉娜（Ⅳ阶）放进一至二本；“复奏可下场卖掉”——原文只说“可下场”，复奏特质在整备区也生效，卖掉会丢失效果。
- 证据：op.char_291_aglina tier 4；op.char_4031_liesel 特质「（此干员在整备区也生效）」；skimg:6479427_0「无转职不开六莱可下场」。
- override：

```json
{"guide":"community.031","section":"timeline","op":"edit","match":{"when":"第1-2回合"},"replace":[["do","抓地灵、折光或安洁莉娜少量叠层过渡开盟约","抓地灵或折光少量叠层过渡开盟约（安洁莉娜是Ⅳ阶，原文只说“过度可拿”，没写在哪个阶段）"],["do","复奏可下场卖掉","复奏可下场（原文“无转职不开六莱可下场”；复奏的特质在整备区也生效）"]],"reason":"安洁莉娜为Ⅳ阶，不属于一至二本；原文是“可下场”不是“卖掉”，operators.json 中复奏特质注明“此干员在整备区也生效”","evidence":["op.char_291_aglina","op.char_4031_liesel","skimg:6479427_0"]}
```

**#47** `guide.031 lineups[0]（operators、note）` · 次要

- 问题：同上（安洁莉娜）。
- 证据：同上。
- override：

```json
{"guide":"community.031","section":"lineups","op":"edit","match":{"stage":"前期（一至二本）"},"listRemove":{"operators":["安洁莉娜"]},"replace":[["note","，抓安洁莉娜作为叙拉古叠层手过渡",""]],"reason":"安洁莉娜为Ⅳ阶，原文未说明在前期拿","evidence":["op.char_291_aglina","skimg:6479427_0"]}
```

**#48** `guide.031 cautions[3].text` · 次要

- 问题：作者的不确定猜测（“好像”）写成确定机制。
- 证据：skland:6479713「还有一个诡异的隐藏boss没打过，好像要三种伤害破盾」。bosses.json 未见对应描述，未知。
- override：

```json
{"guide":"community.031","section":"cautions","op":"edit","match":{"text":"隐藏Boss机制注意"},"set":{"text":"隐藏Boss：作者没打过，原话是“好像要三种伤害破盾”，机制未经核实（未知）。"},"reason":"原文是不确定的猜测（“好像”），原稿写成确定机制","evidence":["skland:6479713"]}
```

### guide.032（community.032）— minor

**#49** `guide.032 equipment[3].text` · 中等

- 问题：“炎国短刀或变形同构体获得大炎户口”——同构体要配另一件装备才给盟约，炎国短刀本身无给盟约文字；原文是两件并列。
- 证据：equipment.json 变形同构体「携带者获得额外盟约（由另一件携带装备而定）」、炎国短刀「每开启一次技能，获得5%的攻击力加成」；skland:6473903；skland:6480258「同构体必须和呼吸器装在同一个人（大丑）身上」。
- override：

```json
{"guide":"community.032","section":"equipment","op":"edit","match":{"text":"外援与户口转职装备"},"replace":[["text","给编外人员装配“炎国短刀”或“变形同构体”获得大炎户口","给编外人员装配“炎国短刀”+“变形同构体”获得大炎户口（极慕把两件并列为核心装备；按装备表，变形同构体使携带者获得由另一件携带装备决定的盟约，炎国短刀本身没有给盟约的文字）"]],"reason":"equipment.json：变形同构体“携带者获得额外盟约（由另一件携带装备而定）”，炎国短刀效果为技能叠攻击力；因月也说“同构体必须和呼吸器装在同一个人身上”。“或”会误导为任一件即可","evidence":["skland:6473903","skland:6480258"]}
```

**#50** `guide.032 cautions[1].text` · 中等

- 问题：虚构了“另一派主张靠火陈烛煌快速清场”；两条引文都主张聚合。
- 证据：skland:6473903「我推荐首选：聚合 理由很简单，保命」；skland:6479409「聚合几乎是必叠的」。
- override：

```json
{"guide":"community.032","section":"cautions","op":"edit","match":{"text":"关于队伍生存保障的分歧"},"set":{"text":"队伍生存保障：极慕首推副盟约「聚合」（活着才有输出；风絮本身就是聚合，再来一个就能开）；冰雪糕红豆沙也写“聚合几乎是必叠的”。两位作者在这一点上没有分歧。"},"addCites":[{"post_id":"skland:6473903","quote":"而且，大炎的叠层手风絮就是[聚合]的，只需要再来一个就能开[聚合]了"}],"reason":"原稿虚构了“另一派主张靠火陈烛煌快速清场”；两条引文都支持聚合","evidence":["skland:6473903","skland:6479409"]}
```

**#51** `guide.032 cautions[3].text` · 次要

- 问题：“可依赖风絮、余稳固底盘”：原文核心是 FF0、仇白、余，没提风絮。
- 证据：skland:6480459「核心抓FF0、仇白和余就可以了」。
- override：

```json
{"guide":"community.032","section":"cautions","op":"edit","match":{"text":"环境与ban位应对"},"replace":[["text","若道中叠层手被ban，可依赖风絮、余稳固底盘，追求上限则依靠黍与高阶转职","有作者在其他叠层手被ban、只精锐了空弦的对局里，核心抓华法琳（FF0）、仇白和余，追求上限则要靠转职和黍"]],"addCites":[{"post_id":"skland:6480459","quote":"核心抓FF0、仇白和余就可以了"}],"reason":"原文没有提风絮，核心是FF0、仇白、余","evidence":["skland:6480459","alias.char_171_bldsk"]}
```

**#52** `guide.032 key_operators[7]（望）role / substitutes` · 中等

- 问题：把盟约型策略「黑白相易」（发起人 望）的效果写成自选干员望的能力（指令发起人当干员）；替补“引星棘刺、帕拉斯”无出处。
- 证据：strategies.json strat.band_yan2；diy.char_2027_wang；skland:6473903「望的主动效果会使干员变成不高于原本阶数的炎国干员」。
- override：

```json
{"guide":"community.032","section":"key_operators","op":"edit","match":{"name":"望"},"set":{"role":"自选干员，mirara推荐放在6本作为最终可选。“望”同时是盟约型策略「黑白相易」的发起人：策略主动效果（消耗1）可把一名干员换成不高于其等阶的【炎】干员，对一阶干员使用必定得到拜松，用来刷精锐奖励——这是策略效果，不是自选干员望的特质。"},"listRemove":{"substitutes":["引星棘刺","帕拉斯"]},"reason":"原稿把策略「黑白相易」的效果写成自选干员望的能力；替补“引星棘刺、帕拉斯”无出处","evidence":["diy.char_2027_wang","strat.band_yan2","skland:6473903","skimg:6468729_2"]}
```

**#53** `guide.032 summary、core_idea[3]、lineups[2].note、equipment[4]` · 次要

- 问题：“神装”在大炎素材中无出处；原文是“同构体”+“奥数法阵”转职，或（红豆沙）不转职直接带大装备。
- 证据：skimg:6468812_0；skland:6479409「转职了也不如给火陈带大装备」。
- override：

```json
{"guide":"community.032","section":null,"op":"replaceAll","replace":[["并搭载神装爆发制胜","爆发制胜（或不转职，直接给赤刃明霄陈带大装备）"],["转职奥术并搭载神装完成斩杀","用“同构体”+“奥数法阵”转职奥术完成斩杀"],["配合特定神装或奥术转职","配合大装备或奥术转职"],["高阶通用神装与策略装备","高阶通用装备与策略装备"]],"reason":"素材里大炎相关帖子没有“神装”说法；原文是“同构体”+“奥数法阵”转职，红豆沙则说转职不如给火陈带大装备","evidence":["skimg:6468812_0","skland:6479409"]}
```

**#54** `guide.032 variants[1].difference` · 次要

- 问题：“直升2本搜电话找暴躁铁皮”：暴躁铁皮由指令第1回合直接给，搜电话是凑更多张合金；mirara 的跳本路线不搜电话。
- 证据：strat.band_mech「第1回合获得1名…<“暴躁铁皮”>」；skland:6479409「玩森蚺开局上2无脑搜电话…35刷左右就能金铁皮」；skimg:6470062_0。
- override：

```json
{"guide":"community.032","section":"variants","op":"edit","match":{"name":"森蚺·跳本之王"},"replace":[["difference","前期直升2本搜电话找“暴躁铁皮”","暴躁铁皮第1回合由森蚺策略直接给；冰雪糕红豆沙的做法是开局上2本无脑搜电话，凑更多暴躁铁皮合成金卡（mirara的跳本路线没有提电话）"]],"reason":"暴躁铁皮由指令第1回合赠送，搜电话是为了凑更多张合金；两位作者的升本节奏不同","evidence":["strat.band_mech","skland:6479409","skimg:6470062_0"]}
```

### guide.033（community.033）— minor

**#55** `guide.033 lineups[1].note；checkIssues bond-count` · 次要

- 问题：bond-count（奥术 3 vs 1）判定：**真问题**——宁晓梦只写“凑出3精准+3奥术的基础框架”，未列干员；列出的干员里只有霍尔海雅是奥术。改后仍会被标记，note 已说明。
- 证据：skland:6479900；op.char_4027_heyak【奥术/精准】、op.char_328_cammou【奥术】；承曦格雷伊/空弦/华法琳/塞雷娅均无奥术。
- override：

```json
{"guide":"community.033","section":"lineups","op":"edit","match":{"stage":"中期"},"replace":[["note","凑出3精准+3奥术框架","凑出3精准+3奥术框架（原文没写中期由谁凑3奥术；这里列出的干员只有霍尔海雅属于奥术，前期的卡达也是奥术）"]],"reason":"bond-count 标记（奥术 3 vs 1）属实：宁晓梦只写“凑出3精准+3奥术的基础框架”，未列干员；列出的承曦格雷伊、空弦、华法琳、塞雷娅都不是奥术","evidence":["skland:6479900","op.char_4027_heyak","op.char_328_cammou"]}
```

**#56** `guide.033 lineups[0].operators` · 次要

- 问题：克洛丝不在本赛季名单（verify 已标 oldSeasonNames），本赛季抓不到。
- 证据：operators.json 无克洛丝；skland:6479900「（如克洛丝、卡达）」。
- override：

```json
{"guide":"community.033","section":"lineups","op":"edit","match":{"stage":"前期"},"listRemove":{"operators":["克洛丝"]},"reason":"克洛丝不在本赛季干员名单（operators.json），原文举例本赛季抓不到","evidence":["skland:6479900"]}
```

**#57** `guide.033 timeline[0].do` · 次要

- 问题：同上。
- 证据：同上。
- override：

```json
{"guide":"community.033","section":"timeline","op":"edit","match":{"when":"第1-4回合"},"replace":[["do","顺手抓取卡达、克洛丝、灰喉等低费过渡卡","顺手抓取卡达、灰喉等低费过渡卡（宁晓梦原文还举了克洛丝，但她不在本赛季名单里）"]],"reason":"同上","evidence":["skland:6479900"]}
```

**#58** `guide.033 timeline[2].do` · 中等

- 问题：“法穿水晶”“红色真伤药瓶”不在本赛季装备表。
- 证据：equipment.json 70 件中无此二名；skland:6479900。
- override：

```json
{"guide":"community.033","section":"timeline","op":"edit","match":{"when":"第10回合后"},"replace":[["do","为高台C位购买狙击镜、法穿水晶与红色真伤药瓶","为高台C位购买狙击镜（宁晓梦另提的“法穿水晶”“红色真伤药瓶”不在本赛季装备表中，对应哪件未知）"]],"reason":"equipment.json 本赛季 70 件装备中没有这两个名字","evidence":["skland:6479900"]}
```

**#59** `guide.033 equipment[1].text` · 中等

- 问题：同上，原稿当作确定装备。
- 证据：同上。
- override：

```json
{"guide":"community.033","section":"equipment","op":"edit","match":{"text":"红色真伤药瓶"},"set":{"text":"红色真伤药瓶 & 法穿水晶：宁晓梦称这两件是破甲核心，给逻各斯或艾雅法拉带上。本赛季装备表里没有这两个名字，对应哪件装备未知。"},"reason":"equipment.json 中无此二物","evidence":["skland:6479900"]}
```

**#60** `guide.033 equipment[2].text` · 中等

- 问题：“回转机”不在本赛季装备表。
- 证据：equipment.json 无“回转机”；skland:6479900「回转机（减技力）」。
- override：

```json
{"guide":"community.033","section":"equipment","op":"edit","match":{"text":"回转机"},"set":{"text":"回转机（减技力）：宁晓梦称配合5精锐（绝技盟约：在场5名精锐干员时技力消耗-30%），让逻各斯和纯烬艾雅法拉技能几乎无缝衔接。本赛季装备表里没有“回转机”，对应哪件装备未知。"},"reason":"equipment.json 中无“回转机”；绝技效果见 bonds.json bond.suntShip","evidence":["skland:6479900"]}
```

**#61** `guide.033 cautions[1].text` · 次要

- 问题：把“远程狙杀”和“魔抗极高”两条应对混在一起，并加了原文没有的“塞雷娅承伤破局”。
- 证据：skland:6479900「极度依赖高台位，要注意保护后排不被远程狙杀或AOE溅射；此外…如果遇到魔抗极高的怪，必须依赖真伤药瓶或逻各斯的机制来打」。
- override：

```json
{"guide":"community.033","section":"cautions","op":"edit","match":{"text":"地面防线分歧"},"replace":[["text","面对高抗或远程怪必须依赖塞雷娅承伤与真伤药瓶破局","要保护后排不被远程狙杀或AOE溅射，魔抗极高的怪要靠“真伤药瓶”（装备名未知）或逻各斯的机制，前排扛不住就尽早拉出塞雷娅"]],"addCites":[{"post_id":"skland:6479900","quote":"如果遇到魔抗极高的怪，必须依赖真伤药瓶或逻各斯的机制来打"}],"reason":"原稿把“远程狙杀”和“魔抗极高”两条不同的应对混在一起，并加上原文没有的“塞雷娅承伤破局”","evidence":["skland:6479900"]}
```

**#62** `guide.033 cautions[2].text` · 次要

- 问题：“复奏（吃利息…）”无出处；二重奏效果是额外晋升奖励。
- 证据：strat.band_bonus；skland:6479409「复奏推荐玩一本流更容易出对子」。
- override：

```json
{"guide":"community.033","section":"cautions","op":"edit","match":{"text":"策略选择分歧"},"replace":[["text","复奏（吃利息一本流碰核心）","复奏（一本流碰核心）"]],"reason":"“吃利息”无出处；复奏的指令「二重奏」效果是每回合首次晋升时多一次晋升奖励","evidence":["skland:6479409","strat.band_bonus"]}
```

**#63** `guide.033 variants[2].difference` · 次要

- 问题：“搜暴躁铁皮（电话）”把装备与干员混为一谈。
- 证据：skland:6479409「玩森蚺开局上2无脑搜电话，只拿云迹和凑灵巧奇迹户口的」。
- override：

```json
{"guide":"community.033","section":"variants","op":"edit","match":{"name":"森蚺铁皮保血流"},"replace":[["difference","上2本搜暴躁铁皮（电话）与云迹","上2本无脑搜电话（凑暴躁铁皮合金），只拿云迹和凑灵巧奇迹户口的卡"]],"reason":"“暴躁铁皮（电话）”把装备与干员混为一谈；原文“玩森蚺开局上2无脑搜电话，只拿云迹和凑灵巧奇迹户口的”","evidence":["skland:6479409"]}
```

## 已核对但无法确认的点（未提出修改，标为未知）

- **小鼓单独能否转职**（guide.029/030/031 多处写“用车尔尼的小鼓转职莱塔尼亚”）：equipment.json 中莱塔尼亚小鼓的效果是“攻击范围内每次有单位被击倒时回复2技力”，主题盟约为莱塔尼亚；变形同构体的说明是“携带者获得额外盟约（由另一件携带装备而定）”。鸱鸺把小鼓称作“转职组件”，逻各斯考中也写“最好找缪尔赛思”，看起来转职需要同构体，但解包和 mechanics.json 都没有明确说明，**未知**，所以没改。建议 team-lead 统一核实。
- guide.027 key_operators[3]：青枳作为空弦替补没有原文出处（原图只写“万能叠层 可不要”），已在 #9 的 reason 里说明，未删除。
- guide.027：“大丑不能被友方治疗”的来源（是暴躁铁皮本身，还是虹彩活血饮料的“携带者无法被治疗”）**未知**，#21 已改为写明未知。
- guide.030 timeline[2]/lineups[2]：原文“组件齐全就升五本，找到小羊”。小羊（艾雅法拉）是Ⅳ阶，五本时说的也可能是奶羊（纯烬，Ⅴ阶），原文有歧义，未改。
- guide.031 “贝爷”：verify 已标为未解析昵称，处理正确（语料里贝洛内的昵称是“贝贝”，“贝爷”是否同一人未确认）。
- guide.033：skland:6479900（宁晓梦）里有本赛季不存在的干员和装备名，行文模板化，可信度存疑，建议这篇攻略降低对它的依赖。另外，“承曦格雷伊提供大范围群体减速”与解包默认技能“晨曦信标”（概率停顿）不一致，但不能排除玩家换了技能，**未知**，未改。
- 视频（overrides 不能改，供参考）：guide.029 的 BV1mwW86dEoC（血狼科研复奏莱塔尼亚）可以标到“复奏一本流莱塔尼亚”变种；guide.032 的 BV1kWWP61E6x、BV1ZDWY6SEVm（铃兰炎）可以标到“铃兰·沙德沃克”变种。其余视频都与主题相关。
- 作者署名：已核对全部 credits 与正文中提到的作者名（mirara米拉、因月、冰雪糕红豆沙、小死神sh、沢田饭、nuit_etoilee、白樱iridescent、莫须等闲、宁晓梦、Rabenrad、123硝酸银、极慕 等），没有发现署名错误（guide.027 cautions[0] 的“红豆”被 verify 标为旧赛季名，实际是作者“冰雪糕红豆沙”的简写，属误报，可忽略）。

## 全部 override 条目（按顺序追加到 overrides.json 的 edits 末尾即可）

```json
[
 {
  "guide": "community.024",
  "section": "summary",
  "op": "replace",
  "replace": [
   [
    "靠高下限平稳过渡、高回转或高隐秘通关",
    "靠高下限平稳过渡；有作者用精准、奥术、迅捷、灵巧加远见、奇迹的小盟约组合拿到隐秘80%播报"
   ]
  ],
  "reason": "“高回转”在素材中没有出处；隐秘80%播报出自起小鱼与不太甜的甜点2的对局",
  "evidence": [
   "skland:6478749",
   "skland:6472973"
  ]
 },
 {
  "guide": "community.024",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "listRemove": {
   "operators": [
    "逻各斯"
   ]
  },
  "set": {
   "note": "升本可以慢慢升，主要在三本碰黑键与霍尔海雅（雅雅），不用升6（skeleton2866）。另一位作者（不太甜的甜点2）的成局是三精准三奥术，带点前排和奶，给逻各斯（罗哥）上莱塔尼亚转职快速回SP，也可以给艾雅法拉（小羊）；逻各斯是Ⅵ阶干员，那一局与“不用升6”不是同一条路线。两帖都没有列出凑齐三精准三奥术的其余干员。"
  },
  "reason": "原稿把 skland:6472850（三本碰黑键雅雅、不用升6）与 skland:6472973（三精准三奥术、罗哥莱塔尼亚转职）拼成一套阵容；逻各斯为Ⅵ阶，与“不用升6”矛盾。bond-count 标记（精准/奥术 3 vs 2）属实：原文没有列出其余干员",
  "evidence": [
   "skland:6472850",
   "skland:6472973",
   "op.char_4133_logos",
   "op.char_4046_ebnhlz",
   "op.char_4027_heyak"
  ]
 },
 {
  "guide": "community.024",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "黑键"
  },
  "set": {
   "role": "三本碰牌目标（Ⅳ阶，莱塔尼亚/精准），原文“主要三本碰黑键和雅雅”。"
  },
  "reason": "黑键属于莱塔尼亚/精准，不属于奥术；原稿“配合莱塔尼亚及奥术盟约体系”无出处",
  "evidence": [
   "op.char_4046_ebnhlz",
   "skland:6472850"
  ]
 },
 {
  "guide": "community.024",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "复奏莱塔尼亚流"
  },
  "replace": [
   [
    "difference",
    "以复奏盟约配合莱塔尼亚为核心",
    "以复奏（原文没说明是指令「二重奏」还是干员复奏；本赛季没有名为“复奏”的盟约）配合莱塔尼亚为核心"
   ]
  ],
  "reason": "“复奏”是指令「二重奏」的发起人，也是Ⅱ阶干员（莱塔尼亚/叙拉古/奇迹），不是盟约",
  "evidence": [
   "strat.band_bonus",
   "op.char_4031_liesel",
   "skland:6472850"
  ]
 },
 {
  "guide": "community.024",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "队友选牌避让"
  },
  "replace": [
   [
    "text",
    "若队友已选同阵营核心（如佩佩）需主动避让",
    "若队友已选佩佩（指令「博学多通」的发起人，升级调度中心后优先刷新萨尔贡）就不玩萨尔贡"
   ]
  ],
  "reason": "原文“队友都选佩佩了，就不玩萨尔贡了”里的佩佩指队友选的指令，不是“同阵营核心干员”",
  "evidence": [
   "strat.band_pepe",
   "skland:6467377"
  ]
 },
 {
  "guide": "community.027",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "华法琳"
  },
  "set": {
   "role": "Ⅳ本叠层辅助与聚合组件（灵巧/聚合）。特质：战斗开始时使身前一格干员获得“开启技能时使自身已激活的盟约层数+1（每回合至多7层）”，精锐后为+2（每回合至多14层）；所以要让她身前一格对准霍尔海雅或空弦（原文“ff0一般朝向海雅和空弦”）。"
  },
  "listRemove": {
   "substitutes": [
    "霍尔海雅"
   ]
  },
  "reason": "原稿把华法琳与霍尔海雅的特质互换了（转录图把华法琳的特质文字排在霍尔海雅格子里）；按 operators.json，“战斗开始时使身前一格干员获得特质”是华法琳，“开技能自身层数+8（每场24）”是霍尔海雅精锐。两人是搭档（朝向关系），不是替补",
  "evidence": [
   "op.char_171_bldsk",
   "op.char_4027_heyak",
   "skimg:6480258_1",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.027",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "霍尔海雅"
  },
  "set": {
   "role": "Ⅳ本奥术与精准叠层核心。特质：战斗中每次开启技能时使自身已激活的盟约层数+4（每场战斗至多12层），精锐后+8（每场至多24层）。"
  },
  "reason": "原稿写的“战斗开始时使身前一格干员获得特质”是华法琳的特质，见 operators.json",
  "evidence": [
   "op.char_4027_heyak",
   "op.char_171_bldsk"
  ]
 },
 {
  "guide": "community.027",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "承曦格雷伊"
  },
  "set": {
   "role": "二本抓1张蹭精准/灵巧户口。特质是获得时获得一件精准狙击镜（精锐两件）；原文“给狙击镜 灵巧精准”指她送狙击镜，并不是开技能叠层。"
  },
  "listRemove": {
   "substitutes": [
    "云迹"
   ]
  },
  "addCites": [
   {
    "post_id": "skland:6479409",
    "quote": "复奏和格雷伊都属于抓1蹭户口的，只有云迹配金"
   }
  ],
  "reason": "operators.json 中承曦格雷伊特质为“<获得时>获得一件精准狙击镜”，没有叠层效果；转录图她格子下的“开启技能时层数+6”与云迹格重复。红豆沙也说格雷伊只是抓1蹭户口，不能替代云迹",
  "evidence": [
   "op.char_1027_greyy2",
   "op.char_4165_ctrail",
   "skimg:6480258_1",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.027",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "云迹"
  },
  "listRemove": {
   "substitutes": [
    "承曦格雷伊"
   ]
  },
  "reason": "承曦格雷伊没有叠层特质，原文“只有云迹配金”，不能作为云迹的替补",
  "evidence": [
   "op.char_1027_greyy2",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.027",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "空弦"
  },
  "listRemove": {
   "substitutes": [
    "渡桥"
   ]
  },
  "addCites": [
   {
    "post_id": "skland:6479409",
    "quote": "渡桥是配合空弦凑远见户口的，没空弦别抓"
   }
  ],
  "reason": "渡桥是给空弦配远见的搭档，原文明说“没空弦别抓”，不能当空弦的替补（青枳作替补也没有原文出处，原图只写“万能叠层 可不要”）",
  "evidence": [
   "skland:6479409",
   "skimg:6480258_1"
  ]
 },
 {
  "guide": "community.027",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "缪尔赛思"
  },
  "replace": [
   [
    "role",
    "<获得时>直接获得两个“变形同构体”",
    "<获得时>获得一个“变形同构体”（精锐后两个）"
   ]
  ],
  "reason": "operators.json：缪尔赛思基础特质获得一个，精锐获得两个；转录图写的是精锐数值",
  "evidence": [
   "op.char_249_mlyss",
   "skimg:6480258_2"
  ]
 },
 {
  "guide": "community.027",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第7回合及以后"
  },
  "replace": [
   [
    "do",
    "抓取缪尔赛思获取两个变形同构体",
    "抓取缪尔赛思获取变形同构体（精锐两个）"
   ],
   [
    "do",
    "并刷取六本强力神装",
    "，六本可找“动能轰击弩”（六本限定）"
   ]
  ],
  "reason": "缪尔赛思基础特质只给一个同构体；“神装”在因月原图里指的是奥术法阵效果，不是六本装备",
  "evidence": [
   "op.char_249_mlyss",
   "skimg:6480258_2",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.027",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "【终极神装与强力武器】"
  },
  "set": {
   "text": "【神装与强力武器】因月在「神装」栏只写了效果“法术抗性+20，攻击使目标失去特殊能力5秒”，与装备表中Ⅲ阶的“奥术法阵”一致，并不是六本装备；六本限定“动能轰击弩”自带超高攻速与独立增伤乘区，大丑带两件无需盟约即可输出爆炸。"
  },
  "reason": "“法术抗性+20，攻击使目标失去特殊能力5秒”是 equipment.json 中奥术法阵（tier 3）的基础效果，原稿写成“六本神装”",
  "evidence": [
   "skimg:6480258_2",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.027",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "note",
    "铁皮满配6神装打控制与输出",
    "金铁皮的6格装备可以用来凑羁绊，也可以堆叠高战力装备"
   ]
  ],
  "reason": "“满配6神装”无出处；mirara原文是“后期6格装备可以用来凑羁绊，也可以堆叠高战力装备”",
  "evidence": [
   "skimg:6470062_0"
  ]
 },
 {
  "guide": "community.027",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期"
  },
  "set": {
   "note": "以第1回合获得的暴躁铁皮为战力核心。下面的选人出自因月的“锁二本搜电话”路线：二本重点抓云迹（灵巧叠层手）与承曦格雷伊（送狙击镜，精准/灵巧户口）；野鬃、夏栎、复奏、褐果、莎草、瑰盐、波登可拿一个就行，不要对子。mirara的跳本路线第3回合则是“抓2~3（对子优先）”，两条路线的抓牌原则相反，不要混用。"
  },
  "reason": "原稿把因月“锁二本、不要对子”的选人写进主线，与主线时间线（mirara：第3回合对子优先）矛盾",
  "evidence": [
   "skimg:6480258_1",
   "skimg:6470062_1"
  ]
 },
 {
  "guide": "community.027",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第3回合"
  },
  "replace": [
   [
    "do",
    "；抓取云迹、承曦格雷伊等干员叠灵巧与精准",
    ""
   ]
  ],
  "reason": "这一句出自因月的锁二本路线，mirara第3回合的原文只有“选择赏金最高的敌人，不要选空中单位，抓2~3（对子优先）”",
  "evidence": [
   "skimg:6470062_1",
   "skimg:6480258_1"
  ]
 },
 {
  "guide": "community.027",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "大炎示范变种"
  },
  "replace": [
   [
    "difference",
    "夕与引星棘刺等外援通过同构体转职大炎",
    "夕（本身就是炎/奥术）推荐“同构体”+“灵巧涡轮手套”转职，引星棘刺等外援可转职炎"
   ]
  ],
  "reason": "operators.json 中夕属于炎/奥术，不需要转职大炎；mirara原文“夕推荐‘同构体’+‘灵巧涡轮手套’转职”",
  "evidence": [
   "op.char_2015_dusk",
   "skimg:6470062_0"
  ]
 },
 {
  "guide": "community.027",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "莱塔尼亚 / 精灵奥变种"
  },
  "set": {
   "name": "精灵奥变种（精准/灵巧/奥术）",
   "difference": "冰雪糕红豆沙：精灵奥道中弱一点，最好玩森蚺防暴毙，森蚺比较适配精灵奥和格子不那么缺的炎灵；小死神sh：卡西米尔和乌萨斯都被ban时可以转精灵奥。终端可用精2逻各斯（罗哥），吃精准、奥术双乘区。因月则明确反对莱塔尼亚配暴躁铁皮（原文“别搞莱塔尼亚暴躁铁皮了”），所以这里不把莱塔尼亚列为森蚺变种。"
  },
  "dropCites": [
   "精灵奥莱聚合"
  ],
  "addCites": [
   {
    "post_id": "skland:6479409",
    "quote": "森蚺是稳血很厉害的策略，比较适配精灵奥和格子不那么缺的炎灵"
   },
   {
    "post_id": "skimg:6480258_2",
    "quote": "别搞莱塔尼亚暴躁铁皮了"
   },
   {
    "post_id": "bili:BV1R3WM6gEwE",
    "quote": "如果卡和乌萨斯都ban了，可以转精灵奥。"
   }
  ],
  "reason": "原稿把红豆沙对莱塔尼亚大盟约的介绍（与森蚺无关）写成森蚺变种；因月原图明确反对莱塔尼亚暴躁铁皮；“大炎被禁时转型”“道中缺生存时转型”均无出处",
  "evidence": [
   "skland:6479409",
   "skimg:6480258_2",
   "bili:BV1R3WM6gEwE"
  ]
 },
 {
  "guide": "community.027",
  "section": "applicable",
  "op": "replace",
  "replace": [
   [
    "（如大炎、莱塔尼亚、精灵奥等）",
    "（mirara以大炎示范；冰雪糕红豆沙认为森蚺最适配精灵奥和炎灵；因月反对莱塔尼亚配暴躁铁皮）"
   ]
  ],
  "reason": "因月原文“别搞莱塔尼亚暴躁铁皮了”，莱塔尼亚不能列为适用盟约",
  "evidence": [
   "skimg:6480258_2",
   "skland:6479409",
   "skimg:6470062_0"
  ]
 },
 {
  "guide": "community.027",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "华法琳朝向叠层核心"
  },
  "replace": [
   [
    "text",
    "技能朝向他们以最大化盟约层数叠加效果",
    "让她的身前一格对准他们（她的特质在战斗开始时作用于身前一格干员，与技能无关）"
   ]
  ],
  "reason": "华法琳的叠层效果是战斗开始时给身前一格干员加特质，不是技能朝向",
  "evidence": [
   "op.char_171_bldsk",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.027",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "BAN位应对策略"
  },
  "replace": [
   [
    "text",
    "若乌萨斯被禁则转6卡西米尔或精灵奥",
    "若乌萨斯被禁可转6卡西米尔或3卡3精准，卡西米尔和乌萨斯都被禁再转精灵奥"
   ]
  ],
  "addCites": [
   {
    "post_id": "bili:BV1R3WM6gEwE",
    "quote": "如果卡和乌萨斯都ban了，可以转精灵奥。"
   }
  ],
  "reason": "原文：乌萨斯被ban转6卡或3卡三精准；卡和乌萨斯都ban了才转精灵奥",
  "evidence": [
   "bili:BV1R3WM6gEwE"
  ]
 },
 {
  "guide": "community.027",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "无法被友方常规治疗"
  },
  "set": {
   "text": "无法被友方治疗：因月原文“大丑不能被友方治疗，不要把奶位放在他身上”。暴躁铁皮的特质里没有这一条；他前期常带的“虹彩活血饮料”写明“携带者无法被治疗，每秒回复75点生命值”。这条限制是不是来自饮料，原文没说，未知。"
  },
  "reason": "原稿“或聚合盟约回血”无出处；聚合的回复也属于治疗，若限制来自虹彩活血饮料则同样无效。operators.json 中暴躁铁皮特质仅为攻击力和生命上限+60%（精锐+120%）",
  "evidence": [
   "skland:6480258",
   "op.char_618_acrbot",
   "skimg:6470062_1"
  ]
 },
 {
  "guide": "community.027",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "防空短板"
  },
  "replace": [
   [
    "text",
    "若遇到飞行敌人需依靠霜月或云迹应对",
    "打空中敌人时，小死神sh说“霜月和云迹打的还可以”（本赛季名单没有“霜月”，指谁未知）"
   ]
  ],
  "reason": "“霜月”不在本赛季干员名单中，原稿当成确定干员",
  "evidence": [
   "bili:BV1R3WM6gEwE"
  ]
 },
 {
  "guide": "community.027",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "二本搜电话"
  },
  "set": {
   "name": "二本搜电话速金变种"
  },
  "replace": [
   [
    "difference",
    "无脑刷取装备“电话”（装备时销毁，随机获得1名拥有该干员第一盟约的干员）",
    "无脑刷取装备“电话”（因月转录的效果“装备时销毁，随机获得1名拥有该干员第一盟约的干员”与装备表中Ⅱ阶“简易通讯机”一致）"
   ]
  ],
  "reason": "“大哥大”出自璃亓的另一帖，原文没说它等于“电话”；电话的效果文字与 equipment.json 简易通讯机（tier 2）一致",
  "evidence": [
   "skimg:6480258_1",
   "skland:6474821"
  ]
 },
 {
  "guide": "community.028",
  "section": "core_idea",
  "op": "edit",
  "match": {
   "text": "成型追求二突袭三不屈"
  },
  "set": {
   "text": "原作者的判断：二突袭三不屈之后剩下的位置只能上五卡西米尔，除非找到六本的42（史尔特尔，突袭/不屈）或174（耀骑士临光，卡西米尔/突袭）这类双盟约干员腾出位置；三不屈叠起来并且找到174、42或者转职就啥都好，叠起来的玛恩纳输出爆炸——但难点也在这。"
  },
  "reason": "原文“二突袭三不屈剩下的只能上五卡西米尔，除非你找到六本的42或者174”是在说限制，原稿写成“成型追求五卡西米尔”",
  "evidence": [
   "skland:6475053",
   "op.char_350_surtr",
   "op.char_1014_nearl2",
   "alias.char_350_surtr",
   "alias.char_1014_nearl2"
  ]
 },
 {
  "guide": "community.028",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "set": {
   "note": "二突袭三不屈之后只能上五卡西米尔；找到六本的史尔特尔（42）或耀骑士临光（174）其中之一，就能用双盟约腾出位置。原文没有列出其余的突袭、不屈与卡西米尔干员，所以这里列出的干员凑不齐三不屈。"
  },
  "reason": "同上；bond-count 标记（不屈 3 vs 2）属实：原文没有点名第三个不屈干员，且史尔特尔与耀骑士临光是“或者”关系",
  "evidence": [
   "skland:6475053",
   "op.char_350_surtr",
   "op.char_1014_nearl2"
  ]
 },
 {
  "guide": "community.028",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第11回合后"
  },
  "replace": [
   [
    "do",
    "升至六本寻找史尔特尔或耀骑士临光以成型二突袭三不屈五卡西米尔（或获取转职）",
    "升至六本寻找史尔特尔（42）或耀骑士临光（174），或者转职装备，用双盟约干员突破“二突袭三不屈只能配五卡西米尔”的限制"
   ]
  ],
  "reason": "同上",
  "evidence": [
   "skland:6475053"
  ]
 },
 {
  "guide": "community.028",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "ban位限制"
  },
  "replace": [
   [
    "text",
    "若突袭和不屈都被ban，通常不建议强玩卡西米尔",
    "视频作者nuit_etoilee则说“突袭和不屈都被ban了，一般来说不会玩卡西米尔，但那是弱者的思维”，主张照样玩（维新派卡西米尔），具体打法简介没写"
   ]
  ],
  "reason": "原稿只取了视频简介的前半句，立场与作者相反",
  "evidence": [
   "bili:BV1PwWU6zEgu"
  ]
 },
 {
  "guide": "community.028",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "维新派卡西米尔"
  },
  "set": {
   "difference": "视频简介只有一句：突袭和不屈都被ban了，一般来说不会玩卡西米尔，但那是弱者的思维；本期是传统派卡西米尔对维新派卡西米尔。具体阵容与运营简介未说明（未知）。"
  },
  "reason": "原文没有任何打法细节，标明未知",
  "evidence": [
   "bili:BV1PwWU6zEgu"
  ]
 },
 {
  "guide": "community.029",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期（1-4回合"
  },
  "set": {
   "stage": "前期（1-4回合 / 一至三本）"
  },
  "reason": "鸱鸺“3回合升二级终端，4回合升三级终端”；本格列出的车尔尼、空弦是Ⅲ阶",
  "evidence": [
   "skimg:6467193_0",
   "op.char_4047_pianst",
   "op.char_332_archet"
  ]
 },
 {
  "guide": "community.029",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "艾雅法拉",
   "role": "四本法术伤害大核心"
  },
  "replace": [
   [
    "role",
    "莱塔尼亚与奥术每叠加1层即提升自身技力自然回复与攻击力",
    "莱塔尼亚与奥术每叠加2层（精锐后每1层）提升技力自然回复+0.02/秒、攻击力+1%"
   ]
  ],
  "reason": "operators.json：艾雅法拉基础特质为每叠加2层，精锐为每1层；一图流引用的是精锐数值",
  "evidence": [
   "op.char_180_amgoat",
   "skimg:6467193_0"
  ]
 },
 {
  "guide": "community.029",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "逻各斯"
  },
  "listRemove": {
   "substitutes": [
    "锏"
   ]
  },
  "reason": "原文“罗哥有转的情况下可以不要锏”：两人不是互相替补，而是逻各斯有转职时可以省掉锏的位置",
  "evidence": [
   "skimg:6479702_0"
  ]
 },
 {
  "guide": "community.029",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "变形者集群流"
  },
  "replace": [
   [
    "difference",
    "利用大变策略直接定向转化所需核心干员与转职组件",
    "利用大变（指令「变形同构」：每5回合获得1件“变形同构体”，与特定装备一同装备时视为特定盟约成员）解决转职组件不够的问题；它不会把干员变成别的干员，原文“想变谁就变谁”按指令效果应理解为想给谁转职就给谁转职"
   ]
  ],
  "reason": "strategies.json 中「变形同构」只提供变形同构体，没有转化干员的效果",
  "evidence": [
   "strat.band_damaztic",
   "skland:6473204",
   "skland:6470330"
  ]
 },
 {
  "guide": "community.029",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "升本与成型分歧"
  },
  "replace": [
   [
    "text",
    "部分作者推荐按部就班升至六本抓锏与遥凑6莱塔尼亚",
    "爆爆_明日方舟的一图流按9回合升5本、11回合升6本推进，后期上锏、纯烬艾雅法拉、薇薇安娜"
   ]
  ],
  "addCites": [
   {
    "post_id": "skimg:6470330_1",
    "quote": "9回合升5本<br>11回合升6本"
   }
  ],
  "reason": "遥属于聚合/奇迹，不属于莱塔尼亚，不能“凑6莱塔尼亚”；素材中没有作者把锏和遥放在一起凑6莱，遥出现在微尘无影、彡丿丷卜的聚合位",
  "evidence": [
   "op.char_4202_haruka",
   "skimg:6470330_1",
   "skland:6477720",
   "skland:6475855"
  ]
 },
 {
  "guide": "community.029",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "Ban位应对与弱点"
  },
  "replace": [
   [
    "text",
    "若精准被ban仍可用莱塔尼亚配合奥术与聚合通关",
    "葬送的芙萤的标题写“禁精准”，但阵容仍是6莱3精3奥2聚合（这里的“禁”指什么原文没交代，未知）"
   ],
   [
    "text",
    "华法琳被ban可用夜莺替代",
    "华法琳被ban“有一定影响，但仍然可以玩”（鸱鸺），彡丿丷卜的阵容里夜莺排在华法琳前面"
   ]
  ],
  "addCites": [
   {
    "post_id": "skimg:6467193_0",
    "quote": "被BAN有一定影响，但仍然可以玩"
   },
   {
    "post_id": "skland:6475855",
    "quote": "夜莺(最好)/华法琳"
   }
  ],
  "reason": "原文阵容里仍有3精准，原稿改写成“不用精准”；“华法琳被ban用夜莺替代”无出处",
  "evidence": [
   "skland:6476351",
   "skimg:6467193_0",
   "skland:6475855"
  ]
 },
 {
  "guide": "community.030",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期（1-3本）"
  },
  "listRemove": {
   "operators": [
    "黑键",
    "华法琳"
   ]
  },
  "set": {
   "note": "一本没对子就升本，用剩下的一块钱发动大嘴莫布技能精英一个干员；找精准配合黑键激活词条，空弦是第一选择（顺便激活远见拿钱、提升逻各斯战力），尽量找到聚合词条（原文没点名前期的聚合干员）。"
  },
  "reason": "黑键、华法琳都是Ⅳ阶，原文到四本才找；“聚合干员（华法琳）”是原稿补的",
  "evidence": [
   "skland:6475855",
   "op.char_4046_ebnhlz",
   "op.char_171_bldsk"
  ]
 },
 {
  "guide": "community.030",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期（4本）"
  },
  "set": {
   "note": "升四本后找黑键、艾雅法拉（小羊）、霍尔海雅（雅雅），聚合位优先夜莺、其次华法琳（原文“夜莺(最好)/华法琳”），并激活莱塔尼亚盟约；此时精准、聚合、奥术、莱塔尼亚都已开启，奥术叠不动可以上薇薇安娜。"
  },
  "reason": "原稿“抓夜莺或华法琳凑齐聚合二人组激活莱塔尼亚盟约”：夜莺、华法琳属于聚合，不属于莱塔尼亚；“聚合二人组”（红豆沙）指两人一起，与“或”矛盾",
  "evidence": [
   "skland:6475855",
   "op.char_179_cgbird",
   "op.char_171_bldsk",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.030",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "空弦"
  },
  "replace": [
   [
    "role",
    "优先叠灵巧攻速，",
    "放在黑键后面帮黑键叠层，"
   ]
  ],
  "reason": "“空弦优先叠灵巧”是红豆沙在通用卡评里说的；这套原文是“空弦/华法琳放黑键后面”",
  "evidence": [
   "skland:6475855"
  ]
 },
 {
  "guide": "community.030",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "遥"
  },
  "set": {
   "role": "五本碰六本抓取（原文“对6找logos和遥提高上限”）。遥属于聚合/奇迹，战斗中攻击范围内敌人被击倒时叠聚合、奇迹层数；在完全体里与纯烬艾雅法拉、夜莺凑3聚合，不是终端输出。"
  },
  "reason": "“高上限终端干员”无出处；operators.json 中遥为聚合/奇迹叠层干员",
  "evidence": [
   "op.char_4202_haruka",
   "skland:6475855"
  ]
 },
 {
  "guide": "community.030",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "BAN位应对"
  },
  "set": {
   "text": "BAN位应对：逻各斯被ban时叠奥术的意义就不大了；莱塔尼亚和逻各斯都被ban时，作者建议的最优替代方案是转玩灵巧炎体系。"
  },
  "reason": "原文“莱塔尼亚和罗哥都被ban的最优替代选项，灵巧炎”是“都”，原稿写成“或”",
  "evidence": [
   "skland:6479409"
  ]
 },
 {
  "guide": "community.030",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "策略选择分歧"
  },
  "replace": [
   [
    "text",
    "而冰雪糕红豆沙与啊噗噜派推荐复奏一本流碰核心",
    "冰雪糕红豆沙推荐复奏一本流碰核心，啊噗噜派丶也用复奏打出了莱塔尼亚成局"
   ]
  ],
  "reason": "啊噗噜派丶的帖子只是复奏莱塔尼亚战报，没有提一本流",
  "evidence": [
   "skland:6477672",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.031",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "在叠层手攻击范围内敌人死亡时叠层",
    "在自身攻击范围内有敌人被击倒时叠层"
   ],
   [
    "需使叠层手攻击范围内有敌人死亡",
    "需使黑键自身攻击范围内有敌人被击倒"
   ],
   [
    "部署需确保叠层手攻击范围内有敌人死亡",
    "部署需确保纯烬艾雅法拉自身攻击范围内有敌人被击倒"
   ]
  ],
  "reason": "一图流里“叠层手”是标签、“攻击范围内敌人死亡叠层”是说明，原稿把两行连读成“叠层手攻击范围内”；按 operators.json，黑键、纯烬艾雅法拉都是自身攻击范围内敌人被击倒时叠层",
  "evidence": [
   "op.char_4046_ebnhlz",
   "op.char_1016_agoat2",
   "skimg:6479427_0"
  ]
 },
 {
  "guide": "community.031",
  "section": "core_idea",
  "op": "edit",
  "match": {
   "text": "莱塔尼亚与叙拉古双大盟约配合极佳"
  },
  "set": {
   "text": "莱塔尼亚与叙拉古双大盟约配合极佳：复奏属于莱塔尼亚/叙拉古/奇迹，特质是本回合首次主动刷新时叠莱塔尼亚、叙拉古层数；精准由空弦、伺夜、黑键提供（原文“核心是复奏……和精准（空弦，伺夜，黑键）”）。作者还“顺手叠了远见”，但自己也不确定是怎么叠的。"
  },
  "reason": "原稿说复奏能“同时激活并叠加莱塔尼亚、叙拉古与精准盟约”；复奏不属于精准，特质也不叠精准",
  "evidence": [
   "op.char_4031_liesel",
   "skland:6479713"
  ]
 },
 {
  "guide": "community.031",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "空弦"
  },
  "set": {
   "role": "精准盟约挂件：作者为黑键准备精准而抓了空弦。空弦属于精准/远见；作者“顺手叠了远见”时自问“是空弦加复奏吗”，复奏不属于远见、特质也不叠远见，具体怎么叠的未知。"
  },
  "reason": "原稿把作者的猜测写成“与复奏联动叠出远见盟约”，与 operators.json 中复奏的盟约和特质不符",
  "evidence": [
   "op.char_332_archet",
   "op.char_4031_liesel",
   "skland:6479713"
  ]
 },
 {
  "guide": "community.031",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "五至六本"
  },
  "replace": [
   [
    "do",
    "可选择升五本碰六本终端（艾雅法拉、予愿安洁莉娜）作为Boss战终结手",
    "可选择升五本碰六本终端（原文没点名；图中“可拿”栏有Ⅵ阶叙拉古终端荒芜拉普兰德、自选的予愿安洁莉娜，以及Ⅳ阶的艾雅法拉作为boss战终端）"
   ]
  ],
  "reason": "艾雅法拉是Ⅳ阶，不是六本终端；原图只写“压力小升五本碰六本终端”，没有点名",
  "evidence": [
   "op.char_180_amgoat",
   "op.char_1038_whitw2",
   "skimg:6479427_0"
  ]
 },
 {
  "guide": "community.031",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "高本终端流"
  },
  "replace": [
   [
    "difference",
    "（艾雅法拉、予愿安洁莉娜）",
    "（原文没点名具体干员）"
   ]
  ],
  "reason": "同上",
  "evidence": [
   "op.char_180_amgoat",
   "skimg:6479427_0"
  ]
 },
 {
  "guide": "community.031",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第1-2回合"
  },
  "replace": [
   [
    "do",
    "抓地灵、折光或安洁莉娜少量叠层过渡开盟约",
    "抓地灵或折光少量叠层过渡开盟约（安洁莉娜是Ⅳ阶，原文只说“过度可拿”，没写在哪个阶段）"
   ],
   [
    "do",
    "复奏可下场卖掉",
    "复奏可下场（原文“无转职不开六莱可下场”；复奏的特质在整备区也生效）"
   ]
  ],
  "reason": "安洁莉娜为Ⅳ阶，不属于一至二本；原文是“可下场”不是“卖掉”，operators.json 中复奏特质注明“此干员在整备区也生效”",
  "evidence": [
   "op.char_291_aglina",
   "op.char_4031_liesel",
   "skimg:6479427_0"
  ]
 },
 {
  "guide": "community.031",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期（一至二本）"
  },
  "listRemove": {
   "operators": [
    "安洁莉娜"
   ]
  },
  "replace": [
   [
    "note",
    "，抓安洁莉娜作为叙拉古叠层手过渡",
    ""
   ]
  ],
  "reason": "安洁莉娜为Ⅳ阶，原文未说明在前期拿",
  "evidence": [
   "op.char_291_aglina",
   "skimg:6479427_0"
  ]
 },
 {
  "guide": "community.031",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "隐藏Boss机制注意"
  },
  "set": {
   "text": "隐藏Boss：作者没打过，原话是“好像要三种伤害破盾”，机制未经核实（未知）。"
  },
  "reason": "原文是不确定的猜测（“好像”），原稿写成确定机制",
  "evidence": [
   "skland:6479713"
  ]
 },
 {
  "guide": "community.032",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "外援与户口转职装备"
  },
  "replace": [
   [
    "text",
    "给编外人员装配“炎国短刀”或“变形同构体”获得大炎户口",
    "给编外人员装配“炎国短刀”+“变形同构体”获得大炎户口（极慕把两件并列为核心装备；按装备表，变形同构体使携带者获得由另一件携带装备决定的盟约，炎国短刀本身没有给盟约的文字）"
   ]
  ],
  "reason": "equipment.json：变形同构体“携带者获得额外盟约（由另一件携带装备而定）”，炎国短刀效果为技能叠攻击力；因月也说“同构体必须和呼吸器装在同一个人身上”。“或”会误导为任一件即可",
  "evidence": [
   "skland:6473903",
   "skland:6480258"
  ]
 },
 {
  "guide": "community.032",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "关于队伍生存保障的分歧"
  },
  "set": {
   "text": "队伍生存保障：极慕首推副盟约「聚合」（活着才有输出；风絮本身就是聚合，再来一个就能开）；冰雪糕红豆沙也写“聚合几乎是必叠的”。两位作者在这一点上没有分歧。"
  },
  "addCites": [
   {
    "post_id": "skland:6473903",
    "quote": "而且，大炎的叠层手风絮就是[聚合]的，只需要再来一个就能开[聚合]了"
   }
  ],
  "reason": "原稿虚构了“另一派主张靠火陈烛煌快速清场”；两条引文都支持聚合",
  "evidence": [
   "skland:6473903",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.032",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "环境与ban位应对"
  },
  "replace": [
   [
    "text",
    "若道中叠层手被ban，可依赖风絮、余稳固底盘，追求上限则依靠黍与高阶转职",
    "有作者在其他叠层手被ban、只精锐了空弦的对局里，核心抓华法琳（FF0）、仇白和余，追求上限则要靠转职和黍"
   ]
  ],
  "addCites": [
   {
    "post_id": "skland:6480459",
    "quote": "核心抓FF0、仇白和余就可以了"
   }
  ],
  "reason": "原文没有提风絮，核心是FF0、仇白、余",
  "evidence": [
   "skland:6480459",
   "alias.char_171_bldsk"
  ]
 },
 {
  "guide": "community.032",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "望"
  },
  "set": {
   "role": "自选干员，mirara推荐放在6本作为最终可选。“望”同时是盟约型策略「黑白相易」的发起人：策略主动效果（消耗1）可把一名干员换成不高于其等阶的【炎】干员，对一阶干员使用必定得到拜松，用来刷精锐奖励——这是策略效果，不是自选干员望的特质。"
  },
  "listRemove": {
   "substitutes": [
    "引星棘刺",
    "帕拉斯"
   ]
  },
  "reason": "原稿把策略「黑白相易」的效果写成自选干员望的能力；替补“引星棘刺、帕拉斯”无出处",
  "evidence": [
   "diy.char_2027_wang",
   "strat.band_yan2",
   "skland:6473903",
   "skimg:6468729_2"
  ]
 },
 {
  "guide": "community.032",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "并搭载神装爆发制胜",
    "爆发制胜（或不转职，直接给赤刃明霄陈带大装备）"
   ],
   [
    "转职奥术并搭载神装完成斩杀",
    "用“同构体”+“奥数法阵”转职奥术完成斩杀"
   ],
   [
    "配合特定神装或奥术转职",
    "配合大装备或奥术转职"
   ],
   [
    "高阶通用神装与策略装备",
    "高阶通用装备与策略装备"
   ]
  ],
  "reason": "素材里大炎相关帖子没有“神装”说法；原文是“同构体”+“奥数法阵”转职，红豆沙则说转职不如给火陈带大装备",
  "evidence": [
   "skimg:6468812_0",
   "skland:6479409"
  ]
 },
 {
  "guide": "community.032",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "森蚺·跳本之王"
  },
  "replace": [
   [
    "difference",
    "前期直升2本搜电话找“暴躁铁皮”",
    "暴躁铁皮第1回合由森蚺策略直接给；冰雪糕红豆沙的做法是开局上2本无脑搜电话，凑更多暴躁铁皮合成金卡（mirara的跳本路线没有提电话）"
   ]
  ],
  "reason": "暴躁铁皮由指令第1回合赠送，搜电话是为了凑更多张合金；两位作者的升本节奏不同",
  "evidence": [
   "strat.band_mech",
   "skland:6479409",
   "skimg:6470062_0"
  ]
 },
 {
  "guide": "community.033",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期"
  },
  "replace": [
   [
    "note",
    "凑出3精准+3奥术框架",
    "凑出3精准+3奥术框架（原文没写中期由谁凑3奥术；这里列出的干员只有霍尔海雅属于奥术，前期的卡达也是奥术）"
   ]
  ],
  "reason": "bond-count 标记（奥术 3 vs 1）属实：宁晓梦只写“凑出3精准+3奥术的基础框架”，未列干员；列出的承曦格雷伊、空弦、华法琳、塞雷娅都不是奥术",
  "evidence": [
   "skland:6479900",
   "op.char_4027_heyak",
   "op.char_328_cammou"
  ]
 },
 {
  "guide": "community.033",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期"
  },
  "listRemove": {
   "operators": [
    "克洛丝"
   ]
  },
  "reason": "克洛丝不在本赛季干员名单（operators.json），原文举例本赛季抓不到",
  "evidence": [
   "skland:6479900"
  ]
 },
 {
  "guide": "community.033",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第1-4回合"
  },
  "replace": [
   [
    "do",
    "顺手抓取卡达、克洛丝、灰喉等低费过渡卡",
    "顺手抓取卡达、灰喉等低费过渡卡（宁晓梦原文还举了克洛丝，但她不在本赛季名单里）"
   ]
  ],
  "reason": "同上",
  "evidence": [
   "skland:6479900"
  ]
 },
 {
  "guide": "community.033",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第10回合后"
  },
  "replace": [
   [
    "do",
    "为高台C位购买狙击镜、法穿水晶与红色真伤药瓶",
    "为高台C位购买狙击镜（宁晓梦另提的“法穿水晶”“红色真伤药瓶”不在本赛季装备表中，对应哪件未知）"
   ]
  ],
  "reason": "equipment.json 本赛季 70 件装备中没有这两个名字",
  "evidence": [
   "skland:6479900"
  ]
 },
 {
  "guide": "community.033",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "红色真伤药瓶"
  },
  "set": {
   "text": "红色真伤药瓶 & 法穿水晶：宁晓梦称这两件是破甲核心，给逻各斯或艾雅法拉带上。本赛季装备表里没有这两个名字，对应哪件装备未知。"
  },
  "reason": "equipment.json 中无此二物",
  "evidence": [
   "skland:6479900"
  ]
 },
 {
  "guide": "community.033",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "回转机"
  },
  "set": {
   "text": "回转机（减技力）：宁晓梦称配合5精锐（绝技盟约：在场5名精锐干员时技力消耗-30%），让逻各斯和纯烬艾雅法拉技能几乎无缝衔接。本赛季装备表里没有“回转机”，对应哪件装备未知。"
  },
  "reason": "equipment.json 中无“回转机”；绝技效果见 bonds.json bond.suntShip",
  "evidence": [
   "skland:6479900"
  ]
 },
 {
  "guide": "community.033",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "地面防线分歧"
  },
  "replace": [
   [
    "text",
    "面对高抗或远程怪必须依赖塞雷娅承伤与真伤药瓶破局",
    "要保护后排不被远程狙杀或AOE溅射，魔抗极高的怪要靠“真伤药瓶”（装备名未知）或逻各斯的机制，前排扛不住就尽早拉出塞雷娅"
   ]
  ],
  "addCites": [
   {
    "post_id": "skland:6479900",
    "quote": "如果遇到魔抗极高的怪，必须依赖真伤药瓶或逻各斯的机制来打"
   }
  ],
  "reason": "原稿把“远程狙杀”和“魔抗极高”两条不同的应对混在一起，并加上原文没有的“塞雷娅承伤破局”",
  "evidence": [
   "skland:6479900"
  ]
 },
 {
  "guide": "community.033",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "策略选择分歧"
  },
  "replace": [
   [
    "text",
    "复奏（吃利息一本流碰核心）",
    "复奏（一本流碰核心）"
   ]
  ],
  "reason": "“吃利息”无出处；复奏的指令「二重奏」效果是每回合首次晋升时多一次晋升奖励",
  "evidence": [
   "skland:6479409",
   "strat.band_bonus"
  ]
 },
 {
  "guide": "community.033",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "森蚺铁皮保血流"
  },
  "replace": [
   [
    "difference",
    "上2本搜暴躁铁皮（电话）与云迹",
    "上2本无脑搜电话（凑暴躁铁皮合金），只拿云迹和凑灵巧奇迹户口的卡"
   ]
  ],
  "reason": "“暴躁铁皮（电话）”把装备与干员混为一谈；原文“玩森蚺开局上2无脑搜电话，只拿云迹和凑灵巧奇迹户口的”",
  "evidence": [
   "skland:6479409"
  ]
 }
]
```
