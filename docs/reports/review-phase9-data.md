# 第 9 轮 Stage A 独立复查报告：数据正确性

- 复查日期：2026-11-14
- 基线：`b16e9f3`（Phase 9），对照 `7ed0255`（Phase 7）
- 复查范围：2 处严重修复、F1-a/b/c/d/F2-a/F6-a、逐字完整性、overrides 健全性、checker 变更（alias_dupes / cap_full）
- 依据文档：`docs/reports/P14-phase9-split-and-readability.md`、`docs/reports/phase9-triage.md`
- 只读声明：本复查未修改任何数据/源文件，未执行 build/deploy/git commit；仅运行只读脚本与 `agy_guides.py verify --dry`（其 `--dry` 只写 `/tmp/agy_guides_checks_dry.json`，不写项目文件）。
- 方法：逐项独立取数（游戏解包表 `data/seasons/regulation-s1/*`、语料 `raw/community/corpus/corpus_index.json`、`*.out` 原始抽取、`overrides.json`、`p9-*.json`、生成物 `data/curated/regulation-s1/{guides,community}.json`、`checks.json`），不采信阶段报告的自述结论；每条结论附文件路径 + 字段路径 + 逐字证据。

## 结论摘要

| 级别 | 数量 | 说明 |
|---|---|---|
| 严重 | 0 | 2 处严重修复经独立取数全部 PASS，无残留误植 |
| 一般 | 1 | `cap_full` 护栏与对应测试只认精确字符串，guide.021 实有 2 条长机制注，P14「每篇至多 1 条长注」不变量未真正成立（数据内容本身正确，属可读性/护栏有效性缺陷） |
| 建议 | 3 | ① F1-a 配置第 3 个分支来源 id 无 grounded 命中；② 合并期 2 处文字改写引入非严格逐字的「」短引；③ triage 文档「18 内嵌 edit」与实测 20 的计数口径差异 |

**最重要的发现**：`cap_full`（`scripts/research/agy_guides.py:918-932`）与 `test_mechanism_note_once_per_guide`（`scripts/build/test_guides.py:78-84`）都只匹配精确的 `ISO_NOTE` 字符串，漏掉被改写的长机制注；Phase 9 通过 2 条 override 给 `guide.021` 加了 2 条长注，护栏/测试均判 PASS，但「每篇至多 1 条长注」实际被破坏。详见「发现 1」。

**总体判断**：Stage A 数据准确性主张（2 严重、F1 系列、1813/1813 逐字、314/0/0 override、33 id 稳定、游戏数据口径）**基本属实且经独立复核成立**；未发现编造干员/装备名、错误盟约归属、错误的「未知」标记或破坏逐字引文的 override。唯一需要修的是 checker 的长注去重覆盖范围与报告中的不变量表述。

---

## 1. 两处严重修复

### 1.1 严重-1：guide.008「9伊比利亚」→「规程9 难度」+ 标未知 — PASS

**数据证据**
- `data/seasons/regulation-s1/bonds.json` → `bond.iberiaShip` `activation.phaseCounts = [3, 6]`，`effect.milestones = [{type:"people", value:6, ...}]`。即伊比利亚盟约里程碑只有 3/6，**不存在 9 档**；原稿「开启9伊比利亚盟约」确系误读。
- `raw/community/corpus/corpus_index.json` → `skland:6469767` 正文逐字含「个人模拟规程9以下的攻略规程9以上建议这版 等主播打完规程15应该还能再优化一版」——「规程9/规程15」是**难度档位**，非盟约人数。
- `bili:BV19eWu65EFY` 标题：「【明日方舟】卫戍协议规程9伊比利亚超绝大输出手深靛，一人输出59％！博士怒火中烧…」；「规程9」+「伊比利亚」并列，前者难度、后者阵容。

