# 第 10 轮 / P15 数据独立复查报告

复查员：general-purpose-1（READ-ONLY）｜日期：2026-11-14｜被查对象：P15 新增「ban 位决策器」+ 攻略数据重建（cap_full 护栏）+ 其它数据改动。

**复查原则**：不采信任何阶段报告的自述；逐条自己读码、取数、跑只读脚本。所有验证脚本写在 `/tmp`，`verify --dry` 只写 `/tmp`，`build_community.py` 在 `/tmp/p10_iso` 隔离副本中运行；全程未 build / deploy / commit，未改动任何被查文件与仓库内其它文件（仅本报告为约定输出文件）。

---

## 一、结论摘要

| 级别 | 计数 | 说明 |
|---|---|---|
| 严重 | **0** | 未发现误导玩家的数据错误、D 级混入 B/C 排序、长注唯一事实被吞、逐字引文被破坏、编造数据 |
| 一般 | **0** | 9 项被查内容全部逐条核验通过 |
| 建议 | **5** | 均为复查附带发现的非本轮缺陷、非玩家面向的可维护性/hardening 项（详见第五节） |

**总判定：P15 全部 9 项数据改动正确、诚信，可交付。** 核心证据：`strategy-affinity.json` 的证据链与源表独立重算 0 误差；`guides.json` 相对 HEAD 仅 4 个字段值变化且机制注事实逐字保留；1813/1813 引文 + 48/48 gameRefs + 314/0/0 护栏全部成立；`verify --dry` 与隔离 `build_community.py` 均未污染仓库。

---

## 二、复查方法与只读命令

- `python3 /tmp/verify_affinity.py`（独立用 Python 重算 `strategyAffinity` 逻辑，diff 生成文件）
- `python3 /tmp/verify_zero.py` / `verify_related.py` / `verify_textmentions.py`（score=0 漏检排查）
- `python3 /tmp/verify_scan.py`（重建 `scanByStrategy` 链接 + `scanCard` + `communityNotes`，逐字反查）
- `npx vitest run tests/banPlan.test.ts`、`npx tsc --noEmit`、`npx tsx /tmp/rankcheck.ts`
- `python3 /tmp/test_cap_full.py`（直接调 `cap_full_notes` 的 6 组边界用例）
- `git show HEAD:guides.json` + 自建 `difflib` 深 diff、`/tmp/verify_longnote.py`、`/tmp/verify_cites.py`
- `python3 scripts/research/agy_guides.py verify --dry`、`python3 -m unittest scripts.build.test_guides -v`
- `/tmp/p10_iso` 隔离副本内 `PYTHONHASHSEED=0 python3 scripts/build/build_community.py`（A/B 有无 `_note`）

---

## 三、ban 位决策器数据链（任务 1–4）

### 3.1 `src/engine/banPlan.ts` — 证据链只来自 B/C，权重/去重正确，无 D 渗入

**结论：PASS（0 缺陷）。** 逐字核验代码：

- 证据仅 4 个 B/C 来源，均为解包字段，无社区文本：
  - `:102` `for (const b of s.declaredBondIds) add(b, 'declared', 'B', …)`（relateBondList）
  - `:104-105` `for (const b of c.bondIds ?? [])` 与 `c.target?.bondIds` → `'component','B'`
  - `:108` `for (const r of s.bondEffectReplacements ?? [])` → `'replacement','B'`
  - `:112-116` `for (const b of s.relatedBondIds ?? [])` → 未被强证据覆盖者 `'text','C'`「策略效果文本点名」
- `:98` `if (!d.bonds.some((b) => b.id === bondId)) return;` —— 不在本季盟约表的 id 被丢弃。
- 权重/去重：`:118` `const rank = { declared:3, component:2, replacement:2, text:1 }`；`:120-123` 严格 `>` 保留最强、同权重先出现者胜（component 先于 replacement）；`:124` 按 `rank` 降序 + bondId 排序；`:202` `W` 与 `rank` 完全一致。`declared>component=replacement>text` 成立。
- `rankStrategies`（`:204-215`）：`matched`/`missing`/`reasons` 均来自 `s.evidence`（B/C），`score` 为 matched 权重和；`:214` `out.sort((a,b)=> b.score-a.score || a.s.name.localeCompare(b.s.name,'zh'))` 确定性；**`out` 不过滤 score=0**（诚实保留全部 61 条）。
- `scanCard`（`:138-146`）：`ko/tl` 缺失→`?? []`，filter 后 `.slice` → 空数组（无编造）；`completeness` 仅 `==='partial'?'partial':'full'`。
- `communityNotes`（`:180-185`）：`hay=[summary,applicable,...cautions]`，`find` 首个命中 `BAN_WORD`，`quote = hit.slice(0,160)` 逐字摘录。

