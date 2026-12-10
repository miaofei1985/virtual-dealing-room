// AI 团队群聊 Hub v0.1 —— 本地小服务，无依赖、无构建、免费
// 用法：node server.js [--port 3000]
// 数据存在 data/chat.json（已在 .gitignore 里，不进 GitHub）
// 安全：只在局域网 / Tailscale 内网用，不要暴露到公网。群聊里不发密码、Token、密钥。
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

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
    console.error('读取 data/chat.json 失败，用种子数据重建：', e.message);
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
      return sendJson(res, 200, { ok: true, room, text });
    }

    return sendJson(res, 404, { ok: false, error: '未知接口' });
  } catch (e) {
    console.error(e);
    return sendJson(res, 400, { ok: false, error: e.message || '请求处理失败' });
  }
});

// 端口：命令行 --port > 环境变量 PORT > 默认 3000
let port = 3000;
const portArg = process.argv.find((a) => a.startsWith('--port='));
if (portArg) port = parseInt(portArg.split('=')[1], 10) || 3000;
if (process.env.PORT) port = parseInt(process.env.PORT, 10) || port;

server.listen(port, '0.0.0.0', () => {
  console.log(`AI 团队群聊已启动：http://localhost:${port} （本机）`);
  console.log('局域网 / Tailscale 访问：http://<这台 Windows 的 IP>:' + port);
  console.log('不要把这个端口暴露到公网。按 Ctrl+C 停止。');
});
