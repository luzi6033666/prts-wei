# review-phase8-fixes.md — 第 8 轮独立复查报告（复查 P13 的 F1–F6 修复）

- 复查人：`general-purpose-1`（独立复查，**只读**；唯一可写文件为本报告）
- 日期：2026-11-13
- 对象：`docs/reports/P13-phase7-review-fixes.md` 宣称的 F1–F6 全部修复 + 回归基线
- 基线：`git 216113a`（Phase 6）→ `HEAD 7ed0255`（Phase 7）。另与 `55d43f9`（P6 前）比对 33 个 id/名称。
- 依据：`raw/community/corpus/corpus_index.json`（934 帖）、`raw/community/bili_videos.json`、`bili_comments.json`、`curated_bili.json`、`community.json`、`guides.json`、`overrides.json`、`strategies.json`、`operators.json`、`build_community.py`、`test_guides.py` 与 `out/` 产物。
- 原则：数据准确性 > 机制理解 > 策略分析 > 功能 > 视觉；未核实一律标「未知」；不把未完成标为完成；不轻信上一轮结论，逐条独立核对。
- 证据口径：引文逐字片段均给出 post id 与原文，`[HIT/MISS]` 为对 `corpus_index.json` 该 post `.text` 的子串实测。
- 只读合规：未执行 build / deploy / commit / push / rm。`npm run -s validate:data` 执行后 `reports/validation/report.{json,md}` 仅 `generatedAt` 时间戳变化，已用 `git checkout --` 恢复；`agy_guides.py --dry` 只写 `/tmp`。除本报告外未改动任何项目文件。

> 说明：本文按「逐条独立核对」写，不用 P13 的自查结论代替验证。所有「通过」项也附实测证据。

---

## 0. 结论摘要

| 严重度 | 数量 | 编号 |
|---|---|---|
| 严重 | 0 | — |
| 一般 | 2 | F1-a、F1-b |
| 建议 | 4 | F1-c、F1-d、F2-a、F6-a |

（F3 / F4 / F5 / F6 主体、以及 F1 的大部分子项均核对通过，详见各节。）

**最重要的发现（F1-a，一般）**：F1 只修了 `curated_bili.json` 第 9 项的 `timeline`/`pros`/`sources`，**没有修 `community.009` 的 24 条 grounded 结论**。这 24 条全部打着主线名 `渡桥空弦叠层阵容` 的 `archetype` 标签，其中约 7 条内容其实是被 F1 明确剥离的「渡桥策略分支」（一本囤卡流渡桥 / 专享情报 / 下限比复奏高）。它们原样渲染在 `out/regulation-s1/guides/community/009/claims/index.html` 的「逐条结论」里，且该区块没有任何主线/分支区分。P13 §F1「验证」宣称「『一波流复奏』只出现在分支段内」、读者不会混淆 —— 字面上那段字符串确实只在分支段，但**分支的实质内容并未被关进标注了「渡桥策略分支」的时间线段**，而是以主线名义散布在 24 条结论中。F1 的名称—内容错位只是从 curated 项转移到了 grounded 结论，未彻底消除。

---

## 1. F1（优先）009 改名 / 内容对齐 —— 部分修好，仍有 2 处一般缺陷

### 1.1 通过项（逐条独立核对）