**实际跑的只读校验**：`npx vitest run tests/banPlan.test.ts` → `15 passed (15)`；`npx tsc --noEmit` → `EXIT 0`；`npx tsx /tmp/rankcheck.ts`（真实 affinity 数据）→
```
all-available: returned 61 of 61 (score=0 kept: true )
score=0 count (all bonds avail): 43
none-available: all score 0: true | length 61
deterministic (2 calls identical): true
field-completeness violations: 0
```
`matched+missing==evidence`、`reasons==matched`、`score==ΣW[matched.kind]` 对 61 条全部成立（violations=0）。

**客户端「只进折叠区 / 不隐藏」**：`src/components/BanPlanner.tsx:159-160` `scored=ranked.filter(score>0)`、`generic=ranked.filter(score===0)`；`:263-266` 单列「通用 · 与所勾选盟约无 B/C 关联（诚实列出，不隐藏）」；`:287-302` `communityNotes` 仅在 `<details id="ban-community-notes">`（无 `open`，默认折叠）内，标题「D 级，仅供参考，不参与排序」。`scanByStrategy` 仅作 `:254/:277` 的 `scan=` 展示 prop，不参与排序。D 级未渗入 `rankStrategies`（其只读 `plan.strategies`）。

### 3.2 `scripts/build/build-analysis.ts` — 调用与 w() 正确、输入类型安全

- `:11` `import { buildBanPlan } from '../../src/engine/banPlan';`；`:41` `const banPlan = buildBanPlan(d, strategies, playbooks, community);`；`:42` `w('strategy-affinity.json', banPlan);`（写到 `data/derived/<sid>/`）；`:43` 打印 `banPlan.strategies.length` / `communityNotes.length`。
- 输入：`d=loadSeasonForTest(sid)`（`tests/helpers.ts` 直接读 `data/seasons/<sid>/{bonds,strategies,modes}.json`）；`strategies`=`:35` `strategyGuide(...)` 的 `Record`（含 `communityVariants[].archetypeIds`，与 `DerivedStrategyLike` 匹配）；`playbooks`=`:29` `JSON.parse(guides.json)` 运行时为**完整对象**，类型标注为窄视图 `PlaybookInput`（`guides.ts:194` 仅 `id/archetypeId/name/completeness?/lineups`）。因 `banPlan.ts:70-77` 把 `summary/applicable/timeline/key_operators/cautions` 全设为 optional，窄视图可无 cast 传入；运行时完整数据仍流入 `scanCard`（已被 3.4 实测证明）。
- `npx tsc --noEmit` → EXIT 0，类型安全。
- 消费链：`src/app/ban-data/[season]/[file]/route.ts:20-22` 读 `data/derived/<season>/strategy-affinity.json` → `src/components/BanPlanner.tsx:144` `fetch('/ban-data/'+season+'/strategy-affinity.json')`。闭环一致。

### 3.3 `strategy-affinity.json` — 独立取数重算 0 误差

用 `/tmp/verify_affinity.py` 从 `strategies.json`/`bonds.json`/`modes.json` **独立重建**每条 evidence（含 dedup 优先级）再 diff：
```
COUNTS strategies=61/61 bonds=26/26 modes=26/26
MODES activeBondIds all match source: True
STRATEGIES with evidence=18 empty(score0 w/ all bonds)=43
CHECKS missing=0 extra=0 gradeErr=0 kindErr=0 bidErr=0
TOTAL ERRORS: 0
```
- 数量与 `strategies.json`(61)、`bonds.json`(26)、`modes.json`(26) 一致；`bonds[].id/name/kind` 与 `modes[].activeBondIds` 逐字段等于源表（`modes.activeBondIds` 为 B 级固定池原样）。
- 「该有却漏 / 不该有却多 / bondId 不在盟约表 / grade 标错」全部 0；`bondIds` 字段 == evidence 的 bondId 集合；无重复 bondId。
- 证据分布（`verify_evidence_detail.py`）：18 条有证据 = `17×declared/B + 1×component/B`；`text/C` 与 `replacement/B` 在本数据集 0 次触发（见建议 S1，非缺陷）。逐条 text 均为「解包 relateBondList 点名【X】」或「效果组件解析出【调和】…」等解包字段派生，无社区 prose。

