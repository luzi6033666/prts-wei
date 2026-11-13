# Phase 5 攻略复查（第2组）：guide.015、guide.017–guide.023

复查人：guide-review-2　日期：2026-11-13　范围：data/curated/regulation-s1/guides.json 中 8 篇攻略。只读复查，未改动任何项目文件；下面的更正条目是**提议**，尚未写入 raw/community/guides/overrides.json。

## 方法

- 逐篇通读 guides.json 条目（summary、applicable、core_idea、lineups、timeline、key_operators、equipment、placement、variants、cautions、videos、credits），每条实质性陈述都对照所引帖子全文（raw/community/corpus/corpus_index.json）和游戏数据（operators / bonds / strategies / equipment / diy.json）。
- 昵称以 data/curated/regulation-s1/aliases.json 为准；词典里没有的昵称一律标“未确认”，不猜全名。
- 更正条目按 scripts/research/agy_guides.py 的 load_overrides / apply_overrides 格式编写，作用于 raw/community/guides/community.0NN.out（字段路径按 guides.json 下标标注，二者顺序一致）。
- 校验（全部在 /tmp 进行，没有写项目文件）：① load_overrides 通过（evidence id 全部存在，新增引文全部逐字命中原帖）；② 对 8 个 .out 逐条 apply_overrides：61 条全部命中，0 条 stale；③ 所有 gameRefs 引文均为对应实体字段的子串；④ 把这 61 条与现有 40 条合并后跑 verify --dry：overrides_applied 101、overrides_stale 0、game_refs_invalid 0，937 条全部保留，completeness 不变（full 30 / partial 3），这 8 篇没有新增 checkIssues，视频列表与标签也不变。

## 自动检查（issues）的结论

这 8 篇在当前 guides.json 和 raw/community/guides/checks.json 中都**没有** checkIssues（issues 为空），所以没有需要判定真伪的自动告警。但自动检查漏掉了几类真实问题：

- guide.015 成型阵容声称“3不屈”，实际只有2名，因为正文含“转职”，CONVERT 规则把整条阵容跳过了。
- 没有检查阵容人数：guide.017/018 成型列了9人，guide.021/022/023 列了10人，但默认最多部署8人（人事部文档“最大可部署人数变为9”）。建议加一条人数检查：超过8人且未提人事部文档时标出。
- 盟约归属检查漏掉了“补充X、Y凑齐精准与奥术”这种句式（guide.017 中期），以及“构建精准、灵巧盟约基础”这种描述式说法（guide.020 云迹）。

## 汇总

| 攻略 | 名称 | 结论 | 缺陷数 | 更正条目数 |
|---|---|---|---|---|
| guide.015 | 卡西米尔体系 | minor | 4 | 4 |
| guide.017 | 伊比利亚体系 | severe | 9 | 11 |
| guide.018 | 阿戈尔体系 | severe | 5 | 8 |
| guide.019 | 谢拉格体系 | severe | 8 | 9 |
| guide.020 | 精灵奥莱塔尼亚 | minor | 3 | 4 |
| guide.021 | 萨尔贡体系 | severe | 9 | 11 |
| guide.022 | 变形者维多利亚 | severe | 7 | 8 |
| guide.023 | 复奏萨尔贡/乌萨斯 | severe | 3 | 6 |

合计：severe 6 篇、minor 2 篇、ok 0 篇；缺陷 48 处；更正条目 61 条（下文 JSON 编号 #0–#60，按数组顺序）。

## guide.015 卡西米尔体系（community.015）— minor

主体（玛恩纳终端、砾叠不屈/卡西米尔、3不屈回技力、卡屈大丑变种、6卡分歧）与原帖和游戏数据一致；问题集中在阵容计数和几处引文错配。

### 015-1　lineups[2].note（成型）

- 问题：正文“终局达成6卡西米尔3突袭3不屈”，列出的8人中不屈只有砾、史尔特尔2名（卡西米尔7名，突袭3名）。自动 bond-count 检查因正文含“转职”被整条跳过，没有标出。
- 证据：operators.json：砾【卡西米尔/不屈】、史尔特尔【突袭/不屈】，其余6人均无不屈；skimg:6479693_0“后期隐匿 + 42配合本家吃3不屈效果”；skimg:6475653_0“如果转职球多的话，可以考虑转三不屈”
- 更正：#0

```json
{
 "guide": "community.015",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "replace": [
  [
   "note",
   "突袭转职球给锏。",
   "突袭转职球给锏。按 operators.json，表中只有砾、史尔特尔两名不屈（卡西米尔有7名、突袭3名），第三个不屈要靠转职或换人：一图流写“后期隐匿 + 42配合本家吃3不屈效果”（“隐匿”疑指隐德来希【灵巧/不屈】，未确认），另一作者写“如果转职球多的话，可以考虑转三不屈”。"
  ]
 ],
 "addCites": [
  {
   "post_id": "skimg:6479693_0",
   "quote": "后期隐匿 + 42配合本家吃3不屈效果"
  },
  {
   "post_id": "skimg:6475653_0",
   "quote": "如果转职球多的话，可以考虑转三不屈"
  }
 ],
 "reason": "成型阵容正文声称3不屈，但列出的8人里只有砾、史尔特尔属于不屈（自动盟约计数因正文含“转职”被跳过）",
 "evidence": [
  "skimg:6479693_0",
  "skimg:6475653_0",
  "op.char_237_gravel",
  "op.char_350_surtr",
  "op.char_4010_etlchi"
 ]
}
```

### 015-2　lineups[1].note（中期）

- 问题：“升3至4本搜寻玛恩纳与瑕光”引的是“找到□乐小姐和瑕光才是重心”。□乐小姐是缺字，按另一帖“对不起，石乐小姐”的叫法疑为砾，说的不是玛恩纳。时间线 timeline[2] 已正确写成“重点找瑕光和砾”，两处自相矛盾。
- 证据：skimg:6479693_0“找到□乐小姐和瑕光才是重心”；skland:6476593“（对不起，石乐小姐，但我真的很想赢）”；alias.char_237_gravel
- 更正：#1

```json
{
 "guide": "community.015",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "中期"
 },
 "replace": [
  [
   "note",
   "升3至4本搜寻玛恩纳与瑕光",
   "三本重点找瑕光和“□乐小姐”（一图流原图缺一字，另一帖称砾为“石乐小姐”，疑为砾，未确认），最晚八回合升4本找玛恩纳"
  ]
 ],
 "reason": "引文“找到□乐小姐和瑕光才是重心”说的是□乐小姐（疑为石乐=砾）与瑕光，不是玛恩纳；玛恩纳出自“最晚八回合升4本找叔叔”",
 "evidence": [
  "skimg:6479693_0",
  "skimg:6475653_0",
  "skland:6476593",
  "alias.char_237_gravel"
 ]
}
```

### 015-3　key_operators[2].substitutes（瑕光→铸铁）

- 问题：铸铁被列为瑕光的替代，但原文是两人一起上；铸铁只属突袭，不属卡西米尔，不能替代瑕光的卡西米尔户口。
- 证据：skimg:6476106_2“前期铸铁+瑕光激活盟约叠”；skland:6476593“前期没有174，用铸铁配合瑕光叠层就行”；op.char_333_sidero【突袭】
- 更正：#2

```json
{
 "guide": "community.015",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "瑕光"
 },
 "listRemove": {
  "substitutes": [
   "铸铁"
  ]
 },
 "reason": "原文“前期铸铁+瑕光激活盟约叠”“前期没有174，用铸铁配合瑕光叠层就行”是两人一起上，不是互相替代；铸铁只属突袭、不属卡西米尔",
 "evidence": [
  "skimg:6476106_2",
  "skland:6476593",
  "op.char_333_sidero",
  "op.char_423_blemsh"
 ]
}
```

### 015-4　cautions[2].text

- 问题：原稿写“会导致砾无法送死”，原帖作者送的是玛恩纳（烧血地板），说的是所有人都送不掉。
- 证据：skland:6479444“放老马上去死了正好触发不屈”“别说老马了，一个人都送不掉，连卡西米尔羁绊都触发不了”
- 更正：#3

```json
{
 "guide": "community.015",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "切忌过度治疗砾"
 },
 "set": {
  "text": "需要送死叠层时别过度治疗：有作者把玛恩纳放在烧血地板上送死触发不屈，结果 boss 战队友的纯烬艾雅法拉（奶羊）一开大，“一个人都送不掉，连卡西米尔羁绊都触发不了”；另一作者提醒不屈亮起后给砾喂源石溶剂、不要奶她，让她多部署叠层。"
 },
 "reason": "skland:6479444 说的是作者送玛恩纳（“别说老马了，一个人都送不掉”），原稿改成了“砾无法送死”",
 "evidence": [
  "skland:6479444",
  "skland:6479524",
  "alias.char_1016_agoat2"
 ]
}
```

## guide.017 伊比利亚体系（community.017）— severe

把策略「出航时刻」的效果写成了干员引星棘刺的能力；中期把流明、华法琳写成精准/奥术来源；Ban 位建议无出处；主线混入二本坚守变种（苯伊双呱）。

### 017-1　key_operators[0].role（引星棘刺）

- 问题：把发起人当成干员：“4人盟约技能可消耗1费将商店干员定向转换为伊比利亚干员”是策略「出航时刻」（发起人引星棘刺）的效果，不是干员特质；干员特质是休整期结束时伊比利亚/迅捷层数+12（精锐+24）。
- 证据：strategies.json strat.band_iberia「出航时刻」“【伊比利亚】盟约激活人数达到4时解锁 拖拽使用（消耗1）……替换为不高于该干员等阶的【伊比利亚】干员”；op.char_1039_thorn2 trait.base“<休整期结束时>使已激活的【伊比利亚】【迅捷】层数+12”
- 更正：#4

```json
{
 "guide": "community.017",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "引星棘刺"
 },
 "set": {
  "role": "体系终极核心与叠层核心（Ⅵ阶，伊比利亚/迅捷）：特质为休整期结束时使已激活的【伊比利亚】【迅捷】层数+12（精锐后+24）。“伊比利亚4人解锁、花1资金把商店干员换成伊比利亚干员”是她发起的策略「出航时刻」的效果，不是干员特质。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_1039_thorn2",
   "field": "trait.base",
   "quote": "<休整期结束时>使已激活的【伊比利亚】【迅捷】层数+12"
  },
  {
   "entityId": "op.char_1039_thorn2",
   "field": "trait.elite",
   "quote": "<休整期结束时>使已激活的【伊比利亚】【迅捷】层数+24"
  }
 ],
 "reason": "发起人被当成干员：原稿把策略「出航时刻」（发起人引星棘刺）的4人解锁指令写成了干员引星棘刺的能力",
 "evidence": [
  "op.char_1039_thorn2",
  "strat.band_iberia",
  "skimg:6477445_1"
 ]
}
```

### 017-2　core_idea[1].text、timeline[4].do

- 问题：同上，写成“核心盟约技能选择引星棘刺”“利用引星棘刺4人技能”；timeline[4] 其余步骤来自昆图斯扎针路线（mirara），两种策略只能选一个。
- 证据：strat.band_iberia；strat.band_mess（昆图斯「不稳定要素」）；skimg:6470932_0“迦拉克隆（伊比利亚版）昆图斯扎针运营”
- 更正：#5、#6

```json
{
 "guide": "community.017",
 "section": "core_idea",
 "op": "edit",
 "match": {
  "text": "核心盟约技能选择引星棘刺"
 },
 "replace": [
  [
   "text",
   "核心盟约技能选择引星棘刺（4人解锁）",
   "核心策略可选「出航时刻」（发起人引星棘刺，伊比利亚4人解锁）"
  ]
 ],
 "reason": "这是策略（strat.band_iberia），不是干员引星棘刺的技能",
 "evidence": [
  "strat.band_iberia",
  "skimg:6477445_1"
 ]
},
{
 "guide": "community.017",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第11-13回合"
 },
 "replace": [
  [
   "do",
   "利用引星棘刺4人技能将商店高阶干员转为伊比利亚干员凑齐6人",
   "若开局选的是策略「出航时刻」（发起人引星棘刺，与昆图斯扎针路线二选一），可用它把商店高阶干员换成伊比利亚干员凑齐6人"
  ]
 ],
 "reason": "同上：4人解锁的换人指令属于策略「出航时刻」；本条其余步骤取自昆图斯扎针路线（mirara），两种策略不能同时选",
 "evidence": [
  "strat.band_iberia",
  "strat.band_mess",
  "skimg:6470932_0",
  "skimg:6477445_1"
 ]
}
```

### 017-3　lineups[1].note（中期）

- 问题：盟约归属错误：“逐步补充流明、华法琳凑齐精准与奥术副盟约”。流明=伊比利亚/聚合，华法琳=灵巧/聚合，都不属精准或奥术；该阶段奥术只有霍尔海雅1名。
- 证据：operators.json op.char_4042_lumen、op.char_171_bldsk、op.char_4027_heyak【奥术/精准】；skimg:6476456_1 中期“流明 霍尔海雅 华法琳 | 记得叠奥术/精准”
- 更正：#7

```json
{
 "guide": "community.017",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "中期"
 },
 "replace": [
  [
   "note",
   "逐步补充流明、华法琳凑齐精准与奥术副盟约",
   "原图中期另列流明、华法琳（二者都属聚合，不属精准或奥术），提示“记得叠奥术/精准”；奥术、精准来自霍尔海雅（奥术/精准），精准另有旅骨、空弦"
  ]
 ],
 "reason": "盟约归属错误：流明=伊比利亚/聚合，华法琳=灵巧/聚合，二者都不能“凑齐精准与奥术”",
 "evidence": [
  "op.char_4042_lumen",
  "op.char_171_bldsk",
  "op.char_4027_heyak",
  "skimg:6476456_1"
 ]
}
```

### 017-4　lineups[0]（前期）、timeline[0].do

- 问题：主线混入二本坚守变种：摆渡人、“优先找蛇屠箱蓝毒瑰盐”出自苯伊双呱；前期列出的人里坚守只有摆渡人1名，note 却写“配合坚守与精准盟约”；“不主动D牌攒钱”无出处。
- 证据：skimg:6472686_0“待在一本碰对子就行，优先找蛇屠箱蓝毒瑰盐，三坚守齐了上二”；skimg:6470932_1“出三连可以冻上，升本贪一手对高本干员然后等扎针”
- 更正：#8、#9