**改动证据**
- 原始 `raw/community/guides/community.008.out:335-337`：`"name": "9伊比利亚深靛大C流"`，`"difference": "转型开启9伊比利亚盟约，由装备双模机械臂与天马之枪的深靛作为关底核心大输出手，单人伤害占比可达59%。"`（误读态）。
- `raw/community/guides/overrides.json` 内嵌 `edit`（`match={"name":"9伊比利亚"}`）→ `set`：`"name": "规程9难度·伊比利亚深靛大C流"`，`difference` 明写「在「规程9」难度对局（难度档位，非盟约人数）中…原帖未说明该对局凑了几名伊比利亚、也未点名「9 伊比利亚盟约」，此处不猜测填充。」；`reason` 完整、`evidence=["bili:BV19eWu65EFY","skland:6469767","skland:6479113"]`（全部为合法语料 id）。操作为 `edit/set`，**未删除内容**，`cites` 两条逐字引文保留。
- 生成物 `data/curated/regulation-s1/guides.json` → `items[7].variants[1]`：`name`/`difference`/`corrected:true` 与上一致。

**残留检查**：全库扫描 `9伊比利亚|开启9伊比利亚` 在 `guides.json` 仅 5 处，且全部合法：`items[7]/variants[1]/cites[0]/quote`（视频标题逐字引文「卫戍协议规程9伊比利亚超绝大输出手深靛，一人输出59％！」）、`videos[2]/title`、`credits[0]/title`（同一视频标题）、`corrections[2]/reason`（订正说明，引述原误稿）、`corrections[2]/match/name`（override 匹配键）。**渲染正文（name/summary/core_idea/lineups/timeline/variants.difference）中不存在「9伊比利亚盟约」或「开启9伊比利亚」的实际主张**。

### 1.2 严重-2：guide.027 华法琳/霍尔海雅 trait + cites 互换 — PASS

**游戏数据基准**（`operators.json`）
- `op.char_171_bldsk` 华法琳：`trait.base = "<战斗开始时>使身前一格干员获得特质“<开启技能时>使自身已激活的盟约层数+1（每回合至多叠加7层）”"`；`trait.elite = "…+2（每回合至多叠加14层）"`（**身前一格 / 每回合 / +1·+2、7·14**）。
- `op.char_4027_heyak` 霍尔海雅：`trait.base = "<战斗中>每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加12层）"`；`trait.elite = "…+8（每场战斗至多叠加24层）"`（**开技能自身 / 每场 / +4·+8、12·24**）。

**原始 bug 证据**（`raw/community/guides/community.027.out`，华法琳/霍尔海雅相邻块）：
- 华法琳 `.out` `cites[0].quote = "<战斗中>每次开启技能时使自身已激活的盟约层数+8（每场战斗至多叠加24层）"` —— 这是**霍尔海雅**精锐特质，误挂华法琳；`role` 也写成「+8（每场至多24层）」。
- 霍尔海雅 `.out` `cites[0].quote = "<战斗开始时>使身前一格干员获得特质“<开启技能时>…+2（每回合至多叠加14层）”"` —— 这是**华法琳**精锐特质，误挂霍尔海雅；`role` 也写成「战斗开始时使身前一格干员获得…+2」。
- 即 role / cites 全部互换。

**修复后（生成物 `guides.json` → `items[26].key_operators`）**
- 华法琳（`op.entityId=op.char_171_bldsk`）：`role` = 「战斗开始时使身前一格干员获得…+1（每回合至多7层），精锐后为+2（每回合至多14层）」；`cites` = `skland:6479409`「ff0一般朝向海雅和空弦」+ `skimg:6480258_1`「<战斗开始时>使身前一格干员获得特质…+2（每回合至多叠加14层）」；`gameRefs[0]` = `{entityId:"op.char_171_bldsk", field:"trait.base", quote:"…+1（每回合至多叠加7层）"}`。**全部为华法琳自身特质**。
- 霍尔海雅（`op.entityId=op.char_4027_heyak`）：`role` = 「战斗中每次开启技能时使自身…+4（每场战斗至多12层），精锐后+8（每场至多24层）」；`cites[0]` = `skimg:6480258_1`「<战斗中>每次开启技能时使自身…+8（每场战斗至多叠加24层）」；`gameRefs` 两条 `{entityId:"op.char_4027_heyak", field:"trait.base"/"trait.elite"}` 分别对应 +4/12 与 +8/24。**全部为霍尔海雅自身特质，entityId 正确**。
- 两条 `override`（`overrides.json` 内嵌，`reason` 分别写「特质互换修正只改了 role，cites[0] 仍是霍尔海雅精锐特质…」「cites[0] 是华法琳精锐特质…」）带 `evidence`，各对调 cites 并补 gameRefs。

