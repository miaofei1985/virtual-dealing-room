// AI 团队群聊 Hub v0.2 —— 本地小服务，无依赖、无构建、免费
// v0.2 新增：Server-Sent Events（GET /api/events），新消息和置顶变更即时推送给已连接的页面；
// 另有 watch.js（Windows 本地提醒）和 muse-watch.js（木木侧提醒模板），见 README 第 10 节。
// 用法：node server.js [--port 3000]
// 数据存在 data/chat.json（已在 .gitignore 里，不进 GitHub）
// 安全：只在局域网 / Tailscale 内网用，不要暴露到公网。群聊里不发密码、Token、密钥。
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOMS = ['操盘室试点', 'LALA4', '通用'];
const MEMBERS = ['Miao', '木木', 'Codex', 'WorkBuddy', '小猫', '运维AI'];
const TYPES = ['普通', '任务', '进度', '阻断', '审批', '验收'];
// 只有这两个人能改置顶“下一步”
const NEXT_EDITORS = ['Miao', '木木'];

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'chat.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// 种子数据：第一次启动、或 data/chat.json 不存在时写入
function seedData() {
  return {
    nextId: 4,
    rooms: ROOMS,
    // 每个房间只置顶一条“下一步”，格式：下一步：<谁> <干什么> <到什么时候> <卡在哪>
    next: {
      '操盘室试点': '下一步：Codex 做任务 01 终审，到今天内，卡在等终审',
      'LALA4': '',
      '通用': '',
    },
    messages: [
      {
        id: 1,
        room: '操盘室试点',
        from: 'Codex',
        type: '任务',
        text: '@WorkBuddy 任务 01 大纲已出：服务端 tick<48 返回 409，前端只在练习盘或打满时显示按钮。按大纲执行，写进 task/arena-no-early-settle 分支。',
        time: '2026-12-10T09:08:00+08:00',
      },
      {
        id: 2,
        room: '操盘室试点',
        from: 'WorkBuddy',
        type: '进度',
        text: '@木木 已按大纲改完 server.js 和 public/app.js，验收脚本 22/22，待你初审。',
        time: '2026-12-10T09:12:00+08:00',
      },
      {
        id: 3,
        room: '操盘室试点',
        from: '木木',
        type: '进度',
        text: '@Codex 初审通过，阻断项已修正（练习盘退出按钮保留），请做终审。',
        time: '2026-12-10T09:14:00+08:00',
      },
    ],
  };
}

function load() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      // 兼容旧文件缺字段的情况
      data.rooms = ROOMS;
      data.next = Object.assign({ '操盘室试点': '', 'LALA4': '', '通用': '' }, data.next || {});
      data.messages = Array.isArray(data.messages) ? data.messages : [];
      data.nextId = data.nextId || (data.messages.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1);
      return data;
    }
  } catch (e) {
    // 文件存在但解析不了：先备份再重建，绝不静默覆盖聊天记录
    const bak = DATA_FILE + '.broken-' + Date.now();
    try { fs.renameSync(DATA_FILE, bak); console.error(`读取 data/chat.json 失败（${e.message}），已备份到 ${path.basename(bak)}，用种子数据重建`); }
    catch { console.error('读取 data/chat.json 失败，用种子数据重建：', e.message); }
  }
  const data = seedData();
  save(data);
  return data;
}