```json
{
 "guide": "community.017",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "前期"
 },
 "listRemove": {
  "operators": [
   "摆渡人"
  ]
 },
 "replace": [
  [
   "note",
   "依靠蓝毒、旅骨配合坚守与精准盟约稳健过渡",
   "依靠蓝毒、旅骨稳住前期，旅骨与空弦可开出2精准"
  ]
 ],
 "reason": "摆渡人来自苯伊双呱（二本坚守变种）；主线前期列出的干员里坚守只有摆渡人1名，开不出坚守",
 "evidence": [
  "skimg:6472686_0",
  "op.char_4166_varkis",
  "op.char_4232_hbound",
  "op.char_332_archet"
 ]
},
{
 "guide": "community.017",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第1-2回合"
 },
 "replace": [
  [
   "do",
   "出三连先冻结等升本贪高阶干员，不主动D牌攒钱。",
   "出三连可以冻上，升本贪一手对高本干员然后等扎针（mirara）；“优先找蛇屠箱蓝毒瑰盐”出自苯伊双呱二本坚守变种。"
  ]
 ],
 "reason": "“不主动D牌攒钱”无出处；摆渡人/瑰盐/蓝毒的优先级引自二本坚守变种，混进了主线",
 "evidence": [
  "skimg:6470932_1",
  "skimg:6472686_0"
 ]
}
```

### 017-5　lineups[2]（成型）

- 问题：列了9人：爆爆一图流成型阵容为8人且不含引星棘刺，引星棘刺来自另一张图；9人同时上场需人事部文档。
- 证据：skimg:6476456_2（8名：蓝毒、瑰盐、旅骨、霍尔海雅、流明、棘刺、逻各斯、纯烬艾雅法拉）；equipment.json 人事部文档“装备时销毁，最大可部署人数变为9”；skland:6480881“如果你能找到人事部档案让队伍变成9个人”
- 更正：#10

```json
{
 "guide": "community.017",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "replace": [
  [
   "note",
   "9回合升5本、11回合升6本；",
   "9回合升5本、11回合升6本；表中9人：爆爆一图流的成型阵容为8人（不含引星棘刺），引星棘刺取自其后期升本表，9人同时上场需人事部文档；"
  ]
 ],
 "reason": "成型阵容列了9人，超过默认可部署人数（人事部文档才能把最大可部署人数变为9）；第9人是从另一张图拼进来的",
 "evidence": [
  "skimg:6476456_2",
  "skimg:6476456_1",
  "skland:6480881"
 ]
}
```

### 017-6　cautions[4].text

- 问题：“若坚守被ban，可转走奥术、迅捷或聚合路线；若伊比利亚核心被ban则不可强玩”在素材中没有出处，所引原文只是二本坚守变种的适用范围。
- 证据：skimg:6472686_0“坚守助力伊比利亚没ban就行，一到十三回合稳兜”
- 更正：#11

```json
{
 "guide": "community.017",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "Ban位应对"
 },
 "set": {
  "text": "Ban 位（苯伊双呱二本坚守变种）：作者写坚守、助力、伊比利亚没被ban就行，一到十三回合稳兜。"
 },
 "reason": "原稿“若坚守被ban，可转走奥术、迅捷或聚合路线；若伊比利亚核心被ban则不可强玩”在素材中没有出处；所引原文只说“坚守助力伊比利亚没ban就行”",
 "evidence": [
  "skimg:6472686_0"
 ]
}
```

### 017-7　cautions[2].text

- 问题：“必须开启聚合或坚守小羁绊”中的“或坚守”是添加的，原文只说聚合。（“伊比利亚自身缺少重装前排”无出处，但与 operators.json 一致：伊比利亚10人无重装，保留。）
- 证据：bili:BV1uXWV6mEK5“打boss不开聚合根本活不下来，理想情况要把小羁绊都打开”
- 更正：#12

```json
{
 "guide": "community.017",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "生存与前排短板"
 },
 "replace": [
  [
   "text",
   "打Boss必须开启聚合或坚守小羁绊提供减伤与治疗",
   "有作者称“打boss不开聚合根本活不下来”（3聚合给范围内干员庇护），理想情况要把小羁绊都打开"
  ]
 ],
 "reason": "原文只说聚合，“或坚守”是添加的",
 "evidence": [
  "bili:BV1uXWV6mEK5"
 ]
}
```

### 017-8　applicable

- 问题：“伊比利亚及坚守未被ban”取自二本坚守变种；“无需自选干员”无出处。
- 证据：skimg:6470932_0 适用范围“扎针出 旅骨、霍尔海雅、棘刺、塞雷娅、棘刺、星棘、夕 可玩”；skimg:6472686_0
- 更正：#13

```json
{
 "guide": "community.017",
 "section": "applicable",
 "op": "set",
 "value": "核心策略可选「出航时刻」（发起人引星棘刺）或昆图斯扎针；mirara 的扎针路线适用范围是“扎针出旅骨、霍尔海雅、棘刺、塞雷娅、星棘、夕可玩”；苯伊双呱（二本坚守变种）要求坚守、助力、伊比利亚没被ban。",
 "reason": "原稿“伊比利亚及坚守未被ban”取自二本坚守变种；“无需自选干员”无出处",
 "evidence": [
  "skimg:6470932_0",
  "skimg:6472686_0",
  "strat.band_iberia",
  "strat.band_mess"
 ]
}
```

### 017-9　placement[0].text

- 问题：“切勿相邻放置”是添加的，原文只说二者无法配合。
- 证据：skimg:6470932_0“注意！注意！塞雷娅与旅骨无法配合！千万注意！”
- 更正：#14

```json
{
 "guide": "community.017",
 "section": "placement",
 "op": "edit",
 "match": {
  "text": "旅骨叠层摆位"
 },
 "replace": [
  [
   "text",
   "千万注意塞雷娅无法与旅骨配合，切勿相邻放置。",
   "千万注意塞雷娅无法与旅骨配合（原文未说明原因）。"
  ]
 ],
 "reason": "原文只说“塞雷娅与旅骨无法配合”，“切勿相邻放置”是添加的",
 "evidence": [
  "skimg:6470932_0"
 ]
}
```

## guide.018 阿戈尔体系（community.018）— severe

吞噬机制、克莱门莎终端、食物链站位都对；但成型阵容把两位作者拼成9人，“歌蒂是无敌经济”被张冠李戴给灵巧一图流，昵称“蒂蒂”被直接定为斯卡蒂。

### 018-1　lineups[2]（成型）、key_operators[5].role（帕拉斯）

- 问题：9人=苏祁风推荐的8人（去掉优等生）+另一作者的罗比菈塔，超过默认可部署人数；“浊心斯卡蒂提供聚合”——表中聚合只有她1名；“帕拉斯置于主C后方增伤”——帕拉斯特质是叠层。
- 证据：skimg:6470892_0“推荐阵容有9人，Pith策略去掉蒂蒂，其他策略去掉优等生”；skland:6480881“最后阵容固定位置是 浊蒂 克莱门莎 安哲拉 深巡 水月 罗比菈塔 云迹”；op.char_485_pallas trait.base
- 更正：#15、#16

```json
{
 "guide": "community.018",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "listRemove": {
  "operators": [
   "罗比菈塔"
  ]
 },
 "replace": [
  [
   "note",
   "浊心斯卡蒂提供聚合与攻击转化，帕拉斯置于主C后方增伤。",
   "浊心斯卡蒂被克莱门莎吞噬后把攻击力按比例转给她（表中聚合只有她1名，开不出聚合）；帕拉斯放在克莱门莎后面，用特质给身前一格叠层。这是苏祁风推荐9人去掉优等生后的8人（非Pith策略）。"
  ]
 ],
 "reason": "原稿9人=苏祁风的8人+另一作者的罗比菈塔，超过默认可部署人数；苏祁风原文“推荐阵容有9人，Pith策略去掉蒂蒂，其他策略去掉优等生”；帕拉斯特质是叠层不是增伤",
 "evidence": [
  "skimg:6470892_0",
  "skland:6480881",
  "op.char_485_pallas",
  "op.char_1012_skadi2"
 ]
},
{
 "guide": "community.018",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "帕拉斯"
 },
 "replace": [
  [
   "role",
   "可置于克莱门莎身后提供增益",
   "可放在克莱门莎身后，特质（休整期结束时使自身及身前一格干员已激活的盟约层数+9）给克莱门莎叠层"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_485_pallas",
   "field": "trait.base",
   "quote": "<休整期结束时>使自身以及身前一格干员已激活的盟约层数+9"
  }
 ],
 "reason": "帕拉斯在本赛季的特质是给自身及身前一格叠层",
 "evidence": [
  "op.char_485_pallas",
  "skland:6480881"
 ]
}
```

### 018-2　key_operators[4].role（歌蕾蒂娅）

- 问题：经济评价来自“Pith零经济，歌蒂是无敌经济”，这是在比较开局策略（Pith 策略 vs 歌蕾蒂娅发起的「猎人战法」），不是干员特质；干员特质是同一行3人时给阿戈尔干员。
- 证据：bili:BV1puWT6XERh；skland:6480881“2.代理人选择 食腐之蝶与歌蕾蒂娅两个盟约……歌蕾蒂娅：优秀的找卡机制，四本之后一块钱稳定找到一张阿戈尔”；op.char_474_glady trait.base；alias.char_474_glady 注“歌蒂策略”指该策略
- 更正：#17

```json
{
 "guide": "community.018",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "歌蕾蒂娅"
 },
 "set": {
  "role": "5阶阿戈尔干员，凑6阿戈尔的拼图之一；特质：进入休整期时若同一行有3名干员，获得1个幽灵鲨、安哲拉、深巡或斯卡蒂。“Pith零经济，歌蒂是无敌经济”是在比较开局策略，更可能指她发起的策略「猎人战法」（另一作者：“四本之后一块钱稳定找到一张阿戈尔”），未确认。"
 },
 "addCites": [
  {
   "post_id": "skland:6480881",
   "quote": "歌蕾蒂娅：优秀的找卡机制，四本之后一块钱稳定找到一张阿戈尔"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_474_glady",
   "field": "trait.base",
   "quote": "<进入休整期时>若同一行有3名干员，获得1个幽灵鲨、安哲拉、深巡或斯卡蒂"
  }
 ],
 "reason": "发起人与干员混淆：经济评价出自 Pith 策略与歌蒂策略的比较（6480881 把歌蕾蒂娅列为“代理人”即策略）",
 "evidence": [
  "op.char_474_glady",
  "strat.band_egir",
  "bili:BV1puWT6XERh",
  "skland:6480881",
  "alias.char_474_glady"
 ]
}
```

### 018-3　cautions[0].text

- 问题：作者张冠李戴：“灵巧一图流视歌蕾蒂娅为经济支柱、浊蒂为聚合与增伤核心”——经济那句出自 bili:BV1puWT6XERh 直播切片，苏祁风一图流没有这些话。
- 证据：skimg:6470892_0 全文；bili:BV1puWT6XERh 标题
- 更正：#18

```json
{
 "guide": "community.018",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "歌蕾蒂娅与浊心斯卡蒂去留"
 },
 "set": {
  "text": "【作者分歧：歌蕾蒂娅与浊心斯卡蒂去留】灵巧一图流（苏祁风）把歌蕾蒂娅、浊心斯卡蒂列在推荐干员里；不屈流作者认为本家歌蕾蒂娅作为提供经济的干员在5本太晚，中后期她给的随机干员也大多用不上，并舍弃浊心斯卡蒂走全地面阵容。直播切片“Pith零经济，歌蒂是无敌经济”比较的是开局策略，不是灵巧一图流的观点。"
 },
 "reason": "作者张冠李戴：“歌蒂是无敌经济”出自 bili:BV1puWT6XERh（直播切片），不是灵巧一图流；“浊蒂为聚合与增伤核心”也不是苏祁风原话",
 "evidence": [
  "skimg:6470892_0",
  "skland:6475618",
  "bili:BV1puWT6XERh"
 ]
}
```

### 018-4　variants[2].difference、cautions[3].text

- 问题：“蒂蒂”被直接写成斯卡蒂：“Pith策略去掉蒂蒂”“蒂蒂3……有bug回不了血”。“蒂蒂”不在昵称词典；同一作者（十七鸣）另一视频写“浊蒂3技能没办法保活自己”，更像指浊心斯卡蒂。标为未确认。
- 证据：skimg:6470892_0；bili:BV1frWb6gEHD“8.蒂蒂3和卫一期一样，有bug回不了血”；bili:BV1EaW16HEAc“浊蒂3技能没办法保活自己”
- 更正：#19、#20

```json
{
 "guide": "community.018",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "Pith灵巧阿戈尔"
 },
 "replace": [
  [
   "difference",
   "阵容去掉斯卡蒂",
   "阵容去掉“蒂蒂”（原文昵称，指斯卡蒂还是浊心斯卡蒂未确认）"
  ]
 ],
 "reason": "原文“Pith策略去掉蒂蒂”；“蒂蒂”不在昵称词典，同一批素材里“蒂蒂3”更像浊心斯卡蒂，不能直接写成斯卡蒂",
 "evidence": [
  "skimg:6470892_0",
  "bili:BV1frWb6gEHD",
  "bili:BV1EaW16HEAc"
 ]
},
{
 "guide": "community.018",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "实战陷阱与Bug"
 },
 "replace": [
  [
   "text",
   "另外斯卡蒂3技能存在无法回血的Bug",
   "另有作者提到“蒂蒂3”有bug回不了血（同一作者另一视频写“浊蒂3技能没办法保活自己”，“蒂蒂”疑指浊心斯卡蒂，未确认）"
  ]
 ],
 "addCites": [
  {
   "post_id": "bili:BV1EaW16HEAc",
   "quote": "浊蒂3技能没办法保活自己"
  }
 ],
 "reason": "“蒂蒂”被直接当成斯卡蒂；同一作者（十七鸣）另一视频说的是浊蒂（浊心斯卡蒂）3技能",
 "evidence": [
  "bili:BV1frWb6gEHD",
  "bili:BV1EaW16HEAc",
  "alias.char_1012_skadi2"
 ]
}
```

### 018-5　equipment[1].text、timeline[0].do

