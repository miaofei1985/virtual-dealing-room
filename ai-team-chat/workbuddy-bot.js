// workbuddy-bot.js —— WorkBuddy API 即时回复机器人（v0.2 补充）
//
// 解决什么问题：WorkBuddy 桌面版不能自己醒来，群里 @ 它也没人回。
// 这个小程序跑在 Windows 上（跟 server.js 同一台电脑），每 5 秒看一次群，
// 看到有人 @WorkBuddy，就调一次 DeepSeek API 替它回一句话。
//
// 它只是个“代回话的机器人”，不是 WorkBuddy 本人：
//   - 只回话，不写代码、不跑测试、不合 main、不部署、不删任何东西；
//   - 代码执行、合并、部署仍要 WorkBuddy 桌面版来做；
//   - 被问到要动手做的事时，它只会说“已记下，转给 WorkBuddy 桌面版处理”，不会假装已经做完了。
//
// 触发规则：
//   - 只有新消息里带了 @WorkBuddy 才回；没 @ 的一律不回；
//   - 不回自己发的消息；同一条触发消息只回一次；
//   - 最多 10 秒回一次（超了就排队等，不刷屏）。
//
// 费用：只有被 @ 时才调一次 API，每次上下文是置顶“下一步”+ 本房间最近 20 条消息，
// 一次回复大约几百 Token，DeepSeek 便宜模型下成本很低（具体价格以 DeepSeek 当时定价为准）。
// 没人 @ 它时一分钱不花，只做轻量拉取。
//
// 用法（在 D:\AI-Team\chat 里，先配好 .env，见 .env.example）：
//   node workbuddy-bot.js
// 停止：按 Ctrl+C。运行记录在 workbuddy-bot.log 里。
// 环境变量：CHAT_HOST（默认 localhost）、CHAT_PORT（默认 3000）、
// DEEPSEEK_API_KEY（必填，没有就直接退出）、DEEPSEEK_MODEL（默认 deepseek-chat，
// 如果想用 WorkBuddy 里那个 Flash 模型，把 .env 里的 DEEPSEEK_MODEL 改成它的准确模型名）、
// DEEPSEEK_BASE_URL（默认 https://api.deepseek.com，仅供测试时指向本地 Mock 服务）。
// 安全：API Key 只从环境变量或同目录 .env 文件读，绝不要写进群聊、不要提交到 GitHub。
// .env 和 workbuddy-bot.log 都已在 .gitignore 里。
'use strict';

const fs = require('fs');
const path = require('path');

const ROOMS = ['操盘室试点', 'LALA4', '通用'];
const POLL_MS = 5000;
const MIN_REPLY_GAP_MS = 10000;
const LOG_FILE = path.join(__dirname, 'workbuddy-bot.log');

// ---- 读 .env（无依赖的小解析器；已有的环境变量优先，不覆盖）----
function loadDotEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = val;
  }
}
loadDotEnv();

const CHAT_HOST = process.env.CHAT_HOST || 'localhost';
const CHAT_PORT = parseInt(process.env.CHAT_PORT || '3000', 10) || 3000;
const API_KEY = (process.env.DEEPSEEK_API_KEY || '').trim();
const MODEL = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();
const BASE_URL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');

function log(line) {
  const stamp = new Date().toLocaleString('zh-CN', { hour12: false });
  const full = `[${stamp}] ${line}`;
  console.log(full);
  try { fs.appendFileSync(LOG_FILE, full + '\n', 'utf8'); } catch (e) { /* 日志写失败不影响回话 */ }
}

if (!API_KEY) {
  console.error('缺少 DEEPSEEK_API_KEY，机器人无法启动。');
  console.error('请在 D:\\AI-Team\\chat 里复制 .env.example 为 .env，填入从 DeepSeek 官网申请的 API Key，');
  console.error('再运行 node workbuddy-bot.js。Key 不要发进群聊、不要提交到 GitHub。');
  process.exit(1);
}

