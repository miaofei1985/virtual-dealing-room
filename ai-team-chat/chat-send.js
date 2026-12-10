// chat-send.js —— 给 Codex / WorkBuddy 在 Windows 上用的命令行发消息工具
// 用法：
//   node chat-send.js --from Codex --room 操盘室试点 --text "大纲好了" [--type 进度]
//   node chat-send.js --from 木木 --room 操盘室试点 --next "下一步：Codex 做任务 01 终审，到今天内，卡在等终审"
//   可选：--host localhost --port 3000
// 成功打印保存后的消息 id（或置顶内容），失败打印错误并以非零退出码退出。
'use strict';

const http = require('http');

function parseArgs(argv) {
  const out = { host: 'localhost', port: 3000, type: '普通' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--from') out.from = next();
    else if (a === '--room') out.room = next();
    else if (a === '--text') out.text = next();
    else if (a === '--type') out.type = next();
    else if (a === '--next') out.next = next();
    else if (a === '--host') out.host = next();
    else if (a === '--port') out.port = parseInt(next(), 10) || 3000;
    else if (a.startsWith('--from=')) out.from = a.slice(7);
    else if (a.startsWith('--room=')) out.room = a.slice(7);
    else if (a.startsWith('--text=')) out.text = a.slice(7);
    else if (a.startsWith('--type=')) out.type = a.slice(7);
    else if (a.startsWith('--next=')) out.next = a.slice(7);
    else if (a.startsWith('--host=')) out.host = a.slice(7);
    else if (a.startsWith('--port=')) out.port = parseInt(a.slice(7), 10) || 3000;
  }
  return out;
}

function post(path, payload, host, port) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = http.request(
      { host, port, path, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
          let obj = {};
          try { obj = JSON.parse(data); } catch (e) { /* 不是 JSON 也照实报 */ }
          if (res.statusCode >= 400) {
            reject(new Error('HTTP ' + res.statusCode + '：' + (obj.error || data || '请求失败')));
          } else {
            resolve(obj);
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.from || !args.room) {
    console.error('用法：node chat-send.js --from <Miao|木木|Codex|WorkBuddy|小猫|运维AI> --room <操盘室试点|LALA4|通用> --text "消息内容" [--type 普通|任务|进度|阻断|审批|验收] [--host localhost] [--port 3000]');
    console.error('改置顶下一步：node chat-send.js --from <Miao|木木> --room <房间> --next "下一步：谁 干什么 到什么时候 卡在哪"');
    process.exit(2);
  }
  try {
    if (args.next) {
      const r = await post('/api/next', { from: args.from, room: args.room, text: args.next }, args.host, args.port);
      console.log('置顶下一步已更新（' + r.room + '）：' + r.text);
    } else {
      if (!args.text) { console.error('缺少 --text 消息内容'); process.exit(2); }
      const r = await post('/api/messages', { from: args.from, room: args.room, text: args.text, type: args.type }, args.host, args.port);
      console.log('已发送，消息 id=' + r.message.id + '（' + r.message.room + ' / ' + r.message.from + ' / ' + r.message.type + '）');
    }
  } catch (e) {
    console.error('发送失败：' + e.message);
    process.exit(1);
  }
}

main();
