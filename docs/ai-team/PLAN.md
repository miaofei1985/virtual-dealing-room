# AI 控制 AI：给 Miao 的分工方案（按旗哥视频思路，改成你的实际情况）

日期：2026-12-10
来源视频：旗哥AI超级个体《让AI控制AI，我终于跑通了 Codex 的额度》（抖音，2026-11-28，4分15秒）

## 1. 视频原方案

- Codex：只做规划和终审，不直接干活，省额度
- WorkBuddy + 便宜模型（DeepSeek V4.1 Flash，签到领积分）：执行
- Muse：监工，每 10 分钟查一次进度，做第一轮交叉审查
- 中转：GitHub 工作空间，Codex 出大纲，Muse 读大纲给 WorkBuddy 下指令
- 人：手机上下指令、做验收，最终是否部署由人决定

视频没给仓库地址、下载链接或配置代码，评论区提醒：Muse 有 waiting list、没有 Windows 版，WorkBuddy 思考较费时。

## 2. 你的实际情况（2026-12-10 已核对）

- **Muse 就是我（木木）**：你已经在用了，不存在 waiting list 问题。监工这个角色我可以直接当。
- **Codex CLI 在我的云电脑上有，但没登录**：`/opt/hatch-image/bin/codex`，版本 0.164.0-alpha.9，`~/.codex/` 里没有 `auth.json` / `config.toml`。所以 Codex 不能在我这里直接跑，得在你自己的电脑上登录使用。
- **WorkBuddy 也不在我这里**：它是腾讯的桌面 AI 工作台，在你电脑上装，工作目录指向同一个 GitHub 仓库克隆。
- **共用的中转站你已经有了**：GitHub，账号 miaofei1985，PAT 已验证（repo / workflow 权限）。操盘室仓库 `miaofei1985/virtual-dealing-room`，本地在 `~/workspace/virtual-dealing-room/`。
- **你主要用手机操作**：所以指令和验收都走手机上的 Muse，我负责汇总汇报。

结论：照搬视频不行，改成“你电脑上的 Codex + WorkBuddy 干活，我在云端当监工 + 汇总，GitHub 当唯一事实来源”才跑得通。

## 3. 分工表

| 角色 | 谁 | 只干什么 | 不干什么 |
|---|---|---|---|
| 下指令 / 验收 / 最终部署 | Miao（手机） | 一句话说目标、看汇报、点通过 / 打回 | 不直接改代码、不追每个细节 |
| 总规划 / 终审 | Codex（你电脑） | 出任务大纲、拆步骤、最后交叉审查 | 不写大段执行代码、不跑重复测试 |
| 执行 | WorkBuddy + DeepSeek V4.1 Flash（你电脑） | 按大纲写代码、跑测试、修小 bug | 不改大纲、不自己决定上线 |
| 监工 / 第一轮审查 | 木木 Muse（云端） | 每 10 分钟查 GitHub 进度、读 diff、第一轮交叉审查、手机上汇报 | 不替 Codex 做终审、不直接在你电脑上改代码 |

## 4. 唯一事实来源：GitHub 任务单

每个任务一个分支 + 一个任务单文件，三个 AI 都只认它：

- 仓库：试点用 `miaofei1985/virtual-dealing-room`
- 分支：`task/<任务名>`，例如 `task/fix-same-table-early-settle`
- 任务单：`docs/tasks/<任务名>.md`，含目标、验收标准、禁止事项（不删数据、不动付费逻辑、破坏性操作先停下问人）
- 进度：WorkBuddy 每完成一步就更新任务单的 checklist + commit；Codex 只在任务单上批注终审意见
- 我（木木）每 10 分钟读一次分支 + 任务单，对不上大纲就叫停

## 5. 试点建议：先跑操盘室，别先跑 LALA4

理由：
- 操盘室刚推完 v2 修复版（提交 `04a41537`），代码、仓库、本地备份都在，任务边界清楚。
- 现成的两个小试点任务，正好验证流程，又不伤主线：
  1. 同盘在第 47 跳就能提前结算，应为 48 跳打满才结算
  2. 一个人能同时进两个帮派，应限制一人一个帮派
- LALA4 先不试点：它牵扯运维侧 AI、推广红线（免费-only、海外-only、NO_TRADE、Polymarket 只讲数据），参与方多，等流程跑顺了再接。

试点成功标准：两个小 bug 从大纲 → 执行 → 我初审 → Codex 终审 → 你手机验收，全程你只发指令和点通过，不用自己盯代码。

## 6. 你电脑上的准备清单（试点前一次性做完）

