# 第 11 阶段（P16）：道中运营 + 大盟约适合叠层 + 接手复查缺陷收口

- 日期：2026-11-14
- 基线：`6621289`（Phase 10，已部署）
- 交接：上一阶段的研究与集成方案由 CodeBuddy 完成（`docs/reports/research-integration-corebond-run.md`、`raw/community/research/*.json`），其会话因配额 429 停在实现之前；本阶段由 Claude Code 接手，先做独立代码复查，再实现。
- 状态：**已本地构建并通过全部检查，未部署、未推送**（等用户确认）。

## 1. 用户诉求与落点

| 诉求 | 落点 |
|---|---|
| 一本停留多少回合、x 回合到 x 回合抓哪个核心叠层手、最终阵容 | 新页 `/[season]/guides/run/`（33 流派总览）与 `/[season]/guides/run/[slug]/`（四块：几本停几回合 / 每阶段抓谁 / 最终阵容 / 最终站位） |
| 阿戈尔要考虑最终站位 | `run/` 页与各阿戈尔流派页的「阿戈尔站位规则」：盟约效果原文（B）+ 8 条社区规则（D，逐字引文）+ 原帖链接 |
| 每个大盟约适合叠什么（卡西米尔=不屈突袭，乌萨斯=奥术迅捷） | 新页 `/[season]/guides/core-stacks/`（10 大盟约一览）；各大盟约攻略页新增「社区共识」区块；图鉴页「数据」新增「与附加盟约的叠层关系」（B/C） |

## 2. 数据层

- 新脚本 `scripts/build/build_research.py`（`npm run build:research`）：把 `raw/community/research/` 两份研究文件原样发布到 `data/curated/regulation-s1/core-bond-stacks.json`、`run-guides.json`。发布前逐条复核引文是 `corpus_index.json` 对应帖子正文的连续子串，不通过即中止。
- 复核结果（本阶段独立重跑，非沿用产出方自报）：大盟约叠层 111/111，道中运营 1162/1162。
- 出处：直接从 `corpus_index.json` 取 url/标题/作者写入文件内的 `sources` 表，不经 `sources-extra.json`，也不按模板拼 URL。原方案担心的 5+2 个未命中帖子因此全部有链接。
- 干员名：优先沿用同一流派 `guides.json` 里已复查过的对应关系，其次按正式名精确匹配；对不上的保持「未确认」。412 个名字中 2 个未确认（芬、贝爷）。
- 守护测试 `scripts/build/test_research.py`（5 项）：curated 与研究文件一致、引文逐字、篡改引文会被拒、只覆盖 10 个核心盟约、干员只对应真实条目。

## 3. 分级护栏

- 社区共识一律标 D、附逐字引文与原帖链接；「明确推荐 / 仅提及」是 D 级内部的证据强弱，页面文案写明不是 B/C 可信度。
- 「同帖提及 N」是脚本统计的共现帖子数，悬停说明写明不代表都在推荐。
- B/C 机制区块只用数据关系（解包 bondIds 的成员重合=B；特质文本解析出的叠层对象=C），不出现评分与「推荐」字样，放在「数据」tab，与 D 区块物理分开。
- 引擎的「最佳附加盟约」标题补注「引擎评分（D，可解释）」，三者并列不混用。
- **阿戈尔不画逐格站位图**：语料只有文字规则与原帖图片，没有可核对的坐标与朝向；页面如实说明并给原帖链接。

## 4. 接手复查发现与处理

复查方式：通读引擎与组件源码、在副本目录跑全部检查、用真实数据验证每个疑点。基线 typecheck / 72 vitest / 27 py / validate:data 全绿。

