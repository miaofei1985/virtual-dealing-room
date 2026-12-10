// watch.js —— Windows 本地提醒器（v0.2 新增）
// 作用：每 5 秒拉一次指定房间的新消息，看到 Miao 发言、或有人 @Codex / @WorkBuddy / @木木，
// 就在控制台打印一行提醒，并追加写进同目录的 watch.log。
//
//
// 它只负责“提醒”，不会自动调用 Codex、WorkBuddy 或任何 AI。
// 看到提醒后，仍需人或本地 AI 自己去打开群聊 / 执行任务。
// 它也不回消息、不改置顶，只看不写。
//
// 用法（在 D:\AI-Team\chat 里，另开一个 PowerShell 窗口）：
// node watch.js --room 操盘室试点
// node watch.js --room LALA4 --host localhost --port 3000
// 停止：按 Ctrl+C。提醒记录在 watch.log 里（本文件同目录）。
// Token 说明：每次只拉 since=<上次最后 id> 之后的新消息，没有新消息就不花 Token；
// 只有真正去读、去回的时候才花。
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOMS = ['操盘室试点', 'LALA4', '通用'];
const LOG_FILE = path.join(__dirname, 'watch.log');
const MENTIONS = ['@Codex', '@WorkBuddy', '@木木'];

function parseArgs(argv) {
const out = { host: 'localhost', port: 3000, room: '操盘室试点'};
for (let i = 0; i < argv.length; i++) {
const a = argv[i];
const next = () => argv[++i];
if (a === '--room') out.room = next();
else if (a === '--host') out.host = next();
else if (a === '--port') out.port = parseInt(next(), 10) || 3000;
else if (a.startsWith('--room=')) out.room = a.slice(7);
else if (a.startsWith('--host=')) out.host = a.slice(7);
else if (a.startsWith('--port=')) out.port = parseInt(a.slice(7), 10) || 3000;
}
return out;
}

function getJson(host, port, urlPath) {
return new Promise((resolve, reject) => {
const req = http.get({ host, port, path: urlPath}, (res) => {
let data = '';
res.on('data', (c) => { data += c;});
res.on('end', () => {
try { resolve(JSON.parse(data));}
catch (e) { reject(new Error('服务器返回的不是 JSON：' + data.slice(0, 100)));}
});
});
req.on('error', reject);
req.setTimeout(4000, () => { req.destroy(new Error('请求超时（4 秒）'));});
});
}

function shouldAlert(msg) {
if (msg.from === 'Miao') return true;
return MENTIONS.some((m) => String(msg.text || '').includes(m));
}

function alertLine(msg) {
const time = new Date().toLocaleString('zh-CN', { hour12: false});
return `[${time}] 提醒：${msg.from} 在「${msg.room}」说：${msg.text}`;
}

async function main() {
const args = parseArgs(process.argv.slice(2));
if (!ROOMS.includes(args.room)) {
console.error('未知房间：' + args.room + '，只能是 ' + ROOMS.join('、'));
process.exit(2);
}
console.log('watch.js 已启动：监听「' + args.room + '」，每 5 秒查一次新消息（' + args.host + ':' + args.port + '）。');
console.log('注意：本程序只提醒，不会自动调用 Codex / WorkBuddy / 任何 AI；看到提醒后请人工或本地 AI 自己行动。');

let lastId = 0;
try {
// 启动时先把已有的消息读一遍，只记 lastId，不对旧消息报警。
const first = await getJson(args.host, args.port, '/api/messages?room=' + encodeURIComponent(args.room) + '&since=0');
lastId = (first.messages || []).reduce((m, x) => Math.max(m, x.id || 0), 0);
console.log('已连接服务器，当前最后消息 id=' + lastId + '，等待新消息…');
} catch (e) {
console.error('连不上群聊服务器（' + args.host + ':' + args.port + '）：' + e.message + ' —— 请先确认 node server.js 在跑。');
process.exit(1);
}

setInterval(async () => {
let data;
try {
data = await getJson(args.host, args.port, '/api/messages?room=' + encodeURIComponent(args.room) + '&since=' + lastId);
} catch (e) {
console.error('[提醒器] 拉消息失败：' + e.message);
return;
}
for (const msg of (data.messages || [])) {
lastId = Math.max(lastId, msg.id || 0);
if (!shouldAlert(msg)) continue;
const line = alertLine(msg);
console.log(line);
try { fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');} catch (e) { /* 日志写失败不影响提醒 */}
}
}, 5000);
}

main();