- 问题：不屈变种（优等生不屈阿戈尔）的内容混进主线：源石溶剂/不屈弹射器给砾、风丸；开局抓折桠/摆渡人。主线灵巧阿戈尔不用砾、风丸。
- 证据：skland:6475618“原石溶剂、不屈弹射器一定要拿，给砾、风丸提升效率”；skimg:6475618_1；skimg:6470892_0“前期找不到阿戈尔的就可以先找灵巧、不屈的叠起来”
- 更正：#21、#22

```json
{
 "guide": "community.018",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "前期叠层工具人必拿"
 },
 "replace": [
  [
   "text",
   "前期叠层工具人必拿",
   "（优等生不屈变种）前期叠层工具人必拿"
  ]
 ],
 "reason": "源石溶剂/不屈弹射器给砾、风丸只出现在优等生不屈阿戈尔（skland:6475618），主线灵巧阿戈尔不用砾、风丸",
 "evidence": [
  "skland:6475618"
 ]
},
{
 "guide": "community.018",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第1-3回合"
 },
 "replace": [
  [
   "do",
   "开局抓取霜叶、折桠/摆渡人等叠层或战力牌",
   "开局先找灵巧、不屈干员叠起来（霜叶等；折桠/摆渡人出自优等生不屈变种）"
  ]
 ],
 "reason": "折桠/摆渡人是不屈变种的开局，主线一图流只写“前期找不到阿戈尔的就可以先找灵巧、不屈的叠起来”",
 "evidence": [
  "skimg:6470892_0",
  "skimg:6475618_1"
 ]
}
```

## guide.019 谢拉格体系（community.019）— severe

适用范围编造了“推荐策略选择缪缪盟约、绝境作战”；灵知的定位是编的（本赛季特质是找谢拉格牌）；把同图伊比利亚栏的旅骨塞进谢拉格中期阵容。

### 019-1　applicable

- 问题：“推荐策略选择缪缪盟约，适用于绝境作战等高难模式”无出处：原图适用范围为“暂无适用范围说明”；“缪缪盟约给的转职球”说的是转职球来源，缪尔赛思的策略「至纯凝结」是精锐化，不给转职球。
- 证据：skimg:6467954_0“暂无适用范围说明”；strat.band_upgrade「至纯凝结」“立即使该干员晋升为精锐干员”；op.char_249_mlyss trait.base“<获得时>获得一个“变形同构体””
- 更正：#23

```json
{
 "guide": "community.019",
 "section": "applicable",
 "op": "set",
 "value": "一图流未写适用范围（原图“暂无适用范围说明”）；核心是任意三精准+初雪/圣聆初雪叠层+耶拉给不融冰，无需六谢拉格。",
 "reason": "原稿“推荐策略选择缪缪盟约，适用于绝境作战等高难模式”无出处：原文只说“配合缪缪盟约给的转职球”，缪尔赛思的策略「至纯凝结」是精锐化而不是转职；“绝境作战”也未出现",
 "evidence": [
  "skimg:6467954_0",
  "strat.band_upgrade",
  "op.char_249_mlyss"
 ]
}
```

### 019-2　equipment[1].text、timeline[2].do

- 问题：“转职球由缪缪盟约策略提供”——转职来源写成了策略。
- 证据：同上
- 更正：#24、#25

```json
{
 "guide": "community.019",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "转职球（专职蛋）"
 },
 "set": {
  "text": "转职球（专职蛋）：一图流写“配合缪缪盟约给的转职球”。按游戏数据，转职用的变形同构体来自干员缪尔赛思（缪缪）的特质（获得时获得一个变形同构体），她发起的策略「至纯凝结」是让一名干员立即精锐化，不给转职球。给精准干员转谢拉格后可享受谢拉格盟约加成。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_249_mlyss",
   "field": "trait.base",
   "quote": "<获得时>获得一个“变形同构体”"
  }
 ],
 "reason": "原稿“由缪缪盟约策略提供”把转职来源写成了策略",
 "evidence": [
  "op.char_249_mlyss",
  "strat.band_upgrade",
  "alias.char_249_mlyss",
  "skimg:6467954_0"
 ]
},
{
 "guide": "community.019",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "后期阶段"
 },
 "replace": [
  [
   "do",
   "利用缪缪盟约获取的转职球",
   "利用缪缪（缪尔赛思）给的转职球"
  ]
 ],
 "reason": "同上，转职球来自干员缪尔赛思",
 "evidence": [
  "op.char_249_mlyss",
  "alias.char_249_mlyss"
 ]
}
```

### 019-3　key_operators[4].role（灵知）

- 问题：“谢拉格高本强力控制干员，提供高频冰冻与脆弱辅助”无出处，且漏掉本赛季特质（获得时特殊刷新，至少出一名谢拉格）——这正是作者说“找不到第一个灵知”的原因。
- 证据：op.char_206_gnosis trait.base“<获得时>获得一次特殊刷新，下次刷新至少出现一名谢拉格干员”；skland:6479022“最关键的问题是开不出投资人和找不到第一个灵知”
- 更正：#26

```json
{
 "guide": "community.019",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "灵知"
 },
 "set": {
  "role": "谢拉格搜牌关键：特质为获得时获得一次特殊刷新，下次刷新至少出现一名谢拉格干员（精锐：两名）；有作者说新版谢拉格“最关键的问题是开不出投资人和找不到第一个灵知”。"
 },
 "gameRefs": [
  {
   "entityId": "op.char_206_gnosis",
   "field": "trait.base",
   "quote": "<获得时>获得一次特殊刷新，下次刷新至少出现一名谢拉格干员"
  }
 ],
 "reason": "原稿“谢拉格高本强力控制干员，提供高频冰冻与脆弱辅助”无出处，且漏掉本赛季特质（找谢拉格牌）",
 "evidence": [
  "op.char_206_gnosis",
  "skland:6479022"
 ]
}
```

### 019-4　lineups[1]（中期）

- 问题：旅骨（伊比利亚/精准）出自同一张图的“伊比利亚—精准”栏，不是谢拉格推荐；去掉后本阶段精准只有空弦、霍尔海雅，需加前期精准干员才三精准。
- 证据：skimg:6476106_1“## 伊比利亚 ### 精准 | 旅骨 | 空弦 | 霍尔海雅 | 空弦对着旅骨叠”
- 更正：#27

```json
{
 "guide": "community.019",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "中期"
 },
 "listRemove": {
  "operators": [
   "旅骨"
  ]
 },
 "replace": [
  [
   "note",
   "抓取空弦、霍尔海雅凑齐三精准，补齐灵知提供强控",
   "抓取空弦、霍尔海雅，再加前期的灰喉、承曦格雷伊、雪猎等任一即可三精准；补齐灵知（获得时特殊刷新，帮着找谢拉格牌）"
  ]
 ],
 "reason": "旅骨（伊比利亚/精准）出自同一张图的伊比利亚栏，不是谢拉格推荐；灵知不是控制位；去掉旅骨后本阶段只有2名精准，第三名来自前期的精准干员",
 "evidence": [
  "skimg:6476106_1",
  "op.char_4232_hbound",
  "op.char_206_gnosis"
 ]
}
```

### 019-5　lineups[2].note（成型）

- 问题：“迷迭香等高台大C……无视防御暴力输出”：表中精准只有迷迭香、空弦2名，无视30%防御需3精准。
- 证据：bonds.json 精准“<在场3名不同【精准】干员>……攻击无视30%防御力和法术抗性”；op.char_391_rosmon、op.char_332_archet
- 更正：#28

```json
{
 "guide": "community.019",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "replace": [
  [
   "note",
   "无视防御暴力输出。",
   "无视防御暴力输出（表中精准只有迷迭香、空弦2名，三精准的无视30%防御需要第三名精准或转职）。"
  ]
 ],
 "reason": "三精准效果需3名精准，成型表只有2名",
 "evidence": [
  "op.char_391_rosmon",
  "op.char_332_archet",
  "skimg:6467954_0"
 ]
}
```

### 019-6　key_operators[6].substitutes（迷迭香→纯烬艾雅法拉）

- 问题：纯烬艾雅法拉是医疗（聚合/莱塔尼亚/远见），不属精准，不能替代精准高台大C。
- 证据：op.char_1016_agoat2
- 更正：#29

```json
{
 "guide": "community.019",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "迷迭香"
 },
 "listRemove": {
  "substitutes": [
   "纯烬艾雅法拉"
  ]
 },
 "reason": "纯烬艾雅法拉是医疗（聚合/莱塔尼亚/远见），不属精准，不能替代精准高台大C",
 "evidence": [
  "op.char_1016_agoat2",
  "op.char_391_rosmon"
 ]
}
```

### 019-7　key_operators[7].role（阿斯卡纶）

- 问题：“群体减速与冰冻控场”无出处；阿斯卡纶本赛季只能作为自选干员带入，按数据属协防干员。
- 证据：diy.char_4132_ascln bondIds=[协防干员]；skland:6480149“叠层靠阿斯卡纶的”
- 更正：#30

```json
{
 "guide": "community.019",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "阿斯卡纶"
 },
 "set": {
  "role": "原文“叠层靠阿斯卡纶的”“不要阿斯卡纶不融冰没层数”；阿斯卡纶本赛季只能作为自选干员带入，按数据属协防干员，不属谢拉格。"
 },
 "reason": "原稿“群体减速与冰冻控场”无出处",
 "evidence": [
  "diy.char_4132_ascln",
  "skland:6480149"
 ]
}
```

### 019-8　variants[3].difference

- 问题：把两位作者（“精灵奥”视频、“本质投资人”帖）合成一种打法，并添加了“仅单抓灵知”。
- 证据：bili:BV1NeWy6wEVc；skland:6479022
- 更正：#31

```json
{
 "guide": "community.019",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "精灵奥术 / 投资人变种"
 },
 "set": {
  "difference": "两位作者的两种思路：一个视频称“精灵奥”这套“经济很好，杀的又快，感觉是谢拉格版本答案，不需要抓谢拉格其他那些彩笔卡”；另一作者认为新版谢拉格“本质投资人”，最关键的问题是开不出投资人和找不到第一个灵知。"
 },
 "reason": "原稿把两位作者合成一种打法，并添加了“仅单抓灵知”",
 "evidence": [
  "bili:BV1NeWy6wEVc",
  "skland:6479022"
 ]
}
```

## guide.020 精灵奥莱塔尼亚（community.020）— minor

素材只有4条短文本，主体按原文整理；适用范围有编造（“绝境难度”、把“精灵奥”拆错），云迹盟约写错，“魔丸”误读。

### 020-1　applicable

- 问题：“绝境难度”无出处；“精灵、奥莱塔尼亚”是把“精灵奥”（精准/灵巧/奥术）拆错。
- 证据：bili:BV1b4Wd6vEae“最难的点就是精灵奥不被ban”；skland:6480464“别ban奥术和精准”
- 更正：#32

```json
{
 "guide": "community.020",
 "section": "applicable",
 "op": "set",
 "value": "一位作者用大变（策略「变形同构」）；“最难的点就是精灵奥不被ban”（精准、灵巧、奥术），另一作者也说“别ban奥术和精准”。",
 "reason": "原稿“绝境难度”无出处；“精灵、奥莱塔尼亚”是把“精灵奥”拆错了",
 "evidence": [
  "bili:BV1b4Wd6vEae",
  "skland:6480464",
  "strat.band_damaztic"
 ]
}
```

### 020-2　key_operators[2].role（云迹）

- 问题：盟约归属错误：“构建精准、灵巧盟约基础”，云迹=灵巧/奇迹，不属精准。
- 证据：op.char_4165_ctrail
- 更正：#33

```json
{
 "guide": "community.020",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "云迹"
 },
 "set": {
  "role": "2本核心干员；云迹属灵巧/奇迹（不属精准），用于前期开灵巧。"
 },
 "reason": "盟约归属错误：云迹不属精准",
 "evidence": [
  "op.char_4165_ctrail",
  "bili:BV1bFWu6qERE"
 ]
}
```

### 020-3　equipment[2].text、core_idea[2].text

- 问题：“魔丸……省下聚合位置”是误读：“可以剩下3个聚合位置”与“大变减少对魔丸需求”是两句话；“魔丸”是社区对转职道具的叫法。
- 证据：bili:BV1b4Wd6vEae；skland:6480607“后期多找输出终端和转职(魔丸)”；strat.band_damaztic「变形同构」“每5回合获得1件特殊装备<变形同构体>”
- 更正：#34、#35

```json
{
 "guide": "community.020",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "魔丸"
 },
 "set": {
  "text": "魔丸：社区对转职道具的叫法（另一帖写“后期多找输出终端和转职(魔丸)”）。作者称大变策略减少对魔丸的需求（该策略每5回合给一件变形同构体）。"
 },
 "addCites": [
  {
   "post_id": "skland:6480607",
   "quote": "后期多找输出终端和转职(魔丸)"
  }
 ],
 "reason": "原稿“省下聚合位置”是误读：原文“每把都有200精准200灵巧和奥术可以剩下3个聚合位置”与“大变减少对魔丸需求”是两句话",
 "evidence": [
  "bili:BV1b4Wd6vEae",
  "skland:6480607",
  "strat.band_damaztic"
 ]
},
{
 "guide": "community.020",
 "section": "core_idea",
 "op": "edit",
 "match": {
  "text": "大变策略能够显著减少"
 },
 "replace": [
  [
   "text",
   "大变策略能够显著减少对魔丸的需求并节省聚合位置",
   "大变策略能够减少对魔丸（转职道具）的需求；作者每把有200精准、200灵巧和奥术，还能剩下3个聚合位置"
  ]
 ],
 "reason": "同上",
 "evidence": [
  "bili:BV1b4Wd6vEae",
  "skland:6480607"
 ]
}
```

## guide.021 萨尔贡体系（community.021）— severe

“大姨”被当成克莱门莎并配上减升本费用（实为娜仁图亚/「沙洲梦魇」）；“卡密”被当成卡涅利安（实为异客）；把拟态物质当成转职道具；成型阵容由两份阵容拼成10人。

### 021-1　variants[2].difference（迅捷萨尔贡轮椅流）

