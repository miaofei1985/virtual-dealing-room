# Codex 大纲提示词（照抄粘贴，别改）

用途：Codex 免费版额度有限（一次任务最多两次调用），所以下面两段都是**一次性自足**的提示词，粘贴即用，不要追加追问。

角色约束（贴给 Codex 之前先想清楚）：Codex 只出大纲 + 终审，**不写大段执行代码、不反复重跑测试**。代码由 WorkBuddy 执行。

---

## 任务 01：每日同盘提前结算

工作目录：`D:\AI-Team\virtual-dealing-room`
分支：`task/arena-no-early-settle`
任务单：`docs/tasks/pilot-01-arena-early-settle.md`（先读这份）

```
你是本项目的总规划与终审。只出大纲，不要写大段实现代码，不要跑测试。

读 docs/tasks/pilot-01-arena-early-settle.md，以及 server.js 的 /api/arena/settle（约 286-316 行）
和 public/app.js 的 renderArenaPlay / arenaSettle。

已由基线实测确认的事实（不要再验证，直接采信）：
- ARENA_TICKS = 48，定义在 server.js:73
- /api/arena/settle 目前只检查：未登录(401)、今日无对局(400)、已结算过(409)，
  然后 s.done = true 并计分。第 295 行之后缺 tick 校验。
- 实测：tick=10 调 settle 返回 200，score=1000，points=+1000，成绩进入 /api/arena/board。
- 打满 48 跳路径正常：/api/arena/action 在 tick>=48 时返回 done:true，前端自动结算，
  再调 settle 返回 409「已结算过」。
- 前端「提前结算」按钮在 renderArenaPlay 里全程可见，arenaSettle() 无条件调接口。

请输出一份可执行大纲，写进 docs/tasks/pilot-01-outline.md，必须包含：
1. 修改点清单：按「文件:行号 → 改什么 → 为什么」逐条列，服务端优先。
2. 拒绝时的响应契约：HTTP 状态码、error 文案格式（要含剩余 tick 数）、
   明确「不改 done、不计分、不入 runs、不加 points、不结算竞猜」。
3. 前端配合点：未打满时按钮怎么改（显示还剩几 tick），打满后自动结算路径不许动。
4. 回归风险清单：练习盘、观战竞猜、/api/arena/replay、/api/arena/board 各受什么影响。
5. 验收清单：把任务单 4 条验收标准映射成可执行的具体请求与期望响应。
6. 明确禁止：不改计分公式 1000*(1+ret) - maxDD*500 + trap、不改 48 总数、不改每日一次规则、不删 data/。

不要输出完整代码文件，只给改动位置和意图。控制在 120 行内。
```

---

## 任务 02：一人只能进一个帮派

工作目录：`D:\AI-Team\virtual-dealing-room`
分支：`task/clan-one-per-account`
任务单：`docs/tasks/pilot-02-one-clan-only.md`（先读这份）

```
你是本项目的总规划与终审。只出大纲，不要写大段实现代码，不要跑测试。

读 docs/tasks/pilot-02-one-clan-only.md，以及 server.js 的 /api/clans/create（约 335 行）、
/api/clans/join（约 348 行）、/api/clans/mine（约 360 行）、clanPower。

已由基线实测确认的事实（不要再验证，直接采信）：
- /api/clans/create 拿到 clanStore() 后直接建帮并设帮主，没查该账号是否已在别的帮派。
- /api/clans/join 第 355、356 行只查「目标帮派满 5 人」和「已在本帮派内」，没查全库。
- /api/clans/mine 用 store.clans.find(...) 只返回第一个匹配，第二个 membership 被藏起来，
  但 clanPower 等逻辑里它仍在算战力。
- 实测：账号 B 建帮 X 后再用 C 的邀请码加入 Z，返回 200，B 同时属于 X 和 Z。

请输出一份可执行大纲，写进 docs/tasks/pilot-02-outline.md，必须包含：
1. 修改点清单：按「文件:行号 → 改什么 → 为什么」逐条列，create 和 join 都要堵。
2. 拒绝时的响应契约：HTTP 409、error 文案要带出已在的帮派名（如「已在帮派「XXX」中，
   先退出才能建帮 / 加入其他帮派」）。
3. 查重顺序：先查「是否已在帮派」还是先查「邀请码是否存在 / 帮派是否满员」，给出理由
   （提示：邀请码不存在时不该泄露帮派状态，满员与已在帮的优先级要考虑体验）。
4. 明确不做：不新增「退出帮派」功能（试点范围外）。
5. 回归风险清单：满员拦截、错邀请码、同一帮派重复加入、clanPower、挑战流程各受什么影响。
6. 验收清单：把任务单 4 条验收标准映射成可执行的具体请求与期望响应。
7. 明确禁止：不删 data/clans.json、不改帮派上限 5 人、不改战力公式和挑战流程。

不要输出完整代码文件，只给改动位置和意图。控制在 120 行内。
```

---

## Codex 出完大纲之后

1. 确认 `docs/tasks/pilot-01-outline.md`（或 02）已写进对应分支并 commit + push。
2. 回来跟木木说一句「大纲好了」，木木接手：读大纲 → 交 WorkBuddy 执行 → 初审 → 再送回 Codex 终审。
3. 如果 Codex 想直接改代码，拦下来——它的额度只够大纲和终审两次调用。
