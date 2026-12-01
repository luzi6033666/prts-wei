# 卫戍协议研究所

明日方舟「卫戍协议·规程」的数据图鉴和攻略站：<https://prts.luzi66.de>

## 反馈

数据不对、攻略里的说法有误、页面显示有问题，或者想要什么功能，欢迎[提 issue](https://github.com/luzi6033666/prts-wei/issues/new/choose)。
网页每一页底部都有“这一页有错？”的链接，点进来会自动填好页面地址。报数据问题时附上游戏内截图、PRTS 页面或原帖链接，核对起来最快。

## 站里有什么

- **开局**：照游戏的开局简报填模式、地图、领袖和缺席的盟约，再挑大盟约、看流派。
- **攻略**：玩家攻略整理、多盟约流派、道中运营，以及每天从新帖里摘出的攻略动态。这部分是玩家经验和引擎推算，没有实测。
- **图鉴**：盟约、干员、策略、装备、自选干员、敌人、地图、机变、模式，都来自游戏数据。
- **工具**：阵容计算器、组合评分、叠层排行、关系图。

## 数据从哪来

- 游戏数据取自解包仓库 [Kengxxiao/ArknightsGameData](https://github.com/Kengxxiao/ArknightsGameData)（固定提交），并和 [PRTS](https://prts.wiki/) 逐条核对。
- 带公式的盟约效果等文本取自 PRTS。
- 攻略区的结论由程序从森空岛、B 站的帖子和视频里抽取，每条都附原帖引文，引文逐字核对过。
- 原始语料（帖子全文、评论、视频语音转写、一图流识别结果、新闻网页）是别人的内容，不放在这个仓库里。所以 `raw/community` 和 `raw/agent_sources` 在这里不存在，依赖它们的几项测试会自动跳过。

每一项数据的出处和可信度见站内的[来源页](https://prts.luzi66.de/sources/)。

## 目录

| 路径 | 内容 |
|---|---|
| `src/` | Next.js 站点（静态导出） |
| `src/engine/` | 攻略引擎：盟约激活、叠层估算、阵容搜索、组合评分 |
| `data/seasons/` | 由游戏数据生成的各赛季数据 |
| `data/curated/` | 机制研究、玩家攻略整理、攻略动态 |
| `data/derived/` | 引擎算出的阵容和排行 |
| `scripts/build/` | 数据生成和检查脚本 |
| `scripts/research/` | 抓取帖子、抽取结论的流水线 |
| `docs/` | 算法说明、部署说明、各阶段报告 |
| `DESIGN.md` | 界面设计规范 |

## 本地运行

需要 Node 22.12 以上和 Python 3。

```bash
npm ci
npm run dev      # 开发服务器
npm test         # 引擎测试和数据检查
npm run build    # 静态构建，输出到 out/
```

重新生成游戏数据（`npm run build:data`）需要解包仓库的文件，见 [docs/deploy.md](docs/deploy.md)。

## 版权与许可

- 代码（`src/`、`scripts/`、`tests/` 和配置文件）按 [MIT 许可](LICENSE) 开源。MIT 只管代码，下面这些内容不在其中（见 [NOTICE.md](NOTICE.md)）。
- 游戏内容、名称和美术素材的版权归上海鹰角网络。站内只用小尺寸缩略图，不用立绘原图。
- 来自 PRTS 的文本按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 使用，改写和拆分后的部分同样适用这个许可。
- 攻略区引文的版权归原作者，页面上都注明了出处。作者不希望被收录的，提 issue 即可，会尽快删除。