**逐字证据**：`skimg:6480258_1` 表格转录逐字同时含两段特质文本（「<战斗开始时>使身前一格干员获得特质“<开启技能时>…+2（每回合至多叠加14层）”」与「<战斗中>每次开启技能时使自身…+8（每场战斗至多叠加24层）」），两条 cite 均为其连续子串。

**无残留误植（全库扫描）**：对全部 33 篇的 `key_operators[].cites`/`gameRefs` 按「身前一格」/「每次开启技能时使自身」两类特质串匹配，结果：guide.013 / guide.025 霍尔海雅 gameRef → 开技能自身型、`op.char_4027_heyak`；guide.027 云迹 → 开技能自身型 +6/12（云迹自身特质）；guide.027 华法琳 → 身前一格型 +2/14 + gameRef `op.char_171_bldsk`；guide.027 霍尔海雅 → 开技能自身型 +8/24 + gameRef `op.char_4027_heyak`；guide.029 霍尔海雅 → +4/12、华法琳 → +1/7。**无任何 operator 挂到他人特质**。

---

## 2. F1-a：community.009 grounded 分支标注 — PASS

**数据与构建逻辑**
- `raw/community/grounded_branches.json`：键为流派 `name`（`渡桥空弦叠层阵容`），`branchSourceIds = ["src-bili-BV1PMWD6VEdC","src-bili-BV1xHWL62EkM","src-bili-BV1UmWR6wEXC"]`。
- `scripts/build/build_community.py:208-219` `post_src('bili:BV…')` → `src-bili-BV…`，与配置 id 一致；`:357-369` 按 `a['name']` 取配置，对每条 grounded 取 `srcs={e['sourceId'] for e in c['evidence']}`，`c['branch'] = branchLabel if (srcs & branch_srcs) else None`。**判据用来源 id 而非下标**，标注-only，不改归属/不删结论/不挪编号。
- 3 个来源 id 的视频身份（`corpus_index.json` + `bili_videos.json`）：`BV12yWt6JEth`「新卫戍最无脑强力的阵容！渡桥空弦叠远见」= **主线**；`BV1xHWL62EkM`「…（渡桥策略精讲）」、`BV1UmWR6wEXC`「…（渡桥策略2.0）」、`BV1PMWD6VEdC`「一本囤卡流渡桥」= **分支**。主线/分支视频划分正确。

**生成物核验**（`data/curated/regulation-s1/community.json`）
- 33 个 `community.001`–`community.033` id 齐全；`community.009` `name = 渡桥空弦叠层阵容`；与 `7ed0255` 对比：33 items、名称逐字未变（`git diff` 中 community.json 仅新增 `branch` 字段/notes/agreement/timeline 文案，无 `name`/`id` 变更）。
- `grounded` 共 **24 条**（P7 亦为 24，`git diff` 无 grounded 删除），**6 条带 `branch`**：下标 0、1、9、11、12、23。
- 6 条分支结论的来源 id：`BV1PMWD6VEdC`×5、`BV1xHWL62EkM`×1，陈述均为「渡桥策略 / 一本囤卡流渡桥 / 无视BP / 搜信标 / 一波流复奏」等另一套打法；18 条主线结论来源为 `BV12yWt6JEth`（主线一图流）/ `skland:6470056` / `skimg:6470056_1` / `skland:6479409`，陈述均为「渡桥+空弦面对面叠远见」。
- **无错标**：全库扫描「含分支来源 id 的 grounded 结论但未被标 branch」= 0；「被标 branch 但来源非分支」= 0；6 条分支结论全部集中在 community.009。
- `agreement`（7 来源口径）与 `sources`（7 条：4 curated 视频 + 3 grounded 回填）一致。

