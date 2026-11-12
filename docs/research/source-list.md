# 来源清单（Source Registry）

> 访问时间：2026-11-12（UTC+8）｜每条数据将通过 `sourceId` 引用本表

## 来源分级规则

| 等级 | 定义（项目约定） | 本项目中的适用对象 |
|---|---|---|
| A | 游戏内实测，或官方明确说明 | 官方公告原文；P3 及以后的实测记录 |
| B | 多个可靠来源一致 | 解包表内文本/数值，且与 PRTS 一致 |
| C | 单一可靠来源 | 仅 PRTS 有、或仅解包有的条目 |
| D | 玩家推测或未经验证 | 媒体或玩家攻略、经验结论（**不进入正式推荐**） |

> **独立性说明**：PRTS 记录页和 SquadPool 的数据都来自同一份客户端数据（版本 26-11-06-12-56-09）。它们能确认数据提取正确，但不算对“实际运行行为”的独立验证。

## 一手 / 准一手来源

| sourceId | 名称 | URL | 类型 | 版本/修订 | 用途 | 等级 |
|---|---|---|---|---|---|---|
| `src-official-0787` | 官网《[活动预告]2026感谢庆典即将开启》 | https://ak.hypergryph.com/news/0787 | 官方公告 | 发布于 2026-10-24 | 赛季名、开放时间、赛季制度、奖励 | A |
| `src-official-4915` | 官网 11-08 闭服维护公告 | https://ak.hypergryph.com/news/4915 | 官方公告 | 2026-11-08 | 规程开启 | A |
| `src-official-0786` | 官网 11-08 服务器延迟开启公告 | https://ak.hypergryph.com/news/0786 | 官方公告 | 2026-11-08 16:45 | 实际开放时间 | A |
| `src-official-5197` | 官网 11-08 维护结束公告 | https://ak.hypergryph.com/news/5197 | 官方公告 | 2026-11-08 17:45（列表时间） | 实际开放时间 | A |
| `src-official-1440` | 官网 11-01 客户端更新公告 | https://ak.hypergryph.com/news/1440 | 官方公告 | 2026-11-01 | 客户端大版本（无版本号） | A |
| `src-gd-kengxxiao` | Kengxxiao/ArknightsGameData | https://github.com/Kengxxiao/ArknightsGameData | 解包（主源） | 提交 `6f63c14e27b8`，Client 2.7.91，Data 26-11-06-12-56-09 | 全部结构化数据 | B |
| `src-gd-kengxxiao-prev` | 同上，上赛季最后快照 | 同上 | 解包 | 提交 `fe7d8d05edc3`（2026-10-24），Client 2.7.81 | 盟约（act1/act2）历史数据 | B |
| `src-gd-yuanyan` | yuanyan3060/ArknightsGameResource | https://github.com/yuanyan3060/ArknightsGameResource | 解包（校验源） | 提交 `62fe51e6cd7f`（2026-11-08） | 与主源逐字段比对，一致 | B |
| `src-prts-record` | PRTS「卫戍协议·规程/PRTS盟约记录」 | https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录 | Wiki | rev 449358（2026-11-10T04:34Z） | 盟约、策略、干员、装备、机变、敌人 | B（与解包一致） |
| `src-prts-main` | PRTS「卫戍协议·规程」 | https://prts.wiki/w/卫戍协议·规程 | Wiki | rev 450226（2026-11-11T17:53Z） | 模式、养成状态、干员名单、时间轴 | B/C |
| `src-prts-battlefield` | PRTS「卫戍协议·规程/战场一览」 | https://prts.wiki/w/卫戍协议·规程/战场一览 | Wiki | rev 449305 | 战场地图 | C |
| `src-prts-help` | PRTS「卫戍协议/帮助」 | https://prts.wiki/w/卫戍协议/帮助 | Wiki | rev 444025（2026-10-28） | 通用规则（部署顺序等）。**此页修订早于规程开服，需逐条确认是否仍适用** | C |
| `src-prts-mengyue` / `src-prts-mengyue2` | PRTS 盟约上半 / 下半记录 | https://prts.wiki/w/卫戍协议：盟约/PRTS盟约记录 等 | Wiki | rev 449018 / 449019 | 历史版本 | B |

## 二手来源（第三方工具、媒体、玩家）

| sourceId | 名称 | URL | 类型 | 说明 | 等级 |
|---|---|---|---|---|---|
| `src-squadpool` | SquadPool 盟约查询 | https://squad-pool.com/arknights-pacts | 第三方工具 | 覆盖规程；数量与解包一致；**声明数据取自 PRTS**，不算独立来源；售价、触发时机取自玩家整理的查询器 | C |
| `src-enwiki` | arknights.wiki.gg Stronghold Protocol | https://arknights.wiki.gg/ | Wiki（外服） | 外服赛季表，未收录 Regulation | B（仅用于判断外服进度） |
| `src-en-official-4434` | 国际服官网 news/4434 | https://www.arknights.global/news/4434 | 官方（外服） | 外服最新为 Alliance | A |
| `src-media-sina` | 新浪《不用等开放期了…》 | https://www.sina.cn/news/detail/5363313078961178.html | 媒体 | 变化概述 | C |
| `src-media-qianshao` | 公众号「方舟前哨」2026-11-08 | 微信文章（链接见 _agent_sources.md 5.2） | 自媒体 | 变化概述；其中“规程等级至少 15 级”已被解包数据的 20 级取代 | C |
| `src-media-gameres` | 公众号「GameRes游资网」2026-11-10 | 微信文章 | 媒体 | 变化概述 | C |
| `src-player-nga-47882557` | NGA 讨论帖 | https://bbs.nga.cn/read.php?tid=47882557 | 玩家 | 蚀刻章门槛的讨论 | D |
| `src-media-700g` 等 | 700g、网易号等攻略 | — | 媒体/玩家 | **内容是上赛季（盟约）的**，例如提到拉特兰体系。**不能用于当前版本** | D（历史） |

## 尚未使用、计划扩展的来源

- 官方 B 站/微博的规程玩法 PV 和介绍视频：用于确认新机制的官方解释。
- 解包 `battle/buff_template_data.json` 和其余 5 个 lua 热修：用于 P3 机制研究，例如加算/乘算、叠层上限的实现。
- B 站实战视频与 NGA 精华攻略：仅作为 D 级参考，帮助判断实战表现。
- `character_table` / `skill_table`：用于获取干员原本的游戏技能，P1 时抽取。
