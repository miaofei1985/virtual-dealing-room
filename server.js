// 虚拟操盘室 — Node 内置模块后端，无外部依赖
// 账号与存档存在本地 data/users.json；联机数据存在 data/arena.json / data/clans.json / data/hall.json。
// 密码 sha256 加盐哈希，绝不明文存储。本备份不含任何真实用户账号数据。
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const ARENA_FILE = path.join(DATA_DIR, 'arena.json');
const CLANS_FILE = path.join(DATA_DIR, 'clans.json');
const HALL_FILE = path.join(DATA_DIR, 'hall.json');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadJSON(file, def) {
  try {
    if (!fs.existsSync(file)) return def;
    return JSON.parse(fs.readFileSync(file, 'utf8') || JSON.stringify(def));
  } catch (e) { return def; }
}
function saveJSON(file, obj) { fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8'); }
function loadUsers() { return loadJSON(USERS_FILE, {}); }
function saveUsers(u) { saveJSON(USERS_FILE, u); }
function hashPassword(pw, salt) {
  return crypto.createHash('sha256').update(salt + ':' + pw).digest('hex');
}
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sessions = new Map(); // 内存会话 token -> account（重启后需重新登录）
function newToken() { return crypto.randomBytes(24).toString('hex'); }
function validAccount(a) {
  if (typeof a !== 'string') return false;
  a = a.trim();
  if (a.length < 3 || a.length > 64) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)) return true;
  if (/^1\d{10}$/.test(a)) return true;
  if (/^\+?\d{6,15}$/.test(a)) return true;
  return false;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 2 * 1024 * 1024) req.destroy(); });
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { resolve(null); } });
    req.on('error', reject);
  });
}
function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