1. Codex：登录你的 Codex 账号（Plus / Pro 都行，确认剩余额度），在你电脑上建工作目录，克隆 `miaofei1985/virtual-dealing-room`。
2. WorkBuddy：装桌面端，工作目录指向同一个仓库克隆，模型选 DeepSeek V4.1 Flash，先签到领积分，确认能读写该目录。
3. GitHub：确认你电脑上的 git 能 push 到该仓库（已有 PAT 的是我这边，你电脑上用你自己的登录）。
4. 告诉我：Codex 是 Plus 还是 Pro、大概剩多少额度；WorkBuddy 装在 Windows 还是 Mac 上。缺任何一个，我就先调整分工，不硬上。

## 7. 试点跑法（一个任务走通）

1. 你在手机上发我一句话，例如：“修同盘 47 跳提前结算”。
2. 我写任务单 `docs/tasks/...md`，推到 `task/...` 分支，@ Codex 出大纲。
3. Codex 出大纲后，我转给 WorkBuddy 执行，WorkBuddy 按步骤 commit。
4. 我每 10 分钟查一次：任务单 checklist、commit、diff 是否偏离大纲，偏了就叫停并汇报你。
5. WorkBuddy 说做完了，我先做第一轮审查（逻辑、回归点、是否动了不该动的），通过了再交给 Codex 终审。
6. Codex 终审通过，我在手机上给你一份验收清单：改了什么、测了什么、风险点，你点通过，我再合 / 推；你打回，我就写回任务单让 WorkBuddy 返工。

## 8. Windows 版用法（2026-12-10，Miao 电脑是 Windows）

纯手机跑不通，手机只当遥控器，Windows 电脑必须开着、联网。

- **Codex 是免费版，Windows 上只能走桌面版**：免费版只有 GPT-6 Luna、标准速度、桌面版，不含 Codex Cloud，额度未公开且很有限，官方定位是“快速小任务试用”。所以上面说的云环境走法对免费版不通，作废。
  - 走法 A（免费版唯一走法）：Windows 上跑 Codex 桌面版，打开仓库，让它只做大纲和终审，一次任务最多两次调用，别让它写大段代码、别反复重跑。
  - 走法 B（手机遥控）：手机上用 WorkBuddy 远程控制看到 Windows 桌面，再去点桌面上的 Codex，等于是用 WorkBuddy 当跳板去操作 Codex。ChatGPT App 里的 Codex 手机版目前只支持远程连 macOS 宿主机，直连 Windows 还不行。
  - 查剩余额度：在 Codex 里看 Usage 页，或 CLI 里打 `/status`，看剩余百分比和重置时间，额度用完就停下等重置，别刷重置卡。
- **WorkBuddy Windows 版能用**：桌面端 Windows 5.11.0+、手机 App v2.7.0+，同一账号登录。轻档：手机派活、续聊、收文件，指令路由到 Windows 端执行；重档：远程控制要装官方远程控制插件并给权限，手机上能看到 Windows 桌面、点鼠标键盘。电脑休眠、断网或退出客户端，手机就断了。
- **木木（Muse）**：手机版照常用，我在云端查 GitHub 监工，不用连你的 Windows。

Windows 试点顺序：1）先建共享文件夹（见下），把仓库克隆进去；2）Windows 上装 WorkBuddy 桌面 + Codex 桌面版，都指向同一个文件夹；3）手机上 WorkBuddy 选同一台电脑，先试派一句活看通不通；4）Codex 桌面版做任务 01 的大纲，手机上用 WorkBuddy 远程控制去点它；5）WorkBuddy 执行、push，我开始 10 分钟盯进度。

### 共享文件夹（Windows，2026-12-10 定）

- 路径建议：`D:\AI-Team\virtual-dealing-room`，没有 D 盘就用 `C:\AI-Team\virtual-dealing-room`。路径全英文、无空格，别放桌面 / 文档 / OneDrive 同步目录里，会打架。
- 里面就是 GitHub 仓库的克隆：`git clone https://github.com/miaofei1985/virtual-dealing-room.git`，拉完主分支就能看到 `docs/tasks/pilot-01-*.md`、`pilot-02-*.md`。
- Codex 和 WorkBuddy 都指向这同一个文件夹，不是各建一个。Codex 写大纲到 `docs/tasks/pilot-01-outline.md`，WorkBuddy 直接读同一份；改完代码也在同一份里，版本不会分叉。
- 授权只给这一个项目文件夹，别给整个 D 盘 / C 盘。两个工具都要读写权限，光只读干不了活。
- 验证方法：Codex 在里面新建一个测试文件，WorkBuddy 马上能读到，就说明共享通了；删掉测试文件再开工。
- 完工后从这个文件夹里 `git push`，我才能在 GitHub 上看到进度。

## 9. 风险 / 注意事项

- Codex 额度还是要盯：它只做大纲和终审，一次任务最多两次调用，超了就停下来等重置，不刷重置卡。
- WorkBuddy 思考慢：试点任务要拆小，别一次扔一个大功能。
- 三个 AI 的说法不一致时，以任务单 + 你的决定为准，我负责把分歧列出来，不私自拍板。
- 任何删库、删账号数据、动支付 / 上线的操作，一律先停下问你。