- 问题：昵称、发起人都认错：“选取克莱门莎（大姨）策略，利用减升本费用”。“大姨”=娜仁图亚（自选萨尔贡），减升本费用是她发起的「沙洲梦魇」；原文的克莱门莎是被转职的输出大C，她的策略「崇高牺牲」与升本无关。
- 证据：alias.diy.char_4138_narant；strat.band_sargon「沙洲梦魇」“获得3名【萨尔贡】干员后使当前调度中心升级消耗资金-3”；strat.band_clementia；skland:6480607“抓大姨策略……大姨的减升本费用”“目前来看克莱门莎的效果最好”
- 更正：#36

```json
{
 "guide": "community.021",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "迅捷萨尔贡轮椅流"
 },
 "replace": [
  [
   "difference",
   "选取克莱门莎（大姨）策略",
   "选取大姨策略（“大姨”=娜仁图亚；按效果即她发起的「沙洲梦魇」：获得3名萨尔贡干员后调度中心升级消耗-3）"
  ],
  [
   "difference",
   "转职给30技力消耗大C达成无限大招",
   "转职给技力消耗30左右的大C达成近乎无限大招（作者认为目前克莱门莎效果最好）"
  ]
 ],
 "addCites": [
  {
   "post_id": "skland:6480607",
   "quote": "目前来看克莱门莎的效果最好"
  }
 ],
 "reason": "昵称与发起人张冠李戴：大姨是娜仁图亚（自选萨尔贡），减升本费用的是策略「沙洲梦魇」；克莱门莎在原文是被转职的大C，她的策略「崇高牺牲」与升本无关",
 "evidence": [
  "alias.diy.char_4138_narant",
  "strat.band_sargon",
  "strat.band_clementia",
  "skland:6480607"
 ]
}
```

### 021-2　key_operators[7].substitutes（佩佩）

- 问题：替代人选“克莱门莎、百炼嘉维尔（自选）”来自“把老奶或者大姨当萨尔贡终端”：大姨=娜仁图亚而不是克莱门莎（阿戈尔）；“老奶”不在昵称词典，写成百炼嘉维尔无依据。
- 证据：skland:6476494；alias.diy.char_4138_narant；op.char_4231_clemnt【阿戈尔】
- 更正：#37

```json
{
 "guide": "community.021",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "佩佩"
 },
 "listRemove": {
  "substitutes": [
   "克莱门莎",
   "百炼嘉维尔（自选）"
  ]
 },
 "listAdd": {
  "substitutes": [
   "娜仁图亚（自选）"
  ]
 },
 "replace": [
  [
   "role",
   "若走灵巧萨则为绝对核心。",
   "若走灵巧萨则为绝对核心。clxin 认为佩佩道中发力，boss 阶段可以把“老奶”或“大姨”（娜仁图亚，自选）当萨尔贡终端；“老奶”指谁未确认。"
  ]
 ],
 "reason": "原文“把老奶或者大姨当萨尔贡终端”：大姨=娜仁图亚，不是克莱门莎（阿戈尔）；“老奶”不在昵称词典，写成百炼嘉维尔无依据",
 "evidence": [
  "alias.diy.char_4138_narant",
  "skland:6476494",
  "op.char_4231_clemnt"
 ]
}
```

### 021-3　equipment[2].text、core_idea[2].text

- 问题：三处错误：①“转职球/拟态物质”——拟态物质是凑对子道具，不是转职；②“卡涅利安（卡密）”——卡密=异客（萨尔贡/奥术，能挖钱和许愿），卡涅利安是“卡姐”；③转职球“由卡密或异客产出”——转职球来自缪缪。
- 证据：equipment.json 拟态物质“若已拥有至少2名该初始干员，则再获得1名该初始干员”；op.char_472_pasngr trait.base；skland:6476494“卡密是萨尔贡奥术，不过卡密能挖钱和许愿”“卡姐是萨莱讯核心”；alias.char_426_billro；skland:6477588“碰出缪缪转职的蛋”
- 更正：#38、#39

```json
{
 "guide": "community.021",
 "section": "equipment",
 "op": "edit",
 "match": {
  "text": "转职道具"
 },
 "set": {
  "text": "转职道具（转职球，即缪缪给的变形同构体）为刚需（“唯一刚需是转职那个球”），用于把外援高阶干员转成萨尔贡或精准。萨尔贡浓茶由“卡密”给：卡密是萨尔贡/奥术、“能挖钱和许愿”，与异客一致（异客特质：获得盟约之币或萨尔贡浓茶，小概率拟态物质）。拟态物质不是转职道具，是凑对子用的。"
 },
 "addCites": [
  {
   "post_id": "skland:6476494",
   "quote": "卡密是萨尔贡奥术，不过卡密能挖钱和许愿"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_472_pasngr",
   "field": "trait.base",
   "quote": "<进入休整期时>获得1件“盟约之币”或“萨尔贡浓茶”，有小概率发现“拟态物质”"
  }
 ],
 "reason": "三处错误：拟态物质不是转职道具；“卡密”是异客（萨尔贡/奥术），卡涅利安是“卡姐”；转职球来自缪缪，不是卡密或异客产出",
 "evidence": [
  "op.char_472_pasngr",
  "op.char_426_billro",
  "alias.char_426_billro",
  "op.char_249_mlyss",
  "skland:6476494",
  "skland:6468200",
  "skland:6477588"
 ]
},
{
 "guide": "community.021",
 "section": "core_idea",
 "op": "edit",
 "match": {
  "text": "输出主要依赖鸿雪与霍尔海雅"
 },
 "replace": [
  [
   "text",
   "配合转职球（拟态物质）快速凑成三精准",
   "配合转职球（缪缪给的变形同构体）凑成三精准"
  ]
 ],
 "reason": "拟态物质是凑对子用的装备，不是转职球",
 "evidence": [
  "op.char_249_mlyss",
  "skland:6477588"
 ]
}
```

### 021-4　lineups[2]（成型）

- 问题：10人=Mintchoc 的8人+POTATO02 阵容的霍尔海雅、莎草；Mintchoc 原文这局没抓到雅雅。
- 证据：skimg:6480399_0 推荐干员8名、“这局没抓到雅雅，有雅雅可以用雅雅叠”；skland:6469167
- 更正：#40

```json
{
 "guide": "community.021",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "listRemove": {
  "operators": [
   "霍尔海雅",
   "莎草"
  ]
 },
 "replace": [
  [
   "note",
   "融化Boss。",
   "融化Boss（这是 Mintchoc 一局胡局的8人阵容，作者这局没抓到霍尔海雅，靠特别多缪缪转职才凑成六萨）。"
  ]
 ],
 "addCites": [
  {
   "post_id": "skimg:6480399_0",
   "quote": "这局没抓到雅雅，有雅雅可以用雅雅叠"
  }
 ],
 "reason": "原稿10人=Mintchoc 的8人+POTATO02 阵容里的霍尔海雅、莎草，超过可部署人数且两份阵容混在一起",
 "evidence": [
  "skimg:6480399_0",
  "skland:6469167"
 ]
}
```

### 021-5　key_operators[3].substitutes（纯烬艾雅法拉）

- 问题：原文替代人选是遥、风絮、夜莺，原稿写成华法琳、夜莺、风絮。
- 证据：skimg:6480399_0“实际情况运用遥或者风絮或者夜莺也是可以的”
- 更正：#41

```json
{
 "guide": "community.021",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "纯烬艾雅法拉"
 },
 "listRemove": {
  "substitutes": [
   "华法琳"
  ]
 },
 "listAdd": {
  "substitutes": [
   "遥"
  ]
 },
 "reason": "原文替代人选是“遥或者风絮或者夜莺”，没有华法琳",
 "evidence": [
  "skimg:6480399_0"
 ]
}
```

### 021-6　timeline[4].do、timeline[5].do

- 问题：回合错位（原文8回合升五本后刷新找鸿雪/佩佩）；“淘汰前期过渡卡艾丝黛尔”与同一时间线依据的 POTATO02 最终阵容（含精锐艾丝黛尔）矛盾。
- 证据：skland:6469167“八回合升五本然后刷新一下看看能不能找鸿雪或者佩佩”“最终成型阵容： 艾丝黛尔（精锐）”
- 更正：#42、#43

```json
{
 "guide": "community.021",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第8-9回合"
 },
 "replace": [
  [
   "do",
   "第8回合升五本；第9回合刷新商店强搜高阶核心鸿雪与佩佩，并寻找霍尔海雅；",
   "第8回合升五本后刷新一下，看能不能找到鸿雪或佩佩；第9回合尽量把推荐精锐的干员精锐，然后去找霍尔海雅；"
  ]
 ],
 "reason": "回合错位：原文“八回合升五本然后刷新一下看看能不能找鸿雪或者佩佩”",
 "evidence": [
  "skland:6469167"
 ]
},
{
 "guide": "community.021",
 "section": "timeline",
 "op": "edit",
 "match": {
  "when": "第10回合及以后"
 },
 "replace": [
  [
   "do",
   "淘汰前期过渡卡艾丝黛尔",
   "艾丝黛尔的去留各作者不同（一图流说她后期往往最先被优化，攻防一体萨尔贡的最终阵容仍保留精锐艾丝黛尔）"
  ]
 ],
 "addCites": [
  {
   "post_id": "skland:6469167",
   "quote": "最终成型阵容： 艾丝黛尔（精锐），莎草（精锐）"
  }
 ],
 "reason": "与同一时间线所依据的 POTATO02 攻略矛盾：其最终成型阵容第一位就是精锐艾丝黛尔",
 "evidence": [
  "skland:6469167",
  "skimg:6479013_0"
 ]
}
```

### 021-7　cautions[3].text

- 问题：原文“卡羊要带二技能”，“卡羊”不在昵称词典，直接写成卡涅利安。
- 证据：skland:6480607
- 更正：#44

```json
{
 "guide": "community.021",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "关键技能携带"
 },
 "replace": [
  [
   "text",
   "卡涅利安务必携带二技能",
   "“卡羊”（原文昵称，疑为卡涅利安，未确认）务必携带二技能"
  ]
 ],
 "reason": "原文是“卡羊要带二技能”，“卡羊”不在昵称词典",
 "evidence": [
  "skland:6480607"
 ]
}
```

### 021-8　applicable

- 问题：“若精准被禁可转灵巧或奥术”：原文是找聚合/奥术/萨尔贡，没有灵巧（灵巧在另一帖里只算“过渡”）。
- 证据：skland:6473408“精准被ban了就找聚合/奥术/萨尔贡”；skland:6479013“过渡：灵巧、助力”
- 更正：#45

```json
{
 "guide": "community.021",
 "section": "applicable",
 "op": "replace",
 "replace": [
  [
   "若精准被禁可转灵巧或奥术",
   "若精准被ban，巨丑萨尔贡攻略建议找聚合/奥术/萨尔贡"
  ]
 ],
 "reason": "原文“精准被ban了就找聚合/奥术/萨尔贡”，没有灵巧（另一作者把灵巧列为“过渡”）",
 "evidence": [
  "skland:6473408",
  "skland:6479013"
 ]
}
```

### 021-9　key_operators[2].role（莎草）

- 问题：“技能为身前一格干员回复技力”——这是特质不是技能。
- 证据：op.char_4139_papyrs trait.base“<战斗中>每次开启技能时使身前一格干员回复2点技力”
- 更正：#46

```json
{
 "guide": "community.021",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "莎草"
 },
 "replace": [
  [
   "role",
   "技能为身前一格干员回复技力",
   "特质为每次开启技能时使身前一格干员回复2点技力（精锐4点）"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_4139_papyrs",
   "field": "trait.base",
   "quote": "<战斗中>每次开启技能时使身前一格干员回复2点技力"
  }
 ],
 "reason": "这是莎草本赛季的特质，不是技能",
 "evidence": [
  "op.char_4139_papyrs",
  "skimg:6479013_2"
 ]
}
```

## guide.022 变形者维多利亚（community.022）— severe

把一图流“成型角色阵容”的两行表格当成前后排站位；“转哈洛德保底运营”（换策略）被写成哈洛德替代霍尔海雅；编造“烛辉煌”。

### 022-1　placement[2].text

- 问题：把图片表格当成站位：一图流“成型角色阵容”两行各5名角色，被写成“前排部署塞雷娅、凯瑟琳……后排展开水灯心……”。
- 证据：skimg:6478319_1“## 成型角色阵容”表格（两行×5）
- 更正：#47

```json
{
 "guide": "community.022",
 "section": "placement",
 "op": "delete",
 "match": {
  "text": "成型站位遵循前排部署"
 },
 "reason": "图片表格的两行被当成前后排站位：原图“成型角色阵容”只是10名推荐角色的列表",
 "evidence": [
  "skimg:6478319_1"
 ]
}
```

### 022-2　lineups[2].note（成型）

- 问题：“十人主力成型阵容”：10名是推荐角色列表，不可能同时上场。
- 证据：skimg:6478319_1；equipment.json 人事部文档“最大可部署人数变为9”
- 更正：#48

```json
{
 "guide": "community.022",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "replace": [
  [
   "note",
   "十人主力成型阵容。",
   "原图“成型角色阵容”列出的10名推荐角色（不是同时上场的阵容；最大可部署人数默认不到10，人事部文档也只到9）。"
  ]
 ],
 "reason": "10人不可能同时上场；同上",
 "evidence": [
  "skimg:6478319_1",
  "skland:6480881"
 ]
}
```

### 022-3　key_operators[5].substitutes、cautions[1].text

- 问题：发起人被当成干员：“转哈洛德保底运营”是放弃变形者策略、改用哈洛德发起的「人才盲盒」，原稿把哈洛德列为霍尔海雅的替代；cautions[1] 还混入了另一视频的“精灵奥被ban”。
- 证据：skland:6478319“如果精准之中霍尔海雅被禁用了，变形者这个套路建议不使用，转哈洛德保底运营吧”；strat.band_harold「人才盲盒」“从第4回合开始每2回合获得1名【维多利亚】干员”
- 更正：#49、#50

```json
{
 "guide": "community.022",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "霍尔海雅"
 },
 "listRemove": {
  "substitutes": [
   "哈洛德"
  ]
 },
 "reason": "发起人被当成干员：原文“变形者这个套路建议不使用，转哈洛德保底运营”是换策略（哈洛德发起的「人才盲盒」），不是用干员哈洛德替代霍尔海雅",
 "evidence": [
  "skland:6478319",
  "strat.band_harold",
  "op.char_4114_harold"
 ]
},
{
 "guide": "community.022",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "Ban位应对"
 },
 "replace": [
  [
   "text",
   "（或精灵奥被ban）",
   ""
  ],
  [
   "text",
   "建议放弃变形者打法转哈洛德保底运营。",
   "建议放弃变形者打法，转哈洛德保底运营（指改用哈洛德发起的策略「人才盲盒」：从第4回合开始每2回合获得1名维多利亚干员；按语境推断）。"
  ]
 ],
 "dropCites": [
  "bili:BV1b4Wd6vEae"
 ],
 "reason": "“精灵奥不被ban”出自一个未说明主盟约的大变视频，不是本攻略作者的话；哈洛德在这里指策略",
 "evidence": [
  "skland:6478319",
  "strat.band_harold"
 ]
}
```

