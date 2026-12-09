# 虚拟操盘室 · 虚构教学游戏

这是 Muse 空间版的**备份重建**：按功能规格从头写的独立可运行项目，不是逐字节复制原代码。
带账号的在线版仍在 Muse 里跑；**本备份不含任何真实用户账号数据**，`data/` 目录初始为空，新注册的账号才会写入本地。

## 玩法速览

玩家是 BOSS，操盘虚构股票「脑机未来」（开局现金 8000 万 + 200 万股底仓，每名下单员 50 万股）。
4 名下单员：阿强（扫货）、小丽（盘口）、老陈（砸盘）、阿杰（放消息）；
8 种指令：扫货拉升、打压砸盘、出货派发、洗盘震仓、封单托底、挂墙压价、放利多消息、放利空消息。
分时 / 日K（59 天虚构历史 + 今日实时）、MA5/10/20、成本线、五档盘口、弹幕、止损地图、6 板块 24 只个股联动、机器单拆单、监管风险到 100 立案罚没。

⚠️ **纯属虚构教学**：所有股票、板块、人物均为虚构。现实中操纵股价、内幕交易、散布虚假信息均属违法，游戏中标明「现实违法」的手法切勿在真实市场使用。

## 本地运行

```bash
cd virtual-dealing-room
node server.js
# 打开 http://localhost:3000
```

- 无需 `npm install`：后端只用 Node 内置模块（`http` / `fs` / `crypto`），前端无任何外部 CDN 资源，离线也能打开。
- 需要 Node.js 18+（已用 Node v24 验证）。
- 账号：邮箱或手机号 + 密码注册登录，不发验证码，**请记住密码**；进度按账号保存在后端 `data/users.json`，换设备登录接着玩；可改密码、重置进度、退出登录。密码为 sha256 加盐哈希存储，绝不明文。
- 端口：默认 3000，可用 `PORT=8080 node server.js` 改端口。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/register` | `{account, password}` 注册并返回 token |
| POST | `/api/login` | `{account, password}` 登录并返回 token、`hasSave` |
| POST | `/api/save` | `{token, state}` 保存进度 |
| GET | `/api/load?token=…` | 读取该账号存档 |
| POST | `/api/change-password` | `{token, oldPassword, newPassword}` |
| POST | `/api/reset` | `{token}` 清空存档、从第 1 天重开 |
| POST | `/api/logout` | `{token}` 注销会话 |

## 文件清单

- `server.js` — Node 静态服务 + 账号/存档 API（无依赖）
- `public/index.html` — 页面结构
- `public/app.js` — 游戏逻辑（指挥台、板块联动、机器单、存档、账号）
- `public/engine.js` — 确定性种子价格引擎（买卖真实影响价格）
- `public/style.css` — 样式（含手机端响应式 + 底部操作区）
- `package.json` — `start` 脚本为 `node server.js`
- `data/` — 本地存档目录（`users.json`，初始为空，不含真实用户数据）