**43 个 score=0 确为无 B/C 关联（非漏检）**：
- `/tmp/verify_zero.py`：`ZERO valid bond refs: 43`，`total strategies referencing out-of-table bonds: 0`（无「引用了表外盟约被静默丢弃」）。
- 其中 2 条带 `components`（`strat.band_emperor` `kind=redeploy` 无 bondIds、`strat.band_jenga` `target.bondIds=[]`），确实无盟约引用。
- `/tmp/verify_related.py`：43 条的 `effect` 文本中**无任何盟约名出现**（0 行打印）；`relatedBondIds == declaredBondIds` 60 条、`rel EXTRA` 仅 `strat.band_pith` 的 `bond.maniShip`（且被 component 捕获）。
- `/tmp/verify_textmentions.py`：`strategies whose effect text mentions a bond NOT in declared/evidence: 0`。
- 结论：43 条是真·通用策略，非引擎漏检、非文本提及漏抽。

### 3.4 速览卡 `scanByStrategy` 与 `communityNotes` — 纯摘录、逐字、completeness 正确

`/tmp/verify_scan.py` 从 `community.json`（33 items）、`strategy-guides.json`（61 条 communityVariants）、`guides.json`（33 items）重建链接图与 `scanCard`/`communityNotes`，diff 生成文件：
```
scanByStrategy keys got=25 exp=25 | grabs/tempo/stackers/completeness mismatches=0/0/0/0
communityNotes got=28 exp=28 | set-equal=True
communityNotes quotes verbatim-in-source: 28/28 (bad=0)
scan card field-extraction verbatim violations: 0
TOTAL ERRORS: 0
```
- `scanByStrategy` 25 键与 `community.items[].strategies` + `strategy-guides.communityVariants[].archetypeIds` 重建的链接完全一致；每张卡的 `grabs/tempo/stackers`（字段值逐字存在于对应 guide 的 `key_operators/timeline`）、`completeness` 与源 guide 一致（0 凭空填充）。
- 28 条 `communityNotes[].quote` 全部能在对应 guide 的 `summary/applicable/cautions` 中**逐字**找到（BAN_WORD 命中 + 前 160 字截断），且仅进入折叠区。

---

## 四、攻略数据重建 cap_full 护栏（任务 5–8）

### 4.1 `scripts/research/agy_guides.py` — 常量模块级、cap_full_notes 保留事实、旧精确串回归修好

**结论：PASS。** `:31` `ISO_NOTE`（规范长注）、`:32` `ISO_SHORT`、`:33` `ISO_LONG_RE = re.compile(r'（机制注：单件主题装备不提供盟约[^）]*?——解包数据，B）')`（同时匹配规范注与改写版）；`:36-64` `cap_full_notes`。旧代码（HEAD，`:911-925`）用 `if ISO_NOTE not in v` 精确串匹配 + `head+ISO_NOTE` 重建，会漏掉改写版并可能吞事实；新代码以 `m.group(0)` 逐字保留，`rich`（非规范）优先保留、纯规范重复转 `ISO_SHORT`、顺序无关。

`/tmp/test_cap_full.py` 直接 import 并调 `cap_full_notes`，6 组用例全过：
- 改写版+精确版并存（纯在前）→ 纯转短、改写版逐字保留，`转萨尔贡用「萨尔贡浓茶」`、`转精准用「精准狙击镜」` 均在；
- 顺序颠倒（改写在前）→ 同上，事实不丢；
- 单条 → 原样不变；
- 两条精确版 → 首条保留、次条转短；
- 两条不同改写版 → 两条都逐字保留（data accuracy 优先）；
- 回归：同一 guide 含 1 改写版 + 2 精确版 → 剩余长注数 = 1（改写版），事实未吞，其余转短。`ALL ASSERTIONS PASSED`。

### 4.2 `guides.json` 相对 HEAD 仅 4 个字段值变化、事实逐字保留、护栏成立

