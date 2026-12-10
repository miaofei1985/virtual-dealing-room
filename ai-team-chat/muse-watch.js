// muse-watch.js —— 木木侧提醒器模板（v0.2 新增）
// 和 watch.js 一样的 5 秒 since= 轮询，但监听的是 Miao 发言或 @木木 的消息，
// 提醒记录写进同目录的 muse-watch.log。
//
//
// 1. 本脚本只记提醒，不会叫醒主 agent（木木）。木木能不能回你，
// 靠的是 Muse 那边的定时检查 / hook 定期来读这个日志或拉群聊；
// 本脚本自己不能触发木木说话。
// 2. 本脚本用的是普通 HTTP 直连，不含任何 Tailscale 代理代码，
// 里面也没有任何 Token、密码或 Tailscale 凭证（不要往里加）。
// 在 Muse 的云端 VM 上直接跑它连不到 tailnet——普通网络到不了
// 100.82.241.31，必须走 Tailscale 隧道代理（端口 3130）转发，
// 或者改由 Muse 定时检查直接拉 /api/messages。在已经接入
// tailnet 的机器上（例如 Windows 本机）直接跑才是通的。
// 3. 它不回消息、不改置顶，只看不写。
//
// 用法（示例，默认就是 Miao 的 Win11 Tailscale 地址）：
// node muse-watch.js
// node muse-watch.js --room LALA4 --host 100.82.241.31 --port 3000
// 停止：按 Ctrl+C。
// Token 说明：每次只拉 since=<上次最后 id> 之后的新消息，没有新消息就不花 Token；
// 只有真正去读、去回的时候才花。
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOMS = ['操盘室试点', 'LALA4', '通用'];
const LOG_FILE = path.join(__dirname, 'muse-watch.log');

function parseArgs(argv) {
const out = { host: '100.82.241.31', port: 3000, room: '操盘室试点'};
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
return String(msg.text || '').includes('@木木');
}

function alertLine(msg) {
const time = new Date().toLocaleString('zh-CN', { hour12: false});
return `[${time}] 提醒木木：${msg.from} 在「${msg.room}」说：${msg.text}`;
}

async function main() {
const args = parseArgs(process.argv.slice(2));
if (!ROOMS.includes(args.room)) {
console.error('未知房间：' + args.room + '，只能是 ' + ROOMS.join('、'));
process.exit(2);
}
console.log('muse-watch.js 已启动：监听「' + args.room + '」，每 5 秒查一次新消息（' + args.host + ':' + args.port + '）。');
console.log('注意：本脚本只记提醒，不会叫醒木木；叫醒靠 Muse 那边的定时检查 / hook。另外在云端 VM 上直接跑连不到 tailnet，需走 Tailscale 隧道代理或改由定时检查拉消息。');

let lastId = 0;
try {
const first = await getJson(args.host, args.port, '/api/messages?room=' + encodeURIComponent(args.room) + '&since=0');
lastId = (first.messages || []).reduce((m, x) => Math.max(m, x.id || 0), 0);
console.log('已连接服务器，当前最后消息 id=' + lastId + '，等待新消息…');
} catch (e) {
console.error('连不上群聊服务器（' + args.host + ':' + args.port + '）：' + e.message);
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