function save(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

let store = load();

// ---- v0.2 SSE 订阅：每个房间一个 Set，存该房间的 res 对象 ----
// 只做推送，不做鉴权——本服务只在内网用，不要暴露到公网。
const subscribers = new Map(); // room -> Set<res>
function subscribe(room, res) {
  if (!subscribers.has(room)) subscribers.set(room, new Set());
  subscribers.get(room).add(res);
}
function unsubscribe(room, res) {
  const set = subscribers.get(room);
  if (set) { set.delete(res); if (set.size === 0) subscribers.delete(room); }
}
function broadcast(room, payload) {
  const set = subscribers.get(room);
  if (!set || set.size === 0) return;
  const line = 'data: ' + JSON.stringify(payload) + '\n\n';
  for (const res of [...set]) {
    try { res.write(line); } catch (e) { unsubscribe(room, res); }
  }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64 * 1024) { reject(new Error('请求体过大')); req.destroy(); }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch (e) { reject(new Error('JSON 格式不对')); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;

    // 预检
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
      return res.end();
    }

    // 首页：群聊页面
    if (req.method === 'GET' && p === '/') {
      const file = path.join(PUBLIC_DIR, 'index.html');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(file).pipe(res);
    }

    // 房间列表
    if (req.method === 'GET' && p === '/api/rooms') {
      return sendJson(res, 200, { ok: true, rooms: ROOMS, members: MEMBERS, types: TYPES });
    }

    // v0.2 SSE 推送：GET /api/events?room=<房间名>
    // 新消息和置顶变更即时推给该房间的订阅者；每 15 秒发一次心跳注释，
    // 让浏览器/代理知道连接还活着。客户端断开时自动取消订阅。
    if (req.method === 'GET' && p === '/api/events') {
      const room = url.searchParams.get('room') || ROOMS[0];
      if (!ROOMS.includes(room)) return sendJson(res, 400, { ok: false, error: '未知房间：' + room });
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(': connected room=' + room + '\n\n');
      subscribe(room, res);
      const heartbeat = setInterval(() => {
        try { res.write(': heartbeat\n\n'); } catch (e) { clearInterval(heartbeat); unsubscribe(room, res); }
      }, 15000);
      // 客户端断开（关页面、断网）时清理
      req.on('close', () => { clearInterval(heartbeat); unsubscribe(room, res); });
      res.on('close', () => { clearInterval(heartbeat); unsubscribe(room, res); });
      return; // 保持连接不断开，不 res.end()
    }

    // 消息列表：?room=<房间名>&since=<id>，只返回 id 大于 since 的
    if (req.method === 'GET' && p === '/api/messages') {
      const room = url.searchParams.get('room') || ROOMS[0];
      if (!ROOMS.includes(room)) return sendJson(res, 400, { ok: false, error: '未知房间：' + room });
      const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
      const list = store.messages.filter((m) => m.room === room && m.id > since);
      return sendJson(res, 200, { ok: true, room, messages: list });
    }

    // 发消息
    if (req.method === 'POST' && p === '/api/messages') {
      const body = await readBody(req);
      const from = String(body.from || '').trim();
      const room = String(body.room || '').trim();
      const text = String(body.text || '').trim();
      const type = String(body.type || '普通').trim();
      if (!MEMBERS.includes(from)) return sendJson(res, 400, { ok: false, error: '未知成员：' + from + '，只能是 ' + MEMBERS.join('、') });
      if (!ROOMS.includes(room)) return sendJson(res, 400, { ok: false, error: '未知房间：' + room });
      if (!text) return sendJson(res, 400, { ok: false, error: '消息内容不能为空' });
      if (!TYPES.includes(type)) return sendJson(res, 400, { ok: false, error: '未知类型：' + type + '，只能是 ' + TYPES.join('、') });
      const msg = { id: store.nextId++, room, from, type, text, time: new Date().toISOString() };
      store.messages.push(msg);
      save(store);
      broadcast(room, { kind: 'message', message: msg }); // v0.2：成功才广播，失败不广播
      return sendJson(res, 200, { ok: true, message: msg });
    }

    // 查置顶下一步
    if (req.method === 'GET' && p === '/api/next') {
      const room = url.searchParams.get('room') || ROOMS[0];
      if (!ROOMS.includes(room)) return sendJson(res, 400, { ok: false, error: '未知房间：' + room });
      return sendJson(res, 200, { ok: true, room, text: store.next[room] || '' });
    }

    // 改置顶下一步：只有 Miao 和 木木能改，别人 403
    if (req.method === 'POST' && p === '/api/next') {
      const body = await readBody(req);
      const from = String(body.from || '').trim();
      const room = String(body.room || '').trim();
      const text = String(body.text || '').trim();
      if (!NEXT_EDITORS.includes(from)) {
        return sendJson(res, 403, { ok: false, error: '只有 Miao 或 木木能改置顶“下一步”，' + (from || '未指定发送者') + ' 没有权限' });
      }
      if (!ROOMS.includes(room)) return sendJson(res, 400, { ok: false, error: '未知房间：' + room });
      if (!text) return sendJson(res, 400, { ok: false, error: '下一步内容不能为空' });
      store.next[room] = text;
      save(store);
      broadcast(room, { kind: 'next', room, text, by: from }); // v0.2：置顶变更也即时广播
      return sendJson(res, 200, { ok: true, room, text });
    }

    return sendJson(res, 404, { ok: false, error: '未知接口' });
  } catch (e) {
    console.error(e);
    return sendJson(res, 400, { ok: false, error: e.message || '请求处理失败' });
  }
});