| 检查 | 实测 | 结论 |
|---|---|---|
| 4 段时间线齐备、主线 3 + 分支 1 明确标注 | `curated_bili.json:513-528`：phase 依次为「主线 · 前期（速升三本）」「主线 · 中期（4-5本）」「主线 · 后期（6本）」「渡桥策略分支（专享情报，非本流派主线）」 | ✓ |
| 主线 · 前期数字 `+6 / +4` | `skimg:6470056_1` 原表：`使自身及身前一格干员已激活的盟约层数+6`（Ⅲ/进入休整期）、`…+4`（Ⅱ/休整期结束时）—— 均 HIT | ✓ 数字正确 |
| 主线 · 前期「约十回合可叠到 100 层远见」 | `skland:6470056`：`只要有两人，基本上十回合左右就有100层远见`（HIT）；`bili:BV12yWt6JEth` 简介同句（HIT） | ✓ 数字正确（注意：不是 999 层；999 层属别的流派 `skland:6473395` 等，未混入本项） |
| 主线 · 前期「面对面放置」「速升三本/挂机叠层」 | `skimg:6470056_1`：`因为两人特质的原因，实战需要两人面对面放置来叠层`（HIT）、`前期速升三本，找到渡桥,空弦之后就可以挂机叠层了`（HIT） | ✓ |
| 主线 · 中期「伺夜+任意重装 / 直升五本找霍尔海雅 / 核心只有空弦和渡桥」 | `skimg:6470056_1`：`中期可以找伺夜和任意重装来过渡，然后直升五本找到霍尔海雅加速叠层`（HIT）、`实战的核心其实只有空弦和渡桥…其他干员替换自己想玩的体系干员都可以`（HIT），该段只引 `skimg:6470056_1`，匹配 | ✓ |
| 主线 · 后期「没有逻各斯也可用塔露拉等大C代替输出」 | `skimg:6470056_1`：`后期没有逻各斯也可以用塔露拉等大c代替输出`（HIT） | ✓（后半句见 F1-b） |
| 分支段「九回合七个六阶」 | `bili:BV1PMWD6VEdC` 标题：`【卫戍协议：一本囤卡流渡桥】九回合，七个六阶干员！`（HIT） | ✓ 数字正确 |
| 分支段「一波流复奏 / 下限比复奏高 / 因复奏易被抢而研发」 | `bili:BV1xHWL62EkM` 简介：`只有下限比复奏高`、`本质一波流复奏`（HIT）；置顶 `最主要研发这个策略是复奏太容易被抢了`（HIT，见 `bili_comments.json`） | ✓ 内容有据（措辞为改写，见 F1-d） |
| 主线/分支来源归属 | `bili_videos.json` 核实：`BV12yWt6JEth`=泰拉生鲜研究所《渡桥空弦叠远见》（主线一图流）；`BV1xHWL62EkM`=止肾宝《渡桥策略精讲》、`BV1UmWR6wEXC`=止肾宝《渡桥策略2.0》、`BV1PMWD6VEdC`=星河依尘《一本囤卡流渡桥》（均为分支）。主线三段引 `skimg:6470056_0/_1`、`skland:6470056`；分支段引三条 B站。归属基本正确 | ✓ |
| `name` / `strategies` / `noStrategyInfer` | `community.009.name=渡桥空弦叠层阵容`；`strategies=[]`；生成物中无 `noStrategyInfer` 字段。`build_community.py:362-363` 对 `noStrategyInfer` 直接 `continue` 跳过按流派名推断策略（否则「渡桥」会命中 `strat.band_high` 发起人「渡桥」而补回「专享情报」）；`strategies.json` 实测 `strat.band_high.name=专享情报, initiator=渡桥`。生成物 `strategies=[]` 反证开关生效 | ✓ |
| 33 个 id 稳定、名称除 009 外不变 | 与 `55d43f9` 比对：`ids added=[] removed=[]`，唯一 name 变化 `community.009: 渡桥策略一波流→渡桥空弦叠层阵容`；与 `216113a`（Phase 6）比对 `name changes=[]`（Phase 7 未再改名/漂移）。当前 `community.001..033` 共 33 项、无重复 | ✓ |
| 24 条 grounded 仍挂载 | `community.009.grounded` = 24，`archetype` 标签全为 `渡桥空弦叠层阵容` | ✓（但内容见 F1-a） |
| 009/claims 页别名标注 | 可见文本含「又称 渡桥策略一波流（旧名·曾误指渡桥策略分支）…」 | ✓（F4） |

### 1.2 F1-a [一般] 24 条 grounded 把分支内容挂在主线名下，F1 未彻底修复

**证据**（`data/curated/regulation-s1/community.json` 的 `community.009.grounded`，24 条 `archetype` 全为 `渡桥空弦叠层阵容`）：

| # | statement（结论，主线标题下） | evidence 来源 | 实际属于 |
|---|---|---|---|
| 00 | 开局选渡桥策略的一本囤卡流上手简单且可搜信标，能兜前期并无视BP。 | `src-bili-BV1PMWD6VEdC` `开局选择渡桥策略，无视bp无倒转，不吸血，好上手，不费手。` | 分支·一本囤卡流渡桥 |
| 01 | 渡桥策略相较复奏下限略高，且便于在复奏策略被抢时作为备选打法。 | `src-bili-BV1xHWL62EkM` `其实只是下限更高一点点，而且最主要研发这个策略是复奏太容易被抢了` | 分支·一波流复奏 |
| 09 | 一本囤卡流渡桥策略不受禁用影响且易上手…在九回合碰出多个六阶干员。 | `src-bili-BV1PMWD6VEdC` | 分支 |
| 11 | 开局选择渡桥策略无视BP且无需倒转，操作简单，联机能兜底前期并搜寻信标。 | `src-bili-BV1PMWD6VEdC` | 分支 |
| 12 | 渡桥策略无视BP且不需要倒转，不吸血、好上手，联机前期能兜底并搜信标。 | `src-bili-BV1PMWD6VEdC` | 分支 |
| 23 | 渡桥策略无视BP且无需倒转，简单易上手，联机能兼顾前期兜底与搜寻信标。 | `src-bili-BV1PMWD6VEdC` | 分支 |

