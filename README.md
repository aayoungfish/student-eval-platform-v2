# student-eval-platform

2026-wtxx-student-score-calculate
学生评价平台：四年级积分计算、段位排名、座位分组、抽奖系统。

## 项目结构

- `web/index.html` — 页面入口，多文件静态版（部署用这个）
- `web/js/` — 按模块拆分的原生 JS（constants / state / utils / storage / points / ranking / groups / lottery / settings / tabs / main）
- `web/css/` — 样式
- `web/_cloud-data.json` — 三年级名单与封存成绩的本地备份
- `web/assets/rewards/` — 奖励展示图片
- `.github/workflows/pages.yml` — GitHub Pages 部署
- `render.yaml` — Render 静态站蓝图

## 数据存储机制

1. **本机**：每次改动写入 `localStorage`（key `student-eval-platform-data-v1`），不依赖网络。
2. **云端**：阿里云 OSS `student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json`，`PUT` 保存、`GET` 加载。
3. **离线文件**：导出 / 导入 JSON 文件，用 U 盘、微信等传递，全程不访问外网。
4. **同源快照**：可选的 `web/data.json`，只访问网站自己的域名。

注意：加载 / 导入会用来源数据**覆盖本机当前数据**，界面上已加二次确认。云端是"最后一次成功保存"的快照，多设备混用时请固定一台为主设备，或用导出的文件传递。

## 改动记录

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

- 让学校信息中心把 `student-score-cal.oss-cn-hangzhou.aliyuncs.com` 加入白名单 —— 一劳永逸，但要走流程。
- 若要把读写彻底改成同源，需要给站点加一个后端接口（如 Render 改 Node 服务代理 OSS）；当前 `render.yaml` 是纯静态，且 `/* -> /index.html` 的 rewrite 可能让 `/data.json` 返回首页，采用同源快照前需先确认。
- **隐私提醒**：OSS 对象当前是公共读 + `Access-Control-Allow-Origin: *`，任何知道 URL 的人都能下载全班学生姓名与成绩。若 `web/data.json` 放进公开仓库同样如此，请谨慎评估。
