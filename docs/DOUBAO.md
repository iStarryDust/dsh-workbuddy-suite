# 豆包接入（融合进 dsh-workbuddy-suite）

## 来源与许可证

| 来源 | 许可证 | 用到的部分 |
| --- | --- | --- |
| [Chsw-CC/dsh-connect-doubao-plus](https://github.com/Chsw-CC/dsh-connect-doubao-plus) `1.4.0`（MIT，© 2026 Wahwayhale） | MIT | 豆包 provider（登录、模型目录、shim、adapter、额度、签到、账号池、设置卡片），预构建产物整体融合 |
| [Wahwayhale/dsh-connect-doubao](https://github.com/Wahwayhale/dsh-connect-doubao)（MIT） | MIT | plus 的上游，经 plus 一并带入 |
| [Jensen0925/dsh-doubao-dock](https://github.com/Jensen0925/dsh-doubao-dock)（MIT，© 2026 Jensen0925） | MIT | 浏览器驱动签到的设计；经 plus 的 `THIRD_PARTY_NOTICES.md` 带入 |

许可证原文与第三方声明放在 `doubao/LICENSE-plus`、`doubao/THIRD_PARTY_NOTICES.md`。

## 文件构成

```
doubao/
  provider.js                豆包 provider 入口（从 plus 的 lib/index.js 改名而来），做了两处融合修补
  doubao-adapter-*.js        adapter + pi-ai provider 装配
  doubao-status-*.js         路由、shim、签到、额度视图（文件末尾追加了 readDoubaoCheckin / claimDoubaoCheckin 导出）
  doubao-store-*.js          凭据、设置存储、额度引擎、模型目录
lib/
  doubao-growth-layer.js     两个 agent 工具：doubao_growth / doubao_growth_status
  doubao-render.js           回执渲染（纯函数，可单测）
```

套件 `client.js` 里嵌入了 plus 的浏览器卡片（`createDoubaoClientModule`），挂载时：
- 设置页左侧多一个「豆包」导航项，卡片包含：额度看板、签到按钮与自动签到开关、
  登录 / 重新登录、账号池、模型勾选、生图与用量。
- 模型选择器里的豆包分组来自豆包 provider 自己注册的 adapter。
- 与 WorkBuddy 卡片在同一设置页并排存在；豆包卡片失败只 `console.error`，不影响 WorkBuddy。

## 融合时做的改动

1. **端点统一改名**：豆包前后端的 HTTP 路由前缀从 `/plugins/dsh-connect-doubao-plus`
   改为 `/plugins/dsh-workbuddy-suite-doubao`，避免与其他插件（甚至与单独安装的
   dsh-connect-doubao-plus 本体）冲突。
2. **settingsNs 复用**：`applyDoubaoProvider` 接收套件传入的 `settingsNs`（WorkBuddy 的
   设置命名空间），不另行注册 settings presentation。
3. **model discovery 用独立命名空间**：`settingsNs + ":doubao"`，不和 WorkBuddy 的
   `settingsNs` 撞车。
4. **新增导出**：`doubao-status-*.js` 末尾 `export { readDoubaoCheckin, claimDoubaoCheckin }`，
   `provider.js` 末尾 `export { readDoubaoCheckin, claimDoubaoCheckin }`，供豆包工具层调用。
5. **client 标识改名**：嵌入的豆包客户端 `name`、样式元素 id、设置命名空间都改为
   `dsh-workbuddy-suite-doubao*`。

## 配置与数据位置

豆包沿用 plus 自己的设置文件与凭据，**不经过套件的 cordis config**：

- 设置：`~/.dsh/dsh-connect-doubao.settings.json`
  （字段：`enabledModelIds` / `toolEmulation` / `profileDir` / `autoCheckin` /
  `projectId` / `projectName` / `imagegenPort` / `imagegenToken`）
- 凭据：`~/.dsh/doubao-credentials-browser.dpapi`（Windows DPAPI；
  其他平台 `~/.dsh/doubao-credentials.key` 的 AES-256-GCM）
- 签到状态：`~/.dsh/dsh-connect-doubao.checkin.json`；签到浏览器目录 `~/.dsh/checkin-browser`

卡片读写的 `__save` 路由只允许改 `enabledModelIds` / `toolEmulation` / `autoCheckin` 三个字段，
其余字段可直接编辑设置文件。

## 工具

| 工具 | 参数 | 作用 |
| --- | --- | --- |
| `doubao_growth` | `action: run / status` | `status` 只读额度 + 签到面板；`run` 在今日未签到时用浏览器完成一次签到，再读额度 |
| `doubao_growth_status` | 无 | 只读专用 |

`action=run` 的时序：先 `readDoubaoCheckin()`，只有 `outcome=pending`（今天还没领）才调用
`claimDoubaoCheckin()`；`already` / `needs_login` / `no_task` 都不重复打。

## 验证范围

- `npm run check` 对套件入口、豆包 provider、豆包工具层、client.js 等文件进行语法检查。
- `node test/doubao-render-check.js` 覆盖额度、签到状态与汇总回执渲染。
- 嵌入的豆包客户端工厂在 Node `vm` 沙盒中加载并调用 `apply`，注册了 5 个槽位
  （`plugins.bundle.config`、`plugins.row.config`、`settings.section`、
  `conversation.input.model.label`、`conversation.input.right`）。
- 插件已在 DSH 0.4.0-rc.2 中加载，并注册了 `doubao_growth` 与 `doubao_growth_status`。
- 真实豆包账号的扫码登录、额度读取与签到依赖本机账号和上游服务，需在设置页完成登录后按实际账号环境验证。