> 详见「建议 1」：`BV1UmWR6wEXC` 虽在配置与 sources 中，但 24 条 grounded 结论里 0 条以它为 evidence。

---

## 3. F1-b / F1-c / F1-d / F2-a / F6-a — PASS

- **F1-b**：`raw/community/curated_bili.json` 第 9 项（= `community.009`）`timeline[2] "主线 · 后期（6本）"` = 「后期没有逻各斯也可用塔露拉等大C代替输出。【skimg:6470056_1】」。`git diff 7ed0255..b16e9f3` 显示旧文「后期没有逻各斯也可用塔露拉等大C代替输出，输出终端视 ban 位调整。【skimg:6470056_0、skimg:6470056_1】」→ 删去无逐字出处的「，输出终端视 ban 位调整」。全库 grep `输出终端视|ban 位调整|在组排中` 在 `data/curated/*`、`curated_bili.json`、`overrides.json` 均 0 命中（已消失）。
- **F1-c**：`curated_bili.json`/`community.json` `agreement` 如实写「curated 项直接挂 4 条 B站视频来源…另有 3 条来源…由语料抽取的 grounded 结论回填进本条 sources，合计 7 条；其中 6 条 grounded 结论属分支」，与生成物 `sources`（7 条）、`grounded`（24 条 / 6 分支）逐一对得上。旧名「渡桥策略一波流」仅作搜索兼容保留并明示「并非等价名」。
- **F1-d**：分支 timeline 段改用视频逐字短语并声明「以上为对视频简介/置顶评论的整理改写，非逐字引文」。三段「」引文「本质一波流复奏」「只有下限比复奏高」「复奏太容易被抢了」经 `bili:BV1xHWL62EkM` 正文逐字核对全部命中；「专享情报」标注为解包策略名（`strategies.json` `strat.band_high` = `专享情报`，`initiator=渡桥`，确为解包数据），并注明「非视频原话」；删去「在组排中」。
- **F2-a**：`scripts/build/test_guides.py:57-76` docstring 明确覆盖边界（仅检查 `lineups[].note` 中 〔…人数复核〕 标记之后文本；其它 section 不查；baseline 为 cited posts 全文非 `cites.quote`；单字片段平凡通过；`cite[]` 逐字由 `agy_guides.py verify` 保证）。未收紧、未误伤。
- **F6-a**：`overrides.json` `videoOverrides` 共 14 条，其中 1 条 `setBranch`（`guide=community.009`），键为 `BV1xHWL62EkM` / `BV1PMWD6VEdC`，`reason` 明写「用 setBranch 标为分支（不用 setVariant，避免把止肾宝视频错标成「一本囤卡流」变种）」，`evidence=["bili:BV1xHWL62EkM","bili:BV1PMWD6VEdC"]` 合法。生成物 `guides.json` → `items[8].videos`：2 条带 `branch` 角标，主线视频 `BV12yWt6JEth` 无角标。`agy_guides.py:819-823` 新增 `setBranch` 应用逻辑，`video_overrides_applied=20` 可复现。

---

## 4. 逐字完整性（P14 称 1813/1813）— PASS，独立复核成立

独立脚本对 `data/curated/regulation-s1/guides.json` 全量收集 `cites[]`（共 **1813** 条）与 `gameRefs[]`（共 **48** 条），做两套归一化并**按 cite 自己的 postId 对应帖文**比对（非全库拼接）：

