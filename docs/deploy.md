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

## 原始语料（不在公开仓库里）

帖子全文、评论、视频语音转写、一图流识别结果、新闻网页这些第三方原文放在私有仓库 `prts-wei-raw`。服务器上 `raw/community` 和 `raw/agent_sources` 是指向 `/root/prts-wei-raw/` 对应目录的符号链接（UI 工作目录 `/root/prts-wei-ui` 也一样，`ui_worktree.sh setup` 会建好）。每日更新 `scripts/research/refresh.sh` 把新语料提交、推送到那个仓库，主仓库只提交整理后的数据。公开前的完整历史（含语料）保存在私有仓库 `prts-wei-archive`。

## 本地预览

```bash
npx serve out   # 或：cd out && python3 -m http.server 8080
```