// ---------- 每日同盘竞技（服务端权威） ----------
// 全服同一天、同一只票、同一条新闻线、同样 100 万起点；48 tick，只算一次。
const ARENA_TICKS = 48;
const ARENA_START = 1000000;
const ARENA_STOCKS = [
  { name: '脑机未来', code: 900000 }, { name: '神经云科', code: 900001 },
  { name: '智算未来', code: 900005 }, { name: '光储一体', code: 900010 },
  { name: '康源药业', code: 900013 }, { name: '星河防务', code: 900017 },
];
function todayStr(d) { const t = d || new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
function arenaDay(dateStr) {
  const rnd = mulberry32(hashSeed('arena-' + dateStr));
  const stock = ARENA_STOCKS[Math.floor(rnd() * ARENA_STOCKS.length)];
  // 新闻线：3 条，其中 1 条是假消息（小作文），先拉后砸；真消息兑现上涨
  const falseAt = 12 + Math.floor(rnd() * 6);
  const news = [
    { tick: 6, text: '机构研报：' + stock.name + '新订单超预期', real: true, shock: 0.02 },
    { tick: falseAt, text: '小道消息：' + stock.name + '将获十亿大单（未经证实）', real: false, shock: 0.05 },
    { tick: falseAt + 4, text: '澄清公告：所谓大单不存在，股价回落', real: false, shock: -0.07 },
    { tick: 30, text: stock.name + '发布新品，机构上调评级', real: true, shock: 0.03 },
    { tick: 40, text: '大盘跳水，情绪降温', real: true, shock: -0.02 },
  ];
  // 预生成 48 tick 价格路径（服务端持有，不下发给客户端，防窥屏）
  const path = [20];
  let p = 20;
  for (let i = 1; i <= ARENA_TICKS; i++) {
    const n = news.find(x => x.tick === i);
    const drift = (rnd() - 0.5) * 0.012 + (n ? n.shock : 0);
    p = Math.max(5, +(p * (1 + drift)).toFixed(2));
    path.push(p);
  }
  return { date: dateStr, stock, news, path, falseAt };
}
function arenaStore() { return loadJSON(ARENA_FILE, { days: {}, points: {} }); }
function arenaSave(s) { saveJSON(ARENA_FILE, s); }
function anon(acct) { return String(acct).slice(0, 3) + '***'; }
function arenaScore(session, day) {
  const endVal = session.cash + session.shares * day.path[session.tick];
  const ret = (endVal - ARENA_START) / ARENA_START;
  // 识破加分：在假消息拉升前减仓、澄清后接回，视为识破小作文
  let trap = 0;
  const soldBefore = session.trades.some(t => t.tick < day.falseAt && t.kind === 'sell');
  const boughtAfter = session.trades.some(t => t.tick > day.falseAt + 4 && t.kind === 'buy');
  if (soldBefore && boughtAfter) trap = 60;
  else if (soldBefore) trap = 30;
  const score = Math.round(1000 * (1 + ret) - session.maxDD * 500 + trap);
  return { score, ret: +ret.toFixed(4), maxDD: +session.maxDD.toFixed(4), trap, endVal: Math.round(endVal) };
}

// ---------- 帮派 / 财阀 ----------
// 帮派最多 5 人，角色：主操盘 / 护盘手 / 情报员 / 实业家；打 AI 财阀或向真人帮派挂挑战。
function clanStore() { return loadJSON(CLANS_FILE, { clans: [], battles: [] }); }
function clanSave(s) { saveJSON(CLANS_FILE, s); }
function clanPower(clan, arena) {
  let power = clan.members.length * 10;
  for (const m of clan.members) {
    const pts = (arena.points[m.account] || 0);
    power += Math.min(20, pts / 50);
  }
  return Math.round(power);
}
function simBattle(powerA, powerB, seedStr) {
  const rnd = mulberry32(hashSeed(seedStr));
  const a = powerA + rnd() * 15, b = powerB + rnd() * 15;
  return a >= b ? 'A' : 'B';
}

// ---------- 交易大厅 ----------
function hallStore() { return loadJSON(HALL_FILE, { events: [], predictions: [] }); }
function hallSave(s) { saveJSON(HALL_FILE, s); }
function hallPush(text, kind) {
  const h = hallStore();
  h.events.unshift({ id: Date.now() + '-' + Math.floor(Math.random() * 1e6), text, kind: kind || 'info', at: new Date().toISOString() });
  if (h.events.length > 100) h.events.length = 100;
  hallSave(h);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    if (p.startsWith('/api/')) {
      // ----- 账号 -----
      if (req.method === 'POST' && p === '/api/register') {
        const body = await readBody(req);
        if (!body) return send(res, 400, { ok: false, error: '请求体不是合法 JSON' });
        const account = String(body.account || '').trim();
        const password = String(body.password || '');
        if (!validAccount(account)) return send(res, 400, { ok: false, error: '请输入有效邮箱或手机号' });
        if (password.length < 6) return send(res, 400, { ok: false, error: '密码至少 6 位' });
        const users = loadUsers();
        if (users[account]) return send(res, 409, { ok: false, error: '该账号已注册，请直接登录' });
        const salt = crypto.randomBytes(16).toString('hex');
        users[account] = { salt, hash: hashPassword(password, salt), createdAt: new Date().toISOString(), state: null };
        saveUsers(users);
        const token = newToken(); sessions.set(token, account);
        return send(res, 200, { ok: true, token, account });
      }
      if (req.method === 'POST' && p === '/api/login') {
        const body = await readBody(req);
        if (!body) return send(res, 400, { ok: false, error: '账号或密码错误' });
        const account = String(body.account || '').trim();
        const password = String(body.password || '');
        const users = loadUsers();
        const u = users[account];
        if (!u || u.hash !== hashPassword(password, u.salt)) return send(res, 401, { ok: false, error: '账号或密码错误' });
        const token = newToken(); sessions.set(token, account);
        return send(res, 200, { ok: true, token, account, hasSave: !!u.state });
      }
      if (req.method === 'POST' && p === '/api/logout') {
        const body = await readBody(req); const t = body && body.token;
        if (t) sessions.delete(t);
        return send(res, 200, { ok: true });
      }
      const tokenFrom = (body) => (body && body.token) || url.searchParams.get('token');
      if (req.method === 'POST' && p === '/api/save') {
        const body = await readBody(req);
        if (!body) return send(res, 400, { ok: false, error: '请求体不是合法 JSON' });
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录或登录已过期，请重新登录' });
        if (!body.state || typeof body.state !== 'object') return send(res, 400, { ok: false, error: '缺少 state' });
        const users = loadUsers();
        if (!users[account]) return send(res, 404, { ok: false, error: '账号不存在' });
        users[account].state = body.state;
        users[account].updatedAt = new Date().toISOString();
        saveUsers(users);
        return send(res, 200, { ok: true, savedAt: users[account].updatedAt });
      }
      if (req.method === 'GET' && p === '/api/load') {
        const account = sessions.get(tokenFrom(null));
        if (!account) return send(res, 401, { ok: false, error: '未登录或登录已过期，请重新登录' });
        const users = loadUsers();
        return send(res, 200, { ok: true, account, state: (users[account] && users[account].state) || null });
      }
      if (req.method === 'POST' && p === '/api/change-password') {
        const body = await readBody(req);
        if (!body) return send(res, 400, { ok: false, error: '请求体不是合法 JSON' });
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const users = loadUsers(); const u = users[account];
        if (!u || u.hash !== hashPassword(String(body.oldPassword || ''), u.salt)) return send(res, 401, { ok: false, error: '原密码错误' });
        if (String(body.newPassword || '').length < 6) return send(res, 400, { ok: false, error: '新密码至少 6 位' });
        const salt = crypto.randomBytes(16).toString('hex');
        u.salt = salt; u.hash = hashPassword(String(body.newPassword), salt);
        saveUsers(users);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'POST' && p === '/api/reset') {
        const body = await readBody(req);
        if (!body) return send(res, 400, { ok: false, error: '未登录' });
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录或登录已过期，请重新登录' });
        const users = loadUsers();
        if (!users[account]) return send(res, 404, { ok: false, error: '账号不存在' });
        users[account].state = null;
        users[account].updatedAt = new Date().toISOString();
        saveUsers(users);
        return send(res, 200, { ok: true });
      }

      // ----- 每日同盘竞技 -----
      if (req.method === 'GET' && p === '/api/arena/today') {
        const date = todayStr();
        const day = arenaDay(date);
        const store = arenaStore();
        const board = (store.days[date] && store.days[date].runs || [])
          .filter(r => r.score != null).sort((a, b) => b.score - a.score).slice(0, 10)
          .map(r => ({ who: anon(r.account), score: r.score, ret: r.ret }));
        return send(res, 200, { ok: true, date, stock: day.stock, startCash: ARENA_START, ticks: ARENA_TICKS, board, newsCount: day.news.length });
      }
      if (req.method === 'POST' && p === '/api/arena/start') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const date = todayStr();
        const store = arenaStore();
        store.days[date] = store.days[date] || { sessions: {}, runs: [] };
        const d = store.days[date];
        const exist = d.sessions[account];
        if (exist && !exist.done) {
          return send(res, 200, { ok: true, resumed: true, tick: exist.tick, price: arenaDay(date).path[exist.tick], cash: exist.cash, shares: exist.shares });
        }
        if (exist && exist.done) return send(res, 409, { ok: false, error: '今日计分局已打完，明天再来（可先玩练习盘）' });
        d.sessions[account] = { account, tick: 0, cash: ARENA_START, shares: 0, peak: ARENA_START, maxDD: 0, trades: [], done: false };
        arenaSave(store);
        return send(res, 200, { ok: true, tick: 0, price: arenaDay(date).path[0], cash: ARENA_START, shares: 0 });
      }
      if (req.method === 'POST' && p === '/api/arena/action') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const date = todayStr();
        const day = arenaDay(date);
        const store = arenaStore();
        const d = store.days[date]; if (!d || !d.sessions[account]) return send(res, 400, { ok: false, error: '请先开局' });
        const s = d.sessions[account];
        if (s.done) return send(res, 409, { ok: false, error: '本局已结束，请结算' });
        const kind = body.kind; const amount = Math.max(0, +body.amount || 0);
        const price = day.path[s.tick];
        if (kind === 'buy' && amount > 0) {
          const shares = Math.min(Math.floor(amount / price / 100) * 100, Math.floor(s.cash / price / 100) * 100);
          if (shares > 0) { s.cash -= shares * price; s.shares += shares; s.trades.push({ tick: s.tick, kind: 'buy', shares, price }); }
        } else if (kind === 'sell' && amount > 0) {
          const shares = Math.min(Math.floor(amount / price / 100) * 100, s.shares);
          if (shares > 0) { s.cash += shares * price; s.shares -= shares; s.trades.push({ tick: s.tick, kind: 'sell', shares, price }); }
        }
        s.tick++;
        const np = day.path[s.tick];
        const val = s.cash + s.shares * np;
        s.peak = Math.max(s.peak, val);
        s.maxDD = Math.max(s.maxDD, (s.peak - val) / s.peak);
        const revealed = day.news.filter(n => n.tick === s.tick).map(n => ({ tick: n.tick, text: n.text, real: n.real }));
        arenaSave(store);
        return send(res, 200, { ok: true, tick: s.tick, price: np, cash: Math.round(s.cash), shares: s.shares, value: Math.round(val), news: revealed, done: s.tick >= ARENA_TICKS });
      }
      if (req.method === 'POST' && p === '/api/arena/settle') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const date = todayStr();
        const day = arenaDay(date);
        const store = arenaStore();
        const d = store.days[date]; if (!d || !d.sessions[account]) return send(res, 400, { ok: false, error: '今日无对局' });
        const s = d.sessions[account];
        if (s.done) return send(res, 409, { ok: false, error: '已结算过' });
        if (s.tick < ARENA_TICKS) return send(res, 409, { ok: false, error: `48 tick 打满才能结算，还剩 ${ARENA_TICKS - s.tick} tick` });
        s.done = true;
        const sc = arenaScore(s, day);
        d.runs.push({ account, score: sc.score, ret: sc.ret, maxDD: sc.maxDD, trap: sc.trap, endVal: sc.endVal, trades: s.trades, path: day.path });
        store.points[account] = (store.points[account] || 0) + Math.max(0, sc.score);
        arenaSave(store);
        // 结算竞猜：猜对盈亏方向 +20 积分
        const h = hallStore();
        let predictWin = 0;
        for (const pr of h.predictions) {
          if (pr.runKey === account + '@' + date && !pr.resolved) {
            pr.resolved = true;
            const won = (pr.guess === 'up') === (sc.ret >= 0);
            if (won) { predictWin += 20; store.points[pr.by] = (store.points[pr.by] || 0) + 20; }
            pr.won = won;
          }
        }
        if (predictWin) arenaSave(store);
        hallSave(h);
        hallPush(`🏆 ${anon(account)} 完成今日同盘，得分 ${sc.score}（收益 ${(sc.ret * 100).toFixed(1)}%）`, 'arena');
        return send(res, 200, { ok: true, ...sc, predictWin, points: store.points[account] || 0 });
      }
      if (req.method === 'GET' && p === '/api/arena/board') {
        const date = url.searchParams.get('date') || todayStr();
        const store = arenaStore();
        const runs = (store.days[date] && store.days[date].runs || []).filter(r => r.score != null).sort((a, b) => b.score - a.score);
        const board = runs.slice(0, 20).map((r, i) => ({ rank: i + 1, who: anon(r.account), score: r.score, ret: r.ret }));
        const points = Object.entries(store.points).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([a, v], i) => ({ rank: i + 1, who: anon(a), points: v }));
        return send(res, 200, { ok: true, date, board, points });
      }
      if (req.method === 'GET' && p === '/api/arena/replay') {
        const date = url.searchParams.get('date') || todayStr();
        const who = url.searchParams.get('who') || '';
        const store = arenaStore();
        const run = (store.days[date] && store.days[date].runs || []).find(r => anon(r.account) === who);
        if (!run) return send(res, 404, { ok: false, error: '未找到该回放' });
        return send(res, 200, { ok: true, who, score: run.score, ret: run.ret, path: run.path, trades: run.trades });
      }

      // ----- 帮派 / 财阀 -----
      if (req.method === 'POST' && p === '/api/clans/create') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const store = clanStore();
        const existing = store.clans.find(c => c.members.some(m => m.account === account));
        if (existing) return send(res, 409, { ok: false, error: `已在帮派「${existing.name}」中，一个账号只能在一个帮派里，不能再建帮` });
        const name = String(body.name || '').trim().slice(0, 12);
        if (!name) return send(res, 400, { ok: false, error: '帮派名不能为空' });
        const code = crypto.randomBytes(3).toString('hex').toUpperCase();
        const clan = { id: 'clan-' + Date.now(), name, code, leader: account, points: 0, members: [{ account, role: '主操盘' }], createdAt: new Date().toISOString() };
        store.clans.push(clan); clanSave(store);
        hallPush(`🤝 新财阀「${name}」成立，邀请码 ${code}`, 'clan');
        return send(res, 200, { ok: true, clan: { id: clan.id, name, code, points: 0, members: clan.members } });
      }
      if (req.method === 'POST' && p === '/api/clans/join') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const store = clanStore();
        const existing = store.clans.find(c => c.members.some(m => m.account === account));
        if (existing) return send(res, 409, { ok: false, error: `已在帮派「${existing.name}」中，一个账号只能在一个帮派里，不能再加入其他帮派` });
        const clan = store.clans.find(c => c.code === String(body.code || '').trim().toUpperCase());
        if (!clan) return send(res, 404, { ok: false, error: '邀请码不存在' });
        if (clan.members.length >= 5) return send(res, 409, { ok: false, error: '帮派已满（最多 5 人）' });
        if (clan.members.some(m => m.account === account)) return send(res, 409, { ok: false, error: '已在帮派中' });
        clan.members.push({ account, role: '护盘手' }); clanSave(store);
        return send(res, 200, { ok: true, clan: { id: clan.id, name: clan.name, code: clan.code, points: clan.points, members: clan.members.map(m => ({ who: anon(m.account), role: m.role, me: m.account === account })) } });
      }
      if (req.method === 'GET' && p === '/api/clans/mine') {
        const account = sessions.get(tokenFrom(null));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const store = clanStore();
        const clan = store.clans.find(c => c.members.some(m => m.account === account));
        if (!clan) return send(res, 200, { ok: true, clan: null });
        return send(res, 200, { ok: true, clan: { id: clan.id, name: clan.name, code: clan.code, points: clan.points, leader: clan.leader === account, members: clan.members.map(m => ({ who: anon(m.account), role: m.role, me: m.account === account })) } });
      }
      if (req.method === 'POST' && p === '/api/clans/battle') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const store = clanStore();
        const clan = store.clans.find(c => c.members.some(m => m.account === account));
        if (!clan) return send(res, 400, { ok: false, error: '请先加入帮派' });
        const arena = arenaStore();
        const myPower = clanPower(clan, arena);
        let foeName, foePower;
        if (body.target === 'ai') { foeName = 'AI 财阀·黑鲨资本'; foePower = 55; }
        else {
          const foe = store.clans.find(c => c.code === String(body.target || '').trim().toUpperCase());
          if (!foe) return send(res, 404, { ok: false, error: '对方帮派不存在' });
          if (foe.id === clan.id) return send(res, 400, { ok: false, error: '不能挑战自己' });
          foeName = '财阀「' + foe.name + '」'; foePower = clanPower(foe, arena);
          // 挂挑战：对方帮主接受后才开打（此处为简化：直接约战记录，等待对方接受）
          const pending = { id: 'bt-' + Date.now(), a: clan.id, b: foe.id, status: 'pending', at: new Date().toISOString() };
          store.battles.push(pending); clanSave(store);
          hallPush(`⚔️ 财阀「${clan.name}」向「${foe.name}」下战书，等对方帮主应战`, 'clan');
          return send(res, 200, { ok: true, challenged: true, battleId: pending.id, foe: foeName });
        }
        const winner = simBattle(myPower, foePower, 'battle-' + Date.now());
        const win = winner === 'A';
        if (win) clan.points += 100; else clan.points = Math.max(0, clan.points - 30);
        clanSave(store);
        hallPush(`⚔️ 财阀「${clan.name}」${win ? '击败' : '不敌'}${foeName}（战力 ${myPower} vs ${foePower}），积分 ${win ? '+100' : '-30'}`, 'clan');
        return send(res, 200, { ok: true, win, myPower, foePower, foe: foeName, points: clan.points });
      }
      if (req.method === 'POST' && p === '/api/clans/accept') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const store = clanStore();
        const bt = store.battles.find(b => b.id === body.battleId && b.status === 'pending');
        if (!bt) return send(res, 404, { ok: false, error: '挑战不存在或已打完' });
        const a = store.clans.find(c => c.id === bt.a), b = store.clans.find(c => c.id === bt.b);
        if (!b || b.leader !== account) return send(res, 403, { ok: false, error: '只有被挑战方帮主能应战' });
        const arena = arenaStore();
        const winner = simBattle(clanPower(a, arena), clanPower(b, arena), 'accept-' + bt.id);
        bt.status = 'done'; bt.winner = winner === 'A' ? a.id : b.id;
        if (winner === 'A') { a.points += 100; b.points = Math.max(0, b.points - 30); }
        else { b.points += 100; a.points = Math.max(0, a.points - 30); }
        clanSave(store);
        hallPush(`⚔️ 财阀「${a.name}」vs「${b.name}」开战，${winner === 'A' ? a.name : b.name} 获胜`, 'clan');
        return send(res, 200, { ok: true, winner: winner === 'A' ? a.name : b.name });
      }

      // ----- 交易大厅 -----
      if (req.method === 'GET' && p === '/api/hall/feed') {
        return send(res, 200, { ok: true, events: hallStore().events.slice(0, 20) });
      }
      if (req.method === 'GET' && p === '/api/hall/live') {
        const date = todayStr();
        const day = arenaDay(date);
        const store = arenaStore();
        const d = store.days[date];
        if (!d) return send(res, 200, { ok: true, live: [] });
        const live = Object.values(d.sessions).filter(s => !s.done && s.tick > 3).map(s => ({
          who: anon(s.account), tick: s.tick - 3, price: day.path[Math.max(0, s.tick - 3)],
          value: Math.round(s.cash + s.shares * day.path[Math.max(0, s.tick - 3)]), runKey: s.account + '@' + date,
        }));
        return send(res, 200, { ok: true, live, note: '观战延迟 3 tick，防窥屏' });
      }
      if (req.method === 'POST' && p === '/api/hall/predict') {
        const body = await readBody(req);
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        if (body.guess !== 'up' && body.guess !== 'down') return send(res, 400, { ok: false, error: '猜盈利或亏损' });
        const h = hallStore();
        if (h.predictions.some(pr => pr.by === account && pr.runKey === body.runKey && !pr.resolved)) {
          return send(res, 409, { ok: false, error: '本局已猜过' });
        }
        h.predictions.push({ by: account, runKey: body.runKey, guess: body.guess, resolved: false, at: new Date().toISOString() });
        hallSave(h);
        return send(res, 200, { ok: true, note: '已下注，结算时猜中 +20 积分' });
      }
      if (req.method === 'GET' && p === '/api/hall/points') {
        const account = sessions.get(tokenFrom(null));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const store = arenaStore();
        return send(res, 200, { ok: true, points: store.points[account] || 0 });
      }
      return send(res, 404, { ok: false, error: '未知接口' });
    }
    // 静态文件
    let fp = p === '/' ? '/index.html' : p;
    fp = path.normalize(fp).replace(/^(\.\.[\/\\])+/, '');
    const file = path.join(PUBLIC, fp);
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 Not Found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    send(res, 500, { ok: false, error: '服务器错误' });
  }
});
server.listen(PORT, () => console.log(`虚拟操盘室已启动: http://localhost:${PORT} （Ctrl+C 停止）`));