| # | 级别 | 发现 | 处理 |
|---|---|---|---|
| R1 | 一般 | `placement.ts` 的「大鱼吃小鱼」惩罚对同一条链的所有候选位置是常数，不影响选位（等于没生效）；链外干员完全不考虑吞噬。集成方案 §3「已内置」的说法不成立 | 已修：链外非阿戈尔干员避开阿戈尔身前格，阿戈尔朝向避开非阿戈尔邻居；注释与页面注记如实写明未模拟阿戈尔之间的吞噬顺序 |
| R2 | 一般（潜伏） | 两名干员共用同一身前对象时同一人被摆两次；一人两个身前对象时丢掉的配对仍报「已满足」；配对含阵容外 id 会抛错。现有 278 个带配对的阵容均未触发 | 已修：一人只进一条链，满足与否按最终棋盘几何判定，多余配对报未满足 |
| R3 | 一般 | ban 位排序：61 个指令的证据数只有 0 或 1，得分只有 0 / 3，18 个同分指令被编号 #1–#18（实为按名称排列） | 已修：同分并列同一名次并标「并列」，加说明 |
| R4 | 建议 | 速览卡「多少回合升什么本」的筛选正则 `/升|本|回合/` 命中 133/134 行，等于不筛 | 已修：只收谈升本 / 调度中心等级的行 |
| R5 | 建议 | 社区 ban 说法在 160 字处硬截断且无省略号（28 条中 3 条） | 已修：截断处加「…」，字段注释同步 |
| R6 | 建议 | sitemap 缺社区流派列表与 33 个详情页 | 已补，并加入本阶段新页 |
| R7 | 建议 | `loadCurated` 无缓存，每次组件渲染都重读重解析 1–1.5 MB 的 JSON | 已加进程内缓存 |
| R8 | 建议 | `SourceLinks` 折叠区丢弃没有 URL 的来源，显示条数与标题不符 | 已修：降级显示名称 |

未处理、留待后续：

- `data/derived/` 既提交入库又每次构建重写（含时间戳），每次构建都会产生 diff。
- `scripts/build/build-analysis.ts` 依赖 `tests/helpers`。
- CI 的「重建数据库并校验无变化」没有覆盖 `build_diy.py`；CI 不跑 e2e。
- 大盟约叠层里个别「明确推荐」证据偏弱（如谢拉格×精准的引文是在抱怨不好叠层），属研究层分级口径问题，本阶段未改动研究文件。

## 5. 验证

| 检查 | 结果 |
|---|---|
| `npm run typecheck` | 通过 |
| `vitest run` | 83/83（新增 `tests/research.test.ts` 11 项） |
| `npm run test:py` | 32/32（新增 5 项） |
| `npm run build`（含 validate:data、build:analysis） | 通过；新增 `guides/run/` 33 个详情页 |
| `npm run test:e2e`（桌面 1440 / 手机 390 + 断点带） | 114 次页面加载全部 200、无横向溢出、无控制台错误；页面清单新增 9 个 |

说明：本机无头 Chromium 没有中文字体，截图中汉字显示为方框，只能用来看版式；文字内容是从构建出的 HTML 中抽取核对的。

## 6. 改动清单

- 新增：`scripts/build/build_research.py`、`scripts/build/test_research.py`、`src/lib/research.ts`、`src/components/analysis/research.tsx`、`src/app/[season]/guides/run/page.tsx`、`src/app/[season]/guides/run/[slug]/page.tsx`、`src/app/[season]/guides/core-stacks/page.tsx`、`tests/research.test.ts`、`data/curated/regulation-s1/{core-bond-stacks,run-guides}.json`
- 修改：`src/engine/placement.ts`、`src/engine/banPlan.ts`、`src/components/BanPlanner.tsx`、`src/components/analysis/{blocks,community}.tsx`、`src/components/SiteNav.tsx`（攻略组加「道中运营」）、`src/app/[season]/bonds/[slug]/page.tsx`、`src/app/[season]/guides/page.tsx`、`src/app/[season]/guides/community/[slug]/page.tsx`、`src/app/sitemap.ts`、`src/lib/data.ts`、`tests/e2e/smoke.mjs`、`package.json`
