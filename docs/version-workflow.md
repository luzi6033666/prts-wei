# 版本更新流程

游戏随时会改数值和文本。2026-12-02 序列Ⅰ的更新调整导入后，数据本身是新的，但下面这些地方还停在调整前，没有一个测试报错：

- 代码里的规则：特质解析没认出镜匠的“已激活的附加盟约”，引擎还只给凛御银灰身前的单位加上限；
- 考据：mechanics.json 里 5 个盟约的 6 人效果还是旧数值；
- 页面上写死的事实：“权重都是 50”“143 名干员”“版本 26-11-06…”；
- 玩家攻略：调整前写的打法照样当成现行打法展示。

这份文档写的是现在怎么防住这些。

## 跟着版本走的东西，各由什么管

| 东西 | 例子 | 怎么跟上新版本 | 漏了会怎样 |
|---|---|---|---|
| 游戏数据 | 盟约效果、特质、价格、权重、领袖生命 | `npm run build:data` 从解包重建，版本块由 `scripts/build/versions.py` 按时间推出 | — |
| 代码里的游戏知识 | `traits.py` 的句式、`src/engine` 里点名盟约 / 干员的规则 | 审核闸门（下一节）把改了的实体和点名它的代码行一起列出来 | 构建失败 |
| B 级考据 | `data/curated/<赛季>/mechanics.json`、`guide-checks.json` | 同上：点名改动实体的条目会列进报告；核对后把 `asOf` 改成新版本块 | 构建失败；`asOf` 缺失或不是本赛季的版本块，校验报错 |
| 引擎算出的攻略数据 | 盟约 / 策略攻略、推荐阵容（`build:analysis`）、多盟约流派的引擎阵容（`build:multi`）、干员基础攻击和阻挡（`op_base_stats.py`） | `build:analysis` 每次构建都重算；干员数值随 `build:data` 重算；引擎阵容在版本更新流程里重算 | 校验报错（`derived-stale`）：引擎阵容不是按当前 `dataVersion` 解的，或干员数值的等级和名单对不上 |
| D 级玩家内容 | 多盟约流派、社区流派、道中运营、大盟约搭配、社区评价、攻略动态 | 按引用帖子的发帖日期自动判断写于哪个版本（`src/lib/eras.ts`），页顶写明多少条是调整前的，逐条标“调整前”；再按条目点名的盟约、干员、策略，列出调整改了其中哪些（`src/lib/impact.ts`，见下一节） | 不会漏：版本块一变，标注自动出现 |
| 页面上的数量和版本号 | 干员数、权重、组合数、数据版本 | 一律从数据算；`scripts/build/test_page_facts.py` 拦住写死的数字 | 测试失败 |

## 审核闸门

`scripts/build/review_state.py` 把每个盟约、干员、策略、装备、模式、领袖、敌人、战场、自选候选和赛季规则在上次审核时的游戏字段存在 `data/reviews/<赛季>.json`。`npm run build` 的 prebuild 会跑 `check`：游戏数据和审核时不一样，构建就失败，什么都发不出去。

```bash
python3 scripts/build/review_state.py check
python3 scripts/build/review_state.py report --out reports/version-review/x.md
python3 scripts/build/review_state.py accept --auto
python3 scripts/build/review_state.py accept bond.xxx op.char_xxx --note "核对了什么"
```

- `report` 列出每处改动的前后文本、特质解析前后的结果，以及点名它的代码行和考据条目（带 `asOf`）。
- `accept --auto` 只收“只改数字、代码和考据都没点名”的改动，这类改动页面按数据通用地读，不用人看。
- 其余的要人看：改代码或考据，再带说明 accept。文本改了的、赛季规则改了的，一律要人看。

PRTS 的文字不进闸门（它每天都在变，由 `scripts/build/prts_state.py` 处理），所以每日刷新不会被它卡住。

## 自动流程

cron 每 2 小时跑一次：

```
40 */2 * * *  flock -n …/refresh.lock gamedata_watch.py; version_update.py run
```