（另 08「渡桥仅用于配合空弦激活远见盟约…」出自 `skland:6479409` 冰雪糕红豆沙的通用高难攻略，是关于渡桥**干员**的评价，与主线相容，不计入。）

**用户可见**：`out/regulation-s1/guides/community/009/claims/index.html` 标题为「渡桥空弦叠层阵容 · 逐条结论」，时间线之后平铺 24 条 `逐条结论`（每条 = statement + 「」逐字引文 + 来源署名），**没有任何主线/分支标签**。剥离 HTML 后可见文本中，在主线标题下直接出现：

> 「开局选渡桥策略的一本囤卡流上手简单且可搜信标，能兜前期并无视BP。」— 星河依尘《一本囤卡流渡桥》
> 「渡桥策略相较复奏下限略高，且便于在复奏策略被抢时作为备选打法。」— 止肾宝《渡桥策略精讲》
> 「一本囤卡流渡桥策略…在九回合碰出多个六阶干员。」…（共 6 条同类）

即读者在「渡桥空弦叠层阵容」页会把「一本囤卡流渡桥 / 九回合七个六阶 / 下限比复奏高」读成该主线的逐条结论，恰是 F1 要剥离的「另一套打法」。`agreement` 也说这两类「不是同一套打法」，但 grounded 区块并未贯彻这个区分。

**与 P13 声明对照**：P13 §F1「验证」写「『一波流复奏』只出现在分支段内」——字面字符串确实只在分支段（HTML 计 2 处：可见正文 1 + RSC flight 数据 1；`index.txt` 计 1）；但分支的**实质内容**（下限/复奏、一本囤卡流、九回合七个六阶）并未被限制在标注了「渡桥策略分支」的时间线段内，而是以主线 `archetype` 名义进入 24 条结论。该「验证」以字符串代替实质，不成立。

**性质**：这是 P6 改名时把旧名 `渡桥策略一波流` 的 24 条 grounded 经 `archetype_aliases.json` 整体重指向新主线名所致（review-phase6 §1 已记录「24 条全部重指向」但按通过项处理）。P13 修 F1 时只动了 `curated_bili.json`，未动这 24 条的标签/归属，故 F1 的名称—内容错位只是从 curated 项转移到 grounded 结论，**F1 不应标为「已修」**。

**修复建议**：给这 24 条按来源分两类打标签（如 `archetypeGroup: main | branch` 或沿用 `variants` 思路把它们移到「渡桥策略分支」分组），claims 页按组分区渲染；或在 `archetype` 上把 6 条分支结论改挂 `渡桥策略（专享情报）分支` 并配独立页面/折叠区，确保读者不会把它们读成主线结论。改完重跑 `build_community.py` 与 claims 页截图复查。

### 1.3 F1-b [一般] 主线 · 后期「输出终端视 ban 位调整」无引用出处、且错挂引用

**证据**：`curated_bili.json:523` 第 3 段：

> `后期没有逻各斯也可用塔露拉等大C代替输出，输出终端视 ban 位调整。【skimg:6470056_0、skimg:6470056_1】`

- 前半句 `后期没有逻各斯也可以用塔露拉等大c代替输出` 在 `skimg:6470056_1` HIT。
- 后半句 `输出终端视 ban 位调整`：对 `skimg:6470056_0`、`skimg:6470056_1`、`skland:6470056` 三条被引 post 的 `.text` 实测 `输出终端` MISS、`视 ban 位调整` MISS、`终端视` MISS。`skimg:6470056_1` 里唯一含 `ban` 的句子是 `只要这俩人没被ban，其他干员替换自己想玩的体系干员都可以`（讲渡桥/空弦，不是「输出终端」）。全语料 `输出终端` 出现在 `skland:6479409` 等 8 帖，**但本段没有引用它们**。
- 另：`skimg:6470056_0` 全文只有阵容表与「推荐策略」表，实测 `后期` / `塔露拉` / `大c` / `ban` 全 MISS（仅 HIT `核心输出`、`逻各斯`）——即该段所挂的两个出处里，`skimg:6470056_0` 对第 3 段的任何一句都不提供文字支撑，前半句出自 `skimg:6470056_1`，后半句无出处。
- 该措辞实际来自 `community.009` 的 grounded 来源 `skland:6479409`（`罗哥…是最靠谱的大c，如果被ban了叠奥术的意义就不大了`、`六本主要是找终端输出的`），并在 `guide.009.cautions[2]` 里被合成成「若输出终端逻各斯被ban…必须换用塔露拉等大C」——但那是攻略正文，且 `cautions[2]` 明引了 `skland:6479409`；curated 第 3 段却只挂一图流两图。

