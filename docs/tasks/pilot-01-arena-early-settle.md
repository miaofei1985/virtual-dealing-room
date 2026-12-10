# 试点任务 01：每日同盘提前结算

状态：~~待 Codex 出大纲~~ ✅ → ~~WorkBuddy 执行~~ ✅ → ~~木木初审~~ ✅（发现 1 处阻断项已修正） → **待 Codex 终审** → 待 Miao 验收
仓库：miaofei1985/virtual-dealing-room
分支建议：`task/arena-no-early-settle`

## 目标

每日同盘竞技必须打满 48 tick 才能结算计分，提前结算不计分、不上榜、不加积分。

## 现象（实机测试已确认）

同盘在第 47 跳（实际是任意未打满的 tick）就能点“提前结算”，结算成功并计分，当天计分局随即锁死。

## 根因（木木已定位，Codex 终审时核对）

1. 服务端 `server.js` `/api/arena/settle`（约 286 行起）没有任何 `tick >= 48` 检查：
   - 只检查了未登录 / 今日无对局 / 已结算过，然后直接 `s.done = true`、算分、推入 `d.runs`、加 `store.points`。
   - `arenaScore()` 用 `day.path[session.tick]` 算终值，未打满也能算出分数。
2. 前端 `public/app.js` `renderArenaPlay()` 里“提前结算”按钮全程可见，`arenaSettle()` 无条件调 `/api/arena/settle`。
3. 正确的打满路径本身没问题：`/api/arena/action` 在 `s.tick >= ARENA_TICKS`（48）时返回 `done: true`，前端随即自动结算。

## 修复要求

- 服务端为准：`tick < 48` 时 `/api/arena/settle` 必须拒绝，不改 `done`、不计分、不上榜、不加积分、不结算竞猜，返回明确错误，例如“48 tick 打满才能结算，还剩 X tick”。
- 前端配合：未打满时不显示可点的“提前结算”，改为显示还剩多少 tick；打满后自动结算的路径保持不变。
- 练习盘不受影响：练习盘本来就不计分，提前退出练习盘的行为不变。

## 验收标准

- [x] 计分局 tick 0 / 10 / 47 时调 `/api/arena/settle` 均被拒，返回 4xx，当天仍可继续打，榜上无该次成绩，积分不变。
      → 实测 409，文案分别为「还剩 48 / 38 / 1 tick」，榜单 0 条、积分榜 0 条、回放 404。
- [x] 打满 48 tick 后自动结算一次成功，得分、回撤、识破加分正常，再调一次结算返回“已结算过”。
      → 实测 done=true、结算 200、score 符合 1000*(1+ret)-maxDD*500+trap、再结算 409「已结算过」、榜单仅 1 条。
- [ ] 练习盘提前退出不计分、不影响计分局。
      → 代码层已确认：`a.mode === 'practice'` 时任何 tick 都保留按钮（初审阻断项已修正）；
        未做浏览器点击实测，待 Miao 真机点一次。
- [x] 不动其他接口：注册登录、操盘、实业、IPO、分拆、帮派、观战竞猜均不受影响。
      → 冒烟通过：注册/登录/save/load/arena today/clans mine 均 200。

验收脚本：`D:/AI-Team/_tests/acceptance-01.mjs`（22 项全过，0 失败）

## 禁止事项

- 不删 `data/` 存档、不改计分公式（1000*(1+ret) - maxDD*500 + trap）、不改 48 tick 总数和每日一次规则。
- 破坏性操作先停下问人。

## 测试步骤（给执行方）

1. 起 `node server.js`，注册两个测试账号 A、B。
2. A 开计分局，打 10 tick 后调 settle，应被拒；继续打到 47 tick 再调，应被拒；打满 48 tick，自动结算成功。
3. 查 `/api/arena/board`：被拒的两次均无成绩；打满后只有一次成绩。
4. B 全程不打，直接调 settle，应返回“今日无对局”或等效错误，不产生分数。