- **官方 `norm()`**（`agy_guides.py:33`，去空白/标点）：`1813/1813` 命中，0 缺 postId、0 短引、0 失败。
- **更严格的归一**（先 `html.unescape`，再额外去除 `<` `>` `&` `％` `+` `＋` 等）：`1813/1813` 命中，0 失败。
- **postId 归属**：0 条「不在自己 post、却能在全库别处找到」的疑似挂错来源；即全部引文确实出自所标帖子。
- **gameRefs**：48/48 命中（`trait.base` 34 / `trait.elite` 8 / `effect` 6；`op.` 42 / `strat.` 6），与 `ok_game_refs` 的 `game_refs_invalid=0` 一致。`raw/community/guides/checks.json` 的 `stale=[]`、`invalidGameRefs=[]`、`overrides_applied=314`、`overrides_stale=0` 与生成物 `_meta.checks` 一致。

> 注：`ok_cites`（`agy_guides.py:436-442`）本身会**丢弃**不逐字的 cite，override 新增/替换的 `set.cites`/`addCites` 又在 `load_overrides:238-244` 处 fail-hard，故「全部命中」部分由管线构造保证；但本次以 HTML 反转义 + 严格归一 + 逐 post 归属 + 全库归属扫描复核，未发现靠丢引文凑数或挂错来源的情况。

---

## 5. Override 健全性 — PASS（含 verify --dry 复现）

- `overrides.json`：`edits=314`、`videoOverrides=14`；全部 edit 含非空 `reason` + `evidence`（缺失 0）；独立校验 evidence id（语料 id / `op.`/`strat.`/`diy.` / alias id）**0 非法**；14 条 videoOverride 的 `reason`/`evidence`/bvid 全部合法。
- `verify --dry` 独立复现：`{guides:33, items:934, kept:934}`、`overrides_applied=314, overrides_stale=0, game_refs_invalid=0`（`completeness {full:30, partial:3}`），与 P14、checks.json 完全一致。
- **5 条 `delete` op** 均为有据订正、非静默丢内容：`community.011/placement`「一图流主线阵型」（表格列名误当站位）、`community.007/key_operators`「逻各斯」（题外话/夸大）、`community.009/variants`「三本渡桥玩法」（原帖仅「孩子们等我研发三本渡桥玩法[doge]」玩笑，玩法未发布）、`community.013/placement`「阵线阻挡布置」（召唤物非玩家布置）、`community.022/placement`「成型站位遵循前排部署」（推荐角色列表被当前后排）。5 条 `match` 目标串在对应 `.out` 中均存在（已核对），每条带 `reason`+`evidence`。
- `p9-a/b/c.json`（15+11+31=57 edits + 3 videoOverrides）合并核对：57 条中 **55 条逐字命中** `overrides.json`，另 2 条（p9-a 的 `community.002/applicable`、`community.006/timeline`）在合并时被改写（见「建议 2」），3 条 videoOverride 全部命中。按签名统计 Phase 9 新增 77 条 = 55 精确 p9 + 2 改写 p9 + 20 内嵌（triage 写「18 内嵌」，见「建议 3」）。
- **12 条抽检**（p9 索引 0/3/9/21/28/31/41/44/46/50/54/56，覆盖未确认昵称、装备名未知、盟约人数、策略/干员消歧、盟约效果口径、D 级说法标未知、二选一注）逐条比对生成物与游戏表：
  - 「汲取者之镰刀」不在 70 件装备表（表内为 汲取者之镰 / 喙 / 心）→ 标未知 ✓；「天马套」= 天马之盔 + 天马之枪 → 天马之耀 ✓。
  - 「转职球」不在装备表、也不在 aliases → 标未知 ✓；「隐匿衣服/阻挡数减一装备」→ 伪装服（首次受伤获得隐匿）/ 雪祀之衣（阻挡数-1）映射经 `equipment.json` 效果逐字核对 ✓。
  - 「佩佩」= `strat.band_pepe` 博学多通 发起人佩佩，与 `op.char_4058_pepe` 同名不同 ✓；「森蚺」= `strat.band_mech` 暴躁铁皮 发起人森蚺，与 `op.char_416_zumama` 同名不同 ✓。
  - bond.lethaniaShip 六人阶段逐字「在场时使【莱塔尼亚】干员攻速+20」→ 修正「全队攻速」为仅【莱塔尼亚】干员 ✓；bond.investShip `activation.count=3`、成员 5 → 「必抓可露希尔即激活」补 3 人阈值 ✓。
  - 塞雷娅 `op.char_202_demkni` `gameSkill.base/elite` 均为「急救」(`skchr_demkni_1`)，无「钙质化」→ 「3技能钙质化」改标 D 级社区说法/未知 ✓。
  - guide.004 6 维多利亚：暴躁铁皮 / 缪尔赛思 `bondIds` 均为 `bond.emptyShip`（协防），非维多利亚 → 〔盟约人数复核〕声称 6、实数 0，保持未知 ✓。
  - 全部 12 条：**未引入编造干员/装备名、未写错盟约归属、未出现虚假「未知」标记、未破坏逐字引文**。