**结论**：主线时间线里出现一句既非逐字、又未挂在真实出处上的推断性表述，与 P13 §F1「全部依据逐字核对 `skimg:6470056_0/_1`、`skland:6470056`」的声明冲突；属错引/未标注来源的补写。

**修复建议**：删去「输出终端视 ban 位调整」；或补引 `skland:6479409` 并改写为「若核心输出逻各斯被 ban，叠奥术意义下降，可用塔露拉等大C替代（`skland:6479409`、`skimg:6470056_1`）」，同时说明这来自另一篇通用攻略而非一图流。

### 1.4 F1-c [建议] `agreement` 对来源构成的描述与实际 `community.009.sources` 不符

**证据**：`curated_bili.json:537` 的 `agreement` 说：

> 「curated 项直接挂的**另两条** B站来源为止肾宝的…（BV1xHWL62EkM / BV1UmWR6wEXC）…一图流的图片结论与其余来源经语料抽取的 grounded 结论进入，**不在 curated 项的 sources 里**。」

实测 `data/curated/regulation-s1/community.json` 的 `community.009.sources` 共 **7** 条：

```
src-bili-BV12yWt6JEth (video)   src-bili-BV1xHWL62EkM (video)
src-bili-BV1UmWR6wEXC (video)   src-bili-BV1PMWD6VEdC (video)
src-skland-6470056 (grounded)   src-skimg-6470056_1 (grounded)
src-skland-6479409 (grounded)
```

且 claims 页可见文本明写「来源 7 条」并逐条列出（含 3 条 grounded、含 `skland:6479409` 冰雪糕红豆沙）。

- 「另两条」不成立：除主线 `BV12yWt6JEth` 外还有 **3** 条 B站来源；`BV1PMWD6VEdC`（星河依尘）在 agreement 里完全没提，却被 `sources` 收录且被分支段引用。
- 「不在 curated 项的 sources 里」若指 `curated_bili.json` 的 `sources` 数组（4 条 B站）则属实；但读者面对的是生成物 `community.009.sources`，其中 **3 条 grounded 引用确实在 sources 内**（`ref:grounded`），页面也照实列出 7 条。表述含混、易被读成「grounded 不进来源」。

**修复建议**：把 agreement 改为如实描述生成物：`本条 sources 共 7 条：4 条 B站视频（主线 BV12yWt6JEth；分支 BV1xHWL62EkM / BV1UmWR6wEXC / BV1PMWD6VEdC）+ 3 条经 grounded 结论带入的语料来源（skland:6470056、skimg:6470056_1、skland:6479409）`，并点明 `BV1PMWD6VEdC` 属分支。

### 1.5 F1-d [建议] 分支段若干措辞为改写而非逐字，P13「逐字核对」口径偏松

P13 §F1 称「全部依据逐字核对」，实测分支段有 3 处非逐字（均为**有据改写、不构成捏造**，建议仅修正口径/补注）：

| 分支段写法 | 被引来源实测 | 性质 |
|---|---|---|
| `止肾宝提出以渡桥发起的策略「专享情报」打「一波流复奏」` | `bili:BV1xHWL62EkM` 标题/简介/置顶均无 `专享情报`（全语料 `专享情报` 计数 0）；`专享情报` 是 B 级解包事实 `strategies.json:strat.band_high`（`initiator=渡桥`），不是帖内文字 | 把解包策略名当作止肾宝视频说法，属跨源推断，建议注明「策略正式名」 |
| `因复奏在组排中易被抢而研发` | 置顶原文 `最主要研发这个策略是复奏太容易被抢了`，**无「组排」**；`bili_comments.json` 全库「组排」只在别的 4 帖 | 「在组排中」为补写 |
| `称下限比复奏略高` | 原文 `只有下限比复奏高` / `其实只是下限更高一点点` | 合理改写（「略」对应「一点点」），但非逐字 |

同样，`pros[1]` `渡桥策略分支：下限略高于复奏（止肾宝观点，非本流派主线）` 与 `strategyOpinions` 里 `下限比复奏略高，本质一波流复奏（止肾宝）` 都是观点转述而非逐字引文，已带「观点」标注，可接受；但 `agreement`/P13 不宜用「逐字核对」概括。

**修复建议**：把「专享情报」标为「解包策略名」、删「在组排中」或补引；报告口径改为「逐字核对引文，转述部分为改写」。

---

## 2. F3 guide.011「开3不屈」—— 通过

