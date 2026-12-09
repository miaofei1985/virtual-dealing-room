// app.js — 虚拟操盘室前端：账号、指挥台、图表、板块联动、机器单、存档
const $ = s => document.querySelector(s);
const E = window.DealingEngine;
const TICKS_PER_DAY = 240;
const PLACERS = [
  { id: 'qiang', name: '阿强', role: '扫货' },
  { id: 'xiaoli', name: '小丽', role: '盘口' },
  { id: 'laochen', name: '老陈', role: '砸盘' },
  { id: 'ajie', name: '阿杰', role: '放消息' },
];
const COMMANDS = [
  { id: 'sweep', label: '扫货拉升', kind: 'buy', illegal: true, risk: 6, cd: 0, desc: '大单扫货推高价' },
  { id: 'smash', label: '打压砸盘', kind: 'sell', illegal: true, risk: 6, cd: 0, desc: '大单砸低价' },
  { id: 'distribute', label: '出货派发', kind: 'sell', illegal: true, risk: 4, cd: 0, desc: '悄悄卖，少砸盘' },
  { id: 'wash', label: '洗盘震仓', kind: 'wash', illegal: true, risk: 5, cd: 10, desc: '先砸下去再接回来' },
  { id: 'support', label: '封单托底', kind: 'support', illegal: true, risk: 3, cd: 5, desc: '大单挂买盘托底，30 tick 撤单' },
  { id: 'wall', label: '挂墙压价', kind: 'wall', illegal: true, risk: 3, cd: 5, desc: '大单挂卖盘压价，30 tick 撤单' },
  { id: 'goodnews', label: '放利多消息', kind: 'goodnews', illegal: true, risk: 8, cd: 20, fee: 20000, desc: '发利多快讯，扣公关费' },
  { id: 'badnews', label: '放利空消息', kind: 'badnews', illegal: true, risk: 8, cd: 20, fee: 20000, desc: '发利空快讯，扣公关费' },
];
const AMOUNTS = [1000000, 3000000, 5000000, 10000000, 20000000];
const SECTOR_DEFS = [
  ['脑机接口', [['神经云科', 900001], ['脑联科技', 900002], ['意念医疗', 900003], ['芯脑互联', 900004]]],
  ['人工智能', [['智算未来', 900005], ['大模型工场', 900006], ['算力先锋', 900007], ['慧眼视觉', 900008]]],
  ['新能源', [['绿能新材', 900009], ['光储一体', 900010], ['氢能动力', 900011], ['锂电先锋', 900012]]],
  ['医药生物', [['康源药业', 900013], ['基因密码', 900014], ['安康生物', 900015], ['仁心医疗', 900016]]],
  ['军工航天', [['星河防务', 900017], ['天穹航天', 900018], ['雷达先锋', 900019], ['卫通科技', 900020]]],
  ['消费电子', [['灵犀手机', 900021], ['柔屏显示', 900022], ['声学未来', 900023], ['穿戴新潮', 900024]]],
];
let S = null; // 游戏状态
let sel = { placer: 'qiang', cmd: 'sweep', amount: 5000000, mode: 'big', hands: 50 };
let chartMode = 'minute';
let viewing = 'MAIN'; // MAIN 或个股代码
let token = localStorage.getItem('vdr_token') || '';
let account = localStorage.getItem('vdr_account') || '';
let autoTimer = null;
let rnd = E.mulberry32(12345);