---

## 6. Checker 变更（alias_dupes / cap_full）

### 6.1 alias_dupes 对比词限定到 gap — 未过矫正，PASS

- `git diff 7ed0255..b16e9f3 -- scripts/research/agy_guides.py` 显示**只改了第二子句**：`re.search(对比词, sent)` → `re.search(对比词, gap)`；第一子句（主检测器）`re.fullmatch(r'\s*[/、,，]\s*|\s*[（(]?\s*(或|或者|和|与|及|以及)\s*', gap)` **逐字未变且一直是 gap 判定**。即「X/Y」「X、Y」「X（或Y）」这类**真正的别名并列冲突检测能力没有任何削弱**。
- 被移除的触发确系假阳性：生成物 `guide.033/variants[2].difference` = 「〔转型/替代方案，非本流派变体〕…凑暴躁铁皮合金…靠金铁皮稳血…铁皮拿到动能轰击弩…」——「替代方案」是句首标签，与「暴躁铁皮 / 金铁皮 / 铁皮」两个 surface 之间的 gap 无关；旧逻辑会因句中任意位置的「替代」把同一单位的合法多 surface 引用判成冲突并**删掉整条 variant**。新逻辑正确保留。`guide.027/cautions[1]`「暴躁铁皮…与铁皮同列部署」同理。
- **无真实冲突漏网**：对全部生成物 prose（排除 `cites[].quote`）按 aliases+operators 建 surface→entity 映射扫描「同一实体两不同 surface 以 /、,，相隔」= **0 处**；`石乐` 残留全部在 `cites[].quote` 逐字引文（必须保留）或显式澄清（「砾（原文写作"石乐"）」「石乐（即砾）」「疑为砾，未确认」）中；`alias_as_distinct_variant_dropped=0`、`flagged=0`；P7 与 P9 的 `variants` 总数均 79（无 variant 因此丢失）。

### 6.2 cap_full（每篇 1 条长注）— **过矫正 / 漏掉真实重复长注**

见「发现 1」。简要证据：
- `cap_full`（`agy_guides.py:918-932`）判定 `if … or ISO_NOTE not in v: return v`，`ISO_NOTE` 为精确常量 `'（机制注：单件主题装备不提供盟约，须与「变形同构体」同时携带才视为对应盟约成员——解包数据，B）'`；`test_guides.py:78-84` 同样只 `.count(full)` 精确串。
- Phase 9 由 `overrides.json` 两条 edit 给 `community.021` 各加 1 条长注：`edit#250`（equipment）加的是**改写版**「…盟约成员；转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」——解包数据，B）」，`edit#277`（variants[1]）加的是**精确版** `ISO_NOTE`。`7ed0255` 的 guide.021 长注数为 0。
- 生成物 `guides.json` → `items[20].equipment[2].text` 与 `items[20].variants[1].difference` 各含 1 条长机制注，**共 2 条**；但精确串只有 1 条，故 `cap_full` 只看到 1 条（不触发转换），测试也只数到 1 → 判 PASS。`test_guides` 11/11 通过（已实跑）。
- 全库按正则 `（机制注：单件主题装备不提供盟约[^）]*?解包数据，B）` 统计，仅 guide.021 为 2 条，其余 15 篇各 1 条、0 篇出现「有短引用但无长注」的断链。两条长注内容均**事实正确**（`萨尔贡浓茶`/`精准狙击镜` 均在 `equipment.json`），故为可读性/护栏有效性缺陷而非数据错误。