- `guides.json` `guide.011.lineups[1].note`（中期）现为 `…和风丸（开不屈），瑕光必须带三技能…`，**已无「开3不屈」**；与 `216113a` 逐字 diff 确认改动仅为 `开3不屈 → 开不屈` 及注文重写。
- 逐字核对 `skland:6476593`：三本 `三本有风丸（开不屈）和瑕光（卡西米尔，突袭），用于凑盟约`（HIT）、二本 `（二不屈）`（HIT）、六本 `六本:三不屈，三卡西米尔，二突袭`（HIT）。改后「开不屈」与原文一致；「凑齐 3 不屈」确为六本成型目标、非中期声明。
- `〔盟约人数复核〕` 注现为：`中期按原文只「开不屈」（skland:6476593 三本写「风丸（开不屈）」、二本写「二不屈」）；凑齐不屈盟约是六本成型阶段的目标…不是中期声明。原文未点名中期凑齐所需的其余干员，此处保持未知、不猜测填充，也不补干员。` —— **不再自称存在自动 flag、不再写「不删除自动 flag」**，判定与说明准确。
- `checks.json`：`bond_count_short_flagged = 4`（由 5 降 4 ✓）；`checks.json['guides']` 中残余 4 条 `bond-count` flag 恰为 `guide.002 / 008 / 028 / 033`，与复核预期一致，且 `guide.011.checkIssues = []`（011 的 flag 已消失）。`overrides_applied 237 / stale 0 / invalidGameRefs []`。

结论：F3 修复属实、拔根干净。

---

## 3. F2 〔人数复核〕「」去引号 + 护栏 —— 去引号通过，护栏有盲区（建议）

### 3.1 通过项

- 与 `216113a` 逐字 diff，6 处改写引句（review-phase6 §2 表）已全部去掉「」或改为逐字短引：
  - `001 中期`：`「没有核心则用车尔尼、卡涅利安过渡」「有对子才升四本」` → `找不到核心时改用车尔尼、卡涅利安过渡，凑到对子才升四本`（明文改写，无「」）。
  - `005 成型`：删 `「远见999层就不给钱了，所以后面就是找乌有」` 的引号，保留逐字短引 `「其他人基本不用看都是过牌」`（`skland:6473395` HIT），改写为 `且远见满 999 层后不再产钱、后续只找乌有；据此判断…`。
  - `029 成型`：删 `「打boss优先凑 3+3+3」「有转再凑 6 莱塔尼亚」`，改写为 `原文打 boss 阶段以凑齐精准 / 奥术 / 莱塔尼亚为目标，有转职再凑 6 莱塔尼亚…`。
  - `032 中期`：`「①三本核心 / ②四本核心 / ③五本绝对支柱」` → `原文按①三本核心、②四本核心、③五本绝对支柱分本数列名…`。
  - `032 成型`：改为 `原文用「最终可选」「有余裕的可以玩」「可保留至最后」等措辞…`，三处短引均逐字（实测 HIT）。
- 全库扫描（33 篇 × 全部 lineups）：任何 `〔人数复核〕/〔盟约人数复核〕` 段落里（去掉机制注尾巴后）的 `「…」` 共 **32** 个片段，逐一比对各自 lineup 的 `cites[].postId` 对应 `.text`，**全部 verbatim（0 个 FAKE）**。清单见复核脚本输出；含 `guide.011` 注内新出现的 `「开不屈」「风丸（开不屈）」「二不屈」`，三者均在 `skland:6476593` HIT。
- 3 处语病修正读来通顺：`001 中期`（「按三本、四本分级给出…（找不到核心时…凑到对子才升四本）」）、`029 成型`（「原文打 boss 阶段以凑齐精准 / 奥术 / 莱塔尼亚为目标」）、`032 中期`（「按①三本核心、②四本核心、③五本绝对支柱分本数列名」）均无重复「按」/缺连词。`005 成型`、`032 成型` 两处亦通顺。

### 3.2 F2-a [建议] `test_triage_notes_have_no_fake_verbatim_quotes` 能抓假引文，但覆盖有盲区

**实现**（`scripts/build/test_guides.py:57-70`）：仅遍历 `g['lineups']` 的 `l['note']`，用 `re.split(r'〔(?:人数复核|盟约人数复核)[^〕]*〕', n)[1:]` 取标记**之后**的段，`posts = [c['postId'] for c in l['cites']]`，断言每个 `「frag」` 是任一 cited post 全文的子串。

**实测证明**（`/tmp/f2_test_proof.py`，直接注入假引文后调用该测试方法）：

| 注入 | 结果 |
|---|---|
| A 基线（未改） | PASSED |
| B 假 `「纯属捏造的假引文XYZ」` 放在 `〔人数复核〕` **之后**的段内 | **CAUGHT**（`AssertionError … not verbatim in cites`） |
| C 同一假引文放在 `〔人数复核〕` **之前**的正文里 | **PASSED（漏检）** |
| D 假引文放进 `timeline[].note` 的 `〔人数复核〕` 段 | **PASSED（漏检）** |