// 端口：命令行 --port 3001 / --port=3001 > 环境变量 PORT > 默认 3000
let port = 3000;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--port' || argv[i] === '-p') port = parseInt(argv[i + 1], 10) || 3000;
  else if (argv[i].startsWith('--port=')) port = parseInt(argv[i].slice(7), 10) || 3000;
}
if (process.env.PORT) port = parseInt(process.env.PORT, 10) || port;

// 找出最可能是局域网的那张网卡：虚拟网卡（VirtualBox / WSL / Hyper-V）要排除，
// 否则手机上会连到一个永远连不通的地址。
function lanIPs() {
  const out = [];
  const nets = os.networkInterfaces();
  const VIRTUAL = /virtual|vmware|vbox|virtualbox|hyper-?v|vethernet|docker|loopback|tap|tun|bluetooth/i;
  const PHYSICAL = /wi-?fi|wlan|无线|以太网|ethernet|en\d|eth\d/i;
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] || []) {
      if (ni.family !== 'IPv4' || ni.internal) continue;
      const ip = ni.address;
      if (/^169\.254\./.test(ip)) continue;      // 链路本地，手机连不上
      if (/^198\.1[89]\./.test(ip)) continue;    // 基准测试保留段
      let score = 0;
      if (PHYSICAL.test(name)) score += 100;
      if (VIRTUAL.test(name)) score -= 100;
      if (/^192\.168\./.test(ip)) score += 30;
      else if (/^10\./.test(ip)) score += 20;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) score += 10;
      if (/^192\.168\.56\./.test(ip)) score -= 60;  // VirtualBox 默认 host-only 网段
      if (/\.1$/.test(ip)) score -= 40;             // 虚拟网卡常占 x.x.x.1
      out.push({ ip, name, score });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

server.listen(port, '0.0.0.0', () => {
  const ips = lanIPs();
  const tail = ips.filter(x => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(x.ip) || /tailscale/i.test(x.name));
  const rest = ips.filter(x => !tail.includes(x));
  console.log(`AI 团队群聊已启动：http://localhost:${port} （本机）`);
  if (rest.length) {
    console.log(`局域网访问：http://${rest[0].ip}:${port}  ← 手机连同一个 Wi-Fi 用这个`);
    if (rest.length > 1) {
      console.log('其他网卡（多半是虚拟网卡，手机连不上）：' + rest.slice(1, 4).map(x => `${x.ip}（${x.name}）`).join('、'));
    }
  } else {
    console.log('局域网访问：未检测到非回环 IPv4 地址');
  }
  if (tail.length) {
    console.log(`Tailscale 访问：http://${tail[0].ip}:${port}  ← 不在家 / 木木侧 muse-watch.js 用这个`);
  } else {
    console.log('Tailscale 访问：未检测到 Tailscale 地址（没装或没登录）');
  }
  console.log('不要把这个端口暴露到公网。按 Ctrl+C 停止。');
});