`git show HEAD:…/guides.json > /tmp/guides_HEAD.json` + `difflib` 深 diff（33 items、ids 无增删）：
```
changed guides: 3
#### guide.002 applicable: 「大丑终极70%胜率」→「大丑终极70% 胜率」（加空格）
#### guide.002 reason   : 同上加空格
#### guide.006 timeline do: 「完美作战4回合、中间断个两回合」→「完美作战4回合」「中间断个两回合」（拆分）
#### guide.021 variants[1].difference: 长注 ISO_NOTE → 短注 ISO_SHORT
```
即任务所述「guide.002 applicable+reason、guide.006 timeline、guide.021 variants 长注→短注」共 4 个字段值，**无其它改动**。

- **guide.021 equipment[2].text 改写版长注 + 唯一事实逐字保留**：`/tmp/verify_longnote.py` + HEAD 对比 → `byte-identical HEAD==NEW: True`；新值逐字含 `（机制注：…须与「变形同构体」同时携带才视为对应盟约成员；转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」——解包数据，B）`，两事实均为 True。事实来自 HEAD、未被重建/吞掉。
- **guide.025「乌萨斯呼吸器」在**：`FULL @ .equipment[2].text :: （机制注：…；转乌萨斯用「乌萨斯呼吸器」，由奥尔佳获得时赠送——解包数据，B）`，长注内命中（`in a long note: True`）。
- **旧精确串回归确已修好**：`/tmp/verify_longnote.py` + HEAD 扫描 → `HEAD total FULL long notes=17 | guides with >1: [('guide.021', 2)]`；`NEW total=16 | guides with >1: []`。即 HEAD 因精确串漏匹配，guide.021 同时存在「改写版（equipment）+ 纯规范（variants）」2 条长注；P15 把纯规范那条转短注，保留改写版，现全库 `max long notes in any single guide = 1`，`INVARIANT VIOLATIONS: []`。
- **每篇至多 1 条长机制注（正则扫，非精确串）**：递归遍历所有字符串 + `ISO_LONG_RE` → `total=16`、`guides with >=1=16`、`>1=0`、max=1。
- **1813/1813 cites 逐字、48/48 gameRefs**：`/tmp/verify_cites.py`（用 `agy_guides.norm` 对 `corpus_index.json` 归一化后子串比对，并校验 entityId 属于 operators+strategies+diy）→ `total cites: 1813 | NOT verbatim-in-corpus: 0`；`total gameRefs: 48 | invalid entityId: 0`。
- **314/0/0 与 0 stale**：`python3 scripts/research/agy_guides.py verify --dry` →
```
{'guides': 33, 'items': 934, 'kept': 934}
{"overrides_applied": 314, "overrides_stale": 0, …, "game_refs_invalid": 0, …}
completeness {'full': 30, 'partial': 3}
stale count: 0
```
  `--dry`（`:1006-1008`）只写 `/tmp/agy_guides_checks_dry.json` 并 `return`，前后 `git status --porcelain | md5sum` 完全相同（`56dc09…`）。

### 4.3 `scripts/build/test_guides.py` — 真实有效、非空转、常量 import 可靠

- `:10` `from agy_guides import ISO_NOTE, ISO_SHORT, ISO_LONG_RE, cap_full_notes`（与生成器同源，避免措辞漂移）。`python3 -c "…import agy_guides"` 无异常、`git status` 前后 md5 一致 → 无 import 期副作用，可靠。
- `python3 -m unittest scripts.build.test_guides -v` → `Ran 12 tests … OK`（12/12）。
- `test_mechanism_note_once_per_guide`（`:87-101`）：改用 `ISO_LONG_RE.findall`（非精确串 count），`:99` `assertLessEqual(n,1)`，`:101` `assertGreater(total,0)` 防措辞漂移空转。
- `test_cap_full_notes_*`（`:103-120`）：构造改写版+精确版/顺序颠倒/单条，断言事实不丢、长注≤1、纯注转短。
- `test_triage_notes_have_no_fake_verbatim_quotes`（`:61-85`）：`:72` `checked=0`、`:80` `checked+=1`、`:85` `assertGreater(checked,0)` 防空转。
- **非空转实证**（`/tmp/verify_tests_nonvacuous.py`）：
```
NEW  mech test: total=16 viol=[] -> PASS
HEAD mech test: total=17 viol=[('guide.021', 2)] -> FAIL (catches guide.021 regression)
INJECT 2nd long note -> total=17 viol=[('guide.001', 2)] -> FAIL (detected)
triage checked (real)= 36 | after stripping markers= 0
  -> self-check assertGreater(checked,0) is meaningful: True and would fail if markers vanish: True
recursive long-note locations: 16 ; any OUTSIDE tested sections: []
```
  → 测试确会抓到 HEAD 的真实回归，注入第 2 条长注即失败，marker 消失则自检失败；全部 16 条长注都落在被检 section 内（无静默漏检）。