结论：**该测试确实能抓住 F2 所描述的那类假引文（标记后、lineups 注内）**，B 证明有效；但 (1) 只查 `lineups`、不查 `timeline/key_operators/...`；(2) 只查标记 `[1:]` 之后、标记之前的正文 `「」` 完全不校验；(3) 校验基准是「post 全文」而非 `cites[].quote`，单字片段（如 `guide.001 成型` 注里的 `「或」`）会平凡通过。作为「不误伤 237 条既有 override」的窄护栏是合理的，但不宜写成「〔人数复核〕段落里的任何「…」都必须逐字出现」这种全覆盖口径（P13 §F2 的措辞偏满）。

**修复建议**：测试 docstring 明确其覆盖边界；若要全覆盖，扩展到所有含注字段并把基准收紧到 `cites[].quote`（会提高误伤风险，需评审）。另 `guide.001 成型` 注 `原文用「最好有」「或」「都没有就拿瑶」` 中 `「或」` 作为独立「」引文略生硬，可顺手改为 `…用「最好有」…「都没有就拿瑶」列出三选一…`。

---

## 4. F4 / F5 / F6 —— 主体通过

### F4 旧名别名标注（通过）
- `curated_bili.json:502` / `community.009.aliases[0]` / `out/search-index/regulation-s1.json:529` 的 `al[0]` 均为 `渡桥策略一波流（旧名·曾误指渡桥策略分支）`；
- `out/regulation-s1/guides/community/009/claims/index.html` 可见文本「又称 渡桥策略一波流（旧名·曾误指渡桥策略分支）、渡桥分队…」；
- `agreement` 末句 `旧名「渡桥策略一波流」曾把两者混称，现仅作搜索兼容保留，并非等价名`。
- claims 页与 search-index 两处均正确渲染标注 ✓。

### F5 data-status 模组措辞（通过）
- `src/app/data-status/page.tsx:16` 现为 `…143 名干员全部收录默认技能（普通/精锐态，gameSkill.base / elite），默认模组字段齐备（gameSkill.module）；其中 5 名干员（云迹、风絮、冻河、克莱门莎、塔露拉）在解包数据中本就没有模组，字段为空值，属正确记录。`
- `operators.json` 实测：143 条全部有 `gameSkill`，`base/elite` 非空 143/143；`gameSkill.module` 为空的恰 **5** 名，姓名逐字一致：云迹、风絮、冻河、克莱门莎、塔露拉。措辞准确 ✓。

### F6 BV1UmWR6wEXC 显式 drop + guide.009 视频（通过，附 1 条建议）
- `overrides.json` `videoOverrides` 新增：
  `{"guide":"community.009","drop":["BV1UmWR6wEXC"],"reason":"F6 复查：该视频是止肾宝「渡桥策略2.0」（渡桥策略分支），与已保留的 BV1xHWL62EkM（同作者、同分支）重复；本流派主线为泰拉生鲜研究所一图流，其视频 BV12yWt6JEth 已补入 curated sources 并作为示例。显式记录剔除，避免按关键词匹配静默变化。","evidence":["bili:BV1UmWR6wEXC","bili:BV12yWt6JEth"]}` —— reason 具体、evidence 两个 post id 均存在于 `corpus_index.json`；`checks.json: video_overrides_applied = 13`（P13 称 12→13 ✓）。
- `guide.009.videos` 恰 3 条：`BV1xHWL62EkM`（cited，止肾宝《渡桥策略精讲》）、`BV1PMWD6VEdC`（cited+variant，星河依尘《一本囤卡流渡桥》）、`BV12yWt6JEth`（泰拉生鲜研究所《渡桥空弦叠远见》，主线一图流）。三条标题/作者均在 `bili_videos.json` 核实（见 §1.1 表），且分别被 `guide.009.cautions[1]`、`variants[0]`、主线引用，均相关。

- **F6-a [建议]**：主线流派 `guide.009` 的 3 条「示例视频」里仍有 2 条（`BV1xHWL62EkM`、`BV1PMWD6VEdC`）属于 F1 明确剥离的「渡桥策略分支」，仅 1 条是主线。它们因被 `variants`/`cautions` 正文引用（且 video 上带 `variant` 标注）而保留，逻辑上自洽；但「示例视频」区块本身不带分支标注，结合 F1-a，读者仍可能把分支视频当作主线示例。建议在视频列表或页面给这两条加「分支 / 变种」角标，与 F1-a 的分组一并处理。

---

## 5. 回归基线（精确结果）

