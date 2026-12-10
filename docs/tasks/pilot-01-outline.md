# 试点 01 执行大纲：每日同盘禁止提前结算

## 目标与边界

仅修复计分局在未完成 48 tick 时可结算的问题。服务端为最终裁决；不修改计分公式、`ARENA_TICKS`、每日一次规则、练习盘或 `data/`。

## 修改点

1. `server.js:295`（`POST /api/arena/settle`，`s.done` 检查之后）
   - 增加 `s.tick < ARENA_TICKS` 的提前返回，计算 `ARENA_TICKS - s.tick`。
   - 返回 HTTP `409`，例如：`{ ok: false, error: "48 tick 打满才能结算，还剩 X tick" }`。
   - 此检查必须位于 `s.done = true`、`arenaScore()`、写入 `d.runs`、积分变更、竞猜结算、`hallPush()` 之前，确保拒绝请求完全无副作用。

2. `public/app.js:1329-1341`（`renderArenaPlay`）
   - 仅在计分局已打满 48 tick 时渲染结算按钮；未打满时改为不可点击的状态文字：`还剩 X tick，打满后自动结算`。
   - 练习盘保持现状：其提前退出仍由 `arenaSettle()` 的 practice 分支处理。

3. `public/app.js:1357`（`arenaAction`）
   - 保持 `j.done` 后自动调用 `arenaSettle()` 的既有路径不变；这就是打满 48 tick 后唯一正常结算入口。
   - `arenaSettle()` 仍保留服务端错误提示，作为客户端状态过期、重复点击或绕过界面的兜底。

## 拒绝响应契约

- 条件：已登录、有今日对局、尚未结算，且 `tick < 48`。
- 响应：HTTP `409`；JSON 为 `{ ok: false, error: "48 tick 打满才能结算，还剩 X tick" }`，`X = 48 - tick`。
- 拒绝后必须不改变：`s.done`、`d.runs`、`store.points`、竞猜的 `resolved/won` 状态、竞猜奖励、大厅结算播报。
- 保持既有优先级：未登录 `401`；无对局 `400`；已结算 `409`（`已结算过`）；满足 48 tick 才进入原结算逻辑。

## 回归风险与检查点

| 范围 | 风险 | 检查点 |
|---|---|---|
| 练习盘 | 误把本地练习盘锁到 48 tick | 未打满点“退出”仍回到每日同盘，且不计分。 |
| 观战竞猜 | 提前结算原本会错误触发竞猜 | 未打满拒绝后竞猜不结算；打满后原有 `+20` 逻辑照常执行。 |
| `/api/arena/replay` | 可能读取不完整对局 | 被拒绝对局不生成 `runs`，无回放；完成对局仍有全路径与买卖记录。 |
| `/api/arena/board` | 可能出现提前成绩或积分 | 未完成对局不在今日榜/积分榜；完成后只出现一次。 |
| 自动结算 | UI 改动阻断正常结算 | 第 48 次 action 返回 `done: true` 后仍自动结算一次。 |

## 验收清单

1. 注册账号 A，`POST /api/arena/start`，在 tick `0` 调 `POST /api/arena/settle`：HTTP `409`，错误含“还剩 48 tick”；随后仍可 action。
2. A 推进至 tick `10` 和 `47` 分别调用 settle：均 HTTP `409`，错误分别含剩余 `38`、`1` tick；检查 `/api/arena/board`，无 A 的成绩且积分未增加。
3. A 推进第 48 tick：前端自动结算一次成功；返回的 score、ret、maxDD、trap 与原公式一致；再次 settle 返回 HTTP `409` 和“已结算过”。
4. 使用未开局账号 B 调 settle：仍为 HTTP `400`、`今日无对局`，不产生积分或榜单记录。
5. 练习盘未打满时退出：不写入排行榜、不影响 A 的计分局资格；帮派、观战竞猜、账号存档和单机玩法冒烟通过。

## 明确禁止

- 不改 `1000 * (1 + ret) - maxDD * 500 + trap` 计分公式。
- 不改 `ARENA_TICKS = 48`、每天一次计分局规则或前端练习盘的价格生成方式。
- 不删改 `data/`、不重置现有用户/对局/帮派数据。
- 不顺带改帮派、战斗、回放、榜单或其他 API 的业务规则。

---

## 初审意见（木木，2026-12-10 09:12）

行号核对：`server.js:295`、`public/app.js:1329-1341`、`public/app.js:1357` 三处引用**全部准确**，响应契约与验收清单可直接执行。

### 阻断项（必须改，否则打回）

**修改点 2 会把练习盘的退出按钮一起藏掉。**

`renderArenaPlay()` 是计分局与练习盘**共用**的渲染函数：

- `public/app.js:1314` — 计分局 `arenaState = { ...j, mode: 'ranked', news: [] }`
- `public/app.js:1322-1323` — 练习盘 `practiceState = { mode: 'practice', ... }` 然后 `arenaState = practiceState`
- `public/app.js:1352` — 练习盘每次 action 后调 `renderArenaPlay()`

大纲写「仅在计分局已打满 48 tick 时渲染结算按钮」，但渲染函数里没有 mode 分支。照此实现，练习盘未打满时按钮消失，`arenaSettle()` 的 practice 分支（`app.js:1362`）就再也没有入口，玩家退不出练习盘。这与大纲自己写的「练习盘保持现状」直接矛盾。

**修正**：按钮可见条件改为 `a.mode === 'practice' || a.tick >= 48`。练习盘任何 tick 都保留按钮且文案不变。

### 次要项（一并处理）

1. `app.js:1341` 的 `$('#btnArenaSettle').onclick = arenaSettle` 在按钮不渲染时会 `null.onclick` 抛错，必须加空值保护。
2. 大纲缺「更新任务单 checklist 与状态行」这一步，PLAN 第 4 节要求每完成一步就更新。
3. HTTP 409 被「已结算过」和「未打满」复用，前端只靠文案区分。可接受，终审时确认即可。

### 初审结论

大纲通过，附上述修正后进入执行。服务端为唯一裁决点的原则正确，不引入前端独有校验，符合任务单要求。