### 4.4 `raw/community/guides/overrides.json` — D3 修的是修正后 prose、逐字成立、314/0/0 不变

`git diff` 显示 2 处（`edits[259]` 与 `edits[267]`）：
- `edits[259]`（guide.002，`op=replace`）：改动在 `replace[0][1]`（修正后 applicable）与 `reason`，`「大丑终极70%胜率」→「大丑终极70% 胜率」`；`replace[0][0]`（match/原串）**未变** = `选用森蚺策略（暴躁铁皮开局）；霍尔海雅、承曦格雷伊未被禁用；适用于普通至规程等级20终极难度。`
- `edits[267]`（guide.006，`op=edit`）：改动在 `set.do`（修正后 timeline），`「完美作战4回合、中间断个两回合」→「完美作战4回合」「中间断个两回合」`；`match` 键仍为 `{"when": "第1-4回合"}` **未变**。
- 两处 `reason`/`evidence` 完整：`edits[259] evidence=['skland:6479409','skland:6480937','skimg:6478299_0']`；`edits[267] evidence=['bili:BV1BeWm6ZEX9']`。
- **逐字实证**（`/tmp/verify_overrides_quotes.py`，对 `corpus_index.json` 原文精确子串）：
  - `skland:6480937` 原文 `一点点大丑终极70% 胜率的理解…` → `「大丑终极70% 胜率」 raw contains: True`；旧 `「大丑终极70%胜率」 raw contains: False`（旧串非逐字，仅归一化命中）。
  - `bili:BV1BeWm6ZEX9` 原文 `…甚至出现完美作战4回合，中间断个两回合后一路连胜…` → `「完美作战4回合」True`、`「中间断个两回合」True`；旧合并串 `「完美作战4回合、中间断个两回合」raw contains: False`（原贴用「，」非「、」）。
  - 即修复后每个 `「」` 短引都是对应帖的逐字片段，拆分/加空格均据实。
- `verify --dry` 复跑仍 `overrides_applied=314, overrides_stale=0, game_refs_invalid=0`（与 4.2 同），314/0/0 不变。

---

## 五、其它数据改动（任务 9）：`grounded_branches.json` 嵌套 `_note`

`git diff` → 仅新增 1 个嵌套 `_note` 字段（注释 branchSourceIds 3 个 id 中只有 2 个命中分支结论，第 3 个防御性保留），并声明「此说明仅作注记，不改 branchSourceIds、branchLabel 与任何 grounded 结论/归属」。

**结论：PASS — `_note` 被完全忽略，渲染零影响。**
- `scripts/build/build_community.py:357-366` 只读 `gb.get(a['name'])`、`cfg.get('branchSourceIds')`（`:363`）、`cfg['branchLabel']`（`:366`），**从不读 `_note`**；`community.json` 的 `out`（`:391-398`）由 archetypes/tips/tiers 构造，与 `gb` 无关。
- 隔离 A/B（`/tmp/p10_iso`，`PYTHONHASHSEED=0`，每次运行前把 `community.json`/`sources-extra.json` 复位到同一基线，唯一变量为 `_note` 有无）：
```
community.json  WITH == WITHOUT: True
sources-extra.json WITH == WITHOUT: True
community.json  semantic WITH == WITHOUT: True
sources-extra.json semantic WITH == WITHOUT: True
```
  → 两份产物逐字节一致，`_note` 不出现在输出中、不影响 community.json（也不影响 sources-extra.json）。
- 与仓库当前 `community.json` 比对：固定 seed 下生成版与现版仅 1 个叶子差异（`/tmp` 脚本量化 `total leaf differences: 1`）：`_meta.notes[15]` 的 `['7','2']` vs `['2','7']` —— Python set 迭代受 PYTHONHASHSEED 影响，属既有非确定性，与 `_note` 无关、仅 `_meta` 文案、玩家无感。