| 命令 / 检查 | 结果 | 与 review-phase6 §8 基线对比 |
|---|---|---|
| `npm test` | **exit 0**；vitest **57/57**（2 文件，6.92s）；python **26/26 `OK`**（0.028s） | vitest 57/57 持平；python 25/25 → **26/26**（F2 护栏 +1，符合 P13 声明） |
| `npx tsc --noEmit -p .` | `TSC_EXIT=0`，输出 0 行，0 错误 | 持平 |
| `npm run -s validate:data` | **exit 0**；`errors 0, warnings 3, info 147`；3 条 warn 为往期遗留（`regulation-s1 · not-cross-verified: 1`、`alliance-2 · trait-unparsed: 1`、`alliance-1 · trait-unparsed: 1`）。执行后 `reports/validation/report.{json,md}` 仅 `generatedAt` 变化（`git diff` 逐行确认），已 `git checkout --` 恢复，`git status` 仅剩两份未跟踪报告 | 持平 |
| `python3 scripts/research/agy_guides.py --dry` | **exit 0**；`guides 33, items 934, kept 934`；`overrides_applied 237 / overrides_stale 0 / game_refs_invalid 0`；`conversion_isomorph_noted 32, headcount_flagged 16, **bond_count_short_flagged 4**, videos_variant_labelled 14, **video_overrides_applied 13**`；`completeness {full:30, partial:3}`；无 `STALE` / `INVALID` 输出；仅写 `/tmp`，工作树无变化 | `bond_count_short_flagged` 5→**4**（F3 ✓）；`video_overrides_applied` 12→**13**（F6 ✓）；其余持平 |
| `out/` 页面体积 | 共 **1211** 个 `.html`；**无页面 > 250KB**（阈值 256000 B）；最大 `out/regulation-s1/guides/community/opinions/index.html` = 240447 B = **234.8 KB**，次大 227.3 KB | 持平（phase6 同为 234.8 KB / 1211 页） |
| `out/` 404 | **无内容路由渲染 404**。渲染 404 正文的仅 `out/404.html` 与 `out/404/index.html`，二者 **字节完全相同**（各 14742 B，`cmp` IDENTICAL），都是 `src/app/not-found.tsx` 的全局兜底页（两个路径副本）。`alliance-1/alliance-2` 的 opinions 页显示「该版本没有社区资料（仅规程赛季收录了社区语料）」，不含 404 正文 | 结论「无路由级 404」成立；但 phase6 §7「out/ 中 404 文件仅 out/404.html」按文件数**少算了 1 个**（漏 `out/404/index.html` 这个同内容副本），措辞宜改为「仅全局 404 兜底页（及其目录副本）」 |

说明：未运行 `npm run build`（指令禁止），P13 §验证 的「1211 页 / 无 > 245KB / 无路由级 404 / 70 次 e2e 全 200」中，前三项由当前 `out/` 产物独立核对属实；e2e 未复跑。P13 宣称的四项命令结果与本次实测一致（vitest 57/57、python 26/26、tsc 0、validate errors 0 warnings 3）。

---

## 6. 缺陷清单（按严重度）

| 编号 | 严重度 | 一句话 | 证据 | 修复建议 |
|---|---|---|---|---|
| F1-a | **一般** | F1 未彻底修复：24 条 grounded 全挂主线名 `渡桥空弦叠层阵容`，其中 ~6 条是 F1 要剥离的「渡桥策略分支」内容，平铺在 009/claims 的「逐条结论」里且无任何分支标签；P13「只出现在分支段内」以字符串代替实质 | `community.json` `community.009.grounded[00,01,09,11,12,23]`（含 `src-bili-BV1PMWD6VEdC` / `src-bili-BV1xHWL62EkM` 引文）；`out/regulation-s1/guides/community/009/claims/index.html` 剥离 HTML 后的可见「逐条结论」文本 | 给 24 条按 main/branch 分组打标并在 claims 页分区渲染，或把 6 条分支结论改挂 `渡桥策略（专享情报）分支` 独立区；F1 不应标「已修」 |
| F1-b | **一般** | 主线 · 后期「输出终端视 ban 位调整」在所引 `skimg:6470056_0/_1` 中无逐字出处（全 MISS），`skimg:6470056_0` 对该段零支撑；真实出处 `skland:6479409` 未被引；与 P13「全部依据逐字核对」冲突 | `curated_bili.json:523`；`skimg:6470056_0/_1` 子串实测；全语料 `输出终端` 分布；`guide.009.cautions[2]` | 删去该分句，或补引 `skland:6479409` 并说明来自另一篇通用攻略 |
| F1-c | 建议 | `agreement`「另两条 B站来源」「grounded 不在 curated 项的 sources 里」与实际 `community.009.sources`（7 条 = 4 video + 3 grounded）不符；`BV1PMWD6VEdC` 在 agreement 中完全未提 | `curated_bili.json:537`；`community.json` `community.009.sources` 7 条；claims 页「来源 7 条」 | 如实写 7 条构成，点明 3 条 grounded 与 `BV1PMWD6VEdC` 归属 |
| F1-d | 建议 | 分支段「专享情报」「在组排中」「下限比复奏略高」为跨源推断/补写/改写，非逐字；P13「逐字核对」口径偏松 | `strategies.json:strat.band_high`（`专享情报`/`initiator=渡桥`）；`bili:BV1xHWL62EkM` + `bili_comments.json` 置顶（无「专享情报」「组排」） | 标注解包策略名、删「在组排中」；口径改「引文逐字、转述为改写」 |
| F2-a | 建议 | 新增护栏能抓标记后 lineups 注内假引文，但标记前正文、其它 section 的 `「」` 完全不校验；基准是 post 全文而非 `cites[].quote`，单字片段平凡通过 | `scripts/build/test_guides.py:57-70`；`/tmp/f2_test_proof.py` 实测 A 基线 PASSED / B 假引文 CAUGHT / C 标记前 PASSED / D timeline 注 PASSED | 明确测试覆盖边界；如需全覆盖扩展字段并把基准收紧到 `cites[].quote`（需评估误伤） |
| F6-a | 建议 | 主线 guide.009 的 3 条示例视频有 2 条属被剥离的分支（虽有 `variant` 标注、正文有引用），与 F1-a 叠加易误读 | `guides.json` `guide.009.videos`（`BV1xHWL62EkM` / `BV1PMWD6VEdC` / `BV12yWt6JEth`）；`bili_videos.json` 标题作者 | 与 F1-a 的分组一并给分支视频加角标 |

