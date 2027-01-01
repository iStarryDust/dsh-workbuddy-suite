# WorkBuddy + 豆包套件

面向 DeepSeek Harness（DSH）的社区插件：把 WorkBuddy 的账号登录、模型接入和成长中心自动化，以及豆包的账号登录、模型接入、额度看板与每日签到整合在同一个套件中。

- npm：[`@istarry/dsh-workbuddy-suite`](https://www.npmjs.com/package/@istarry/dsh-workbuddy-suite)
- 源码：[`iStarryDust/dsh-workbuddy-suite`](https://github.com/iStarryDust/dsh-workbuddy-suite)
- 许可证：MIT

## 功能

### WorkBuddy

| 能力 | 说明 |
| --- | --- |
| 账号登录 | 在 DSH 设置页使用扫码授权登录 WorkBuddy 中国区 |
| 模型接入 | 登录后可用 WorkBuddy 模型；模型选择器显示积分倍率及服务端提供的标签 |
| 每日签到 | 领取每日签到积分，连签周期第 7 天有额外奖励 |
| 自动签到与积分提醒 | DSH 启动及跨日时为已登录账号签到，并显示积分批次到期时间 |
| 热度与活跃 | 每日运行连登活跃上报，接取成长任务 |
| 猫猫旅行 | 先领取已到达的旅行奖励，再派出下一趟 |
| 连签兑换 | 7 / 14 / 28 天三档，达标后兑换 |
| 限时抽奖 | 有抽奖次数时参与限时连登抽奖 |
| 开盲盒 | 能量达到 10 点后开启，返回获得的 Buddy 皮肤 |
| 用量统计 | 按服务商 / 模型查看今日、本周、本月的 Token 用量与生成速度 |
| 今日收益 | 按来源汇总当天积分收益，跨天自动清零 |

### 豆包

| 能力 | 说明 |
| --- | --- |
| 账号登录 | 在「设置 → 豆包」打开 Chromium 窗口扫码登录，登录态单独保存在本机 |
| 模型接入 | 模型选择器提供「豆包（Doubao）」分组，可选择豆包 / DeepSeek / Kimi / GLM 等在线模型 |
| 额度看板 | 显示套餐积分与活动赠送额度及各自的到期倒计时，每 5 分钟自动刷新 |
| 每日签到 | 「天天领额度」每日可领 200 额度；支持手动领取或在卡片中开启每日自动签到（北京时间日界） |
| 账号池 | 最多保存 20 个豆包账号；当前账号额度耗尽且本轮未输出时可自动切换 |
| 多模态与生图 | 支持读图以及 Seedream 生图，需在卡片中按需勾选 |
| Agent 工具 | 提供 `doubao_growth`、`doubao_growth_status` 两个工具 |

> 豆包没有猫猫旅行、盲盒、连签兑换；其成长相关功能为每日签到、额度看板与账号管理。

## 安装

环境要求：

- 已在 DSH 0.4.0-rc.2 上验证；插件清单不设置 DSH 版本上限
- Node.js 22.19.0 及以上
- 使用豆包浏览器签到时，本机需有可用的 Chrome、Edge 或 Chromium

安装：

```powershell
dsh plugin add @istarry/dsh-workbuddy-suite
```

如需指定版本，可写完整版本号，例如 `@istarry/dsh-workbuddy-suite@1.6.1`。使用非默认 profile 时，在 `plugin` 后加 `--profile <profile>`。

安装后完整退出 DSH（包括托盘进程）并重新打开，使新插件完成加载。

### 从旧版升级

如果之前同时安装了 `@axiaohungry/dsh-llm-workbuddy` 和 `@istarry/dsh-workbuddy-growth`，请先卸载旧包，避免重复注册 `workbuddy-cn` provider：

```powershell
dsh plugin remove "@istarry/dsh-workbuddy-growth"
dsh plugin remove "@axiaohungry/dsh-llm-workbuddy"
dsh plugin add @istarry/dsh-workbuddy-suite
```

WorkBuddy 登录态保存在 DSH 凭据库中，换包本身不会主动清空已有登录态。

## 登录与配置

### WorkBuddy

1. 打开「设置 → 模型」，找到 **WorkBuddy 中国区**。
2. 点击「登录」并完成浏览器中的扫码 / 授权。
3. 返回 DSH 后，WorkBuddy 模型会出现在模型选择器中，成长中心工具也使用同一份登录态。

设置页提供账号切换、积分批次与到期时间、模型目录及登录状态等信息。

### 豆包

1. 打开「设置 → 豆包」。
2. 点击「重新登录」，在弹出的 Chromium 窗口中扫码。
3. 登录完成后，豆包模型分组和额度看板会自动刷新。

豆包的登录态与 WorkBuddy 完全分开，存储在 `~/.dsh` 下并加密保存，与 WorkBuddy 凭据互不影响。

## Agent 工具

以下工具均需先完成对应账号登录；未登录时工具会返回配置引导。

| 工具 | 参数 | 行为 |
| --- | --- | --- |
| `workbuddy_growth` | `action: run` / `status`；可选 `accountId` | `run` 执行一轮成长中心流程：签到、活跃上报、任务、旅行领奖 / 派出、开盲盒、连签兑换、抽奖；`status` 只读 |
| `workbuddy_growth_status` | 无 | 仅查看当天签到、能量、任务、旅行、抽奖与今日收益，不领取任何奖励 |
| `doubao_growth` | `action: run` / `status` | `status` 只读额度与签到状态；`run` 在今日未签到时通过本机浏览器完成签到，已签到则跳过 |
| `doubao_growth_status` | 无 | 仅查看豆包额度和每日签到状态 |

> `run` 会修改账号状态（签到、领取奖励或开启盲盒），`status` 才是不产生任何领取操作的模式。

WorkBuddy 工具返回 `summary`（中文回执）与 `report`（结构化结果）；需要登录时会返回 `needsLogin: true` 并给出登录步骤。

## 定时任务

可以在 DSH 的定时任务里定时调用工具。例如每日执行 WorkBuddy 成长中心：

```text
调用 workbuddy_growth 工具，action 设为 run，把返回的 summary 原样告诉我。
如果报告里有需要处理的条目，额外提醒我。
```

参考周期：

| 任务 | 周期 | 目的 |
| --- | --- | --- |
| 主任务 | 每天 09:00 | 签到、任务、兑换、抽奖 |
| 旅行轮询 | 每 2 小时 | 领取旅行奖励并派出下一趟，同时补签 |

已签到、已领取的条目不重复领取。豆包签到也可在「设置 → 豆包」中开启每日自动签到，或由定时任务调用 `doubao_growth` 的 `run`。

## 权限、网络与数据

- **WorkBuddy**：插件读取 DSH 凭据库中的 WorkBuddy 登录态，并访问 WorkBuddy / CodeBuddy 中国区服务完成登录、模型请求、签到和成长中心操作。
- **豆包**：插件通过浏览器扫码登录，保存设置、加密凭据和签到浏览器目录到 `~/.dsh`，并访问豆包服务完成模型列表、额度与签到请求。
- 协议数据位置：
  - 设置：`~/.dsh/dsh-connect-doubao.settings.json`
  - 凭据：Windows 下为 `~/.dsh/doubao-credentials-browser.dpapi`，其他平台为 `~/.dsh/doubao-credentials.key`
  - 签到状态：`~/.dsh/dsh-connect-doubao.checkin.json`
  - 签到浏览器目录：`~/.dsh/checkin-browser`
- 豆包集成属于第三方非官方接入，基于客户端接口实现；上游接口或风控策略变化可能导致功能失效，账号风险自负，仅供学习研究。
- 本项目与腾讯 WorkBuddy、字节跳动豆包均无官方关联，请遵守相应服务条款。

## 已知限制

### WorkBuddy

- 盲盒获得的是限定 Buddy 皮肤，不计入积分。
- 部分成长中心任务需要用户在客户端手动完成，插件会接取任务并在后续运行中检查状态。
- 国际版账号不适用本套成长中心功能。
- 同一账号的登录态由套件统一维护，不建议其他插件同时刷新同一份 session。

### 豆包

- 每日签到通过本机 Chromium 打开官方活动页完成，企业 / 飞书账号不支持该玩法。
- 豆包看板展示的套餐积分与活动赠送额度仅供查看；卡片中勾选「工作任务」模型时才会使用会员额度。
- 豆包签到使用独立的浏览器目录和登录态，不会影响 WorkBuddy 登录，也不能用 WorkBuddy 凭据登录豆包。

## 故障排查

- **找不到设置入口或工具**：完整退出 DSH 后重新打开；确认安装到了当前使用的 profile。
- **提示未登录**：按对应设置页的登录 / 重新登录引导操作。
- **模型重复或冲突**：检查是否仍安装旧的 `@axiaohungry/dsh-llm-workbuddy` 或 `@istarry/dsh-workbuddy-growth`。
- **豆包签到失败**：确认本机浏览器可启动、豆包登录未过期；若上游活动页或接口调整，可能暂时无法签到。

## 项目结构

```text
.
├── index.js                      套件入口：WorkBuddy provider、豆包 provider 与工具层挂载
├── client.js                     设置页 UI：WorkBuddy 卡片与豆包卡片
├── workbuddy-auth.js             WorkBuddy 凭据解析、token 刷新、多账号存储
├── workbuddy-web.js              WorkBuddy 设置页登录路由
├── workbuddy-credits.js          WorkBuddy 积分查询
├── workbuddy-checkin.js          WorkBuddy 签到逻辑
├── workbuddy-discovery.js        WorkBuddy 模型发现
├── workbuddy-usage*.js           WorkBuddy 用量统计
├── cli.js                        命令行自检工具
├── lib/
│   ├── growth.js                 WorkBuddy 成长中心引擎
│   ├── growth-layer.js           WorkBuddy 工具注册与登录引导
│   ├── render.js                 WorkBuddy 回执渲染
│   ├── doubao-growth-layer.js    豆包工具层
│   └── doubao-render.js          豆包回执渲染
├── doubao/                       豆包 provider、适配器、凭据、额度与第三方许可
├── docs/                         接入说明、API 与渠道分析文档
├── test/                         成长中心、活跃上报、豆包回执自检
├── cordis.patch.yml              DSH bundle 装配入口
└── package.json
```

## 开发与自检

套件为纯 JavaScript 包，无需构建即可安装。源码修改后，可使用本地目录重新安装并重启 DSH：

```powershell
dsh plugin remove @istarry/dsh-workbuddy-suite
dsh plugin add "<本地仓库绝对路径>"
```

运行语法检查和自检：

```powershell
npm run check
node test/self-check.js
node test/doubao-render-check.js
```

更多文档：

- [豆包接入说明](docs/DOUBAO.md)
- [WorkBuddy API 开发说明](docs/反向代理调用WorkBuddy-API开发文档.md)
- [CodeBuddy 渠道兼容分析](docs/2026-10-21-codebuddy-channel-analysis.md)

## 第三方代码与许可证

- WorkBuddy 模型接入与登录来自 [Axiaohungry/dsh-llm-workbuddy](https://github.com/Axiaohungry/dsh-llm-workbuddy)（MIT）；成长中心自动化是本套件自有的补充实现。
- 豆包接入来自 [Chsw-CC/dsh-connect-doubao-plus](https://github.com/Chsw-CC/dsh-connect-doubao-plus)（MIT，© 2026 Wahwayhale），其上游为 [Wahwayhale/dsh-connect-doubao](https://github.com/Wahwayhale/dsh-connect-doubao)（MIT）；签到流程设计借鉴 [Jensen0925/dsh-doubao-dock](https://github.com/Jensen0925/dsh-doubao-dock)（MIT，© 2026 Jensen0925）。
- 上游许可证与第三方声明见 [`doubao/LICENSE-plus`](doubao/LICENSE-plus) 和 [`doubao/THIRD_PARTY_NOTICES.md`](doubao/THIRD_PARTY_NOTICES.md)。

本项目采用 [MIT 许可证](LICENSE)。
