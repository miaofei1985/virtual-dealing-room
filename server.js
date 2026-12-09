// 虚拟操盘室 — Node 内置模块后端，无外部依赖
// 账号与存档存在本地 data/users.json（JSON 文件），密码 sha256 加盐哈希，绝不明文存储。
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadUsers() {
  try {
    if (!fs.existsSync(USERS_FILE)) return {};
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8') || '{}');
  } catch (e) { return {}; }
}
function saveUsers(u) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(u, null, 2), 'utf8');
}
function hashPassword(pw, salt) {
  return crypto.createHash('sha256').update(salt + ':' + pw).digest('hex');
}
// 内存会话 token -> account（重启后需重新登录，存档本身在 users.json 里不受影响）
const sessions = new Map();
function newToken() { return crypto.randomBytes(24).toString('hex'); }
function validAccount(a) {
  if (typeof a !== 'string') return false;
  a = a.trim();
  if (a.length < 3 || a.length > 64) return false;
  // 邮箱或手机号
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

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    if (p.startsWith('/api/')) {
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
        if (!body) return send(res, 400, { ok: false, error: '请求体不是合法 JSON' });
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
      // 以下接口需要 token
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
        if (!body) return send(res, 400, { ok: false, error: '请求体不是合法 JSON' });
        const account = sessions.get(tokenFrom(body));
        if (!account) return send(res, 401, { ok: false, error: '未登录' });
        const users = loadUsers();
        if (users[account]) { users[account].state = null; saveUsers(users); }
        return send(res, 200, { ok: true });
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