**核查通过、未列为缺陷**：F1 的 4 段时间线结构与主线 3/分支 1 标注、`+6/+4` 与 `100 层远见` / `十回合` / `九回合七个六阶` 数字、主线三段引文逐字、`bili_videos.json` 主线/分支来源归属、33 个 id 不漂移且名称除 009 外不变、24 条 grounded 仍挂载、`strategies=[]` 且 `noStrategyInfer` 确实阻止重推断 `专享情报`、F3 全部、F2 去引号与 32 个 `「」` 逐字、F4 双处渲染、F5 五名干员与措辞、F6 drop 的 reason/evidence 与 3 条视频相关性、四项回归全绿。

---

## 7. 下一阶段工作清单（复查 → 下一阶段处理）

按「每阶段结束自查 → 缺陷进入下一阶段 → 循环到完成」，本轮发现按下列顺序进入下一阶段，**本阶段不得虚报为已完成**：

1. **先收口 F1（一般，F1-a + F1-b）**：F1-a 是根——把 `community.009` 的 24 条 grounded 按 main/branch 分组，claims 页分区渲染（或把 6 条分支结论改挂分支区），并把 guide.009 的分支示例视频加角标（F6-a）；F1-b 删除或补引「输出终端视 ban 位调整」。改完重跑 `build_community.py`/`agy_guides.py --dry` 并复查 009/claims 页截图，确认读者不会在主线标题下看到「一本囤卡流 / 九回合七个六阶 / 下限比复奏高」类结论。**在此之前 F1 不能标为「已修」**。
2. **F1-c / F1-d（建议）**：如实改写 `agreement` 的 7 条来源构成；把分支段「专享情报」标为解包策略名、删「在组排中」；P13/阶段报告的「逐字核对」口径改为「引文逐字、转述为改写」。
3. **F2-a（建议）**：给 `test_triage_notes_have_no_fake_verbatim_quotes` 写清覆盖边界（lineups 注、标记之后、post 全文基准）；若要真正全覆盖，扩展到所有含注字段并改用 `cites[].quote` 基准，先用 `/tmp` 注入实验量化误伤再决定；顺手修 `guide.001 成型` 注里 `「或」` 这类单字「」引文。
4. **回归基线复核**：下一阶段每次改动后重跑本报告 §5 的 4 项命令 + `out/` 体积/404 检查，与本轮数值对比；任何 `overrides_stale > 0`、页面 > 250KB、新增内容路由级 404、或 `bond_count_short_flagged` 回弹到 5 都算回归。
5. **口径小修**：把 review-phase6 §7 / P13 §验证 的「404 页 0 / 仅 out/404.html」改为「无内容路由级 404；仅全局兜底页 `out/404.html` 及其同内容目录副本 `out/404/index.html`」。
6. **继续 P13 §复查发现 未完成项**：20 条未确认昵称/黑话保持「待确认」；`001/011/023/027` 之外的 24 篇更正后全文继续抽检；长期未知（站位技能态/敌人时序、金币曲线、单机战场用途、结算顺序）保持「未知」，已在 data-status 页公示。
