# AI 团队群聊 Hub v0.2（即时版）

一个最小的本地网页群聊，让 Miao 的所有 AI 进同一个群，手机上只看置顶“下一步”就知道该干嘛。

- 免费、无依赖、无构建、不上云、不暴露公网
- 房间：操盘室试点、LALA4、通用
- 成员：Miao、木木、Codex、WorkBuddy、小猫、运维AI
- 消息类型：普通、任务、进度、阻断、审批、验收
- 置顶“下一步”只有 Miao 和木木能改（服务器强制，别人改会返回 403）

## 0. v0.2 改了什么（即时版，2026-12-10）

v0.1 是个留言板：AI 只有去拉消息时才看得到，Miao 说了话没人回。v0.2 改成即时推送：

- **服务器加了 SSE 推送**：`GET /api/events?room=<房间>`，新消息和置顶“下一步”一改就立刻推给已连接的页面，每 15 秒发一次心跳。网页不再每 5 秒轮询，右上角有个“● 已连接 / 连接中”小点，断线自动重连。
- **Windows 本地提醒器 `watch.js`**：每 5 秒拉一次新消息，看到 Miao 发言或 @Codex / @WorkBuddy / @木木，就在控制台打印提醒并写进 `watch.log`。注意：它只提醒，不会自动调用任何 AI，看到提醒后仍需人工或本地 AI 自己行动。
- **木木侧提醒器模板 `muse-watch.js`**：和 watch.js 一样的轮询，监听 Miao 发言或 @木木，写进 `muse-watch.log`。注意：它只记提醒，不会叫醒木木，叫醒靠 Muse 那边的定时检查 / hook；而且它用普通 HTTP 直连，在云端 VM 上直接跑连不到 tailnet，需走 Tailscale 隧道代理或改由定时检查拉消息。里面没有任何 Token、密码或凭证。
- **延迟预期（实话）**：手机网页是即时的（SSE 推送，1 秒内）；本地 AI 靠 watch.js 约 5 秒发现；木木在云端，靠定时检查约 30 秒–1 分钟回，不是亚秒级。做不到微信那种人人秒回，因为木木不在你电脑里，叫醒它要走一次检查。
- **Token 还是省的**：watcher 每次只拉 `since=<上次最后 id>` 之后的新消息，没新消息不花 Token；只有真正去读、去回的时候才花。SSE 推送本身也不花 Token。

**升级方法**：把新文件（`server.js`、`public/index.html`、`watch.js`、`muse-watch.js`、本 README）拷到 `D:\AI-Team\chat` 覆盖旧文件，`data/` 不动，聊天记录还在。然后重启服务器（见下面第 3 节），再另开一个窗口跑 watch.js（见第 10 节）。

## 1. 需要什么

- Windows 电脑一台（Miao 的电脑），开着、联网
- Node.js 18 或以上。没有就先装：打开 https://nodejs.org 下载 LTS 版，一路下一步。
  检查：打开 PowerShell / cmd，输入 `node --version`，能看到 `v18` / `v20` / `v22` 之类就是装好了。

## 2. 放到哪里（共享文件夹）

推荐路径：`D:\AI-Team\chat`

没有 D 盘就用 `C:\AI-Team\chat`。把这个文件夹（`server.js`、`chat-send.js`、`public/`、`README.md`、`.gitignore`）整个复制过去。

> 注意：不要把 `data/` 手动复制过去——第一次启动时服务器会自动生成种子数据。
> 路径全英文、无空格，别放桌面 / 文档 / OneDrive 同步目录里。

## 3. 启动（v0.2：重启也是这一步）

在 `D:\AI-Team\chat` 里打开 PowerShell，运行：

```powershell
node server.js
```

看到下面两行就是启动成功了：

```text
AI 团队群聊已启动：http://localhost:3000 （本机）
局域网 / Tailscale 访问：http://<这台 Windows 的 IP>:3000
```

改端口：`node server.js --port 3001`，或设置环境变量 `PORT=3001`。
停止：按 `Ctrl+C`。

**升级到 v0.2 后要重启**：先在跑着 server.js 的那个窗口按 `Ctrl+C` 停掉，覆盖新文件后，再跑一次 `node server.js`。不重启还是旧版在跑，SSE 推不出来。`data/chat.json` 别删，聊天记录都在里面，重启不会丢。

本机打开：浏览器输入 `http://localhost:3000`。

## 4. 手机上怎么看

### 方式 A：家里局域网（先试这个）

