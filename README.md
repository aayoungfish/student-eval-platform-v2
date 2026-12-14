# student-eval-platform

2026-wtxx-student-score-calculate
学生评价平台：四年级积分计算、段位排名、座位分组、抽奖系统。

## 项目结构

- `web/index.html` — 页面入口，多文件静态版（部署用这个）
- `web/js/` — 按模块拆分的原生 JS（constants / state / utils / storage / points / ranking / groups / lottery / settings / tabs / main）
- `web/css/` — 样式
- `web/_cloud-data.json` — 三年级名单与封存成绩的本地备份
- `web/assets/rewards/` — 奖励展示图片
- `server/index.js` — 同源数据服务（零依赖 Node HTTP：静态页面 + `/api/*` 代理 OSS）
- `.github/workflows/pages.yml` — GitHub Pages 部署（纯静态，自动回退 OSS 直连）
- `render.yaml` — Render Blueprint（Node Web Service，推荐主入口）

## 数据存储机制

1. **本机**：每次改动写入 `localStorage`（key `student-eval-platform-data-v1`），不依赖网络。
2. **同源服务（推荐）**：浏览器只请求 `./api/data`，由 `server/index.js` 转发到阿里云 OSS。校园网只需放行站点域名。
3. **OSS 直连（回退）**：纯静态部署（GitHub Pages）上，浏览器直接 `PUT/GET` `student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json`，校园网需放行该域名。
4. **离线文件**：导出 / 导入 JSON 文件，用 U 盘、微信等传递，全程不访问外网。
5. **同源快照**：可选的 `web/data.json`，只访问网站自己的域名。

页面初始化时探测 `./api/health`：成功即走同源服务，失败自动回退 OSS 直连；也可在 `constants.js` 的 `mode` 强制指定 `"api"` / `"oss"`。

注意：加载 / 导入会用来源数据**覆盖本机当前数据**，界面上已加二次确认。云端是"最后一次成功保存"的快照，多设备混用时请固定一台为主设备，或用导出的文件传递。

## 改动记录

### 2026-12-14（晚）— 上线「带后端的同源版本」

**目标**：校园网只放行站点域名，浏览器不再直连 OSS；由服务端代理读写，**线上地址保持不变**。

- 新增 `server/index.js`：零依赖 Node HTTP 服务（Node 18+ 内置 `fetch`），同时提供
  - 静态页面（`web/` 目录，带路径穿越防护）
  - `GET /api/health` 健康检查，前端靠它识别部署环境
  - `GET /api/data` 转发 OSS 读取，校验响应是合法 JSON 后才返回
  - `PUT|POST /api/data` 校验请求体含 `classes` 后转发 OSS 写入，避免写坏云端数据
  - 可选 `WRITE_TOKEN` 环境变量：设置后写入需带 `X-Data-Token` 头
  - 环境变量 `PORT` / `OSS_URL` / `OSS_TIMEOUT_MS`
- `render.yaml`：服务名保持 `student-eval-platform-v2`（地址不变，校园网白名单无需改），类型由 `static` 改为 `node` Web Service，`startCommand: node server/index.js`，`healthCheckPath: /api/health`。
- 前端自动双通道：`constants.js` 增加 `mode: "auto"`、`dataApiUrl`、`apiHealthUrl`、`apiWriteToken`、`apiTimeoutMs`；`storage.js` 新增 `detectDataMode()` 与 `endpoint()`，读写按模式选地址；`main.js` 初始化时先探测；`index.html` 增加「数据通道」状态条。**同一份代码部署到 Render（Node）与 GitHub Pages（纯静态）都能工作。**
- 同源模式超时 25 秒（Render 免费版闲置会休眠，首次请求可能冷启动）；错误提示区分「服务启动中」与「校园网拦截 OSS」。

**验证**：12 项后端接口测试（健康检查、静态文件、路径穿越、GET/PUT 转发、非法 JSON 与缺字段拒绝、口令保护）全部通过，测试用本地 mock OSS，**未触碰真实云端数据**；前端模拟「有同源服务 / 纯静态 / 强制 api」三种环境，请求路径均符合预期；12 个 JS 文件 `node --check` 通过。

**部署注意**：

1. 推到 `site-v2/main` 后 GitHub Pages 仍会更新为纯静态版（自动回退 OSS 直连，功能不受影响）；**主入口改用 Render 地址** `https://student-eval-platform-v2.onrender.com/`。
2. Render Blueprint 把同名服务从 Static Site 改为 Web Service，Dashboard 可能出现「服务类型变更」提示，需手动确认；若无法原地转换，删除旧静态服务后重新关联 Blueprint（名称仍用 `student-eval-platform-v2`）。
3. Render 免费版闲置约 15 分钟会休眠，首次打开可能等 30–60 秒，页面会提示「服务可能正在启动」。
4. 隐私：OSS 对象仍是公共读写，`/api/data` 默认也无需认证。可在 Render 设置 `WRITE_TOKEN`，并同步填写 `constants.js` 的 `apiWriteToken`。

### 2026-12-14 — 修复校园网下「加载数据」OSS 报错的定位与离线兜底

**排查结论**：从公网实测 OSS 地址，`GET` 返回 200（约 192 KB 有效 JSON）、`Access-Control-Allow-Origin: *`，`OPTIONS` 预检也允许 `GET/PUT` 与 `content-type, authorization` 头。即 OSS 权限、CORS、数据文件均正常，代码中的 URL 无误。校园网点「加载数据」报错，基本可判定为**校园网未放行 `*.aliyuncs.com` 域名**（或 DNS 污染 / HTTPS 中间人证书不被信任），不是网站配置问题。

**代码改动**：

- `web/js/storage.js`
  - 重写错误提示：区分「连接被阻断 / DNS / 证书」「超时」「HTTP 状态码」「响应不是 JSON」，不再把所有 `Failed to fetch` 一律归咎于 CORS（原提示会误导排查）。
  - `fetch` 加超时（默认 8 秒），避免校园网挂住连接时页面一直转圈；`GET` 加 `cache: no-store`。
  - 新增「导出数据文件」「从文件导入」「使用站点附带快照」三个离线 / 同源通道，覆盖前均有二次确认。
  - `ensureOssConfig()` 改为只补齐缺失字段，不再每次用默认配置整体覆盖。
  - 保存失败时明确告知"数据已保存在本机，可导出带走"。
- `web/js/constants.js`：新增 `sameOriginSnapshotUrl`、`requestTimeoutMs` 配置。
- `web/index.html`：系统设置 → 数据同步区新增三个按钮 + 隐藏文件输入框，补充校园网说明与离线用法。

**验证**：11 个 JS 文件 `node --check` 全部通过；按钮 id 引用齐全；用最小运行环境模拟「Failed to fetch / 超时 / 403 / 正常 / 快照 404 / 导出」六条路径，提示与行为均符合预期。

**仍需人工决策的事项**（未擅自改动）：

- ~~给站点加后端做同源代理~~ → 已于 2026-12-14 晚实现，见上方改动记录；剩下的只是 Render 侧确认服务类型变更。
- 让学校信息中心把 `student-score-cal.oss-cn-hangzhou.aliyuncs.com` 加入白名单 —— 可作为 GitHub Pages 纯静态版的补充，但改用同源服务后已非必需。
- **隐私提醒**：OSS 对象当前是公共读 + `Access-Control-Allow-Origin: *`，任何知道 URL 的人都能下载全班学生姓名与成绩。若 `web/data.json` 放进公开仓库同样如此，请谨慎评估。