1. `scripts/research/gamedata_watch.py` 比对 Kengxxiao/ArknightsGameData 的最新提交和站上钉住的提交，范围是本赛季活动块、版本时间表（`autoChessData.versionInfoDict`）、本赛季干员和相关 buff 模板。结果写进 `raw/gamedata/upstream_check.json`。
2. `scripts/build/version_update.py run` 在下面两种情况下开工：上游有没审核过的差异；或者钉住的数据里提前公布的版本块已经开始，站上还显示旧的那个。它在独立的检出 `/root/prts-wei-ver` 里干活，不碰每日刷新用的主检出：
   1. 版本块要换时，先把站上现有数据存档成 `<赛季>-<旧版本块开始日 MMDD>`（`archive_season.py`），解包来源另记一条指向旧提交；
   2. 钉到新提交（`refresh_gamedata.py`），更新 `data/sources.json` 的解包来源；
   3. `build:data`（含干员数值）、`build:multi`（引擎阵容按新数据重解，引擎和数据都没变的条目沿用）、`validate:data`；
   4. 写审核报告到 `reports/version-review/<赛季>-<提交>-<版本块>.md`，再 `accept --auto`；
   5. 闸门干净：`build:multi` 再跑一遍（这期间没变就全部沿用）、`ui_worktree.sh check`、land（提交、推送、部署）。版本块换了的话，提示条改成“已更新”并链到版本变化页。
   6. 闸门不干净：检出原样留着等人核对，状态记为 waiting-review，发一次告警；版本块换了的话，主检出上挂“数据待更新”提示并部署。
3. 某一步失败会在下一轮重试，连续失败 3 次才告警，之后要 `run --force` 才会再试。上游赛季活动块整个消失或出现（新赛季），只告警，不自动处理（走 deploy.md 的“数据更新流程”）。

状态在 `~/.local/state/protocol-lab/version_update.json`，日志在同目录的 `version_update.log`。`python3 scripts/build/version_update.py status` 一次列出站上显示的版本块、钉住的提交、上游情况、上一次运行的状态和主检出的闸门。

告警由 `scripts/ops/alert.py` 发：同一件事只发一次，恢复时发一条“已恢复”。默认只写 `~/.local/state/protocol-lab/alerts.log`；环境里有 `PRTS_ALERT_TG_TOKEN` 和 `PRTS_ALERT_TG_CHAT`（放在 secrets.env）时同时发 Telegram。

夜里的视频转写（`asr.sh`）和一图流解析（`img_parse.sh`）每跑完一次调用 `scripts/ops/pipeline_health.py`：连续 3 晚一个都没成功（有失败、没有一个做成）才告警（`stall-asr` / `stall-img`），再成功一次就发“恢复了”。队列空了、agy 额度不够、被每日更新的锁挡住，都不算失败。加它是因为 2026-12-02 起 B 站整段下载回 567，日志把每次都记成“限流”，转写停了 15 晚没人发现。手动看：`python3 scripts/ops/pipeline_health.py asr --dry`。

## 调整前的攻略：改了什么

调整前写的攻略不改写，也不删：玩家当时的结论照原样展示，只在旁边写明调整动了它用到的哪些东西，成不成立留给调整后的新帖说。

- `season_diff.py --auto` 把这次调整和存档版本比对，写进 `data/derived/<赛季>/changes.json`。
- `src/lib/impact.ts` 从条目里找出它点名的盟约、干员、策略、装备 id，和 `changes.json` 对上：盟约效果改了哪几档人数、成员移出加入了谁、干员换了哪个盟约或暂离、策略初始生命和效果。条目列出 3 名以上干员时，再按调整前后的盟约归属各数一遍人数（例如“叙拉古 6→4 人”）。
- 只对调整前写的条目（按发帖日期，`eraOfItem` 不是 current）显示。列表里每条下面一行“用到 12.02 调整改过的：…”（`UpdateImpactLine`），详情页一个框列全（`UpdateImpact`），页顶的 `PreUpdateNote` 传 `impact` 后会多一句“其中 N 个用到了调整改过的…”。
- 图鉴页（盟约、干员、策略、装备、领袖和敌人、地图）顶上由 `EntityChange` 写明这次调整改了这一项什么（`entityChange`），并链到存档里调整前的同一页；新加入的写“这次调整新加入”。存档页的“看现行版本”遇到现行版本已经没有的条目（暂离的干员、不再出现的敌人），改链到列表并说明。`ui_worktree.sh check` 构建后跑 `scripts/build/check_links.py`，站内链接和图片指向不存在的页面就失败。
- 开局流程和挑指令引用同一批社区内容，标注和攻略页一致：大盟约卡片和“一般叠”标调整前并列出改动，流派行带 `VersionChip` 和 `ImpactLine`（`lib/start.ts` 的 `archetypeNotes`，挑指令经 `/ban-data` 拿到同一份），最终阵容里调整后暂离的干员按名字划掉（`leftRoster`，道中运营的阵容只写名字，`impactOf` 看不到）。`tests/start-impact.test.ts` 和 e2e 核对两边一致。
- 工具页（计算器、组合评分、叠层排行、关系图）每次构建都按现行数据重算，不会过时；另外写明调整动了什么：组合评分每组标出调整前的评级（`/derived-data` 的 `pg`/`ps`），可只看评级变了的（`?moved=1`）；叠层排行划掉调整前的层数、调整后才叠的标“新”；关系图的 `?focus=` 指向调整移除的干员时说明并链到调整前的关系图。旧数值都读存档版本自己的引擎输出（`priorPairs`、`priorStackers`），`tests/tools-impact.test.ts` 核对。
- 其他页面：PRTS 盟约记录拆成子页面后，`scripts/research/fetch_prts.py` 在页面有变化时把 `data/sources.json` 的 `src-prts-record` / `src-prts-battlefield` 改成实际抓到的最新修订（`refresh.sh` 一并提交，失败一并回滚），`validate-data.ts` 的 `source-stale` 拦截两者不一致；`build_data.py` 引用 PRTS 时写明子页面，条目页的“来源”显示该子页面自己的修订日期，来源页列出每个子页面的修订并标出调整后还没改过的（`src/lib/prts.ts`）。存档时 `version_update.py` 把解包和 PRTS 两类来源都复制一份给存档（`ARCHIVED_SOURCES`），存档继续引用它建成时的修订；已有存档补漏用 `archive_season.py --sources-only`。搜索里调整后暂离或移除的条目仍能搜到，标明并链到调整前的版本；社区流派标“调整前写的”。社区对策略的评价页逐条标调整前，并写明这次改了哪个策略。方法页“解析结果和解包参数一致”由 `test_traits.py` 的 `BlackboardAgreement` 每次检查时核对每个版本块。`tests/other-impact.test.ts` 和 e2e 核对。
- 现在接了的地方：多盟约流派列表和详情、社区流派列表和详情、道中运营列表和详情、大盟约 × 小盟约总览，盟约页和策略页里嵌的社区流派、打法变种、社区评价、叠层搭配，计算器运营规划里的经济说法（标“调整前”）。

