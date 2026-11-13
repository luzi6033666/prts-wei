# P9 引擎与计算器：自选（DIY）干员支持

> 日期：2026-11-13｜负责人：engine-diy｜数据：`data/seasons/regulation-s1/diy.json`（由 diy-nickname 的 `scripts/build/build_diy.py` 生成，本阶段只读取，没有修改）

## 1. 规则来源与引擎采用的口径

| 规则 | 引擎处理 | 来源 / 可信度 |
|---|---|---|
| 每局每阶最多选 2 名自选干员（Ⅴ/Ⅵ 阶） | 引擎读取 `limitPerTier`；超出的选择不计入，并在 `CalcResult.diy.dropped` 中给出原因 | 解包 `constData.diyCharLimitForLevels`，B |
| 自选槽位共 12 个，两阶都只收 6★ | 同一名候选干员分别生成Ⅴ阶和Ⅵ阶两项，id 为 `diy.<charId>.t5` 与 `diy.<charId>.t6` | 解包 diyChessDict，B |
| 同一干员能否同时放进两阶 | 未知。按只计一次处理：后选的那一项不计入，并注明原因 | 未知 |
| 自选干员没有卫戍特质 | 生成的 Operator 视图中，特质组件为空，所以不产生叠层（如实计算） | 解包 desc 为 "error"，另有 PRTS 原文，B |
| 状态与价格 | 取 diy.json 中各阶的 `slots[].states`（购买 4、出售 1、精锐需 3 合 1）；缺失时用 tierPricing | 推断，B |
| 所属盟约 | 直接使用 diy.json 的 `bondIds`，包括【协防干员】fallback；`altBondIds`（存疑的另一种写法）只在界面上展示，不参与计算 | 本站按阵营推导，C |
| 技能 | 不建模（gameSkill 为空），所以技能开启类叠层为 0 | 未知，D |

## 2. 代码改动

- **新增 `src/engine/diy.ts`**：
  - `normalizeDiy(raw, d)`：把 diy.json 转换为 `DiyData`。各阶的 states 只保留一份，不在每名候选中重复。
  - `resolveDiyPicks`：按每阶上限截断，同时做“同一干员只计一次”和未知 id 的检查。
  - `diyOperator`：构造最小 Operator 视图，只含 tier、bondIds、states、position、profession、rangeIds；特质组件和技能为空。
  - `withDiy`：把选中的自选干员追加到 SeasonData。结果做了 memo，使 `defaultContext` 的 WeakMap 缓存继续有效。
- **`src/engine/lineup.ts`**：
  - `CalcInput.diyIds` 新增。`prepare`、`candidateIds`、`evaluateLineup`、`calculate` 都接受 `CalcData = SeasonData & { diy? }`。
  - 选中的自选干员一律视为可用；如果用户限定了“仅已拥有”，也会额外放行。
  - 自选干员会在方案中加注：说明按哪一阶、哪些盟约计入，并写明“无卫戍特质，不产生叠层”。
  - `CalcResult.diy` 给出 `{ used, dropped }`。只要选了自选干员，“计算限制”中就会追加一条 `DIY_LIMITATION`。
  - 不选自选干员时，结果与原引擎一致（有测试覆盖）。
- **`src/engine/placement.ts`**：
  - `UnitLite.diy` 新增；自选干员按 position/profession 套用原有启发式摆放，并在站位说明中注明。
  - 攻击范围取候选的 rangeId（精英2），先查 season.ranges；查不到的（4-6、5-1）用 diy.json 顶层 ranges 补齐，由 normalizeDiy 合并到 DiyData.ranges。远程自选干员按覆盖的路线格数选择朝向。
- **`src/app/calc-data/[file]/route.ts`**：输出 `diy` 字段，内容为归一化后的数据，去掉了 null/false 字段，规程约 47KB；其他赛季没有 diy.json 时为 null。
- **`src/components/calculator/Calculator.tsx`**：
  - 新增“②+ 自选干员（本局）”区：
    - 候选按盟约分组，可按干员名、盟约名或职业搜索；
    - 每名干员旁有 Ⅴ/Ⅵ 按钮，用来选择放入哪一阶，某阶选满后对应按钮置灰；
    - 选中的干员可以点“场”锁定；
    - 存疑盟约的干员名后加“?”，系统干员标“特派”；
    - 13 条自选规则连同可信度放在折叠区。
  - 结果表中，自选干员显示“自选”标记，且不链接到干员详情页（站内没有该页面）。被丢弃的选择会给出警告。
  - 分享链接新增 `diy=char_xxx.t6,...` 参数；`locked` 参数支持 `diy.*`。
  - 站位推荐与名称映射已经包含自选干员。

## 3. 验证

- `npm run typecheck` 通过；`npm test` 通过（vitest 47 项，含新增 6 项；py 10 项）。
- 新增的测试：
  1. 合成数据：自选成员计入盟约激活（distinct 从 2 变为 3），费用按槽位价格计算，叠层不增加，并带“自选”注释；
  2. 每阶上限：Ⅵ阶选 3 名时丢弃 1 名并说明原因，丢弃的干员不会出现在任何方案中；
  3. 已拥有干员不足时，自选干员补足激活，且出现在方案中；
  4. 不选自选干员时，结果与原引擎一致；
  5. 真实 diy.json：每名候选生成Ⅴ/Ⅵ两项，槽位价格为 4；选同一干员的两阶只计一次；炎的 2 名常规成员加自选陈后激活，叠层不变；
  6. 站位：自选干员按 position/profession 放置，并在说明中注明。
- `npx next build` 通过。为避免改动 data/derived，跳过了 prebuild 中的 validate/build:analysis。
- 浏览器检查使用 playwright-core 与 headless shell：
  - 打开 `?bonds=bond.yanShip&owned=…(2 名)&diy=char_010_chen.t6,char_4080_lin.t5,char_2024_chyue.t5`，自选区显示 Ⅴ 2/2、Ⅵ 1/2；
  - 计算结果方案为 2 名常规干员加 3 名自选干员，【炎】5/3 激活，结果表中有 3 个“自选”标记；
  - 分享链接重新打开后，选择得到恢复；
  - 390px 宽度下无横向溢出，无控制台错误。
  - 截图中的中文是方块，原因是 headless shell 没有安装 CJK 字体，与页面本身无关。

## 4. 已知限制 / 留给后续

- 自选干员带哪个技能、模组怎么选未知（diyChessInfoDict 由服务器下发），所以引擎不计技能。“自身持有的养成加成”只在规则说明里展示，不参与计算（引擎本来就不算属性）。
- 计算器没有“本局禁用盟约”的输入，因此无法体现“所属核心盟约被禁用时不可选”这条规则。
- 攻略引擎 `guides.ts` 生成的预计算攻略不使用自选干员。预计算面向通用阵容，自选取决于个人持有情况，所以没有接入。
- 目标盟约本身叠层成员很多时（例如炎），自选干员通常不会进入最优方案，因为它们没有叠层。只有在已拥有干员不足、需要补足激活时，自选干员才有价值。这个结果是如实的。