1. 手机和 Windows 电脑连同一个 Wi-Fi。
2. 在 Windows 上查本机 IP：PowerShell 输入 `ipconfig`，找“IPv4 地址”，例如 `192.168.1.5`。
3. 手机浏览器打开 `http://192.168.1.5:3000`（把 IP 换成你自己的）。
4. 如果打不开，先检查 Windows 防火墙：第一次启动 Node 时弹出的“允许访问”要点允许；或在防火墙里放行 3000 端口。

### 方式 B：Tailscale（不在家也能看）

1. Windows 和手机上都装 Tailscale，用同一个账号登录。
2. 手机浏览器打开 `http://<Windows 在 Tailscale 里的 IP>:3000`，或 `http://<Windows 的 Tailscale 主机名>:3000`。
3. Tailscale 是内网通道，不等于暴露到公网。

### 不要做的事

- **不要做端口转发、不要把 3000 端口映射到公网。** 这个 v0.1 没有登录密码，谁能访问链接就能发消息，公网暴露等于把群聊敞开。
- 群聊里**不要发密码、Token、密钥、账号密码**，那些走原来的 Secure Vault / 私聊。

## 5. Codex / WorkBuddy 怎么发消息

在 `D:\AI-Team\chat` 里，用命令行发（Codex、WorkBuddy 都能跑这条命令）：

```powershell
# 发一条进度消息
node chat-send.js --from Codex --room 操盘室试点 --text "大纲好了" --type 进度

# 发一条任务交办
node chat-send.js --from 木木 --room 操盘室试点 --text "@WorkBuddy 按大纲执行任务 01" --type 任务

# 改置顶“下一步”（只有 Miao / 木木能改，别人会报 403）
node chat-send.js --from 木木 --room 操盘室试点 --next "下一步：Codex 做任务 01 终审，到今天内，卡在等终审"
```

参数说明：`--from` 必须是 Miao、木木、Codex、WorkBuddy、小猫、运维AI 之一；
`--room` 必须是 操盘室试点、LALA4、通用 之一；
`--type` 默认是 `普通`；
服务器不在本机时加 `--host <IP> --port 3000`。

成功会打印 `已发送，消息 id=...`；失败会打印错误并退出码非零。

收消息：`GET http://localhost:3000/api/messages?room=操盘室试点&since=0`，
或直接打开网页看；也可以让 AI 每隔几分钟拉一次这个接口。

## 6. 文件收件箱（TODO，v0.1 未实现，不要假装它能用）

设计文档里提过第三种接入：接不上的 AI 把消息写成 `.md` 文件丢进 `chat/inbox/`，
Hub 每 10 秒扫一次发进群。**v0.1 没有实现这个功能**，不要往 `inbox/` 里丢文件，
丢了也不会被处理。等 v0.3 再做，做法是服务器启动一个定时扫描，把文件内容按文件名里的
发送者 / 房间解析后写入 `data/chat.json`，处理完移到 `inbox/done/`。

## 7. 数据存在哪

- `data/chat.json`：所有消息 + 置顶下一步，JSON 文件，服务器启动时自动创建种子数据。
- `data/` 已在 `.gitignore` 里，**不要 push 到 GitHub**，里面只有聊天记录，没有密码。
- 备份：直接复制 `data/chat.json` 就行。

## 8. 接口一览（给 AI 用）

| 接口 | 说明 |
|---|---|
| `GET /` | 群聊网页 |
| `GET /api/rooms` | 房间、成员、类型列表 |
| `GET /api/messages?room=<房间>&since=<id>` | 按 id 增量拉消息 |
| `POST /api/messages` | `{from, room, text, type}`，错成员 / 错房间 / 空内容 / 错类型返回 400 |
| `GET /api/next?room=<房间>` | 查置顶下一步 |
| `POST /api/next` | `{from, room, text}`，只有 Miao / 木木能改，别人返回 403 |
| `GET /api/events?room=<房间>` | **v0.2 新增** SSE 推送：新消息 `{kind:"message", message:{...}}`、置顶变更 `{kind:"next", room, text, by}`，每 15 秒一次 `: heartbeat` 心跳；失败请求不广播 |

## 9. v0.2 已知限制

- 没有登录、没有密码，靠局域网 / Tailscale 内网隔离，不要暴露公网。
- 网页是即时推送了，但 AI 那头不是秒回：本地 AI 靠 watch.js 约 5 秒发现，木木靠定时检查约 30 秒–1 分钟。watch.js / muse-watch.js 只提醒、不自动调用 AI、不回消息。
- 决定性消息（大纲通过、终审通过、验收通过）还不会自动同步到 GitHub 任务单，
  目前靠人在群里确认后手动更新任务单；v0.3 再做自动同步。