---

## 六、复查发现 → 下一阶段处理

| # | 级别 | 发现（附证据） | 下一阶段处理 |
|---|---|---|---|
| S1 | 建议 | **C 级「文本点名」证据在本数据集 0 次触发**：`relatedBondIds == declaredBondIds` 60/61，唯一例外 `strat.band_pith` 的 `bond.maniShip` 被 component/B 捕获（`verify_related.py`）；最终 18 条 evidence 全为 B（17 declared + 1 component），`text/C`、`replacement/B` 均 0。机制正确但休眠，不是数据错误。 | 在方法页/P15 说明中补一句「本季排序实际由 declared/component 的 B 级证据驱动，relatedBondIds 文本链未产生额外 C 级证据」；或回查上游 `strategies.json` 的 `relatedBondIds` 生成口径，确认是否本就应等于 declared。 |
| S2 | 建议 | **`build_community.py:413-414` 非幂等，`sources-extra.json` 重复膨胀**：`:413` 保留既有非 `src-community-/src-bili-` 项、`:414` 再 `+= list(sources.values())`，每次运行累加一层 `src-skland-*`。实测 HEAD `4399 条/495 唯一/291 重复 id(≤21×)`，当前 `4690 条/495 唯一(≤22×)`（本轮又跑了一次 +291）。`src/lib/view.ts:32` 按 `id` 去重，玩家无感；**非 `_note` 引起、非本轮引入**。 | 把 `extra` 改成按 id 的 dict 去重（或先剔除 `src-skland-/src-skimg-` 再追加），并重建一次去重后的 `sources-extra.json`，避免文件持续膨胀。 |
| S3 | 建议 | **community.json 对 PYTHONHASHSEED 不幂等**：`_meta.notes[15]` 的 `['7','2']`/`['2','7']`（`set` 顺序）。固定 seed 下 A/B 完全一致，仅 `_meta` 文案、玩家无感。 | 拼该 note 前对集合 `sorted(...)`，让构建逐字节可复现。 |
| S4 | 建议 | **`test_guides.py:93` 的 section 白名单不含 `applicable`**：当前 16 条长注全在已覆盖 section（equipment 6 / timeline 5 / lineups 3 / key_operators 1 / core_idea 1，`verify_tests_nonvacuous.py`），故无漏检；但未来长注落在 `applicable` 会绕过 `assertLessEqual`。 | 改为递归遍历整篇 guide（与本报告用的 `walk` 一致）或补 `applicable`，使不变量覆盖全部字符串字段。 |
| S5 | 建议 | **`ISO_LONG_RE` 的 `[^）]*?`（`agy_guides.py:33`）若改写注在「——解包数据」前嵌入全角 `）` 会提前截断**；当前 2 条改写注（guide.021/025）均无内嵌 `）`，未触发。 | 如未来改写注可能含括号，把正则改为非贪婪跨到 `——解包数据，B）` 锚点（如 `.*?——解包数据，B）`）并加单测。 |

> 说明：以上 5 条均为复查附带发现，其中 S2/S3 为既有（HEAD 已存在）可维护性问题、S1 为数据口径说明、S4/S5 为未来 hardening，**均非 P15 引入的缺陷、均不影响玩家所见数据准确性**。任务 1–9 的被查内容本身核验为 0 严重 / 0 一般。

---

## 七、READ-ONLY 合规声明

- 被查文件无一被我修改：`verify --dry` 前后 `git status --porcelain | md5sum` 一致；所有 Python 验证脚本、`/tmp/guides_HEAD.json`、隔离副本 `/tmp/p10_iso` 均在 `/tmp`。
- `npx tsc --noEmit` 产生的 `tsconfig.tsbuildinfo`、`.next/` 均被 `.gitignore` 忽略（`git check-ignore` 确认），非被查文件、非提交物。
- 复核期间 `git status` 出现的 `docs/reports/P15-ban-decider-and-review-closure.md`、`docs/reports/review-phase10-ui.md` 为团队其它成员并行产出，非本人创建。
- 本报告为约定允许写入的唯一文件：`docs/reports/review-phase10-data.md`。