### 022-4　key_operators[4].role（空弦）

- 问题：“转职维多利亚后可提供额外经济与灵巧加成”：经济来自她本期的远见户口（“换了户口的弦宝可以叠经济了”），“灵巧加成”无出处，空弦不属灵巧。
- 证据：op.char_332_archet【精准/远见】；bonds.json 远见“<每叠加10层>获得一次2资金”；skland:6468206
- 更正：#51

```json
{
 "guide": "community.022",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "空弦"
 },
 "set": {
  "role": "建队核心之一：前期清杂兼叠层；本期空弦属精准/远见，“换了户口的弦宝可以叠经济了”（远见每叠10层获得2资金）；chiaya 也把空弦列为推荐转职维多利亚的卡。"
 },
 "addCites": [
  {
   "post_id": "skland:6468206",
   "quote": "推荐转职维多的卡有空弦"
  }
 ],
 "reason": "原稿“转职维多利亚后可提供额外经济与灵巧加成”：经济来自她本期的远见户口，“灵巧加成”无出处（空弦不属灵巧）",
 "evidence": [
  "op.char_332_archet",
  "skland:6468206"
 ]
}
```

### 022-5　placement[1].text

- 问题：“空弦朝向白铁装置进行协同输出与支援”：白铁是干员，朝向是为了用空弦特质给身前一格叠层。
- 证据：skland:6468022“三层抓空弦对着白铁奶奶”；op.char_332_archet trait.base
- 更正：#52

```json
{
 "guide": "community.022",
 "section": "placement",
 "op": "edit",
 "match": {
  "text": "三本阶段部署空弦"
 },
 "replace": [
  [
   "text",
   "推荐将空弦朝向白铁装置进行协同输出与支援。",
   "推荐将空弦朝向白铁（原文“三层抓空弦对着白铁奶奶”；空弦特质：进入休整期时使自身及身前一格干员已激活的盟约层数+3）。"
  ]
 ],
 "gameRefs": [
  {
   "entityId": "op.char_332_archet",
   "field": "trait.base",
   "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
  }
 ],
 "reason": "白铁是干员不是“装置”；朝向是为了叠层，“协同输出与支援”无出处",
 "evidence": [
  "op.char_332_archet",
  "op.char_4072_ironmn",
  "skland:6468022"
 ]
}
```

### 022-6　cautions[3].text

- 问题：编造全名“烛辉煌”，原文和游戏都是“烛煌”。
- 证据：skland:6478319“烛煌和酒神都拿到之后还有抢元素爆条的问题”；op.char_1040_blaze2
- 更正：#53

```json
{
 "guide": "community.022",
 "section": "cautions",
 "op": "edit",
 "match": {
  "text": "元素爆条冲突"
 },
 "replace": [
  [
   "text",
   "烛辉煌",
   "烛煌"
  ]
 ],
 "reason": "编造了全名：原文与游戏中都是“烛煌”",
 "evidence": [
  "op.char_1040_blaze2",
  "skland:6478319"
 ]
}
```

### 022-7　variants[0].difference

- 问题：“第7回合仍停留2本”出自首充198的大变视频，视频简介未说明主盟约，不能当作维多利亚作者的观点。
- 证据：bili:BV1b4Wd6vEae
- 更正：#54

```json
{
 "guide": "community.022",
 "section": "variants",
 "op": "edit",
 "match": {
  "name": "低本安逸流"
 },
 "replace": [
  [
   "difference",
   "（第7回合仍停留2本）",
   "（另一视频称大变“7回合还呆在2本也非常安逸”，该视频未说明主盟约）"
  ]
 ],
 "reason": "“7回合还呆在2本”出自首充198的大变视频，视频简介没有说是维多利亚",
 "evidence": [
  "bili:BV1b4Wd6vEae",
  "bili:BV1j7WN6zEfQ"
 ]
}
```

## guide.023 复奏萨尔贡/乌萨斯（community.023）— severe

昵称“小皇帝”（冻河）被通篇当成乌啾，导致“阿米娅朝向谁”这一核心站位写错；成型10人阵容素材里没有。

### 023-1　summary、core_idea[1].text、lineups[1].note、timeline[1].do、key_operators[1–2]、placement[0].text、cautions[0].text

- 问题：昵称认错人：“小皇帝”是冻河，原稿通篇写成“乌啾（小皇帝）”，于是“阿米娅朝向小皇帝”变成了朝向乌啾。冻河特质（击倒叠乌萨斯/迅捷）配阿米娅（身前一格每次叠层额外+1）才是“快速叠层”，也与标题“迅捷160”一致；原文“乌啾小皇帝搭配”是两人并列。
- 证据：alias.char_4244_tocka（“【迅捷】主要依靠小皇帝攻击范围内击杀”）；op.char_4244_tocka、op.char_1037_amiya3 trait.base；skimg:6470404_0、skimg:6470404_2“阿米娅朝小皇帝多叠层”
- 更正：#55、#56、#57

```json
{
 "guide": "community.023",
 "section": null,
 "op": "replaceAll",
 "replace": [
  [
   "乌啾（小皇帝）",
   "冻河（小皇帝）"
  ],
  [
   "尽力找乌啾，阿米娅朝向乌啾多叠层",
   "尽力找小皇帝（冻河），阿米娅朝向它多叠层"
  ],
  [
   "阿米娅朝向乌啾快速叠层",
   "阿米娅朝向冻河（小皇帝）快速叠层"
  ],
  [
   "中期由乌啾配合阿米娅快速叠层",
   "中期由冻河（小皇帝）配合阿米娅快速叠层"
  ],
  [
   "靠乌啾小皇帝、阿米娅叠层",
   "靠乌啾、小皇帝（冻河）、阿米娅叠层"
  ]
 ],
 "reason": "昵称认错人：“小皇帝”是冻河（昵称词典；冻河特质为攻击范围内击倒叠乌萨斯/迅捷，与“阿米娅朝小皇帝多叠层”、标题“迅捷160”一致），不是乌啾；原文“乌啾小皇帝搭配”是两人并列",
 "evidence": [
  "alias.char_4244_tocka",
  "op.char_4244_tocka",
  "op.char_4224_turdus",
  "op.char_1037_amiya3",
  "skimg:6470404_0",
  "skimg:6470404_2"
 ]
},
{
 "guide": "community.023",
 "section": "key_operators",
 "op": "edit",
 "match": {
  "name": "乌啾"
 },
 "set": {
  "role": "乌萨斯奶位（另一帖“3阶乌啾（奶量核心）”），特质把乌萨斯临时层数转化为固定层数；原文“波登可后期和乌啾小皇帝搭配”。"
 },
 "addCites": [
  {
   "post_id": "skimg:6477445_1",
   "quote": "3阶乌啾（奶量核心）"
  }
 ],
 "gameRefs": [
  {
   "entityId": "op.char_4224_turdus",
   "field": "trait.base",
   "quote": "<进入休整期时>场上每有一名【乌萨斯】干员，转化1层【乌萨斯】临时层数为固定层数"
  }
 ],
 "reason": "同上：乌啾不是“小皇帝”，“配合阿米娅快速叠层”说的是冻河",
 "evidence": [
  "op.char_4224_turdus",
  "alias.char_4244_tocka",
  "skimg:6470404_0"
 ]
},
{
 "guide": "community.023",
 "section": "key_operators",
 "op": "append",
 "value": {
  "name": "冻河",
  "role": "“小皇帝”，中期尽力找的叠层核心：特质为攻击范围内每有一名敌人被击倒，使已激活的【乌萨斯】【迅捷】层数+1（每场战斗至多16层）；阿米娅朝向它（阿米娅特质：身前一格干员提升盟约层数时每次额外+1）可快速叠层。",
  "substitutes": [],
  "cites": [
   {
    "post_id": "skimg:6470404_2",
    "quote": "阿米娅朝小皇帝多叠层"
   },
   {
    "post_id": "skimg:6470404_0",
    "quote": "尽力找小皇帝，配合阿米娅可快速叠层"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_4244_tocka",
    "field": "trait.base",
    "quote": "<战斗中>攻击范围内每有一名敌人被击倒使已激活的【乌萨斯】【迅捷】层数+1（每场战斗至多叠加16层）"
   },
   {
    "entityId": "op.char_1037_amiya3",
    "field": "trait.base",
    "quote": "<战斗中>身前一格干员提升盟约层数时，每次提升的层数额外+1"
   }
  ]
 },
 "reason": "补上原文“尽力找小皇帝”所指的冻河",
 "evidence": [
  "alias.char_4244_tocka",
  "op.char_4244_tocka",
  "op.char_1037_amiya3",
  "skimg:6470404_0",
  "skimg:6470404_2"
 ]
}
```

### 023-2　lineups[2]（成型）

- 问题：10人成型阵容在素材中没有出处（12-13回合原文只有一句），且含星极、奥尔佳、铃兰等前中期组件。
- 证据：skland:6470404“12-13 回合运营思路 缪缪拿同构异形体可转职，塔露拉加临时层数提高上限”
- 更正：#58

```json
{
 "guide": "community.023",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "成型"
 },
 "listRemove": {
  "operators": [
   "奥尔佳",
   "铃兰",
   "缪尔赛思",
   "星极"
  ]
 },
 "replace": [
  [
   "note",
   "上高本找六阶塔露拉提供临时层数拉升上限，波登可与乌啾形成搭配，",
   "原文12-13回合只写“缪缪拿同构异形体可转职，塔露拉加临时层数提高上限”，没有给出完整阵容，这里只保留原文点名的干员。上高本找六阶塔露拉提供临时层数拉升上限，波登可与乌啾、小皇帝（冻河）搭配，"
  ]
 ],
 "reason": "原稿10人成型阵容在素材中没有出处（超过可部署人数），星极、奥尔佳、铃兰是前中期组件，缪尔赛思只是转职来源",
 "evidence": [
  "skland:6470404",
  "skimg:6470404_0"
 ]
}
```

### 023-3　lineups[1]、lineups[0]（中期、前期）

- 问题：原图这两个阶段只给出阶级没有名字（前期 I×3、II×2；中期 III×3、IV×2、V×4），人选是推断的：中期列了10人且Ⅲ阶4人；前期列出的人凑不出原图标注的坚守、聚合。
- 证据：skimg:6470404_1、skimg:6470404_2；op.char_4166_varkis（唯一坚守）、op.char_258_podego（唯一聚合）
- 更正：#59、#60

```json
{
 "guide": "community.023",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "中期"
 },
 "replace": [
  [
   "note",
   "完善乌萨斯阵容，",
   "原图该阶段只给出阶级（III×3、IV×2、V×4），人选是按推荐干员表推断的候选，不会全部同时上场；完善乌萨斯阵容，"
  ]
 ],
 "reason": "列了10人，其中Ⅲ阶4人，而原图该阶段只有Ⅲ×3、Ⅳ×2、Ⅴ×4 共9格且没写名字",
 "evidence": [
  "skimg:6470404_2"
 ]
},
{
 "guide": "community.023",
 "section": "lineups",
 "op": "edit",
 "match": {
  "stage": "前期"
 },
 "replace": [
  [
   "note",
   "激活不屈、乌萨斯、迅捷、坚守、奇迹、聚合等羁绊稳血。",
   "原图激活盟约为不屈、乌萨斯、迅捷、坚守、奇迹、聚合，但只给出阶级（I×3、II×2）；这里的人选按推荐表推断，列出的干员凑不出2坚守、2聚合。"
  ]
 ],
 "reason": "原图只有5格阶级没有名字；列出的6人中坚守只有摆渡人、聚合只有波登可",
 "evidence": [
  "skimg:6470404_1",
  "op.char_4166_varkis",
  "op.char_258_podego"
 ]
}
```

## 未用 override 处理的问题（需人工或其他环节处理）

1. **视频是自动挑选的，override 改不了。** guide.019 的 BV1BDWy6JEw6（“乌萨斯 塔露拉主c不行……凛冬3开迅捷转谢拉格”）被标为“谢拉格转职塔露拉全图可燃冰变种”，但它讲的是乌萨斯怒潮凛冬转谢拉格，标签不对；guide.017 的 BV1yBW26KEkm（低本苏苏洛伊比利亚）更适合 guide.008。
2. **昵称词典缺口**（本报告按“未确认”处理，没有写成全名）：
   - “卡密”=异客：证据较充分（skland:6476494“卡密是萨尔贡奥术，不过卡密能挖钱和许愿”，本赛季同属萨尔贡/奥术的只有异客；skland:6468200“萨尔贡浓茶卡密会给”与异客特质一致），建议补进词典。
   - “冬将军”（guide.023 写成怒潮凛冬）：推荐表里最合理的就是怒潮凛冬，但词典没有，暂时保留原文。
   - “蒂蒂”（斯卡蒂还是浊心斯卡蒂）、“老奶”、“卡羊”、“隐匿”（疑为隐德来希）、“□乐小姐”（疑为石乐=砾）：都未确认。
3. **bili:BV1b4Wd6vEae（首充198，大变）没写主盟约**，却同时被 guide.020（莱塔尼亚）和 guide.022（维多利亚）引用。本报告把 guide.022 里的相关句标成“该视频未说明主盟约”，guide.020 中保留（“精灵奥”与该篇主题一致）。
4. **guide.023 中期10人**只加了说明，没有删人：原图该阶段Ⅲ阶只有3格，但无法确定该去掉乌啾、吉星、奥尔佳、青枳中的哪一个。
5. **已有漂移（与本组无关）**：用当前输入重跑 verify（不加本报告条目）时，guide.025 的 3 个视频会失去“森蚺大丑不屈自杀流”标签（videos_variant_labelled 12→9），说明现在的 guides.json 不是由当前输入生成的；加入本组条目后仍是 9，没有新的变化。