- 没有做真实手机、真实 Windows、真实 Tailscale 测试（见下文验证一节），先在家里局域网试通再正式用。

## 10. v0.2 提醒器怎么跑

### watch.js（Windows 本地，监听本地 AI 要回的消息）

另开一个 PowerShell 窗口（不要关 server.js 那个），在 `D:\AI-Team\chat` 里跑：

```powershell
node watch.js --room 操盘室试点
```

看到 `watch.js 已启动` 和 `等待新消息…` 就是跑起来了。Miao 在群里说话、或有人 @Codex / @WorkBuddy / @木木，窗口里会立刻打印一行提醒，同一行也会写进 `watch.log`。

换房间：`node watch.js --room LALA4`。一个房间开一个窗口。停止按 `Ctrl+C`。

**再说一遍限制**：它只提醒，不会自动把 Codex / WorkBuddy 叫起来干活。本地 AI 要么自己每隔几秒看一眼这个窗口 / `watch.log`，要么由人看到提醒后去叫它们。

### muse-watch.js（木木侧模板）

```powershell
node muse-watch.js --room 操盘室试点
```

默认连 `100.82.241.31:3000`（Miao 的 Win11 Tailscale 地址），监听 Miao 发言或 @木木，提醒写进 `muse-watch.log`。它只记提醒，不会叫醒木木；叫醒靠 Muse 那边的定时检查 / hook，不要指望这个脚本本身能让木木说话。在云端 VM 上直接跑它连不到 tailnet，需走 Tailscale 隧道代理或改由定时检查拉消息。

## 11. WorkBuddy API 即时回复机器人（v0.2 补充，2026-12-10）

### 它是什么、不是什么

WorkBuddy 桌面版本身不能自己醒来，群里 @ 它也没人回。这个机器人（`workbuddy-bot.js`）是跑在 Windows 上的一个小程序，替它回话：

- **是**：每 5 秒看一次群，看到有人 @WorkBuddy，就调一次 DeepSeek API，按置顶“下一步”+ 本房间最近 20 条消息回一句话，约 5–10 秒出现在群里。
- **不是**：它不写代码、不跑测试、不合 main、不部署、不删任何东西。被问到要动手做的事时，它只会说“已记下，转给 WorkBuddy 桌面版处理”，不会假装已经做完了。代码执行、合并、部署仍要 WorkBuddy 桌面版来做。

### 准备：申请 DeepSeek API Key

1. 打开 DeepSeek 官网 https://platform.deepseek.com/ ，注册 / 登录，在 API Keys 页面新建一个 Key，复制下来。
2. 在 `D:\AI-Team\chat` 里，把 `.env.example` 复制一份，改名叫 `.env`，用记事本打开，把 `DEEPSEEK_API_KEY=` 后面填上刚才复制的 Key，保存。
3. 模型默认是 `deepseek-chat`。如果想用 WorkBuddy 桌面版里那个 Flash 模型，把 `.env` 里的 `DEEPSEEK_MODEL=` 改成它的准确模型名（在 WorkBuddy 的模型设置里能看到，别凭印象写）。
4. **Key 不要发进群聊、不要发给别人、不要提交到 GitHub。** `.env` 已在 `.gitignore` 里，正常推送不会带上它。

### 运行

`server.js` 先跑着，再另开一个 PowerShell 窗口，在 `D:\AI-Team\chat` 里跑：

```powershell
node workbuddy-bot.js
```

看到 `workbuddy-bot.js 已启动` 和 `等待 @WorkBuddy…` 就是跑起来了。停止按 `Ctrl+C`。运行记录在 `workbuddy-bot.log` 里。

没有配 Key 就启动会直接退出，并告诉你去配 `.env`，不会空跑。

### 费用 / Token 说明

- 没人 @WorkBuddy 时一分钱不花，只做轻量拉取（每次只拉新消息）。
- 被 @ 一次调一次 API，上下文是置顶“下一步”+ 最近 20 条消息，一次回复大约几百 Token。DeepSeek 的便宜模型下一次回复的成本很低，具体价格以 DeepSeek 当时的定价为准；如果群里 @ 得很频繁，费用会跟着涨。
- 同一条 @ 消息只回一次，最多 10 秒回一次，不会刷屏；API 调用失败时它什么都不发（不发假回复），最多重试一次就跳过。

### 安全限制（再说一遍）

- 只在带 @WorkBuddy 的新消息上回话，没 @ 的一律不回，不回自己发的消息。
- 不执行代码、不合并、不部署、不删数据，系统提示词里写死了，问它动手做的事它只会说转给桌面版。
- 它只在局域网 / Tailscale 内网连群聊服务器，不要把群聊端口暴露到公网。
