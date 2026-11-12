# 卫戍协议研究所（Arknights Protocol Lab）

明日方舟「卫戍协议·规程」【序列Ⅰ】数据库、机制研究与攻略决策平台。只覆盖国服；历史赛季（盟约上、下半）仅供对比。

- **数据层**：从解包数据（Kengxxiao/ArknightsGameData 固定提交）与 PRTS 原始存档，由脚本自动生成。每条数据带来源、可信度、核实日期。
- **机制层**：`data/curated/`，机制研究条目，结论分为确认 / 推断 / 未知三档。
- **推导层**：`data/derived/`，由攻略引擎生成，整体为 D 级，页面统一标注。

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run build:data` | raw → data/seasons |
| `npm run validate:data` | 数据质量检查，生成 reports/validation/report.md |
| `npm run build:analysis` | 预计算攻略产物 |
| `npm test` | 引擎测试 |
| `npm run dev` / `npm run build` | 开发 / 静态构建（输出到 out/） |
| `npm run deploy` | 部署到 Cloudflare，见 docs/deploy.md |

## 文档

| 文档 | 内容 |
|---|---|
| docs/research/ | 版本核实、来源清单、完整性、版本差异、机制研究 |
| docs/algorithm.md | 攻略引擎算法说明 |
| docs/reports/P0 ~ P7 | 阶段报告 |

## 版权

游戏数据、名称版权归鹰角网络所有。本站不使用官方图片素材。