## 全部提议条目（可直接追加到 overrides.json 的 "edits" 数组）

```json
[
 {
  "guide": "community.015",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "note",
    "突袭转职球给锏。",
    "突袭转职球给锏。按 operators.json，表中只有砾、史尔特尔两名不屈（卡西米尔有7名、突袭3名），第三个不屈要靠转职或换人：一图流写“后期隐匿 + 42配合本家吃3不屈效果”（“隐匿”疑指隐德来希【灵巧/不屈】，未确认），另一作者写“如果转职球多的话，可以考虑转三不屈”。"
   ]
  ],
  "addCites": [
   {
    "post_id": "skimg:6479693_0",
    "quote": "后期隐匿 + 42配合本家吃3不屈效果"
   },
   {
    "post_id": "skimg:6475653_0",
    "quote": "如果转职球多的话，可以考虑转三不屈"
   }
  ],
  "reason": "成型阵容正文声称3不屈，但列出的8人里只有砾、史尔特尔属于不屈（自动盟约计数因正文含“转职”被跳过）",
  "evidence": [
   "skimg:6479693_0",
   "skimg:6475653_0",
   "op.char_237_gravel",
   "op.char_350_surtr",
   "op.char_4010_etlchi"
  ]
 },
 {
  "guide": "community.015",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期"
  },
  "replace": [
   [
    "note",
    "升3至4本搜寻玛恩纳与瑕光",
    "三本重点找瑕光和“□乐小姐”（一图流原图缺一字，另一帖称砾为“石乐小姐”，疑为砾，未确认），最晚八回合升4本找玛恩纳"
   ]
  ],
  "reason": "引文“找到□乐小姐和瑕光才是重心”说的是□乐小姐（疑为石乐=砾）与瑕光，不是玛恩纳；玛恩纳出自“最晚八回合升4本找叔叔”",
  "evidence": [
   "skimg:6479693_0",
   "skimg:6475653_0",
   "skland:6476593",
   "alias.char_237_gravel"
  ]
 },
 {
  "guide": "community.015",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "瑕光"
  },
  "listRemove": {
   "substitutes": [
    "铸铁"
   ]
  },
  "reason": "原文“前期铸铁+瑕光激活盟约叠”“前期没有174，用铸铁配合瑕光叠层就行”是两人一起上，不是互相替代；铸铁只属突袭、不属卡西米尔",
  "evidence": [
   "skimg:6476106_2",
   "skland:6476593",
   "op.char_333_sidero",
   "op.char_423_blemsh"
  ]
 },
 {
  "guide": "community.015",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "切忌过度治疗砾"
  },
  "set": {
   "text": "需要送死叠层时别过度治疗：有作者把玛恩纳放在烧血地板上送死触发不屈，结果 boss 战队友的纯烬艾雅法拉（奶羊）一开大，“一个人都送不掉，连卡西米尔羁绊都触发不了”；另一作者提醒不屈亮起后给砾喂源石溶剂、不要奶她，让她多部署叠层。"
  },
  "reason": "skland:6479444 说的是作者送玛恩纳（“别说老马了，一个人都送不掉”），原稿改成了“砾无法送死”",
  "evidence": [
   "skland:6479444",
   "skland:6479524",
   "alias.char_1016_agoat2"
  ]
 },
 {
  "guide": "community.017",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "引星棘刺"
  },
  "set": {
   "role": "体系终极核心与叠层核心（Ⅵ阶，伊比利亚/迅捷）：特质为休整期结束时使已激活的【伊比利亚】【迅捷】层数+12（精锐后+24）。“伊比利亚4人解锁、花1资金把商店干员换成伊比利亚干员”是她发起的策略「出航时刻」的效果，不是干员特质。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_1039_thorn2",
    "field": "trait.base",
    "quote": "<休整期结束时>使已激活的【伊比利亚】【迅捷】层数+12"
   },
   {
    "entityId": "op.char_1039_thorn2",
    "field": "trait.elite",
    "quote": "<休整期结束时>使已激活的【伊比利亚】【迅捷】层数+24"
   }
  ],
  "reason": "发起人被当成干员：原稿把策略「出航时刻」（发起人引星棘刺）的4人解锁指令写成了干员引星棘刺的能力",
  "evidence": [
   "op.char_1039_thorn2",
   "strat.band_iberia",
   "skimg:6477445_1"
  ]
 },
 {
  "guide": "community.017",
  "section": "core_idea",
  "op": "edit",
  "match": {
   "text": "核心盟约技能选择引星棘刺"
  },
  "replace": [
   [
    "text",
    "核心盟约技能选择引星棘刺（4人解锁）",
    "核心策略可选「出航时刻」（发起人引星棘刺，伊比利亚4人解锁）"
   ]
  ],
  "reason": "这是策略（strat.band_iberia），不是干员引星棘刺的技能",
  "evidence": [
   "strat.band_iberia",
   "skimg:6477445_1"
  ]
 },
 {
  "guide": "community.017",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第11-13回合"
  },
  "replace": [
   [
    "do",
    "利用引星棘刺4人技能将商店高阶干员转为伊比利亚干员凑齐6人",
    "若开局选的是策略「出航时刻」（发起人引星棘刺，与昆图斯扎针路线二选一），可用它把商店高阶干员换成伊比利亚干员凑齐6人"
   ]
  ],
  "reason": "同上：4人解锁的换人指令属于策略「出航时刻」；本条其余步骤取自昆图斯扎针路线（mirara），两种策略不能同时选",
  "evidence": [
   "strat.band_iberia",
   "strat.band_mess",
   "skimg:6470932_0",
   "skimg:6477445_1"
  ]
 },
 {
  "guide": "community.017",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期"
  },
  "replace": [
   [
    "note",
    "逐步补充流明、华法琳凑齐精准与奥术副盟约",
    "原图中期另列流明、华法琳（二者都属聚合，不属精准或奥术），提示“记得叠奥术/精准”；奥术、精准来自霍尔海雅（奥术/精准），精准另有旅骨、空弦"
   ]
  ],
  "reason": "盟约归属错误：流明=伊比利亚/聚合，华法琳=灵巧/聚合，二者都不能“凑齐精准与奥术”",
  "evidence": [
   "op.char_4042_lumen",
   "op.char_171_bldsk",
   "op.char_4027_heyak",
   "skimg:6476456_1"
  ]
 },
 {
  "guide": "community.017",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期"
  },
  "listRemove": {
   "operators": [
    "摆渡人"
   ]
  },
  "replace": [
   [
    "note",
    "依靠蓝毒、旅骨配合坚守与精准盟约稳健过渡",
    "依靠蓝毒、旅骨稳住前期，旅骨与空弦可开出2精准"
   ]
  ],
  "reason": "摆渡人来自苯伊双呱（二本坚守变种）；主线前期列出的干员里坚守只有摆渡人1名，开不出坚守",
  "evidence": [
   "skimg:6472686_0",
   "op.char_4166_varkis",
   "op.char_4232_hbound",
   "op.char_332_archet"
  ]
 },
 {
  "guide": "community.017",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第1-2回合"
  },
  "replace": [
   [
    "do",
    "出三连先冻结等升本贪高阶干员，不主动D牌攒钱。",
    "出三连可以冻上，升本贪一手对高本干员然后等扎针（mirara）；“优先找蛇屠箱蓝毒瑰盐”出自苯伊双呱二本坚守变种。"
   ]
  ],
  "reason": "“不主动D牌攒钱”无出处；摆渡人/瑰盐/蓝毒的优先级引自二本坚守变种，混进了主线",
  "evidence": [
   "skimg:6470932_1",
   "skimg:6472686_0"
  ]
 },
 {
  "guide": "community.017",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "note",
    "9回合升5本、11回合升6本；",
    "9回合升5本、11回合升6本；表中9人：爆爆一图流的成型阵容为8人（不含引星棘刺），引星棘刺取自其后期升本表，9人同时上场需人事部文档；"
   ]
  ],
  "reason": "成型阵容列了9人，超过默认可部署人数（人事部文档才能把最大可部署人数变为9）；第9人是从另一张图拼进来的",
  "evidence": [
   "skimg:6476456_2",
   "skimg:6476456_1",
   "skland:6480881"
  ]
 },
 {
  "guide": "community.017",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "Ban位应对"
  },
  "set": {
   "text": "Ban 位（苯伊双呱二本坚守变种）：作者写坚守、助力、伊比利亚没被ban就行，一到十三回合稳兜。"
  },
  "reason": "原稿“若坚守被ban，可转走奥术、迅捷或聚合路线；若伊比利亚核心被ban则不可强玩”在素材中没有出处；所引原文只说“坚守助力伊比利亚没ban就行”",
  "evidence": [
   "skimg:6472686_0"
  ]
 },
 {
  "guide": "community.017",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "生存与前排短板"
  },
  "replace": [
   [
    "text",
    "打Boss必须开启聚合或坚守小羁绊提供减伤与治疗",
    "有作者称“打boss不开聚合根本活不下来”（3聚合给范围内干员庇护），理想情况要把小羁绊都打开"
   ]
  ],
  "reason": "原文只说聚合，“或坚守”是添加的",
  "evidence": [
   "bili:BV1uXWV6mEK5"
  ]
 },
 {
  "guide": "community.017",
  "section": "applicable",
  "op": "set",
  "value": "核心策略可选「出航时刻」（发起人引星棘刺）或昆图斯扎针；mirara 的扎针路线适用范围是“扎针出旅骨、霍尔海雅、棘刺、塞雷娅、星棘、夕可玩”；苯伊双呱（二本坚守变种）要求坚守、助力、伊比利亚没被ban。",
  "reason": "原稿“伊比利亚及坚守未被ban”取自二本坚守变种；“无需自选干员”无出处",
  "evidence": [
   "skimg:6470932_0",
   "skimg:6472686_0",
   "strat.band_iberia",
   "strat.band_mess"
  ]
 },
 {
  "guide": "community.017",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "旅骨叠层摆位"
  },
  "replace": [
   [
    "text",
    "千万注意塞雷娅无法与旅骨配合，切勿相邻放置。",
    "千万注意塞雷娅无法与旅骨配合（原文未说明原因）。"
   ]
  ],
  "reason": "原文只说“塞雷娅与旅骨无法配合”，“切勿相邻放置”是添加的",
  "evidence": [
   "skimg:6470932_0"
  ]
 },
 {
  "guide": "community.018",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "listRemove": {
   "operators": [
    "罗比菈塔"
   ]
  },
  "replace": [
   [
    "note",
    "浊心斯卡蒂提供聚合与攻击转化，帕拉斯置于主C后方增伤。",
    "浊心斯卡蒂被克莱门莎吞噬后把攻击力按比例转给她（表中聚合只有她1名，开不出聚合）；帕拉斯放在克莱门莎后面，用特质给身前一格叠层。这是苏祁风推荐9人去掉优等生后的8人（非Pith策略）。"
   ]
  ],
  "reason": "原稿9人=苏祁风的8人+另一作者的罗比菈塔，超过默认可部署人数；苏祁风原文“推荐阵容有9人，Pith策略去掉蒂蒂，其他策略去掉优等生”；帕拉斯特质是叠层不是增伤",
  "evidence": [
   "skimg:6470892_0",
   "skland:6480881",
   "op.char_485_pallas",
   "op.char_1012_skadi2"
  ]
 },
 {
  "guide": "community.018",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "帕拉斯"
  },
  "replace": [
   [
    "role",
    "可置于克莱门莎身后提供增益",
    "可放在克莱门莎身后，特质（休整期结束时使自身及身前一格干员已激活的盟约层数+9）给克莱门莎叠层"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_485_pallas",
    "field": "trait.base",
    "quote": "<休整期结束时>使自身以及身前一格干员已激活的盟约层数+9"
   }
  ],
  "reason": "帕拉斯在本赛季的特质是给自身及身前一格叠层",
  "evidence": [
   "op.char_485_pallas",
   "skland:6480881"
  ]
 },
 {
  "guide": "community.018",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "歌蕾蒂娅"
  },
  "set": {
   "role": "5阶阿戈尔干员，凑6阿戈尔的拼图之一；特质：进入休整期时若同一行有3名干员，获得1个幽灵鲨、安哲拉、深巡或斯卡蒂。“Pith零经济，歌蒂是无敌经济”是在比较开局策略，更可能指她发起的策略「猎人战法」（另一作者：“四本之后一块钱稳定找到一张阿戈尔”），未确认。"
  },
  "addCites": [
   {
    "post_id": "skland:6480881",
    "quote": "歌蕾蒂娅：优秀的找卡机制，四本之后一块钱稳定找到一张阿戈尔"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_474_glady",
    "field": "trait.base",
    "quote": "<进入休整期时>若同一行有3名干员，获得1个幽灵鲨、安哲拉、深巡或斯卡蒂"
   }
  ],
  "reason": "发起人与干员混淆：经济评价出自 Pith 策略与歌蒂策略的比较（6480881 把歌蕾蒂娅列为“代理人”即策略）",
  "evidence": [
   "op.char_474_glady",
   "strat.band_egir",
   "bili:BV1puWT6XERh",
   "skland:6480881",
   "alias.char_474_glady"
  ]
 },
 {
  "guide": "community.018",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "歌蕾蒂娅与浊心斯卡蒂去留"
  },
  "set": {
   "text": "【作者分歧：歌蕾蒂娅与浊心斯卡蒂去留】灵巧一图流（苏祁风）把歌蕾蒂娅、浊心斯卡蒂列在推荐干员里；不屈流作者认为本家歌蕾蒂娅作为提供经济的干员在5本太晚，中后期她给的随机干员也大多用不上，并舍弃浊心斯卡蒂走全地面阵容。直播切片“Pith零经济，歌蒂是无敌经济”比较的是开局策略，不是灵巧一图流的观点。"
  },
  "reason": "作者张冠李戴：“歌蒂是无敌经济”出自 bili:BV1puWT6XERh（直播切片），不是灵巧一图流；“浊蒂为聚合与增伤核心”也不是苏祁风原话",
  "evidence": [
   "skimg:6470892_0",
   "skland:6475618",
   "bili:BV1puWT6XERh"
  ]
 },
 {
  "guide": "community.018",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "Pith灵巧阿戈尔"
  },
  "replace": [
   [
    "difference",
    "阵容去掉斯卡蒂",
    "阵容去掉“蒂蒂”（原文昵称，指斯卡蒂还是浊心斯卡蒂未确认）"
   ]
  ],
  "reason": "原文“Pith策略去掉蒂蒂”；“蒂蒂”不在昵称词典，同一批素材里“蒂蒂3”更像浊心斯卡蒂，不能直接写成斯卡蒂",
  "evidence": [
   "skimg:6470892_0",
   "bili:BV1frWb6gEHD",
   "bili:BV1EaW16HEAc"
  ]
 },
 {
  "guide": "community.018",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "实战陷阱与Bug"
  },
  "replace": [
   [
    "text",
    "另外斯卡蒂3技能存在无法回血的Bug",
    "另有作者提到“蒂蒂3”有bug回不了血（同一作者另一视频写“浊蒂3技能没办法保活自己”，“蒂蒂”疑指浊心斯卡蒂，未确认）"
   ]
  ],
  "addCites": [
   {
    "post_id": "bili:BV1EaW16HEAc",
    "quote": "浊蒂3技能没办法保活自己"
   }
  ],
  "reason": "“蒂蒂”被直接当成斯卡蒂；同一作者（十七鸣）另一视频说的是浊蒂（浊心斯卡蒂）3技能",
  "evidence": [
   "bili:BV1frWb6gEHD",
   "bili:BV1EaW16HEAc",
   "alias.char_1012_skadi2"
  ]
 },
 {
  "guide": "community.018",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "前期叠层工具人必拿"
  },
  "replace": [
   [
    "text",
    "前期叠层工具人必拿",
    "（优等生不屈变种）前期叠层工具人必拿"
   ]
  ],
  "reason": "源石溶剂/不屈弹射器给砾、风丸只出现在优等生不屈阿戈尔（skland:6475618），主线灵巧阿戈尔不用砾、风丸",
  "evidence": [
   "skland:6475618"
  ]
 },
 {
  "guide": "community.018",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第1-3回合"
  },
  "replace": [
   [
    "do",
    "开局抓取霜叶、折桠/摆渡人等叠层或战力牌",
    "开局先找灵巧、不屈干员叠起来（霜叶等；折桠/摆渡人出自优等生不屈变种）"
   ]
  ],
  "reason": "折桠/摆渡人是不屈变种的开局，主线一图流只写“前期找不到阿戈尔的就可以先找灵巧、不屈的叠起来”",
  "evidence": [
   "skimg:6470892_0",
   "skimg:6475618_1"
  ]
 },
 {
  "guide": "community.019",
  "section": "applicable",
  "op": "set",
  "value": "一图流未写适用范围（原图“暂无适用范围说明”）；核心是任意三精准+初雪/圣聆初雪叠层+耶拉给不融冰，无需六谢拉格。",
  "reason": "原稿“推荐策略选择缪缪盟约，适用于绝境作战等高难模式”无出处：原文只说“配合缪缪盟约给的转职球”，缪尔赛思的策略「至纯凝结」是精锐化而不是转职；“绝境作战”也未出现",
  "evidence": [
   "skimg:6467954_0",
   "strat.band_upgrade",
   "op.char_249_mlyss"
  ]
 },
 {
  "guide": "community.019",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "转职球（专职蛋）"
  },
  "set": {
   "text": "转职球（专职蛋）：一图流写“配合缪缪盟约给的转职球”。按游戏数据，转职用的变形同构体来自干员缪尔赛思（缪缪）的特质（获得时获得一个变形同构体），她发起的策略「至纯凝结」是让一名干员立即精锐化，不给转职球。给精准干员转谢拉格后可享受谢拉格盟约加成。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_249_mlyss",
    "field": "trait.base",
    "quote": "<获得时>获得一个“变形同构体”"
   }
  ],
  "reason": "原稿“由缪缪盟约策略提供”把转职来源写成了策略",
  "evidence": [
   "op.char_249_mlyss",
   "strat.band_upgrade",
   "alias.char_249_mlyss",
   "skimg:6467954_0"
  ]
 },
 {
  "guide": "community.019",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "后期阶段"
  },
  "replace": [
   [
    "do",
    "利用缪缪盟约获取的转职球",
    "利用缪缪（缪尔赛思）给的转职球"
   ]
  ],
  "reason": "同上，转职球来自干员缪尔赛思",
  "evidence": [
   "op.char_249_mlyss",
   "alias.char_249_mlyss"
  ]
 },
 {
  "guide": "community.019",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "灵知"
  },
  "set": {
   "role": "谢拉格搜牌关键：特质为获得时获得一次特殊刷新，下次刷新至少出现一名谢拉格干员（精锐：两名）；有作者说新版谢拉格“最关键的问题是开不出投资人和找不到第一个灵知”。"
  },
  "gameRefs": [
   {
    "entityId": "op.char_206_gnosis",
    "field": "trait.base",
    "quote": "<获得时>获得一次特殊刷新，下次刷新至少出现一名谢拉格干员"
   }
  ],
  "reason": "原稿“谢拉格高本强力控制干员，提供高频冰冻与脆弱辅助”无出处，且漏掉本赛季特质（找谢拉格牌）",
  "evidence": [
   "op.char_206_gnosis",
   "skland:6479022"
  ]
 },
 {
  "guide": "community.019",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期"
  },
  "listRemove": {
   "operators": [
    "旅骨"
   ]
  },
  "replace": [
   [
    "note",
    "抓取空弦、霍尔海雅凑齐三精准，补齐灵知提供强控",
    "抓取空弦、霍尔海雅，再加前期的灰喉、承曦格雷伊、雪猎等任一即可三精准；补齐灵知（获得时特殊刷新，帮着找谢拉格牌）"
   ]
  ],
  "reason": "旅骨（伊比利亚/精准）出自同一张图的伊比利亚栏，不是谢拉格推荐；灵知不是控制位；去掉旅骨后本阶段只有2名精准，第三名来自前期的精准干员",
  "evidence": [
   "skimg:6476106_1",
   "op.char_4232_hbound",
   "op.char_206_gnosis"
  ]
 },
 {
  "guide": "community.019",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "note",
    "无视防御暴力输出。",
    "无视防御暴力输出（表中精准只有迷迭香、空弦2名，三精准的无视30%防御需要第三名精准或转职）。"
   ]
  ],
  "reason": "三精准效果需3名精准，成型表只有2名",
  "evidence": [
   "op.char_391_rosmon",
   "op.char_332_archet",
   "skimg:6467954_0"
  ]
 },
 {
  "guide": "community.019",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "迷迭香"
  },
  "listRemove": {
   "substitutes": [
    "纯烬艾雅法拉"
   ]
  },
  "reason": "纯烬艾雅法拉是医疗（聚合/莱塔尼亚/远见），不属精准，不能替代精准高台大C",
  "evidence": [
   "op.char_1016_agoat2",
   "op.char_391_rosmon"
  ]
 },
 {
  "guide": "community.019",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "阿斯卡纶"
  },
  "set": {
   "role": "原文“叠层靠阿斯卡纶的”“不要阿斯卡纶不融冰没层数”；阿斯卡纶本赛季只能作为自选干员带入，按数据属协防干员，不属谢拉格。"
  },
  "reason": "原稿“群体减速与冰冻控场”无出处",
  "evidence": [
   "diy.char_4132_ascln",
   "skland:6480149"
  ]
 },
 {
  "guide": "community.019",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "精灵奥术 / 投资人变种"
  },
  "set": {
   "difference": "两位作者的两种思路：一个视频称“精灵奥”这套“经济很好，杀的又快，感觉是谢拉格版本答案，不需要抓谢拉格其他那些彩笔卡”；另一作者认为新版谢拉格“本质投资人”，最关键的问题是开不出投资人和找不到第一个灵知。"
  },
  "reason": "原稿把两位作者合成一种打法，并添加了“仅单抓灵知”",
  "evidence": [
   "bili:BV1NeWy6wEVc",
   "skland:6479022"
  ]
 },
 {
  "guide": "community.020",
  "section": "applicable",
  "op": "set",
  "value": "一位作者用大变（策略「变形同构」）；“最难的点就是精灵奥不被ban”（精准、灵巧、奥术），另一作者也说“别ban奥术和精准”。",
  "reason": "原稿“绝境难度”无出处；“精灵、奥莱塔尼亚”是把“精灵奥”拆错了",
  "evidence": [
   "bili:BV1b4Wd6vEae",
   "skland:6480464",
   "strat.band_damaztic"
  ]
 },
 {
  "guide": "community.020",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "云迹"
  },
  "set": {
   "role": "2本核心干员；云迹属灵巧/奇迹（不属精准），用于前期开灵巧。"
  },
  "reason": "盟约归属错误：云迹不属精准",
  "evidence": [
   "op.char_4165_ctrail",
   "bili:BV1bFWu6qERE"
  ]
 },
 {
  "guide": "community.020",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "魔丸"
  },
  "set": {
   "text": "魔丸：社区对转职道具的叫法（另一帖写“后期多找输出终端和转职(魔丸)”）。作者称大变策略减少对魔丸的需求（该策略每5回合给一件变形同构体）。"
  },
  "addCites": [
   {
    "post_id": "skland:6480607",
    "quote": "后期多找输出终端和转职(魔丸)"
   }
  ],
  "reason": "原稿“省下聚合位置”是误读：原文“每把都有200精准200灵巧和奥术可以剩下3个聚合位置”与“大变减少对魔丸需求”是两句话",
  "evidence": [
   "bili:BV1b4Wd6vEae",
   "skland:6480607",
   "strat.band_damaztic"
  ]
 },
 {
  "guide": "community.020",
  "section": "core_idea",
  "op": "edit",
  "match": {
   "text": "大变策略能够显著减少"
  },
  "replace": [
   [
    "text",
    "大变策略能够显著减少对魔丸的需求并节省聚合位置",
    "大变策略能够减少对魔丸（转职道具）的需求；作者每把有200精准、200灵巧和奥术，还能剩下3个聚合位置"
   ]
  ],
  "reason": "同上",
  "evidence": [
   "bili:BV1b4Wd6vEae",
   "skland:6480607"
  ]
 },
 {
  "guide": "community.021",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "迅捷萨尔贡轮椅流"
  },
  "replace": [
   [
    "difference",
    "选取克莱门莎（大姨）策略",
    "选取大姨策略（“大姨”=娜仁图亚；按效果即她发起的「沙洲梦魇」：获得3名萨尔贡干员后调度中心升级消耗-3）"
   ],
   [
    "difference",
    "转职给30技力消耗大C达成无限大招",
    "转职给技力消耗30左右的大C达成近乎无限大招（作者认为目前克莱门莎效果最好）"
   ]
  ],
  "addCites": [
   {
    "post_id": "skland:6480607",
    "quote": "目前来看克莱门莎的效果最好"
   }
  ],
  "reason": "昵称与发起人张冠李戴：大姨是娜仁图亚（自选萨尔贡），减升本费用的是策略「沙洲梦魇」；克莱门莎在原文是被转职的大C，她的策略「崇高牺牲」与升本无关",
  "evidence": [
   "alias.diy.char_4138_narant",
   "strat.band_sargon",
   "strat.band_clementia",
   "skland:6480607"
  ]
 },
 {
  "guide": "community.021",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "佩佩"
  },
  "listRemove": {
   "substitutes": [
    "克莱门莎",
    "百炼嘉维尔（自选）"
   ]
  },
  "listAdd": {
   "substitutes": [
    "娜仁图亚（自选）"
   ]
  },
  "replace": [
   [
    "role",
    "若走灵巧萨则为绝对核心。",
    "若走灵巧萨则为绝对核心。clxin 认为佩佩道中发力，boss 阶段可以把“老奶”或“大姨”（娜仁图亚，自选）当萨尔贡终端；“老奶”指谁未确认。"
   ]
  ],
  "reason": "原文“把老奶或者大姨当萨尔贡终端”：大姨=娜仁图亚，不是克莱门莎（阿戈尔）；“老奶”不在昵称词典，写成百炼嘉维尔无依据",
  "evidence": [
   "alias.diy.char_4138_narant",
   "skland:6476494",
   "op.char_4231_clemnt"
  ]
 },
 {
  "guide": "community.021",
  "section": "equipment",
  "op": "edit",
  "match": {
   "text": "转职道具"
  },
  "set": {
   "text": "转职道具（转职球，即缪缪给的变形同构体）为刚需（“唯一刚需是转职那个球”），用于把外援高阶干员转成萨尔贡或精准。萨尔贡浓茶由“卡密”给：卡密是萨尔贡/奥术、“能挖钱和许愿”，与异客一致（异客特质：获得盟约之币或萨尔贡浓茶，小概率拟态物质）。拟态物质不是转职道具，是凑对子用的。"
  },
  "addCites": [
   {
    "post_id": "skland:6476494",
    "quote": "卡密是萨尔贡奥术，不过卡密能挖钱和许愿"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_472_pasngr",
    "field": "trait.base",
    "quote": "<进入休整期时>获得1件“盟约之币”或“萨尔贡浓茶”，有小概率发现“拟态物质”"
   }
  ],
  "reason": "三处错误：拟态物质不是转职道具；“卡密”是异客（萨尔贡/奥术），卡涅利安是“卡姐”；转职球来自缪缪，不是卡密或异客产出",
  "evidence": [
   "op.char_472_pasngr",
   "op.char_426_billro",
   "alias.char_426_billro",
   "op.char_249_mlyss",
   "skland:6476494",
   "skland:6468200",
   "skland:6477588"
  ]
 },
 {
  "guide": "community.021",
  "section": "core_idea",
  "op": "edit",
  "match": {
   "text": "输出主要依赖鸿雪与霍尔海雅"
  },
  "replace": [
   [
    "text",
    "配合转职球（拟态物质）快速凑成三精准",
    "配合转职球（缪缪给的变形同构体）凑成三精准"
   ]
  ],
  "reason": "拟态物质是凑对子用的装备，不是转职球",
  "evidence": [
   "op.char_249_mlyss",
   "skland:6477588"
  ]
 },
 {
  "guide": "community.021",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "listRemove": {
   "operators": [
    "霍尔海雅",
    "莎草"
   ]
  },
  "replace": [
   [
    "note",
    "融化Boss。",
    "融化Boss（这是 Mintchoc 一局胡局的8人阵容，作者这局没抓到霍尔海雅，靠特别多缪缪转职才凑成六萨）。"
   ]
  ],
  "addCites": [
   {
    "post_id": "skimg:6480399_0",
    "quote": "这局没抓到雅雅，有雅雅可以用雅雅叠"
   }
  ],
  "reason": "原稿10人=Mintchoc 的8人+POTATO02 阵容里的霍尔海雅、莎草，超过可部署人数且两份阵容混在一起",
  "evidence": [
   "skimg:6480399_0",
   "skland:6469167"
  ]
 },
 {
  "guide": "community.021",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "纯烬艾雅法拉"
  },
  "listRemove": {
   "substitutes": [
    "华法琳"
   ]
  },
  "listAdd": {
   "substitutes": [
    "遥"
   ]
  },
  "reason": "原文替代人选是“遥或者风絮或者夜莺”，没有华法琳",
  "evidence": [
   "skimg:6480399_0"
  ]
 },
 {
  "guide": "community.021",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第8-9回合"
  },
  "replace": [
   [
    "do",
    "第8回合升五本；第9回合刷新商店强搜高阶核心鸿雪与佩佩，并寻找霍尔海雅；",
    "第8回合升五本后刷新一下，看能不能找到鸿雪或佩佩；第9回合尽量把推荐精锐的干员精锐，然后去找霍尔海雅；"
   ]
  ],
  "reason": "回合错位：原文“八回合升五本然后刷新一下看看能不能找鸿雪或者佩佩”",
  "evidence": [
   "skland:6469167"
  ]
 },
 {
  "guide": "community.021",
  "section": "timeline",
  "op": "edit",
  "match": {
   "when": "第10回合及以后"
  },
  "replace": [
   [
    "do",
    "淘汰前期过渡卡艾丝黛尔",
    "艾丝黛尔的去留各作者不同（一图流说她后期往往最先被优化，攻防一体萨尔贡的最终阵容仍保留精锐艾丝黛尔）"
   ]
  ],
  "addCites": [
   {
    "post_id": "skland:6469167",
    "quote": "最终成型阵容： 艾丝黛尔（精锐），莎草（精锐）"
   }
  ],
  "reason": "与同一时间线所依据的 POTATO02 攻略矛盾：其最终成型阵容第一位就是精锐艾丝黛尔",
  "evidence": [
   "skland:6469167",
   "skimg:6479013_0"
  ]
 },
 {
  "guide": "community.021",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "关键技能携带"
  },
  "replace": [
   [
    "text",
    "卡涅利安务必携带二技能",
    "“卡羊”（原文昵称，疑为卡涅利安，未确认）务必携带二技能"
   ]
  ],
  "reason": "原文是“卡羊要带二技能”，“卡羊”不在昵称词典",
  "evidence": [
   "skland:6480607"
  ]
 },
 {
  "guide": "community.021",
  "section": "applicable",
  "op": "replace",
  "replace": [
   [
    "若精准被禁可转灵巧或奥术",
    "若精准被ban，巨丑萨尔贡攻略建议找聚合/奥术/萨尔贡"
   ]
  ],
  "reason": "原文“精准被ban了就找聚合/奥术/萨尔贡”，没有灵巧（另一作者把灵巧列为“过渡”）",
  "evidence": [
   "skland:6473408",
   "skland:6479013"
  ]
 },
 {
  "guide": "community.021",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "莎草"
  },
  "replace": [
   [
    "role",
    "技能为身前一格干员回复技力",
    "特质为每次开启技能时使身前一格干员回复2点技力（精锐4点）"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_4139_papyrs",
    "field": "trait.base",
    "quote": "<战斗中>每次开启技能时使身前一格干员回复2点技力"
   }
  ],
  "reason": "这是莎草本赛季的特质，不是技能",
  "evidence": [
   "op.char_4139_papyrs",
   "skimg:6479013_2"
  ]
 },
 {
  "guide": "community.022",
  "section": "placement",
  "op": "delete",
  "match": {
   "text": "成型站位遵循前排部署"
  },
  "reason": "图片表格的两行被当成前后排站位：原图“成型角色阵容”只是10名推荐角色的列表",
  "evidence": [
   "skimg:6478319_1"
  ]
 },
 {
  "guide": "community.022",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "replace": [
   [
    "note",
    "十人主力成型阵容。",
    "原图“成型角色阵容”列出的10名推荐角色（不是同时上场的阵容；最大可部署人数默认不到10，人事部文档也只到9）。"
   ]
  ],
  "reason": "10人不可能同时上场；同上",
  "evidence": [
   "skimg:6478319_1",
   "skland:6480881"
  ]
 },
 {
  "guide": "community.022",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "霍尔海雅"
  },
  "listRemove": {
   "substitutes": [
    "哈洛德"
   ]
  },
  "reason": "发起人被当成干员：原文“变形者这个套路建议不使用，转哈洛德保底运营”是换策略（哈洛德发起的「人才盲盒」），不是用干员哈洛德替代霍尔海雅",
  "evidence": [
   "skland:6478319",
   "strat.band_harold",
   "op.char_4114_harold"
  ]
 },
 {
  "guide": "community.022",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "Ban位应对"
  },
  "replace": [
   [
    "text",
    "（或精灵奥被ban）",
    ""
   ],
   [
    "text",
    "建议放弃变形者打法转哈洛德保底运营。",
    "建议放弃变形者打法，转哈洛德保底运营（指改用哈洛德发起的策略「人才盲盒」：从第4回合开始每2回合获得1名维多利亚干员；按语境推断）。"
   ]
  ],
  "dropCites": [
   "bili:BV1b4Wd6vEae"
  ],
  "reason": "“精灵奥不被ban”出自一个未说明主盟约的大变视频，不是本攻略作者的话；哈洛德在这里指策略",
  "evidence": [
   "skland:6478319",
   "strat.band_harold"
  ]
 },
 {
  "guide": "community.022",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "空弦"
  },
  "set": {
   "role": "建队核心之一：前期清杂兼叠层；本期空弦属精准/远见，“换了户口的弦宝可以叠经济了”（远见每叠10层获得2资金）；chiaya 也把空弦列为推荐转职维多利亚的卡。"
  },
  "addCites": [
   {
    "post_id": "skland:6468206",
    "quote": "推荐转职维多的卡有空弦"
   }
  ],
  "reason": "原稿“转职维多利亚后可提供额外经济与灵巧加成”：经济来自她本期的远见户口，“灵巧加成”无出处（空弦不属灵巧）",
  "evidence": [
   "op.char_332_archet",
   "skland:6468206"
  ]
 },
 {
  "guide": "community.022",
  "section": "placement",
  "op": "edit",
  "match": {
   "text": "三本阶段部署空弦"
  },
  "replace": [
   [
    "text",
    "推荐将空弦朝向白铁装置进行协同输出与支援。",
    "推荐将空弦朝向白铁（原文“三层抓空弦对着白铁奶奶”；空弦特质：进入休整期时使自身及身前一格干员已激活的盟约层数+3）。"
   ]
  ],
  "gameRefs": [
   {
    "entityId": "op.char_332_archet",
    "field": "trait.base",
    "quote": "<进入休整期时>使自身及身前一格干员已激活的盟约层数+3"
   }
  ],
  "reason": "白铁是干员不是“装置”；朝向是为了叠层，“协同输出与支援”无出处",
  "evidence": [
   "op.char_332_archet",
   "op.char_4072_ironmn",
   "skland:6468022"
  ]
 },
 {
  "guide": "community.022",
  "section": "cautions",
  "op": "edit",
  "match": {
   "text": "元素爆条冲突"
  },
  "replace": [
   [
    "text",
    "烛辉煌",
    "烛煌"
   ]
  ],
  "reason": "编造了全名：原文与游戏中都是“烛煌”",
  "evidence": [
   "op.char_1040_blaze2",
   "skland:6478319"
  ]
 },
 {
  "guide": "community.022",
  "section": "variants",
  "op": "edit",
  "match": {
   "name": "低本安逸流"
  },
  "replace": [
   [
    "difference",
    "（第7回合仍停留2本）",
    "（另一视频称大变“7回合还呆在2本也非常安逸”，该视频未说明主盟约）"
   ]
  ],
  "reason": "“7回合还呆在2本”出自首充198的大变视频，视频简介没有说是维多利亚",
  "evidence": [
   "bili:BV1b4Wd6vEae",
   "bili:BV1j7WN6zEfQ"
  ]
 },
 {
  "guide": "community.023",
  "section": null,
  "op": "replaceAll",
  "replace": [
   [
    "乌啾（小皇帝）",
    "冻河（小皇帝）"
   ],
   [
    "尽力找乌啾，阿米娅朝向乌啾多叠层",
    "尽力找小皇帝（冻河），阿米娅朝向它多叠层"
   ],
   [
    "阿米娅朝向乌啾快速叠层",
    "阿米娅朝向冻河（小皇帝）快速叠层"
   ],
   [
    "中期由乌啾配合阿米娅快速叠层",
    "中期由冻河（小皇帝）配合阿米娅快速叠层"
   ],
   [
    "靠乌啾小皇帝、阿米娅叠层",
    "靠乌啾、小皇帝（冻河）、阿米娅叠层"
   ]
  ],
  "reason": "昵称认错人：“小皇帝”是冻河（昵称词典；冻河特质为攻击范围内击倒叠乌萨斯/迅捷，与“阿米娅朝小皇帝多叠层”、标题“迅捷160”一致），不是乌啾；原文“乌啾小皇帝搭配”是两人并列",
  "evidence": [
   "alias.char_4244_tocka",
   "op.char_4244_tocka",
   "op.char_4224_turdus",
   "op.char_1037_amiya3",
   "skimg:6470404_0",
   "skimg:6470404_2"
  ]
 },
 {
  "guide": "community.023",
  "section": "key_operators",
  "op": "edit",
  "match": {
   "name": "乌啾"
  },
  "set": {
   "role": "乌萨斯奶位（另一帖“3阶乌啾（奶量核心）”），特质把乌萨斯临时层数转化为固定层数；原文“波登可后期和乌啾小皇帝搭配”。"
  },
  "addCites": [
   {
    "post_id": "skimg:6477445_1",
    "quote": "3阶乌啾（奶量核心）"
   }
  ],
  "gameRefs": [
   {
    "entityId": "op.char_4224_turdus",
    "field": "trait.base",
    "quote": "<进入休整期时>场上每有一名【乌萨斯】干员，转化1层【乌萨斯】临时层数为固定层数"
   }
  ],
  "reason": "同上：乌啾不是“小皇帝”，“配合阿米娅快速叠层”说的是冻河",
  "evidence": [
   "op.char_4224_turdus",
   "alias.char_4244_tocka",
   "skimg:6470404_0"
  ]
 },
 {
  "guide": "community.023",
  "section": "key_operators",
  "op": "append",
  "value": {
   "name": "冻河",
   "role": "“小皇帝”，中期尽力找的叠层核心：特质为攻击范围内每有一名敌人被击倒，使已激活的【乌萨斯】【迅捷】层数+1（每场战斗至多16层）；阿米娅朝向它（阿米娅特质：身前一格干员提升盟约层数时每次额外+1）可快速叠层。",
   "substitutes": [],
   "cites": [
    {
     "post_id": "skimg:6470404_2",
     "quote": "阿米娅朝小皇帝多叠层"
    },
    {
     "post_id": "skimg:6470404_0",
     "quote": "尽力找小皇帝，配合阿米娅可快速叠层"
    }
   ],
   "gameRefs": [
    {
     "entityId": "op.char_4244_tocka",
     "field": "trait.base",
     "quote": "<战斗中>攻击范围内每有一名敌人被击倒使已激活的【乌萨斯】【迅捷】层数+1（每场战斗至多叠加16层）"
    },
    {
     "entityId": "op.char_1037_amiya3",
     "field": "trait.base",
     "quote": "<战斗中>身前一格干员提升盟约层数时，每次提升的层数额外+1"
    }
   ]
  },
  "reason": "补上原文“尽力找小皇帝”所指的冻河",
  "evidence": [
   "alias.char_4244_tocka",
   "op.char_4244_tocka",
   "op.char_1037_amiya3",
   "skimg:6470404_0",
   "skimg:6470404_2"
  ]
 },
 {
  "guide": "community.023",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "成型"
  },
  "listRemove": {
   "operators": [
    "奥尔佳",
    "铃兰",
    "缪尔赛思",
    "星极"
   ]
  },
  "replace": [
   [
    "note",
    "上高本找六阶塔露拉提供临时层数拉升上限，波登可与乌啾形成搭配，",
    "原文12-13回合只写“缪缪拿同构异形体可转职，塔露拉加临时层数提高上限”，没有给出完整阵容，这里只保留原文点名的干员。上高本找六阶塔露拉提供临时层数拉升上限，波登可与乌啾、小皇帝（冻河）搭配，"
   ]
  ],
  "reason": "原稿10人成型阵容在素材中没有出处（超过可部署人数），星极、奥尔佳、铃兰是前中期组件，缪尔赛思只是转职来源",
  "evidence": [
   "skland:6470404",
   "skimg:6470404_0"
  ]
 },
 {
  "guide": "community.023",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "中期"
  },
  "replace": [
   [
    "note",
    "完善乌萨斯阵容，",
    "原图该阶段只给出阶级（III×3、IV×2、V×4），人选是按推荐干员表推断的候选，不会全部同时上场；完善乌萨斯阵容，"
   ]
  ],
  "reason": "列了10人，其中Ⅲ阶4人，而原图该阶段只有Ⅲ×3、Ⅳ×2、Ⅴ×4 共9格且没写名字",
  "evidence": [
   "skimg:6470404_2"
  ]
 },
 {
  "guide": "community.023",
  "section": "lineups",
  "op": "edit",
  "match": {
   "stage": "前期"
  },
  "replace": [
   [
    "note",
    "激活不屈、乌萨斯、迅捷、坚守、奇迹、聚合等羁绊稳血。",
    "原图激活盟约为不屈、乌萨斯、迅捷、坚守、奇迹、聚合，但只给出阶级（I×3、II×2）；这里的人选按推荐表推断，列出的干员凑不出2坚守、2聚合。"
   ]
  ],
  "reason": "原图只有5格阶级没有名字；列出的6人中坚守只有摆渡人、聚合只有波登可",
  "evidence": [
   "skimg:6470404_1",
   "op.char_4166_varkis",
   "op.char_258_podego"
  ]
 }
]
```