function newGame(seedStr) {
  const seed = seedStr || ('day1-' + Date.now());
  rnd = E.mulberry32(E.hashSeed(seed));
  const history = E.genHistory(seed, 18.88);
  const open = history[history.length - 1].close; // 今日开盘 = 昨日收盘，衔接 59 天历史
  const sectors = SECTOR_DEFS.map(([name, stocks], si) => ({
    name, heat: 40 + Math.floor(rnd() * 40),
    flow: (rnd() - 0.4) * 2,
    stocks: stocks.map(([nm, code], j) => {
      const p = +(12 + rnd() * 28).toFixed(2);
      return { name: nm, code, price: p, prevClose: +(p * (1 - (rnd() - 0.5) * 0.03)).toFixed(2), open: p, vol: Math.round(200000 + rnd() * 900000), held: 0, cost: 0, intra: [p], sector: name, sectorIdx: si };
    }),
  }));
  // 龙头定为神经云科
  const s = {
    day: 1, tick: 0, seed, open, prevClose: history[history.length - 1].close,
    price: open, history, intraday: [open], sectorIntra: [100],
    cash: 80000000,
    placers: { qiang: { shares: 500000, costTotal: 500000 * 17.5 }, xiaoli: { shares: 500000, costTotal: 500000 * 17.5 }, laochen: { shares: 500000, costTotal: 500000 * 17.5 }, ajie: { shares: 500000, costTotal: 500000 * 17.5 } },
    fomo: 50, panic: 30, control: 35, harvested: 0, risk: 0,
    retailCost: 19.6, retailShares: 12000000,
    linkedCode: 900001, linkedHeld: {}, // code -> {shares,costTotal}
    cooldowns: {}, wallOrders: [], machine: null, danmuOn: true,
    stopZones: [
      { price: +(open * 0.97).toFixed(2), density: 82, broken: false },
      { price: +(open * 0.94).toFixed(2), density: 64, broken: false },
      { price: +(open * 0.90).toFixed(2), density: 45, broken: false },
    ],
    sectors, log: [], gameOver: false, closed: false,
  };
  s.log.push('第1天开盘：BOSS 掌控「脑机未来」，现金 8000万，底仓 200万股（每人 50万股）。');
  return s;
}
function totalShares() { return PLACERS.reduce((a, p) => a + (S.placers[p.id].shares || 0), 0); }
function playerCost() { const sh = totalShares(); if (!sh) return 0; const tot = PLACERS.reduce((a, p) => a + S.placers[p.id].costTotal, 0); return tot / sh; }
function totalAssets() {
  let v = S.cash + totalShares() * S.price;
  for (const code in S.linkedHeld) { const h = S.linkedHeld[code]; const st = findStock(+code); if (st) v += h.shares * st.price; }
  return v;
}
function findStock(code) { for (const sec of S.sectors) for (const st of sec.stocks) if (st.code === code) return st; return null; }
function findSectorOf(code) { for (const sec of S.sectors) for (const st of sec.stocks) if (st.code === code) return sec; return null; }
function mainSector() { return S.sectors[0]; }
function log(msg, cls) { S.log.unshift(`[${clockStr()}] ${msg}`); if (S.log.length > 80) S.log.pop(); renderLog(); }
function clockStr() { const mins = 570 + S.tick; const h = Math.floor(mins / 60), m = mins % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
function danmu(text, cls) {
  if (!S.danmuOn) return;
  const layer = $('#danmuLayer'); if (!layer) return;
  const d = document.createElement('div');
  d.className = 'danmu ' + (cls || '');
  d.textContent = text;
  d.style.top = (Math.random() * 82) + '%';
  const dur = cls === 'boss' || cls === 'reg' ? 14 : 8;
  d.style.animationDuration = dur + 's';
  layer.appendChild(d);
  setTimeout(() => d.remove(), dur * 1000 + 500);
  while (layer.children.length > 14) layer.firstChild.remove();
}
const RETAIL_LINES = ['散户：涨了涨了，快追！', '散户：这票要飞，别卖！', '散户：跌了怎么办，要不要割？', '散户：主力在洗盘，拿住！', '散户：破位了，快跑啊！', '散户：利好来了，冲！'];
const PLACER_LINES = { qiang: '阿强：扫货完成，盘口干净了。', xiaoli: '小丽：盘口已控，买卖盘正常。', laochen: '老陈：砸盘到位，等散户割肉。', ajie: '阿杰：消息已放出，等发酵。' };

// ---- 买卖核心：真实影响价格 ----
function doBuy(placerId, amount, isMachine, target) {
  const price = target === 'MAIN' ? S.price : findStock(target).price;
  const shares = Math.floor(amount / price / 100) * 100;
  if (shares <= 0) return null;
  const cost = shares * price;
  if (S.cash < cost) { alert('现金不足'); return null; }
  S.cash -= cost;
  const pct = E.impactPct(cost, price, isMachine);
  if (target === 'MAIN') {
    S.price = +(S.price * (1 + pct)).toFixed(2);
    S.placers[placerId].shares += shares;
    S.placers[placerId].costTotal += cost;
    S.fomo = Math.min(100, S.fomo + (isMachine ? 1 : 4));
    S.panic = Math.max(0, S.panic - 3);
  } else {
    const st = findStock(target);
    st.price = +(st.price * (1 + pct)).toFixed(2);
    const h = S.linkedHeld[target] || { shares: 0, costTotal: 0 };
    h.shares += shares; h.costTotal += cost; S.linkedHeld[target] = h;
    // 联动：同板块带动主票
    const same = st.sectorIdx === 0;
    const drag = pct * (same ? 0.55 : 0.15);
    S.price = +(S.price * (1 + drag)).toFixed(2);
    S.fomo = Math.min(100, S.fomo + 2);
  }
  S.control = Math.min(98, S.control + (isMachine ? 0.3 : 1));
  return { shares, cost, price, pct };
}
function doSell(placerId, amount, isMachine, target, quiet) {
  const price = target === 'MAIN' ? S.price : findStock(target).price;
  let shares = Math.floor(amount / price / 100) * 100;
  if (target === 'MAIN') shares = Math.min(shares, S.placers[placerId].shares);
  else { const h = S.linkedHeld[target]; if (!h) return null; shares = Math.min(shares, h.shares); }
  if (shares <= 0) { alert('没有可卖的持仓'); return null; }
  const proceeds = shares * price;
  const pct = E.impactPct(proceeds, price, isMachine) * (quiet ? 0.35 : 1);
  S.cash += proceeds;
  if (target === 'MAIN') {
    const pl = S.placers[placerId];
    const avg = pl.shares ? pl.costTotal / pl.shares : price;
    pl.costTotal = Math.max(0, pl.costTotal - avg * shares); pl.shares -= shares;
    S.price = +(S.price * (1 - pct)).toFixed(2);
    S.harvested += Math.max(0, proceeds - avg * shares);
    S.panic = Math.min(100, S.panic + (quiet ? 2 : 5));
    S.fomo = Math.max(0, S.fomo - 3);
  } else {
    const st = findStock(target); const h = S.linkedHeld[target];
    const avg = h.shares ? h.costTotal / h.shares : price;
    h.costTotal = Math.max(0, h.costTotal - avg * shares); h.shares -= shares;
    if (!h.shares) delete S.linkedHeld[target];
    st.price = +(st.price * (1 - pct)).toFixed(2);
    const same = st.sectorIdx === 0;
    S.price = +(S.price * (1 - pct * (same ? 0.55 : 0.15))).toFixed(2);
    S.harvested += Math.max(0, proceeds - avg * shares);
    S.panic = Math.min(100, S.panic + 3);
  }
  return { shares, proceeds, price, pct };
}
function addRisk(n, why) {
  S.risk = Math.min(100, S.risk + n);
  if (S.risk >= 100) {
    S.gameOver = true;
    const fine = Math.round(S.cash * 0.2);
    S.cash -= fine;
    danmu('⚠️ 监管立案！罚没 ' + E.fmtMoney(fine) + '，游戏结束', 'reg');
    showEnd('监管立案 · 游戏结束', `监管风险达到 100。${why || ''}<br>罚没 ${E.fmtMoney(fine)}，剩余现金 ${E.fmtMoney(S.cash)}。可重新开局。`);
    log('监管立案，罚没 ' + E.fmtMoney(fine));
  }
}
function checkStopLoss() {
  for (const z of S.stopZones) {
    if (!z.broken && S.price < z.price) {
      z.broken = true;
      const extra = 0.012 + z.density / 100 * 0.01;
      S.price = +(S.price * (1 - extra)).toFixed(2);
      S.panic = Math.min(100, S.panic + 18);
      S.fomo = Math.max(0, S.fomo - 12);
      const gain = Math.round(z.density * 12000);
      S.harvested += gain; S.cash += gain;
      danmu(`💥 爆仓播报：${z.price}元止损区击穿，连环强平！收割 ${E.fmtMoney(gain)}`, 'reg');
      log(`止损区 ${z.price}元击穿，连环强平，收割 ${E.fmtMoney(gain)}`);
    }
  }
}

// ---- 执行指令 ----
function executeCommand() {
  if (!S || S.gameOver) return;
  const cmd = COMMANDS.find(c => c.id === sel.cmd);
  const placer = PLACERS.find(p => p.id === sel.placer);
  const cdLeft = (S.cooldowns[cmd.id] || 0);
  if (cdLeft > 0) { alert(`${cmd.label}冷却中，还剩 ${cdLeft} tick`); return; }
  if (cmd.fee) { if (S.cash < cmd.fee) { alert('现金不足付公关费'); return; } S.cash -= cmd.fee; }
  // 机器单：只建单，不立即全额成交
  if (sel.mode === 'machine' && (cmd.kind === 'buy' || cmd.kind === 'sell')) {
    if (S.machine && S.machine.active) { alert('已有进行中的机器单，请先暂停/停止'); return; }
    const hands = sel.hands; // 每笔手数
    const per = hands * 100 * S.price;
    const n = Math.max(1, Math.round(sel.amount / per));
    S.machine = { active: true, paused: false, cmdId: cmd.id, placerId: sel.placer, target: 'MAIN', total: sel.amount, per, totalChunks: n, done: 0, doneAmount: 0, avgPrice: 0, kind: cmd.kind };
    log(`机器单启动：${cmd.label} ${E.fmtMoney(sel.amount)}，拆 ${n} 笔，每笔 ${hands} 手`);
    danmu(`BOSS：机器单启动 ${cmd.label} ${E.fmtMoney(sel.amount)}`, 'boss');
    saveSoon(); renderAll(); return;
  }
  let r = null;
  if (cmd.kind === 'buy') r = doBuy(sel.placer, sel.amount, false, 'MAIN');
  else if (cmd.kind === 'sell') r = doSell(sel.placer, sel.amount, false, 'MAIN', cmd.id === 'distribute');
  else if (cmd.kind === 'wash') {
    const s1 = doSell(sel.placer, sel.amount * 0.6, false, 'MAIN', false);
    const s2 = s1 ? doBuy(sel.placer, sel.amount * 0.55, false, 'MAIN') : null;
    r = s1; log(`${placer.name}洗盘：先砸 ${s1 ? E.fmtNum(s1.shares) : 0} 股，再接回 ${s2 ? E.fmtNum(s2.shares) : 0} 股`);
  } else if (cmd.kind === 'support' || cmd.kind === 'wall') {
    S.wallOrders.push({ kind: cmd.kind, placerId: sel.placer, amount: sel.amount, price: S.price, left: 30 });
    log(`${placer.name}${cmd.label}：${E.fmtMoney(sel.amount)} 已挂进五档盘口，30 tick 后自动撤单`);
    danmu(`BOSS：${cmd.label} ${E.fmtMoney(sel.amount)} 已挂盘`, 'boss');
    S.risk += cmd.risk;
  } else if (cmd.kind === 'goodnews' || cmd.kind === 'badnews') {
    const good = cmd.kind === 'goodnews';
    S.price = +(S.price * (1 + (good ? 0.018 : -0.018))).toFixed(2);
    S.fomo = Math.min(100, S.fomo + (good ? 14 : -10));
    S.panic = Math.min(100, S.panic + (good ? -8 : 16));
    danmu(good ? '📢 快讯：脑机未来取得重大技术突破，机构上调评级！' : '📢 快讯：脑机未来被曝订单不及预期，资金出逃！', 'news');
    log(`${placer.name}${cmd.label}（公关费 ${E.fmtMoney(cmd.fee)}）`);
  }
  if (r) {
    log(`${placer.name} ${cmd.label} ${E.fmtMoney(sel.amount)}：成交 ${E.fmtNum(r.shares || 0)} 股，现价 ${S.price}元`);
    danmu(`BOSS：${placer.name} ${cmd.label} ${E.fmtMoney(sel.amount)}`, 'boss');
    danmu(PLACER_LINES[sel.placer] || '', '');
  }
  if (cmd.cd) S.cooldowns[cmd.id] = cmd.cd;
  if (cmd.risk) addRisk(cmd.risk, cmd.label + '拉高了监管关注。');
  if (Math.random() < 0.5) danmu(RETAIL_LINES[Math.floor(Math.random() * RETAIL_LINES.length)], '');
  checkStopLoss();
  saveSoon(); renderAll();
}
// 联动买卖
function linkedTrade(kind) {
  if (!S || S.gameOver) return;
  const st = findStock(S.linkedCode); if (!st) return;
  if (sel.mode === 'machine') {
    if (S.machine && S.machine.active) { alert('已有进行中的机器单'); return; }
    const per = sel.hands * 100 * st.price;
    const n = Math.max(1, Math.round(sel.amount / per));
    S.machine = { active: true, paused: false, cmdId: kind === 'buy' ? 'linked-buy' : 'linked-sell', placerId: sel.placer, target: S.linkedCode, total: sel.amount, per, totalChunks: n, done: 0, doneAmount: 0, avgPrice: 0, kind };
    log(`联动机器单启动：${st.name} ${kind === 'buy' ? '点火' : '出货'} ${E.fmtMoney(sel.amount)}，拆 ${n} 笔`);
    saveSoon(); renderAll(); return;
  }
  const r = kind === 'buy' ? doBuy(sel.placer, sel.amount, false, S.linkedCode) : doSell(sel.placer, sel.amount, false, S.linkedCode, false);
  if (r) { log(`联动${kind === 'buy' ? '点火' : '出货'} ${st.name}：${E.fmtMoney(sel.amount)}，成交 ${E.fmtNum(r.shares)} 股`); danmu(`BOSS：联动 ${st.name} ${kind === 'buy' ? '点火拉升' : '打压出货'}`, 'boss'); addRisk(3, '联动操作拉高了监管关注。'); checkStopLoss(); }
  saveSoon(); renderAll();
}
// ---- tick 推进 ----
function tick() {
  if (!S || S.gameOver) return;
  if (S.tick >= TICKS_PER_DAY) { closeDay(); return; }
  S.tick++;
  // 冷却、挂单倒计时
  for (const k in S.cooldowns) if (S.cooldowns[k] > 0) S.cooldowns[k]--;
  S.wallOrders = S.wallOrders.filter(w => { w.left--; if (w.left <= 0) { log(`${w.kind === 'support' ? '封单托底' : '挂墙压价'}自动撤单`); return false; } return true; });
  // 机器单：每 tick 成交一笔
  if (S.machine && S.machine.active && !S.machine.paused) {
    const m = S.machine;
    const amt = Math.min(m.per, m.total - m.doneAmount);
    const r = m.kind === 'buy' ? doBuy(m.placerId, amt, true, m.target) : doSell(m.placerId, amt, true, m.target, false);
    if (r) {
      m.done++; m.doneAmount += amt;
      const px = r.price; m.avgPrice = ((m.avgPrice * (m.done - 1)) + px) / m.done;
      if (m.done >= m.totalChunks || m.doneAmount >= m.total) { m.active = false; log(`机器单完成：成交 ${m.done} 笔，均价 ${m.avgPrice.toFixed(2)}元`); danmu('机器单已打完', 'boss'); }
    } else { m.active = false; log('机器单停止：无可成交持仓/现金'); }
    addRisk(0.2, '');
  }
  // 主票随机游走 + 挂单托底/压价影响
  const wallBuy = S.wallOrders.filter(w => w.kind === 'support').length;
  const wallSell = S.wallOrders.filter(w => w.kind === 'wall').length;
  S.price = +E.walkStep(S.price, S.open, rnd, 0.0035 + wallSell * 0.0004 - wallBuy * 0.0004).toFixed(2);
  S.price = Math.max(1, S.price);
  S.intraday.push(S.price);
  // 板块/个股跳动 + 双向联动
  const mainChg = (S.price - S.open) / S.open;
  S.sectors.forEach((sec, si) => {
    sec.heat = Math.max(5, Math.min(100, sec.heat + (rnd() - 0.5) * 4 + mainChg * 30 * (si === 0 ? 1 : 0.3)));
    sec.flow = +((sec.flow * 0.9 + (rnd() - 0.5) * 0.4 + mainChg * 2 * (si === 0 ? 1 : 0.3)).toFixed(2));
    sec.stocks.forEach(st => {
      const follow = si === 0 ? 0.6 : 0.2; // 同板块跟涨强，跨板块弱
      const drift = mainChg * follow * 0.08 + (rnd() - 0.5) * 0.006;
      st.price = Math.max(1, +(st.price * (1 + drift)).toFixed(2));
      st.vol += Math.round(rnd() * 8000);
      st.intra.push(st.price); if (st.intra.length > TICKS_PER_DAY + 1) st.intra.shift();
    });
    // 板块龙头异动反拖主票
    const leader = sec.stocks[0];
    const lChg = (leader.price - leader.open) / leader.open;
    if (Math.abs(lChg) > 0.03 && rnd() < 0.3) {
      S.price = +(S.price * (1 + lChg * 0.06 * (si === 0 ? 1 : 0.3))).toFixed(2);
    }
  });
  // 板块对照线（脑机接口板块均价归一化）
  const secAvg = mainSector().stocks.reduce((a, st) => a + st.price / st.open, 0) / 4;
  S.sectorIntra.push(+(100 * secAvg).toFixed(2));
  // 情绪均值回归
  S.fomo = Math.max(5, Math.min(95, S.fomo + (rnd() - 0.5) * 3 + (S.price > S.open ? 0.4 : -0.4)));
  S.panic = Math.max(5, Math.min(95, S.panic + (rnd() - 0.5) * 3 + (S.price < S.open ? 0.4 : -0.4)));
  S.control = Math.max(5, Math.min(98, S.control + (rnd() - 0.5) * 1));
  if (S.tick % 18 === 0 && Math.random() < 0.7) danmu(RETAIL_LINES[Math.floor(Math.random() * RETAIL_LINES.length)], '');
  if (S.tick % 40 === 0 && S.risk > 60) danmu('⚠️ 监管警告：近期交易异常，请注意合规', 'reg');
  checkStopLoss();
  if (S.tick >= TICKS_PER_DAY) closeDay();
  else { renderAll(); if (S.tick % 5 === 0) saveSoon(); }
}
function closeDay() {
  S.closed = true;
  const chg = (S.price - S.open) / S.open * 100;
  const grade = chg >= 3 ? 'S · 完美控盘' : chg >= 1 ? 'A · 稳健拉升' : chg >= -1 ? 'B · 横盘震荡' : chg >= -3 ? 'C · 控盘失利' : 'D · 被散户反杀';
  S.history.push({ day: S.day, open: S.open, high: Math.max(...S.intraday), low: Math.min(...S.intraday), close: S.price, vol: Math.round(totalShares() * 0.4 + 800000) });
  if (S.history.length > 120) S.history.shift();
  showEnd(`第 ${S.day} 天收盘 · 评级 ${grade}`, `收盘价 ${S.price}元，涨跌 ${chg.toFixed(2)}%<br>总资产 ${E.fmtMoney(totalAssets())} · 现金 ${E.fmtMoney(S.cash)}<br>已收割 ${E.fmtMoney(S.harvested)} · 监管风险 ${Math.round(S.risk)}<br>可点「次日延续」继续，或「重新开局」。`);
  log(`第 ${S.day} 天收盘 ${S.price}元（${chg.toFixed(2)}%），评级 ${grade}`);
  saveSoon(); renderAll();
}
function nextDay() {
  if (!S) return;
  const lastClose = S.price;
  S.day++; S.tick = 0; S.closed = false;
  S.open = lastClose; S.prevClose = lastClose; S.price = lastClose;
  S.intraday = [lastClose]; S.sectorIntra = [100];
  S.sectors.forEach(sec => sec.stocks.forEach(st => { st.open = st.price; st.prevClose = st.price; st.intra = [st.price]; }));
  S.stopZones = [
    { price: +(lastClose * 0.97).toFixed(2), density: 70 + Math.floor(rnd() * 20), broken: false },
    { price: +(lastClose * 0.94).toFixed(2), density: 50 + Math.floor(rnd() * 20), broken: false },
    { price: +(lastClose * 0.90).toFixed(2), density: 35 + Math.floor(rnd() * 15), broken: false },
  ];
  S.risk = Math.max(0, S.risk - 8);
  log(`第 ${S.day} 天开盘 ${lastClose}元`);
  danmu(`第 ${S.day} 天开盘`, 'boss');
  saveSoon(); renderAll();
}
function showEnd(title, html) { $('#endTitle').textContent = title; $('#endBody').innerHTML = html; $('#endModal').classList.remove('hidden'); }

// ---- 渲染 ----
function renderAll() {
  if (!S) return;
  const chg = (S.price - S.open) / S.open * 100;
  const cls = chg >= 0 ? 'up' : 'down';
  $('#topPrice').textContent = S.price.toFixed(2) + '元';
  $('#topChg').textContent = (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%'; $('#topChg').className = cls;
  $('#topDate').textContent = `第${S.day}天 ${clockStr()}`;
  $('#topCash').textContent = E.fmtMoney(S.cash);
  $('#topAssets').textContent = E.fmtMoney(totalAssets());
  $('#topRisk').textContent = Math.round(S.risk);
  $('#clockText').textContent = clockStr(); $('#dayText').textContent = S.day; $('#tickText').textContent = S.tick;
  const sec = mainSector();
  const secChg = ((sec.stocks.reduce((a, st) => a + (st.price - st.open) / st.open, 0) / 4) * 100);
  $('#sectorLine').textContent = `板块 脑机接口 ${(secChg >= 0 ? '+' : '')}${secChg.toFixed(2)}% · 热度 ${Math.round(sec.heat)}`;
  // 标题随看盘切换
  if (viewing === 'MAIN') {
    $('#stockTitle').innerHTML = `脑机未来 <span class="code">900000</span>`;
    $('#watchTag').textContent = '';
    $('#stockSub').textContent = `脑机接口 · 流通盘 2000万股 · 开盘 ${S.open.toFixed(2)}元`;
    $('#bigPrice').textContent = S.price.toFixed(2);
    $('#bigChg').textContent = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}% · ${(S.price - S.open >= 0 ? '+' : '')}${(S.price - S.open).toFixed(2)}元`;
    $('#btnBackMain').classList.add('hidden');
  } else {
    const st = findStock(+viewing);
    const c2 = (st.price - st.open) / st.open * 100;
    $('#stockTitle').innerHTML = `${st.name} <span class="code">${st.code}</span>`;
    $('#watchTag').textContent = '看盘中';
    $('#stockSub').textContent = `${st.sector} · 开盘 ${st.open.toFixed(2)}元 · 现价 ${st.price.toFixed(2)}元`;
    $('#bigPrice').textContent = st.price.toFixed(2);
    $('#bigChg').textContent = `${c2 >= 0 ? '+' : ''}${c2.toFixed(2)}% · ${(st.price - st.open >= 0 ? '+' : '')}${(st.price - st.open).toFixed(2)}元`;
    $('#btnBackMain').classList.remove('hidden');
  }
  // 持仓
  $('#holdSummary').innerHTML = `<span>总实仓 <b>${E.fmtNum(totalShares())} 股</b></span><span>实仓市值 <b>${E.fmtMoney(totalShares() * S.price)}</b></span><span>占流通盘 <b>${(totalShares() / 20000000 * 100).toFixed(1)}%</b></span><span>现价 <b>${S.price.toFixed(2)}元</b></span>`;
  $('#placerTable').innerHTML = PLACERS.map(p => {
    const h = S.placers[p.id]; const tot = totalShares() || 1;
    return `<tr><td>${p.name}（${p.role}）</td><td>${E.fmtNum(h.shares)}</td><td>${E.fmtMoney(h.shares * S.price)}</td><td>${h.shares ? (h.costTotal / h.shares).toFixed(2) : '--'}元</td><td>${(h.shares / tot * 100).toFixed(1)}%</td></tr>`;
  }).join('');
  const lh = Object.entries(S.linkedHeld).map(([code, h]) => { const st = findStock(+code); return st ? `${st.name} ${E.fmtNum(h.shares)}股（${E.fmtMoney(h.shares * st.price)}）` : ''; }).filter(Boolean).join('；');
  $('#linkedHold').textContent = lh ? '联动持仓：' + lh : '联动持仓：暂无';
  // 散户/风控
  $('#fomoBar').style.width = S.fomo + '%'; $('#fomoVal').textContent = Math.round(S.fomo);
  $('#panicBar').style.width = S.panic + '%'; $('#panicVal').textContent = Math.round(S.panic);
  $('#controlBar').style.width = S.control + '%'; $('#controlVal').textContent = Math.round(S.control);
  $('#riskBar').style.width = S.risk + '%'; $('#riskVal').textContent = Math.round(S.risk);
  $('#retailCost').textContent = S.retailCost.toFixed(2) + '元';
  $('#playerCost').textContent = playerCost().toFixed(2) + '元';
  $('#harvested').textContent = E.fmtMoney(S.harvested);
  $('#stopMap').innerHTML = S.stopZones.map(z => `<div class="stop-zone"><span>${z.price.toFixed(2)}元</span><div class="bar" style="width:${z.density}%"></div><span>${z.broken ? '💥 已击穿' : '密度 ' + z.density}</span></div>`).join('');
  // 冷却
  $('#cooldowns').innerHTML = COMMANDS.filter(c => (S.cooldowns[c.id] || 0) > 0).map(c => `${c.label}冷却 ${S.cooldowns[c.id]} tick`).join(' · ') || '无冷却中的手段';
  // 机器单面板
  const mp = $('#machinePanel');
  if (S.machine) {
    const m = S.machine;
    mp.classList.remove('hidden');
    mp.innerHTML = `机器单 ${m.active ? (m.paused ? '已暂停' : '进行中') : '已完成/停止'} · ${m.cmdId} · 进度 ${m.done}/${m.totalChunks} 笔 · 已成交 ${E.fmtMoney(m.doneAmount)} · 均价 ${m.avgPrice ? m.avgPrice.toFixed(2) : '--'}元 · 剩余 ${m.totalChunks - m.done} 笔<br>
    <button id="btnMPause">${m.paused ? '继续' : '暂停'}</button> <button id="btnMStop">停止</button>`;
    $('#btnMPause').onclick = () => { m.paused = !m.paused; saveSoon(); renderAll(); };
    $('#btnMStop').onclick = () => { m.active = false; log('机器单已停止，剩余未成交'); saveSoon(); renderAll(); };
  } else mp.classList.add('hidden');
  // 联动信息
  const lst = findStock(S.linkedCode);
  $('#linkedInfo').textContent = lst ? `${lst.name} ${lst.code} 现价 ${lst.price.toFixed(2)}元（${((lst.price - lst.open) / lst.open * 100).toFixed(2)}%），持仓 ${S.linkedHeld[S.linkedCode] ? E.fmtNum(S.linkedHeld[S.linkedCode].shares) + '股' : '0股'}` : '';
  renderBook(); renderSectors(); drawChart(); renderLog();
}
function renderLog() { if (S) $('#logBox').innerHTML = S.log.map(l => `<div>${l}</div>`).join(''); }
function renderBook() {
  const mk = (side) => {
    let html = '';
    for (let i = 5; i >= 1; i--) {
      const px = side === 'ask' ? S.price + i * 0.02 : S.price - i * 0.02;
      const wall = S.wallOrders.find(w => (side === 'ask' && w.kind === 'wall' && i === 1) || (side === 'bid' && w.kind === 'support' && i === 1));
      const vol = Math.round(800 + Math.random() * 4000 + (wall ? wall.amount / S.price : 0));
      html += `<div class="book-row ${wall ? 'me' : ''}"><span>${side === 'ask' ? '卖' + (6 - i) : '买' + i} ${px.toFixed(2)}</span><span>${E.fmtNum(vol)}股${wall ? ' 🔒我的挂单' : ''}</span></div>`;
    }
    return html;
  };
  $('#askBook').innerHTML = mk('ask'); $('#bidBook').innerHTML = mk('bid');
}
function renderSectors() {
  const grid = $('#sectorGrid');
  grid.innerHTML = S.sectors.map((sec, si) => {
    const chg = sec.stocks.reduce((a, st) => a + (st.price - st.open) / st.open, 0) / 4 * 100;
    const leader = [...sec.stocks].sort((a, b) => (b.price - b.open) / b.open - (a.price - a.open) / a.open)[0];
    const rows = sec.stocks.map(st => {
      const c = (st.price - st.open) / st.open * 100;
      return `<div class="stock-row ${String(st.code) === String(viewing) ? 'viewing' : ''}" data-code="${st.code}">
        <span>${st.name} ${st.code} ${String(st.code) === String(viewing) ? '· 看盘中' : ''}</span>
        <span>${st.price.toFixed(2)}</span><span class="${c >= 0 ? 'up' : 'down'}">${c >= 0 ? '+' : ''}${c.toFixed(2)}%</span>
        <span class="small">成交 ${E.fmtNum(st.vol)}</span><span class="small">持仓 ${S.linkedHeld[st.code] ? E.fmtNum(S.linkedHeld[st.code].shares) : 0}</span>
      </div>`;
    }).join('');
    return `<div class="sector-card" data-sec="${si}"><h3>${sec.name} <span class="${chg >= 0 ? 'up' : 'down'}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</span></h3>
      <div class="small">龙头 ${leader.name} · 资金流向 ${sec.flow >= 0 ? '流入' : '流出'} ${Math.abs(sec.flow).toFixed(1)}亿 · 热度 ${Math.round(sec.heat)}</div>${rows}</div>`;
  }).join('');
  grid.querySelectorAll('.stock-row').forEach(el => el.onclick = (e) => { e.stopPropagation(); viewing = el.dataset.code; document.getElementById('chartWrap').scrollIntoView({ behavior: 'smooth' }); renderAll(); });
}
// ---- Canvas 图表 ----
function drawChart() {
  const cv = $('#chart'); if (!cv || !S) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H);
  const isMain = viewing === 'MAIN';
  const series = isMain ? S.intraday : findStock(+viewing).intra;
  const open = isMain ? S.open : findStock(+viewing).open;
  const pcost = playerCost(), rcost = S.retailCost;
  if (chartMode === 'minute') {
    const all = [...series, ...S.sectorIntra.map(v => v / 100 * open)];
    let mn = Math.min(...all, open * 0.98), mx = Math.max(...all, open * 1.02);
    const pad = (mx - mn) * 0.1 || 1; mn -= pad; mx += pad;
    const X = i => 40 + i / (TICKS_PER_DAY) * (W - 50);
    const Y = v => 10 + (1 - (v - mn) / (mx - mn)) * (H - 70);
    // 成本线
    const costLine = (val, color, label) => { if (!val) return; ctx.strokeStyle = color; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(40, Y(val)); ctx.lineTo(W - 10, Y(val)); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = color; ctx.fillText(label + val.toFixed(2), 44, Y(val) - 4); };
    ctx.font = '11px sans-serif';
    costLine(pcost, '#fb923c', '玩家成本 '); costLine(rcost, '#c084fc', '散户成本 ');
    // 板块对照（青色）
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.5; ctx.beginPath();
    S.sectorIntra.forEach((v, i) => { const y = Y(v / 100 * open); i ? ctx.lineTo(X(i), y) : ctx.moveTo(X(i), y); }); ctx.stroke();
    // 主线
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath();
    series.forEach((v, i) => { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); }); ctx.stroke();
    // 成交量柱（底部）
    ctx.fillStyle = '#334155';
    series.forEach((v, i) => { if (i % 4) return; const h = 8 + (i % 10); ctx.fillRect(X(i), H - 30, 2, -h); });
    ctx.fillStyle = '#94a3b8'; ctx.fillText(`${isMain ? '脑机未来' : findStock(+viewing).name} 分时 · 开 ${open.toFixed(2)}`, 44, 18);
  } else {
    // 日K：59 天历史 + 今日
    const data = [...S.history];
    if (isMain) data.push({ day: S.day, open: S.open, high: Math.max(...S.intraday), low: Math.min(...S.intraday), close: S.price, vol: 1200000 });
    else { const st = findStock(+viewing); data.push({ day: S.day, open: st.open, high: Math.max(...st.intra), low: Math.min(...st.intra), close: st.price, vol: st.vol }); }
    const shown = data.slice(-60);
    let mn = Math.min(...shown.map(d => d.low)), mx = Math.max(...shown.map(d => d.high));
    const pad = (mx - mn) * 0.08 || 1; mn -= pad; mx += pad;
    const bw = (W - 50) / shown.length;
    const Y = v => 10 + (1 - (v - mn) / (mx - mn)) * (H - 80);
    shown.forEach((d, i) => {
      const x = 40 + i * bw + bw / 2; const up = d.close >= d.open;
      ctx.strokeStyle = up ? '#ef4444' : '#22c55e'; ctx.fillStyle = up ? '#ef4444' : '#22c55e';
      ctx.beginPath(); ctx.moveTo(x, Y(d.high)); ctx.lineTo(x, Y(d.low)); ctx.stroke();
      ctx.fillRect(x - bw * 0.32, Y(Math.max(d.open, d.close)), bw * 0.64, Math.max(1, Math.abs(Y(d.open) - Y(d.close))));
      // MA
      ctx.fillStyle = '#334155'; ctx.fillRect(x - 1, H - 40, 2, -(d.vol / 3000000 * 30));
    });
    const ma = (n, color) => { ctx.strokeStyle = color; ctx.beginPath(); shown.forEach((d, i) => { if (i < n - 1) return; const v = shown.slice(i - n + 1, i + 1).reduce((a, x) => a + x.close, 0) / n; const x = 40 + i * bw + bw / 2; i === n - 1 ? ctx.moveTo(x, Y(v)) : ctx.lineTo(x, Y(v)); }); ctx.stroke(); };
    ma(5, '#fbbf24'); ma(10, '#22d3ee'); ma(20, '#c084fc');
    ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
    ctx.fillText('日K · MA5 黄 / MA10 青 / MA20 紫 · 点击 K 柱查看详情', 44, 18);
    cv.onclick = (e) => {
      const r = cv.getBoundingClientRect();
      const idx = Math.floor((e.clientX - r.left - 40) / r.width * (W - 50) / bw);
      const d = shown[idx]; if (!d) return;
      const ch = (d.close - d.open) / d.open * 100;
      $('#kInfo').textContent = `第 ${d.day} 天：开 ${d.open.toFixed(2)} / 高 ${d.high.toFixed(2)} / 低 ${d.low.toFixed(2)} / 收 ${d.close.toFixed(2)} · 涨跌 ${ch.toFixed(2)}% · 成交量 ${E.fmtNum(d.vol)}`;
    };
    if (chartMode === 'minute') cv.onclick = null;
    return;
  }
  if (chartMode === 'minute') cv.onclick = null;
}
// ---- 存档 / 账号 ----
let saveTimer = null;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 800); }
async function saveNow() {
  if (!token || !S) return;
  try { await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, state: S }) }); } catch (e) { /* 离线也先本地玩 */ }
}
async function api(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  return r.json();
}
async function loadSave() {
  if (!token) return;
  try {
    const r = await fetch('/api/load?token=' + encodeURIComponent(token));
    const j = await r.json();
    if (j.ok && j.state) { S = j.state; rnd = E.mulberry32(E.hashSeed(S.seed + '-' + S.day)); log('已从账号读取存档，继续第 ' + S.day + ' 天'); }
  } catch (e) { }
}
function refreshUserBox() {
  $('#userLabel').textContent = account ? `已登录：${account}` : '未登录（游客模式，进度不保存）';
  $('#btnLogout').classList.toggle('hidden', !account);
}
// ---- 初始化 ----
function buildChips() {
  $('#placerChips').innerHTML = PLACERS.map(p => `<button class="chip ${p.id === sel.placer ? 'active' : ''}" data-p="${p.id}">${p.name}·${p.role}</button>`).join('');
  $('#placerChips').querySelectorAll('button').forEach(b => b.onclick = () => { sel.placer = b.dataset.p; buildChips(); });
  $('#cmdChips').innerHTML = COMMANDS.map(c => `<button class="chip ${c.id === sel.cmd ? 'active' : ''} ${(S.cooldowns[c.id] || 0) > 0 ? 'cd' : ''}" data-c="${c.id}" title="${c.desc}">${c.label}${c.illegal ? ' ⚠️现实违法' : ''}</button>`).join('');
  $('#cmdChips').querySelectorAll('button').forEach(b => b.onclick = () => { sel.cmd = b.dataset.c; buildChips(); });
  $('#amountChips').innerHTML = AMOUNTS.map(a => `<button class="chip ${a === sel.amount ? 'active' : ''}" data-a="${a}">${E.fmtMoney(a)}</button>`).join('');
  $('#amountChips').querySelectorAll('button').forEach(b => b.onclick = () => { sel.amount = +b.dataset.a; buildChips(); });
  $('#machineHands').innerHTML = [20, 50, 80].map(h => `<button class="chip ${h === sel.hands ? 'active' : ''}" data-h="${h}">${h} 手/笔</button>`).join('');
  $('#machineHands').querySelectorAll('button').forEach(b => b.onclick = () => { sel.hands = +b.dataset.h; buildChips(); });
  const selEl = $('#linkedSelect');
  selEl.innerHTML = S.sectors.flatMap(s => s.stocks).map(st => `<option value="${st.code}" ${st.code === S.linkedCode ? 'selected' : ''}>${st.name} ${st.code}（${st.sector}）</option>`).join('');
  selEl.onchange = () => { S.linkedCode = +selEl.value; saveSoon(); renderAll(); };
}
function bind() {
  document.querySelectorAll('.tab').forEach(t => t.onclick = () => { document.querySelectorAll('.tab').forEach(x => x.classList.remove('active')); t.classList.add('active'); chartMode = t.dataset.chart; $('#kInfo').textContent = chartMode === 'daily' ? '点击日K柱查看当日开 / 高 / 低 / 收、涨跌幅与成交量。' : '分时图：青色为板块对照线，橙/紫为成本线。'; drawChart(); });
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-mode]').forEach(x => x.classList.remove('active')); b.classList.add('active'); sel.mode = b.dataset.mode; $('#machineRow').classList.toggle('hidden', sel.mode !== 'machine'); });
  $('#danmuSwitch').onchange = (e) => { S.danmuOn = e.target.checked; $('#danmuState').textContent = S.danmuOn ? '开' : '关'; saveSoon(); };
  $('#btnExecute').onclick = executeCommand;
  $('#btnIgnite').onclick = () => linkedTrade('buy');
  $('#btnSuppress').onclick = () => linkedTrade('sell');
  $('#btnBackMain').onclick = () => { viewing = 'MAIN'; renderAll(); };
  const doTick = () => { tick(); };
  $('#btnTick').onclick = doTick; $('#btnTick2').onclick = doTick;
  $('#btnAuto').onclick = () => { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; $('#btnAuto').textContent = '▶ 自动推进'; } else { autoTimer = setInterval(tick, 120); $('#btnAuto').textContent = '⏸ 停止自动'; } };
  $('#btnClose').onclick = () => { if (S.tick < TICKS_PER_DAY) { while (S.tick < TICKS_PER_DAY) tick(); } else closeDay(); };
  $('#btnNextDay').onclick = nextDay;
  $('#btnRestart').onclick = () => { if (confirm('重新开局会清空当前进度（账号存档也会被覆盖），确定吗？')) { S = newGame(); viewing = 'MAIN'; saveSoon(); buildChips(); renderAll(); } };
  $('#btnAuth').onclick = () => $('#authModal').classList.remove('hidden');
  $('#btnAuthClose').onclick = () => $('#authModal').classList.add('hidden');
  $('#btnLogout').onclick = async () => { await api('/api/logout', { token }); token = ''; account = ''; localStorage.removeItem('vdr_token'); localStorage.removeItem('vdr_account'); refreshUserBox(); };
  $('#btnDoLogin').onclick = async () => {
    const j = await api('/api/login', { account: $('#authAccount').value.trim(), password: $('#authPassword').value });
    if (!j.ok) { $('#authMsg').textContent = j.error; return; }
    token = j.token; account = j.account; localStorage.setItem('vdr_token', token); localStorage.setItem('vdr_account', account);
    $('#authMsg').textContent = '登录成功，正在读取存档…'; refreshUserBox();
    await loadSave(); buildChips(); renderAll(); $('#authModal').classList.add('hidden');
  };
  $('#btnDoRegister').onclick = async () => {
    const j = await api('/api/register', { account: $('#authAccount').value.trim(), password: $('#authPassword').value });
    if (!j.ok) { $('#authMsg').textContent = j.error; return; }
    token = j.token; account = j.account; localStorage.setItem('vdr_token', token); localStorage.setItem('vdr_account', account);
    $('#authMsg').textContent = '注册成功！请记住密码，换设备登录接着玩。'; refreshUserBox(); saveNow(); $('#authModal').classList.add('hidden');
  };
  $('#btnChangePw').onclick = async () => {
    const j = await api('/api/change-password', { token, oldPassword: $('#oldPw').value, newPassword: $('#newPw').value });
    $('#acctMsg').textContent = j.ok ? '密码已修改' : j.error;
  };
  $('#btnResetSave').onclick = async () => {
    if (!confirm('确定重置进度，从第 1 天重开吗？')) return;
    await api('/api/reset', { token }); S = newGame(); viewing = 'MAIN'; saveSoon(); buildChips(); renderAll(); $('#acctMsg').textContent = '已重置，从第 1 天开始';
  };
  $('#btnEndClose').onclick = () => $('#endModal').classList.add('hidden');
}
(async function init() {
  S = newGame('vdr-default-seed');
  refreshUserBox(); bind(); buildChips(); renderAll();
  if (token) { await loadSave(); buildChips(); renderAll(); }
  danmu('欢迎来到虚拟操盘室：你是 BOSS，指挥 4 名下单员操盘「脑机未来」', 'boss');
  setInterval(() => { if (S && S.tick < TICKS_PER_DAY && !S.gameOver && Math.random() < 0.3) danmu(RETAIL_LINES[Math.floor(Math.random() * RETAIL_LINES.length)], ''); }, 9000);
})();