## 人工核对（waiting-review 之后）

在 `/root/prts-wei-ver` 里：

1. 读报告。每条“要人看”的改动，对照游戏原文：
   - 特质或效果的句式变了：看 `traits.py` 的解析结果对不对，不对就改解析，`validate:data` 会把没解析出组件、却提到层数或盟约的特质报成错误；
   - 点名它的引擎规则：按新文本改，补测试；
   - 点名它的考据条目：按新数据重写结论和来源，`asOf` 改成新版本块 id（页面上会显示“按 MM.DD 调整核对”）；
   - 新增的干员：确认头像缩略图（`scripts/build/fetch_assets.mjs`）和外号。
   - 新增的干员、皮肤、装备：把 `scripts/build/build_shot_refs.mjs` 里的 `SHA` 换成素材仓库的最新提交再跑一次，截图导入才认得（缺了 `tests/shot.test.ts` 会报错）。
2. `review_state.py accept <id…> --note "…"`，直到 `check` 干净。
3. `python3 scripts/build/version_update.py resume`：把检出变基到主检出最新的提交上（每日刷新这期间提交的帖子和 PRTS 文本一起带上），重建数据，再过一遍闸门、`build:multi`、全部检查，然后 land、部署，提示条改成“已更新”。
4. 官方公告逐条对一遍版本变化页（`/<赛季>/changes/`）。提示条过一段时间手动删掉。

不要这次更新了：`version_update.py abandon`（站上的“数据待更新”提示要手动删）。

## 写新代码时

- 页面上的数量、权重、版本号从数据算，不写进文案。确实要写某个时间点的事实，写明“YYYY-MM-DD 核对时”。
- 引擎里点名某个盟约或干员的规则，闸门会靠 id 和名字找到它；别用拼音缩写之类找不到的写法另起名字。
- 能从游戏数据读出来的规则就别在代码里列名单。12.02 把【不融信念】从送装备改成第 4/7/10/13 回合送耶拉，代码里“哪些策略送干员”的名单没写它，计算器照样按买的算钱。现在构建从解包的 `preparation_start_gain_chess_from_round` 读出 `grantsUnits`，`validate:data` 的 `strategy-units` 检查数量对不上就报错。
- 新的玩家内容列表：条目里带 `sourceId` / `postId` / `date`，页面用 `PreUpdateNote`（传 `items`，再传 `impact`）和 `VersionChip` 标出调整前的条目，每条下面放 `UpdateImpactLine`，详情页放 `UpdateImpact`。条目点名实体要用 id（`bond.…`、`op.…`），名字找不到改动。
- 新的引擎派生数据，如果不是每次构建都重算，在 `_meta` 里记下 `dataVersion`，并在 `validate-data.ts` 的 `derived-stale` 检查里加上它。
- 新的 B 级考据条目要带 `asOf`。

## 检查清单

```bash
python3 scripts/build/version_update.py status
python3 scripts/build/version_update.py rehearse           # 用现有数据把 1–4 步走一遍，不发布
npm run -s validate:data && npm run -s check:versions
npx vitest run tests/versions.test.ts
python3 -m unittest scripts/build/test_version_update.py scripts/build/test_review_state.py scripts/build/test_page_facts.py
```