const chatBase = `http://${CHAT_HOST}:${CHAT_PORT}`;

async function chatGet(path) {
  const res = await fetch(chatBase + path, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error('群聊服务器返回 HTTP ' + res.status);
  return res.json();
}

async function chatPostMessage(room, text) {
  const res = await fetch(chatBase + '/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'WorkBuddy', room, text, type: '普通' }),
    signal: AbortSignal.timeout(5000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error('发消息失败：' + (data.error || ('HTTP ' + res.status)));
  return data.message;
}

const SYSTEM_PROMPT = [
  '你是 WorkBuddy，AI 团队群聊里负责执行的 AI，正在替 WorkBuddy 回一句话。',
  '用中文回复，简短、直接，只说确定的事，不超过 5 句话。',
  '你只能根据下面提供的上下文回答；上下文里没有的，不要编。',
  '你不能写代码、不能跑测试、不能合并、不能部署、不能删数据，也不能声称自己已经做了这些事。',
  '如果对方让你动手做事（写代码、改代码、跑测试、合并、部署），回复说“已记下，转给 WorkBuddy 桌面版处理”，不要假装已经做完了。',
  '如果上下文不足以回答，直接说“这个问题我现在答不了，需要看一下任务单/代码再回”，不要猜。',
].join('\n');

async function askDeepSeek(room, nextStep, recent, trigger) {
  const context = [
    '房间：' + room,
    '置顶下一步：' + (nextStep || '（无）'),
    '最近消息（最多 20 条）：',
    ...recent.map((m) => `- [${m.from}] ${m.text}`),
    '触发消息：[' + trigger.from + '] ' + trigger.text,
    '请用中文回一句话，直接回答触发消息。',
  ].join('\n');
  const res = await fetch(BASE_URL + '/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + API_KEY,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: context },
      ],
      temperature: 0.3,
      max_tokens: 500,
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error('DeepSeek API 返回 HTTP ' + res.status + '：' + (data.error && data.error.message ? data.error.message : JSON.stringify(data).slice(0, 200)));
  }
  const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!reply || !String(reply).trim()) throw new Error('DeepSeek API 没有返回有效回复');
  return String(reply).trim();
}

// ---- 状态：每个房间的 lastId、已处理过的触发 id、待重试队列、重试次数 ----
const lastId = {};
const handled = new Set(); // 触发消息 id（处理完就记下，不重复回）
const retries = new Map(); // 触发消息 id -> 已重试次数
const pending = []; // 待处理/待重试的触发，元素 {room, msg}
const MAX_PENDING = 50; // 防止服务器长时间不可用时无限堆积
let lastReplyAt = 0;
let polling = false;

// 返回值：true = 这条触发已了结（回成功 / 或已放弃，不必再试）
//         false = 本次失败但还能再试一次，留在 pending 里等下一轮
async function handleTrigger(room, trigger) {
  if (handled.has(trigger.id)) return true;
  // 限速：距上次回复不到 10 秒，等一等再回（不丢触发）
  const wait = MIN_REPLY_GAP_MS - (Date.now() - lastReplyAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  log(`触发：${trigger.from} 在「${room}」@WorkBuddy（消息 id=${trigger.id}）：${trigger.text}`);
  let nextStep = '';
  let recent = [];
  try {
    const nextData = await chatGet('/api/next?room=' + encodeURIComponent(room));
    nextStep = nextData.text || '';
    const all = await chatGet('/api/messages?room=' + encodeURIComponent(room) + '&since=0');
    recent = (all.messages || []).slice(-20);
  } catch (e) {
    log(`触发 id=${trigger.id}：拉上下文失败（${e.message}）`);
    return giveUpOrRetry(trigger.id);
  }
  let reply;
  try {
    reply = await askDeepSeek(room, nextStep, recent, trigger);
    log(`DeepSeek 调用成功（模型 ${MODEL}），回复 ${reply.length} 字`);
  } catch (e) {
    log(`触发 id=${trigger.id}：DeepSeek 调用失败（${e.message}），不发假回复`);
    return giveUpOrRetry(trigger.id);
  }
  try {
    const posted = await chatPostMessage(room, reply);
    lastReplyAt = Date.now();
    handled.add(trigger.id);
    retries.delete(trigger.id);
    log(`已回帖：消息 id=${posted.id}（回复触发 id=${trigger.id}）`);
    return true;
  } catch (e) {
    log(`触发 id=${trigger.id}：回帖失败（${e.message}）`);
    return giveUpOrRetry(trigger.id);
  }
}

function giveUpOrRetry(id) {
  const n = (retries.get(id) || 0) + 1;
  if (n >= 2) {
    handled.add(id);
    retries.delete(id);
    log(`触发 id=${id}：已重试 ${n} 次，放弃`);
    return true;
  }
  retries.set(id, n);
  log(`触发 id=${id}：第 ${n} 次失败，留在队列里等下一轮重试`);
  return false;
}

async function pollOnce() {
  if (polling) return;
  polling = true;
  try {
    // 1) 拉新消息，只入队，不在这里处理
    for (const room of ROOMS) {
      let data;
      try {
        data = await chatGet('/api/messages?room=' + encodeURIComponent(room) + '&since=' + (lastId[room] || 0));
      } catch (e) {
        log(`拉「${room}」消息失败：${e.message}`);
        continue;
      }
      for (const msg of (data.messages || [])) {
        lastId[room] = Math.max(lastId[room] || 0, msg.id || 0);
        if (msg.from === 'WorkBuddy') continue; // 不回自己
        if (!String(msg.text || '').includes('@WorkBuddy')) continue; // 没 @ 就不回
        if (handled.has(msg.id)) continue;
        if (pending.some((p) => p.msg.id === msg.id)) continue;
        pending.push({ room, msg });
      }
    }
    if (pending.length > MAX_PENDING) {
      const drop = pending.splice(0, pending.length - MAX_PENDING);
      for (const p of drop) handled.add(p.msg.id);
      log(`待处理队列超过 ${MAX_PENDING} 条，丢弃最旧 ${drop.length} 条`);
    }
    // 2) 顺序处理队列；失败的留在队列里，下一轮再试
    //    注意：lastId 已经前进过，所以必须靠这个队列才能真的重试，
    //    否则失败的那条永远不会再被拉到。
    for (let i = 0; i < pending.length; ) {
      const item = pending[i];
      if (handled.has(item.msg.id)) { pending.splice(i, 1); continue; }
      const done = await handleTrigger(item.room, item.msg);
      if (done) pending.splice(i, 1);
      else i++;
    }
  } finally {
    polling = false;
  }
}

async function main() {
  console.log('workbuddy-bot.js 已启动：监听 操盘室试点 / LALA4 / 通用，每 5 秒查一次，只回带 @WorkBuddy 的消息。');
  console.log('注意：本机器人只回话，不写代码、不跑测试、不合 main、不部署、不删任何东西；动手做的事仍要 WorkBuddy 桌面版来做。');
  console.log(`群聊：${chatBase}，模型：${MODEL}（想换模型改 .env 里的 DEEPSEEK_MODEL）。`);
  for (const room of ROOMS) {
    try {
      const first = await chatGet('/api/messages?room=' + encodeURIComponent(room) + '&since=0');
      lastId[room] = (first.messages || []).reduce((m, x) => Math.max(m, x.id || 0), 0);
    } catch (e) {
      console.error(`连不上群聊服务器（${chatBase}）：${e.message} —— 请先确认 node server.js 在跑。`);
      process.exit(1);
    }
  }
  log('已连接服务器，各房间最后消息 id：' + JSON.stringify(lastId) + '，等待 @WorkBuddy…');
  setInterval(() => { pollOnce().catch((e) => log('轮询出错：' + e.message)); }, POLL_MS);
}

process.on('SIGINT', () => { console.log('\nworkbuddy-bot.js 已停止（Ctrl+C）。'); process.exit(0); });

main();