---

## 发现清单

### 【一般】发现 1 — `cap_full` 与 `test_mechanism_note_once_per_guide` 漏检改写版长注，guide.021 实有 2 条长机制注
- 字段/文件：`data/curated/regulation-s1/guides.json` → `items[20].equipment[2].text`、`items[20].variants[1].difference`；`scripts/research/agy_guides.py:918-932`；`scripts/build/test_guides.py:78-84`；`raw/community/guides/overrides.json`（`community.021` 的 equipment/variants 两条 edit）。
- 证据：如上 6.2，逐字列出两条长注文本；`git show 7ed0255` 该篇长注数 0；Phase 9 两条 override 各加 1 条；精确串计数=1 → 护栏/测试均放行。
- 影响：P14「保证『每篇至多 1 条长注』不变量」的表述不成立；同一篇出现两条近重复长注，可读性受损；测试给出错误的安全感。数据内容本身正确，不误导玩家。
- 建议：把 `cap_full` 与测试的匹配改为「识别 `（机制注：单件主题装备不提供盟约…——解包数据，B）` 这类长注的模式」（例如正则），再按篇保留首条、其余转 `ISO_SHORT`；并补一条测试用构造串覆盖改写版。
- **实现 caveat（复查补充，2026-11-14）**：现有 `cap_full` 对首条是 `head + ISO_NOTE` **用常量串重建**，并非保留原文匹配段（`agy_guides.py:922-924`）。若只把 `ISO_NOTE` 换成正则而沿用该重建逻辑，改写版长注括号里的额外有据事实会被静默吞掉：guide.021 `equipment[2].text` 含全篇唯一一处「转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」」（`转萨尔贡用`/`转精准用` 在 guide.021 各仅出现 1 次，均在该字段），且 `SECTIONS` 顺序中 equipment 先于 variants（`agy_guides.py:201`）。修时首条应保留原文匹配段（或仅替换通用机制部分、保留 `；…` 业务括号），把某条长注转短引用前须确认它不携带唯一有据信息。另：`萨尔贡浓茶`/`精准狙击镜`/`乌萨斯呼吸器` 均在 `equipment.json`（70 件表）内，属事实正确，勿当编造误删；且只把测试改严而不改引擎并重建 `guides.json`，新测试会因 guide.021 实有 2 条长注直接 FAIL。

### 【建议】发现 2 — F1-a 配置第 3 个分支来源 id 无 grounded 命中
- 字段/文件：`raw/community/grounded_branches.json:6-10`；`data/curated/regulation-s1/community.json` → `items[8].grounded[].evidence[].sourceId`。
- 证据：`branchSourceIds` 列 3 个；6 条 `branch` 结论的 evidence 只用到 `src-bili-BV1PMWD6VEdC`(5) 与 `src-bili-BV1xHWL62EkM`(1)，`src-bili-BV1UmWR6wEXC` 在 24 条 grounded 中 0 命中（但确为分支视频、且作为 archetype `sources` 存在）。
- 影响：不影响正确性（该 BV 身份判定正确，只是没有由它抽取的 grounded 结论），但配置/说明「3 个来源 id」易被误读为 3 个都贡献了分支结论。建议 `_note` 注明「其中 2 个 id 当前有 grounded 命中，第 3 个仅作防御性保留」。

