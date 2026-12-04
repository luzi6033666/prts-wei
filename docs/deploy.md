# 部署说明

站点是纯静态导出（`next.config.mjs`：output 为 export，trailingSlash 为 true），部署到 Cloudflare Workers 静态资源。

## 构建

```bash
npm ci
npm run build        # prebuild 会先运行 validate:data（有错误即中止）和 build:analysis（约 1 分钟）
```

产物在 `out/` 目录。

## 部署到 Cloudflare（prts.luzi66.de）

token 需要账户级 Workers Scripts:Edit 权限。2026-11-12 实测：这一项权限就足以完成部署并绑定自定义域名，无需 DNS 或 Pages 权限。

```bash
npm run deploy   # 自动读取 ~/.config/protocol-lab/secrets.env（CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID）
# 或手动：export CLOUDFLARE_API_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=<id>; npx wrangler deploy
```

凭据文件位于仓库之外（权限 600），不会提交。GitHub 推送通过仓库本地的 credential helper 从同一文件读取 GITHUB_TOKEN。

说明：

- 需要 Node 22.12 以上（vitest 5、wrangler 4 的要求）。meow 的系统 Node 仍是 20，本项目用装在 `~/.local/node22` 的 Node 22：手动操作前先 `export PATH=/root/.local/node22/bin:$PATH`；定时任务脚本已自带。
- 404 由 `not_found_handling: 404-page` 处理。

## 数据更新流程（新序列或游戏更新）

1. 运行 `scripts/extract_autochess.py`：把其中固定的提交哈希改为新的解包提交，然后重新抽取。
2. 重新抓取 PRTS 页面到 `raw/*.wiki`（m.prts.wiki API），运行 `scripts/research/parse_prts.py`。
3. 在 `scripts/build/build_data.py` 的 SEASONS 中新增一个赛季条目。旧赛季保留，用于历史对比。
4. 依次运行 `npm run build:data`、`npm run validate:data`、`npm test`、`npm run build`，最后部署。

## 赛季中途的平衡调整（例：2026-12-02 规程序列Ⅰ更新调整）

由 `scripts/build/version_update.py` 自动处理：每 2 小时比对一次上游解包仓库，有新提交或新版本块开始时，在 `/root/prts-wei-ver` 里存档旧数据、钉到新提交、重建数据、写审核报告。只改了没人点名的数字就直接上线；有要人看的改动就停下来告警，站上挂“数据待更新”。完整流程、人工核对的做法和写新代码时的规矩见 [version-workflow.md](version-workflow.md)。

脚本做不了、要人做的：

- 对照官方公告逐条核对版本变化页（`/<赛季>/changes/`，由 `season_diff.py --auto` 生成）。
- PRTS 通常晚几天才更新。`prts_state.py` 按版本块自动判断哪些条目的 PRTS 文本已经过时，过时的改用游戏原文；PRTS 跟上后每日刷新会重新抓取。
- 离开名单的干员仍会出现在调整前写的攻略里：`nicknames.py` 从存档里认出他们，页面上的干员链接指向存档版本并标“已暂离”。
- “已更新”提示条过一段时间从 `data/notice.json` 删掉。

## 原始语料（不在公开仓库里）

帖子全文、评论、视频语音转写、一图流识别结果、新闻网页这些第三方原文放在私有仓库 `prts-wei-raw`。服务器上 `raw/community` 和 `raw/agent_sources` 是指向 `/root/prts-wei-raw/` 对应目录的符号链接（UI 工作目录 `/root/prts-wei-ui` 也一样，`ui_worktree.sh setup` 会建好）。每日更新 `scripts/research/refresh.sh` 把新语料提交、推送到那个仓库，主仓库只提交整理后的数据。公开前的完整历史（含语料）保存在私有仓库 `prts-wei-archive`。

## 本地预览

```bash
npx serve out   # 或：cd out && python3 -m http.server 8080
```