### 【建议】发现 3 — 合并期 2 处 p9 文字改写引入非严格逐字的「」短引（不构成数据错误）
- 字段/文件：`overrides.json` 中 `community.002/applicable`（edit#259）、`community.006/timeline`（edit#267）的 `replace`/`set`，对照 `p9-a.json` 同两条提案。
- 证据：`community.006` 把 p9 的「里「完美作战4回合」「中间断个两回合」…」合并为「「完美作战4回合、中间断个两回合」…」——`bili:BV1BeWm6ZEX9` 原文为「完美作战4回合，中间断个两回合后一路连胜」(逗号)；`community.002` 的「「大丑终极70%胜率」」在 `skland:6480937` 原文为「大丑终极70% 胜率」(含空格)。两者在项目 punct/whitespace-insensitive 归一化下均算命中，且属 prose「」引用而非 `cites[].quote`。
- 影响：无数据错误；但作为「逐字」外观略宽松。建议保持 p9 原拆分或去掉「」改明文，与 F2「不用「」冒充逐字」口径一致。

### 【建议】发现 4 — triage 文档「18 条报告内嵌 edit」与实测 20 的计数口径差异
- 文件：`docs/reports/phase9-triage.md:24,108`。
- 证据：P7 基线 237 edits → 当前 314，Phase 9 新增 77 = 55 精确 p9 + 2 合并改写 p9 + 20 内嵌（按签名）。77+237=314 自洽；文档「18 内嵌 + 57 p9 = 75」与实测差 2。
- 影响：仅工单计数口径，不影响数据。建议下阶段工单按「55 精确 + 2 改写 + 20 内嵌 = 77 新增」订正。

---

## 下一阶段工作清单（复查 → 下一阶段处理）

按循环规则，本轮独立复查的缺陷进入下一阶段：

1. **【一般·优先】修 cap_full 护栏**（对应发现 1）：把 `agy_guides.py` 的 `cap_full` 与 `test_guides.py` 的 `test_mechanism_note_once_per_guide` 由「精确串匹配」改为「长注模式匹配」，保留每篇首条长注、其余转短引用；补构造用例覆盖「改写版长注 + 精确版长注」并存场景。修完重跑 `verify`（非 dry）与 `npm test`，并复查 guide.021 是否只剩 1 条长注、其余 15 篇不受影响。修前 P14 中「保证每篇至多 1 条长注」的表述应视为未达成，不应标为完成。
2. **【建议】F1-a 配置说明澄清**（发现 2）：`grounded_branches.json._note` 注明第 3 个来源 id 当前无 grounded 命中，仅防御性保留；不影响渲染。
3. **【建议】合并期 2 处「」短引改明文或还原拆分**（发现 3）：`community.002/applicable`、`community.006/timeline`，与 F2 口径统一；不改动 `cites[].quote`。
4. **【建议】订正 triage 工单计数**（发现 4）：把「18 内嵌 + 57 p9」改为可核对的「55 精确 p9 + 2 改写 p9 + 20 内嵌 = 77 新增」。
5. **持续保持（已 PASS，勿回退）**：guide.008「规程9 难度」+未知、guide.027 特质/cites/gameRefs 各自归属、1813/1813 逐字 + 48/48 gameRefs、314 edits / 14 videoOverrides / 0 stale、33 `community.NNN` id 稳定、24 grounded / 6 分支、7 来源 agreement、setBranch 双视频角标、alias_dupes gap 限定（勿退回句级判定，否则会再次误删 `guide.033/variants[2]`）。
6. **移交 Stage B**（非本复查范围）：`community.tsx` GroundedList 主线/分支分区渲染、`claims` 页分区、17px 字号下长表格移动端、`GuideArticle` 折叠注记体验、新 logo 栅格化——由 UI/视觉复查单独核验。
7. **下一阶段开工前的数据缺口（沿用 P14 待办 #1）**：ban 位决策器前须复查 `autoChessData` 是否有 ban 位表；无 B/C 级 ban 规则则显式声明「本站不模拟 ban 规则」，D 级社区 ban 主张不得进 ranking。
