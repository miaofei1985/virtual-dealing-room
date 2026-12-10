// app.js — 虚拟操盘室前端：账号、指挥台、图表、板块联动、机器单、实业帝国、上市分拆、围猎护盘、人物剧情、联机大厅、存档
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
// ---- 实业收购标的库：6 板块 × 3 家（全部虚构） ----
const TARGETS = [
  { id: 't1', name: '神念康复', sector: '脑机接口', sectorIdx: 0, dailyProfit: 42000, valuation: 5200000, debt: 800000, moat: '康复医院渠道稳定', hiddenRisk: '大客户依赖：前两家医院占收入 70%', multiple: 3.4 },
  { id: 't2', name: '脑波助眠', sector: '脑机接口', sectorIdx: 0, dailyProfit: 68000, valuation: 9100000, debt: 1200000, moat: '助眠算法专利 2 项', hiddenRisk: '专利纠纷在审，败诉要赔 300 万', multiple: 3.7 },
  { id: 't3', name: '意念义肢', sector: '脑机接口', sectorIdx: 0, dailyProfit: 95000, valuation: 14800000, debt: 2600000, moat: '义肢控制精度行业领先', hiddenRisk: '核心算法工程师已被猎头接触', multiple: 4.3 },
  { id: 't4', name: '标注江湖', sector: '人工智能', sectorIdx: 1, dailyProfit: 58000, valuation: 7300000, debt: 900000, moat: '标注产能大，交付快', hiddenRisk: '大模型降价挤压标注单价', multiple: 3.5 },
  { id: 't5', name: '推理芯片坊', sector: '人工智能', sectorIdx: 1, dailyProfit: 88000, valuation: 13200000, debt: 3100000, moat: '端侧推理芯片量产', hiddenRisk: '流片失败过一次，良率不稳', multiple: 4.1 },
  { id: 't6', name: '智能客服岛', sector: '人工智能', sectorIdx: 1, dailyProfit: 36000, valuation: 4400000, debt: 500000, moat: '中小客户续费率高', hiddenRisk: '头部客户正在自研客服', multiple: 3.3 },
  { id: 't7', name: '屋顶光伏帮', sector: '新能源', sectorIdx: 2, dailyProfit: 61000, valuation: 7800000, debt: 1500000, moat: '户用光伏安装队成熟', hiddenRisk: '补贴退坡后装机量下滑', multiple: 3.5 },
  { id: 't8', name: '钠电小铺', sector: '新能源', sectorIdx: 2, dailyProfit: 74000, valuation: 10500000, debt: 2200000, moat: '钠电池成本低于锂电', hiddenRisk: '原材料碳酸钠价格波动大', multiple: 3.9 },
  { id: 't9', name: '充电桩巷', sector: '新能源', sectorIdx: 2, dailyProfit: 47000, valuation: 5900000, debt: 700000, moat: '商圈桩位稀缺', hiddenRisk: '物业分成谈判未落地', multiple: 3.4 },
  { id: 't10', name: '中药颗粒坊', sector: '医药生物', sectorIdx: 3, dailyProfit: 52000, valuation: 6600000, debt: 600000, moat: '经典名方颗粒批文', hiddenRisk: '药材价格上涨压缩毛利', multiple: 3.5 },
  { id: 't11', name: '便携透析仪', sector: '医药生物', sectorIdx: 3, dailyProfit: 91000, valuation: 14100000, debt: 2800000, moat: '家用透析注册证在手', hiddenRisk: '临床不良事件曾被通报', multiple: 4.2 },
  { id: 't12', name: 'AI问诊台', sector: '医药生物', sectorIdx: 3, dailyProfit: 33000, valuation: 4100000, debt: 400000, moat: '基层医院覆盖广', hiddenRisk: '医疗广告合规风险', multiple: 3.4 },
  { id: 't13', name: '无人机蜂群', sector: '军工航天', sectorIdx: 4, dailyProfit: 97000, valuation: 15200000, debt: 3400000, moat: '蜂群飞控算法领先', hiddenRisk: '军品订单排期不确定', multiple: 4.3 },
  { id: 't14', name: '卫星零件厂', sector: '军工航天', sectorIdx: 4, dailyProfit: 64000, valuation: 8200000, debt: 1100000, moat: '航天级零件认证齐全', hiddenRisk: '单一大客户占订单 60%', multiple: 3.5 },
  { id: 't15', name: '军用电源组', sector: '军工航天', sectorIdx: 4, dailyProfit: 45000, valuation: 5600000, debt: 800000, moat: '宽温电源技术成熟', hiddenRisk: '原材料进口受限', multiple: 3.4 },
  { id: 't16', name: '折叠屏贴膜厂', sector: '消费电子', sectorIdx: 5, dailyProfit: 39000, valuation: 4800000, debt: 500000, moat: '贴膜良率高', hiddenRisk: '折叠屏出货量不及预期', multiple: 3.3 },
  { id: 't17', name: '骨传导耳机', sector: '消费电子', sectorIdx: 5, dailyProfit: 72000, valuation: 9800000, debt: 1800000, moat: '运动耳机口碑好', hiddenRisk: '大厂入场价格战', multiple: 3.7 },
  { id: 't18', name: '智能手环芯', sector: '消费电子', sectorIdx: 5, dailyProfit: 55000, valuation: 7100000, debt: 1000000, moat: '低功耗芯片方案', hiddenRisk: '芯片代工涨价', multiple: 3.5 },
];
// ---- 人物 NPC（10 位） ----
const NPCS = [
  { id: 'chengye', name: '程野', role: '集团 COO', rel: 20, note: '整合收购公司全靠他' },
  { id: 'guhan', name: '顾寒', role: '做空机构·猎鹰头目', rel: -10, note: '专盯夸大宣传的公司' },
  { id: 'zhoushoucheng', name: '周守成', role: '二股东', rel: 10, note: '一直想多拿话语权' },
  { id: 'laok', name: '老K', role: '对手庄家', rel: -20, note: '最喜欢砸你的盘' },
  { id: 'tangyuanshan', name: '唐远山', role: '白衣骑士', rel: 30, note: '关键时刻能出手护盘' },
  { id: 'linzheng', name: '林正', role: '监管调查员', rel: 0, note: '盯着你的监管风险' },
  { id: 'suqing', name: '苏晴', role: '承销商', rel: 15, note: 'IPO 路演靠她讲故事' },
  { id: 'wenda', name: '闻达', role: '财经记者', rel: 5, note: '一篇稿子能点一把火' },
  { id: 'xiaosange', name: '小散哥', role: '散户领袖', rel: 10, note: '散户抱团的风向标' },
  { id: 'tangxiao', name: '唐骁', role: '对手高管', rel: -5, note: '挖他的人会被记恨' },
];
// ---- 剧情事件（10 个，带选项与连锁后果） ----
const EVENTS = [
  { id: 'cheng-leave', npc: 'chengye', title: '核心高管出走危机', body: '猎头给程野开了三倍工资。整合收购公司全靠他，他一走，几家公司的利润都要打折。', choices: [
    { label: '股权加薪挽留', desc: '花专户的钱，整合加速', cost: 5000000, effect: 'retain' },
    { label: '放人走', desc: '省钱，公司整合倒退', cost: 0, effect: 'letgo' },
    { label: '反手挖对手高管', desc: '花钱，唐骁记恨你', cost: 8000000, effect: 'poach' } ] },
  { id: 'short-report', npc: 'guhan', title: '做空报告前夜', body: '猎鹰做空机构放风：明天要发你公司的做空报告。顾寒在等你犯错。', choices: [
    { label: '提前自查披露', desc: '花钱请审计，报告威力减半', cost: 1000000, effect: 'audit' },
    { label: '硬扛等报告', desc: '省钱，股价可能大跌', cost: 0, effect: 'wait' },
    { label: '找闻达先放利好', desc: '花公关费对冲', cost: 500000, effect: 'pr' } ] },
  { id: 'lockup-day', npc: 'zhoushoucheng', title: '解禁日', body: '今天限售股解禁。周守成问你要不要一起减持，他手里也有一大把。', choices: [
    { label: '稳住不减持', desc: '股价稳，关系 +', cost: 0, effect: 'hold' },
    { label: '跟着一起减', desc: '套现，但股价承压', cost: 0, effect: 'selloff' } ] },
  { id: 'takeover-raid', npc: 'zhoushoucheng', title: '举牌突袭', body: '二股东周守成突然举牌，持股接近 5%，市场在猜他要夺权。', choices: [
    { label: '增持反击', desc: '花钱买回话语权', cost: 6000000, effect: 'buyback' },
    { label: '谈判安抚', desc: '给董事会席位，关系 +', cost: 0, effect: 'talk' },
    { label: '启动毒丸', desc: '花专户的钱，稀释举牌方', cost: 3000000, effect: 'pill' } ] },
  { id: 'exec-exit', npc: 'suqing', title: '承销商想走', body: '苏晴说你家故事不好讲了，路演效果差，想提前结束合作。', choices: [
    { label: '加佣金挽留', desc: '花钱，路演继续', cost: 2000000, effect: 'pay' },
    { label: '换一家承销商', desc: '耽误时间，股价波动', cost: 0, effect: 'switch' } ] },
  { id: 'bidding-war', npc: 'laok', title: '竞价战', body: '老K 也看上了你正在谈的收购标的，开始抬价抢。', choices: [
    { label: '加价抢下来', desc: '多花 20% 收购款', cost: 4000000, effect: 'overpay' },
    { label: '让给他', desc: '省钱，但板块热度被抢走', cost: 0, effect: 'yield' } ] },
  { id: 'policy-wind', npc: 'wenda', title: '政策风口', body: '新政策利好你主营的板块，闻达想写一篇专访，问你要不要配合。', choices: [
    { label: '配合专访', desc: '板块热度 +，股价 +', cost: 0, effect: 'interview' },
    { label: '低调不回应', desc: '什么都不变', cost: 0, effect: 'quiet' } ] },
  { id: 'material-hike', npc: 'chengye', title: '原材料涨价', body: '上游原材料涨价 30%，几家公司的日利润要被压缩。', choices: [
    { label: '锁价囤货', desc: '花钱囤三个月原料', cost: 3000000, effect: 'stockpile' },
    { label: '转嫁涨价', desc: '提价，客户可能流失', cost: 0, effect: 'passon' } ] },
  { id: 'product-accident', npc: 'linzheng', title: '产品事故', body: '一家子公司产品出事故被曝光，监管调查员林正已经在路上了。', choices: [
    { label: '主动召回赔偿', desc: '花钱，监管风险 -', cost: 4000000, effect: 'recall' },
    { label: '冷处理', desc: '省钱，监管风险 +，股价跌', cost: 0, effect: 'ignore' } ] },
  { id: 'rate-hike', npc: 'suqing', title: '宏观加息', body: '央行加息，你的分期负债利息变贵了，资金成本上升。', choices: [
    { label: '提前还债', desc: '还清分期负债，省利息', cost: 0, effect: 'repay', special: 'repayAll' },
    { label: '继续扛着', desc: '利息照付', cost: 0, effect: 'carry' } ] },
];
// ---- 终局（7 种） ----
const ENDINGS = [
  { id: 'tycoon', name: '资本大鳄', desc: '总资产 5 亿 + 控盘度 80 以上：市场以你为风向标。' },
  { id: 'conglomerate', name: '实业财阀', desc: '拥有 6 家以上公司、总资产 10 亿：实业帝国成型。' },
  { id: 'retire', name: '功成身退', desc: '总资产 2 亿以上时主动退休，带着帝国评分离开牌桌。' },
  { id: 'boughtout', name: '被收购套现', desc: '接受收购要约，套现离场。' },
  { id: 'ousted', name: '控制权易主', desc: '围猎强度拉满，控制权被夺走。' },
  { id: 'debt', name: '债务崩盘', desc: '负债超过总资产，资金链断裂。' },
  { id: 'busted', name: '监管立案', desc: '监管风险到 100，罚没离场。' },
];
let S = null; // 游戏状态
let sel = { placer: 'qiang', cmd: 'sweep', amount: 5000000, mode: 'big', hands: 50 };
let chartMode = 'minute';
let viewing = 'MAIN'; // MAIN 或个股代码
let token = localStorage.getItem('vdr_token') || '';
let account = localStorage.getItem('vdr_account') || '';
let autoTimer = null;
let rnd = E.mulberry32(12345);
let nav = 'dealing';
let empireTab = 'ipo';
let arenaTab = 'daily';
let arenaState = null; // 每日同盘服务端对局
let practiceState = null; // 练习盘（本地，不计分）

function newGame(seedStr) {
  const seed = seedStr || ('day1-' + Date.now());
  rnd = E.mulberry32(E.hashSeed(seed));
  const history = E.genHistory(seed, 18.88);
  const open = history[history.length - 1].close;
  const sectors = SECTOR_DEFS.map(([name, stocks], si) => ({
    name, heat: 40 + Math.floor(rnd() * 40),
    flow: (rnd() - 0.4) * 2,
    stocks: stocks.map(([nm, code], j) => {
      const p = +(12 + rnd() * 28).toFixed(2);
      return { name: nm, code, price: p, prevClose: +(p * (1 - (rnd() - 0.5) * 0.03)).toFixed(2), open: p, vol: Math.round(200000 + rnd() * 900000), held: 0, cost: 0, intra: [p], sector: name, sectorIdx: si, totalShares: Math.round(80000000 + rnd() * 220000000), listed: null };
    }),
  }));
  const s = {
    day: 1, tick: 0, seed, open, prevClose: history[history.length - 1].close,
    price: open, history, intraday: [open], sectorIntra: [100],
    cash: 80000000,
    placers: { qiang: { shares: 500000, costTotal: 500000 * 17.5 }, xiaoli: { shares: 500000, costTotal: 500000 * 17.5 }, laochen: { shares: 500000, costTotal: 500000 * 17.5 }, ajie: { shares: 500000, costTotal: 500000 * 17.5 } },
    fomo: 50, panic: 30, control: 35, harvested: 0, risk: 0,
    retailCost: 19.6, retailShares: 12000000,
    linkedCode: 900001, linkedHeld: {},
    cooldowns: {}, wallOrders: [], machine: null, danmuOn: true,
    stopZones: [
      { price: +(open * 0.97).toFixed(2), density: 82, broken: false },
      { price: +(open * 0.94).toFixed(2), density: 64, broken: false },
      { price: +(open * 0.90).toFixed(2), density: 45, broken: false },
    ],
    sectors, log: [], gameOver: false, closed: false,
    empire: {
      companies: [], debt: 0, treasury: 0, foam: 0,
      ipo: null, spinoffs: [], siege: null, siegeCooldown: 0,
      npcs: NPCS.map(n => ({ ...n })),
      pendingEvent: null, triggeredEvents: [],
      endings: [], score: 0, ipoNotified: false, spinoffNotified: false,
    },
  };
  s.log.push('第1天开盘：BOSS 掌控「脑机未来」，现金 8000万，底仓 200万股（每人 50万股）。');
  return s;
}
// ---- 老存档兼容：补齐新版本字段 ----
function normalizeSave(s) {
  if (!s) return s;
  if (!s.empire) s.empire = newGame('normalize').empire;
  if (!s.empire.npcs) s.empire.npcs = NPCS.map(n => ({ ...n }));
  if (s.empire.treasury == null) s.empire.treasury = 0;
  if (s.empire.foam == null) s.empire.foam = 0;
  if (!s.empire.spinoffs) s.empire.spinoffs = [];
  if (!s.empire.endings) s.empire.endings = [];
  if (!s.empire.triggeredEvents) s.empire.triggeredEvents = [];
  s.sectors.forEach(sec => sec.stocks.forEach(st => {
    if (st.totalShares == null) st.totalShares = 120000000;
    if (st.listed === undefined) st.listed = null;
  }));
  // 上市公司若在存档里丢了板块归属，按主营板块补回
  if (s.empire.ipo && !findStock(900100)) {
    const secIdx = s.empire.ipo.sectorIdx || 0;
    s.sectors[secIdx].stocks.push(listedStockObj(s.empire.ipo));
  }
  return s;
}
function listedStockObj(ipo) {
  return { name: '操盘集团', code: 900100, price: ipo.price, prevClose: ipo.price, open: ipo.price, vol: 1200000, held: 0, cost: 0, intra: [ipo.price], sector: SECTOR_DEFS[ipo.sectorIdx || 0][0], sectorIdx: ipo.sectorIdx || 0, totalShares: ipo.totalShares, listed: 'parent', hist: E.genHistory('listed-900100', ipo.price * 0.9) };
}
function totalShares() { return PLACERS.reduce((a, p) => a + (S.placers[p.id].shares || 0), 0); }
function playerCost() { const sh = totalShares(); if (!sh) return 0; const tot = PLACERS.reduce((a, p) => a + S.placers[p.id].costTotal, 0); return tot / sh; }
function empireCompanyValue() { return S.empire.companies.reduce((a, c) => a + c.valuation, 0); }
function totalAssets() {
  let v = S.cash + S.empire.treasury + totalShares() * S.price + empireCompanyValue() - S.empire.debt;
  for (const code in S.linkedHeld) { const h = S.linkedHeld[code]; const st = findStock(+code); if (st) v += h.shares * st.price; }
  if (S.empire.ipo) { const st = findStock(900100); if (st) v += S.empire.ipo.heldShares * st.price; }
  for (const sp of S.empire.spinoffs) { const st = findStock(sp.code); if (st) v += sp.heldShares * st.price + (sp.treasury || 0); }
  return Math.max(0, v);
}
function findStock(code) { for (const sec of S.sectors) for (const st of sec.stocks) if (st.code === code) return st; return null; }
function findSectorOf(code) { for (const sec of S.sectors) for (const st of sec.stocks) if (st.code === code) return sec; return null; }
function mainSector() { return S.sectors[0]; }
function npcById(id) { return S.empire.npcs.find(n => n.id === id); }
function availFunds() { return S.cash + S.empire.treasury; } // 付费选项用现金 + 专户
function payCost(amount) {
  // 先扣现金，不够再扣专户
  const fromCash = Math.min(S.cash, amount);
  S.cash -= fromCash;
  S.empire.treasury -= (amount - fromCash);
}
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
    unlockEnding('busted');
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
function unlockEnding(id) {
  if (!S.empire.endings.includes(id)) {
    S.empire.endings.push(id);
    const e = ENDINGS.find(x => x.id === id);
    if (e) { log(`🏁 终局达成：${e.name} —— ${e.desc}`); danmu(`🏁 终局达成：${e.name}`, 'boss'); }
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
  if (sel.mode === 'machine' && (cmd.kind === 'buy' || cmd.kind === 'sell')) {
    if (S.machine && S.machine.active) { alert('已有进行中的机器单，请先暂停/停止'); return; }
    const hands = sel.hands;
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

// ================= 实业帝国 =================
function targetAsk(t) {
  // 要价随板块热度涨跌
  const heat = S.sectors[t.sectorIdx].heat;
  return Math.round(t.valuation * (0.9 + heat / 100 * 0.3));
}
function ownedCompany(id) { return S.empire.companies.find(c => c.id === id); }
function doDueDiligence(id) {
  const t = TARGETS.find(x => x.id === id);
  if (!t || ownedCompany(id)) return;
  const fee = 200000;
  if (S.cash < fee) { alert('现金不足付尽调费（¥20万）'); return; }
  S.cash -= fee;
  const c = { ...t, ddDone: true, askAtBuy: targetAsk(t) };
  // 尽调后先记在“已尽调”集合里（不占公司位），压价 8% 在收购时兑现
  S.empire.dd = S.empire.dd || {};
  S.empire.dd[id] = true;
  log(`尽调 ${t.name}：暗雷——${t.hiddenRisk}；收购可压价 8%`);
  danmu(`🔍 尽调 ${t.name}：${t.hiddenRisk}`, 'news');
  saveSoon(); renderAll();
}
function buyCompany(id, mode) {
  const t = TARGETS.find(x => x.id === id);
  if (!t || ownedCompany(id)) return;
  const dd = S.empire.dd && S.empire.dd[id];
  let ask = targetAsk(t);
  if (dd) ask = Math.round(ask * 0.92);
  if (mode === 'full') {
    if (S.cash < ask) { alert(`现金不足：要价 ${E.fmtMoney(ask)}，现金 ${E.fmtMoney(S.cash)}`); return; }
    S.cash -= ask;
  } else {
    const down = Math.round(ask * 0.4);
    if (S.cash < down) { alert(`分期首付不足：首付 ${E.fmtMoney(down)}，现金 ${E.fmtMoney(S.cash)}`); return; }
    S.cash -= down;
    S.empire.debt += (ask - down);
  }
  S.empire.companies.push({ ...t, buyPrice: ask, integration: 0, ddDone: !!dd, hiddenRisk: t.hiddenRisk, valuation: t.valuation, dailyProfit: t.dailyProfit });
  log(`${mode === 'full' ? '全款' : '分期'}收购 ${t.name}：${E.fmtMoney(ask)}${dd ? '（尽调压价 8%）' : '（未尽调，有暗雷风险）'}，整合从 0% 开始`);
  danmu(`🏭 收购 ${t.name} 成功`, 'boss');
  checkIpoReady();
  saveSoon(); renderAll();
}
function sellCompany(id) {
  const c = ownedCompany(id);
  if (!c) return;
  if (S.empire.spinoffs.some(sp => sp.companyId === id)) { alert('已分拆上市的公司不能整售，先处理分拆股权'); return; }
  const back = Math.round(c.valuation * (0.6 + c.integration / 250));
  S.cash += back;
  S.empire.companies = S.empire.companies.filter(x => x.id !== id);
  log(`出售 ${c.name}，回血 ${E.fmtMoney(back)}`);
  saveSoon(); renderAll();
}
function repayDebt(amount) {
  const pay = Math.min(amount, S.empire.debt, availFunds());
  if (pay <= 0) { alert('没有可还的负债或资金不足'); return; }
  payCost(pay);
  S.empire.debt -= pay;
  log(`偿还负债 ${E.fmtMoney(pay)}，剩余负债 ${E.fmtMoney(S.empire.debt)}`);
  saveSoon(); renderAll();
}
function ipoReady() { return totalAssets() >= 200000000 && S.empire.companies.length >= 3; }
function checkIpoReady() {
  if (ipoReady() && !S.empire.ipo && !S.empire.ipoNotified) {
    S.empire.ipoNotified = true;
    danmu('🔔 上市条件达成：总资产 2 亿 + 3 家公司，可以敲钟上市了！', 'boss');
    log('上市条件达成：可将「操盘集团」敲钟上市');
  }
}
function doIPO(tier, pct) {
  if (S.empire.ipo) return;
  if (!ipoReady()) { alert('上市条件未达成：总资产需 2 亿且拥有 3 家公司'); return; }
  const valuation = Math.round(totalAssets());
  const totalShares = 200000000;
  const price = E.ipoPrice(valuation, totalShares, tier);
  const issuedShares = Math.round(totalShares * pct);
  const sub = E.ipoSubscription(tier, rnd());
  const raised = Math.round(price * issuedShares * sub);
  // 主营板块 = 旗下公司最多的板块
  const counts = {};
  S.empire.companies.forEach(c => counts[c.sectorIdx] = (counts[c.sectorIdx] || 0) + 1);
  const sectorIdx = +Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  S.empire.ipo = { tier, pct, price, totalShares, issuedShares, heldShares: totalShares - issuedShares, lockup: 10, listedDay: S.day, sectorIdx, subscription: sub };
  S.empire.treasury += raised;
  const st = listedStockObj(S.empire.ipo);
  S.sectors[sectorIdx].stocks.push(st);
  log(`🔔 操盘集团敲钟上市！定价 ${price}元（${tier === 'conservative' ? '保守' : tier === 'aggressive' ? '激进' : '均衡'}），发行 ${Math.round(pct * 100)}%，认购率 ${(sub * 100).toFixed(0)}%，募资 ${E.fmtMoney(raised)} 进专户${sub < 1 ? '；认购不足，首日有破发风险' : ''}`);
  danmu(`🔔 操盘集团上市！发行价 ${price}元，募资 ${E.fmtMoney(raised)}`, 'boss');
  if (sub < 1) { st.price = +(st.price * 0.97).toFixed(2); }
  saveSoon(); renderAll();
}
// 上市后操作：对母公司（操盘集团）或分拆子公司
function listedTarget(kind) {
  // kind: 'parent' | spinoff code
  if (kind === 'parent') return { st: findStock(900100), ipo: S.empire.ipo, isParent: true };
  const sp = S.empire.spinoffs.find(x => x.code === kind);
  return sp ? { st: findStock(sp.code), ipo: sp, isParent: false, sp } : null;
}
function doFollowOn(kind) {
  const t = listedTarget(kind); if (!t || !t.st) return;
  const add = Math.round(t.st.totalShares * 0.05);
  const raised = Math.round(t.st.price * add * 0.95);
  t.st.totalShares += add;
  if (t.isParent) { S.empire.treasury += raised; }
  else { t.sp.treasury = (t.sp.treasury || 0) + raised; }
  t.st.price = +(t.st.price * 0.98).toFixed(2);
  log(`${t.st.name}增发 5%（${E.fmtNum(add)}股），募资 ${E.fmtMoney(raised)}，总股本增至 ${E.fmtNum(t.st.totalShares)}股，股价微跌`);
  saveSoon(); renderAll();
}
function doBuyback(kind) {
  const t = listedTarget(kind); if (!t || !t.st) return;
  const cost = Math.round(t.st.price * t.st.totalShares * 0.01);
  const pool = t.isParent ? S.empire.treasury : (t.sp.treasury || 0);
  if (pool < cost) { alert(`专户资金不足：回购 1% 需 ${E.fmtMoney(cost)}`); return; }
  if (t.isParent) S.empire.treasury -= cost; else t.sp.treasury -= cost;
  t.st.totalShares = Math.round(t.st.totalShares * 0.99);
  t.st.price = +(t.st.price * 1.03).toFixed(2);
  log(`${t.st.name}回购注销 1% 股份，花 ${E.fmtMoney(cost)}，总股本 ${E.fmtNum(t.st.totalShares)}股，股价 +3%`);
  saveSoon(); renderAll();
}
function doSellDown(kind, pct) {
  const t = listedTarget(kind); if (!t || !t.st) return;
  if (t.ipo.lockup > 0) { alert(`还在限售期，还剩 ${t.ipo.lockup} 天，不能减持`); return; }
  const held = t.isParent ? t.ipo.heldShares : t.sp.heldShares;
  // pct 是百分比（如 5 = 5%）：held*pct/100 已是股数，再除以 100 取整才是 100 股一手的股数；
  // 旧代码多乘了一个 100，会卖出 100 倍。另钳制在持股以内，持股永不为负。
  const shares = Math.min(Math.floor(held * pct / 100 / 100) * 100, held);
  if (shares <= 0) { alert('可减持股数不足'); return; }
  const proceeds = shares * t.st.price;
  S.cash += proceeds;
  if (t.isParent) t.ipo.heldShares -= shares; else t.sp.heldShares -= shares;
  t.st.price = +(t.st.price * (1 - pct * 0.002)).toFixed(2);
  const holdPct = holdingPct(kind);
  log(`${t.st.name}减持 ${E.fmtNum(shares)}股，套现 ${E.fmtMoney(proceeds)}，母公司持股 ${holdPct.toFixed(1)}%${holdPct < 50 ? ' ⚠️ 已跌破半数，有人能举牌夺权' : ''}`);
  danmu(`📉 ${t.st.name}大股东减持 ${E.fmtNum(shares)}股`, 'news');
  checkSpinoffTakeover();
  saveSoon(); renderAll();
}
function holdingPct(kind) {
  const t = listedTarget(kind); if (!t || !t.st) return 0;
  const held = t.isParent ? t.ipo.heldShares : t.sp.heldShares;
  return held / t.st.totalShares * 100;
}
function doDividend(kind) {
  const t = listedTarget(kind); if (!t || !t.st) return;
  const per = +(t.st.price * 0.02).toFixed(2);
  const cost = Math.round(per * t.st.totalShares);
  const pool = t.isParent ? S.empire.treasury : (t.sp.treasury || 0);
  if (pool < cost) { alert(`专户资金不足：分红需 ${E.fmtMoney(cost)}`); return; }
  if (t.isParent) S.empire.treasury -= cost; else t.sp.treasury -= cost;
  t.st.price = +(t.st.price * 1.01).toFixed(2);
  log(`${t.st.name}分红每股 ${per}元，共 ${E.fmtMoney(cost)}，股价 +1%`);
  saveSoon(); renderAll();
}
function doDisclose(kind, honest) {
  const t = listedTarget(kind); if (!t || !t.st) return;
  if (honest) {
    t.st.price = +(t.st.price * 1.005).toFixed(2);
    S.risk = Math.max(0, S.risk - 3);
    S.empire.foam = Math.max(0, S.empire.foam - 10);
    log(`${t.st.name}如实披露业绩，股价 +0.5%，监管风险 -3`);
  } else {
    t.st.price = +(t.st.price * 1.04).toFixed(2);
    S.empire.foam = Math.min(100, S.empire.foam + 25);
    log(`${t.st.name}夸大宣传业绩，股价 +4%，但泡沫 +25（泡沫高了会招做空报告）`);
    danmu(`📢 ${t.st.name}业绩超预期？市场开始怀疑`, 'news');
  }
  saveSoon(); renderAll();
}
function doPoisonPill(kind) {
  const t = listedTarget(kind); if (!t || !t.st) return;
  const cost = 3000000;
  if (availFunds() < cost) { alert(`资金不足：毒丸需 ${E.fmtMoney(cost)}`); return; }
  payCost(cost);
  S.empire.pillUntil = S.day + 3;
  if (S.empire.siege) S.empire.siege.intensity = Math.max(0, S.empire.siege.intensity - 20);
  log(`${t.st.name}启动毒丸计划（3 天内免疫举牌），花 ${E.fmtMoney(cost)}`);
  saveSoon(); renderAll();
}
// ---- 分拆上市 ----
function spinoffEligible(c) {
  return c.integration >= 100 && c.dailyProfit >= 60000 && c.valuation >= 6000000;
}
function doSpinoff(companyId, tier, pct) {
  const c = ownedCompany(companyId);
  if (!c) return;
  if (S.empire.spinoffs.some(sp => sp.companyId === companyId)) { alert('已分拆上市'); return; }
  if (!spinoffEligible(c)) { alert(`分拆条件未达成：需整合 100%（现 ${c.integration}%）、日利润 6 万（现 ${E.fmtMoney(c.dailyProfit)}）、估值 600 万（现 ${E.fmtMoney(c.valuation)}）`); return; }
  if (!c.ddDone) {
    // 分拆前上市审计：暗雷公开，不再爆雷
    const fee = 200000;
    if (S.cash < fee) { alert('上市审计费不足（¥20万）'); return; }
    S.cash -= fee;
    c.ddDone = true;
    log(`分拆审计 ${c.name}：暗雷公开——${c.hiddenRisk}，今后不再爆雷`);
  }
  const totalShares = 60000000;
  const price = E.ipoPrice(c.valuation, totalShares, tier);
  const issuedShares = Math.round(totalShares * pct);
  const sub = E.ipoSubscription(tier, rnd());
  const raised = Math.round(price * issuedShares * sub);
  S.empire.spinoffSeq = (S.empire.spinoffSeq || 0) + 1;
  const code = 900200 + S.empire.spinoffSeq;
  const sp = { companyId, name: c.name, sectorIdx: c.sectorIdx, code, price, totalShares, issuedShares, heldShares: totalShares - issuedShares, lockup: 10, listedDay: S.day, treasury: raised, tier };
  S.empire.spinoffs.push(sp);
  S.sectors[c.sectorIdx].stocks.push({ name: c.name, code, price, prevClose: price, open: price, vol: 800000, held: 0, cost: 0, intra: [price], sector: c.sector, sectorIdx: c.sectorIdx, totalShares, listed: 'spinoff', hist: E.genHistory('listed-' + code, price * 0.9) });
  log(`🔔 ${c.name}分拆上市！发行价 ${price}元，发行 ${Math.round(pct * 100)}%，募资 ${E.fmtMoney(raised)} 进子公司专户，母公司继续控股 ${((sp.heldShares / totalShares) * 100).toFixed(1)}%，限售 10 天`);
  danmu(`🔔 ${c.name}分拆上市！`, 'boss');
  saveSoon(); renderAll();
}
function checkSpinoffTakeover() {
  for (const sp of [...S.empire.spinoffs]) {
    const pct = sp.heldShares / findStock(sp.code).totalShares * 100;
    if (pct < 35) {
      S.empire.spinoffs = S.empire.spinoffs.filter(x => x.code !== sp.code);
      S.sectors[sp.sectorIdx].stocks = S.sectors[sp.sectorIdx].stocks.filter(st => st.code !== sp.code);
      S.empire.companies = S.empire.companies.filter(c => c.id !== sp.companyId);
      log(`💥 ${sp.name}持股跌破 35%，被恶意收购夺走！公司没了`);
      danmu(`💥 ${sp.name}被夺走了！`, 'reg');
    }
  }
}
// ---- 围猎与护盘 ----
const SIEGE_TYPES = [
  { id: 'laok', name: '老K砸盘', pressure: 1.4 },
  { id: 'guhan', name: '猎鹰做空', pressure: 1.6 },
  { id: 'zhoushoucheng', name: '周守成举牌', pressure: 1.2 },
  { id: 'xiaosange', name: '散户抱团逼空', pressure: 1.0 },
];
function maybeSpawnSiege() {
  if (!S.empire.ipo || S.empire.siege || S.empire.siegeCooldown > 0 || S.gameOver) return;
  if (rnd() < 0.35) {
    const t = SIEGE_TYPES[Math.floor(rnd() * SIEGE_TYPES.length)];
    S.empire.siege = { ...t, intensity: 20 };
    log(`⚔️ 围猎开始：${t.name}正在攻击操盘集团股价！用护盘手段反击`);
    danmu(`⚔️ 围猎：${t.name}攻打你的股票！`, 'reg');
  }
}
function siegeTick() {
  const sg = S.empire.siege;
  if (!sg || S.gameOver) return;
  sg.intensity = E.siegeStep(sg.intensity, sg.pressure, 0);
  const st = findStock(900100);
  if (st) st.price = +(st.price * (1 - sg.pressure * 0.0004)).toFixed(2);
  if (sg.intensity >= 100) {
    unlockEnding('ousted');
    S.empire.siege = null;
    S.gameOver = true;
    showEnd('控制权易主 · 游戏结束', '围猎强度拉满，操盘集团控制权被夺走。<br>可重新开局，或查看终局图鉴。');
    log('围猎攻陷：控制权易主');
  }
}
const DEFENCES = [
  { id: 'wall', label: '封单护盘', desc: '花现金 200 万，强度 -18，监管 +2', cost: 2000000, cut: 18 },
  { id: 'buyback', label: '回购注销', desc: '花专户 300 万，强度 -25，股本 -1%，股价 +3%（专户会见底）', cost: 3000000, cut: 25 },
  { id: 'knight', label: '请白衣骑士', desc: '花专户 500 万，强度 -35，唐远山关系 +15（骑士拿走 5% 股份）', cost: 5000000, cut: 35 },
  { id: 'call', label: '投资者电话会', desc: '免费，强度 -8，股价 +1%（泡沫高了会被质疑）', cost: 0, cut: 8 },
  { id: 'halt', label: '停牌核查', desc: '免费，强度 -12，监管 -5（散户关系 -5）', cost: 0, cut: 12 },
  { id: 'accept', label: '接受收购要约', desc: '套现离场，终局：被收购套现', cost: 0, cut: 0 },
];
function doDefence(id) {
  const d = DEFENCES.find(x => x.id === id);
  if (!d || !S.empire.siege) return;
  if (id === 'accept') {
    unlockEnding('boughtout');
    S.empire.siege = null;
    S.gameOver = true;
    const payout = Math.round(totalAssets() * 0.9);
    S.cash = payout;
    showEnd('被收购套现 · 游戏结束', `接受收购要约，套现 ${E.fmtMoney(payout)} 离场。<br>终局：被收购套现。`);
    log('接受收购要约，套现离场');
    saveSoon(); renderAll(); return;
  }
  if (d.cost > 0 && availFunds() < d.cost) { alert(`资金不足：${d.label}需 ${E.fmtMoney(d.cost)}（现金 + 专户共 ${E.fmtMoney(availFunds())}）`); return; }
  if (d.cost > 0) payCost(d.cost);
  const sg = S.empire.siege;
  sg.intensity = Math.max(0, sg.intensity - d.cut);
  if (id === 'wall') S.risk = Math.min(100, S.risk + 2);
  if (id === 'buyback') { const st = findStock(900100); if (st) { st.totalShares = Math.round(st.totalShares * 0.99); st.price = +(st.price * 1.03).toFixed(2); } }
  if (id === 'knight') { const n = npcById('tangyuanshan'); if (n) n.rel = Math.min(100, n.rel + 15); if (S.empire.ipo) S.empire.ipo.heldShares = Math.round(S.empire.ipo.heldShares * 0.95); }
  if (id === 'call') { const st = findStock(900100); if (st) st.price = +(st.price * 1.01).toFixed(2); if (S.empire.foam > 50) { sg.intensity += 5; log('电话会被质疑泡沫，围猎强度反弹 +5'); } }
  if (id === 'halt') { S.risk = Math.max(0, S.risk - 5); const n = npcById('xiaosange'); if (n) n.rel = Math.max(-100, n.rel - 5); }
  log(`护盘：${d.label}，围猎强度 ${Math.round(sg.intensity)}`);
  if (sg.intensity <= 0) { log(`✅ 围猎被击退：${sg.name}撤退了`); danmu(`✅ 围猎击退：${sg.name}撤退`, 'boss'); S.empire.siege = null; S.empire.siegeCooldown = 2; }
  saveSoon(); renderAll();
}
// ---- 剧情事件 ----
function maybeTriggerEvent() {
  const em = S.empire;
  if (em.pendingEvent || S.gameOver) return;
  if (em.companies.length === 0 && !em.ipo) return;
  if (rnd() < 0.4) {
    const pool = EVENTS.filter(e => !em.triggeredEvents.includes(e.id));
    if (!pool.length) return;
    const ev = pool[Math.floor(rnd() * pool.length)];
    em.pendingEvent = ev.id;
    em.triggeredEvents.push(ev.id);
    openEventModal(ev);
  }
}
function openEventModal(ev) {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; const b = $('#btnAuto'); if (b) b.textContent = '▶ 自动推进'; }
  const npc = npcById(ev.npc);
  $('#eventHead').textContent = `人物剧情 · ${npc ? npc.name + '（' + npc.role + '）' : ''}关系 ${npc ? npc.rel : '--'} · ${npc && npc.rel >= 0 ? '关系不错' : '关系一般'}`;
  $('#eventTitle').textContent = ev.title;
  $('#eventBody').textContent = ev.body;
  $('#eventAlert').classList.add('hidden');
  $('#eventChoices').innerHTML = '';
  ev.choices.forEach((c, i) => {
    const btn = document.createElement('button');
    btn.innerHTML = `<b>${c.label}${c.cost ? ' · ' + E.fmtMoney(c.cost) : ''}</b><span class="small">${c.desc}</span>`;
    btn.onclick = () => applyEventChoice(ev, i);
    $('#eventChoices').appendChild(btn);
  });
  $('#eventModal').classList.remove('hidden');
}
function applyEventChoice(ev, idx) {
  const c = ev.choices[idx];
  // 付费选项钱不够：弹窗内直接说明要多少、现在有多少，不再悄悄失败
  if (c.cost > 0 && availFunds() < c.cost) {
    const al = $('#eventAlert');
    al.textContent = `这招要 ${E.fmtMoney(c.cost)}，现金加专户共 ${E.fmtMoney(availFunds())}，钱不够换个选项（或先攒钱，事件会一直等你）。`;
    al.classList.remove('hidden');
    return;
  }
  if (c.cost > 0) payCost(c.cost);
  const em = S.empire;
  const rel = (id, d) => { const n = npcById(id); if (n) n.rel = Math.max(-100, Math.min(100, n.rel + d)); };
  switch (c.effect) {
    case 'retain': em.companies.forEach(x => x.integration = Math.min(100, x.integration + 10)); rel('chengye', 15); break;
    case 'letgo': em.companies.forEach(x => x.integration = Math.max(0, x.integration - 15)); rel('chengye', -10); break;
    case 'poach': em.companies.forEach(x => x.integration = Math.min(100, x.integration + 5)); rel('tangxiao', -20); rel('chengye', 10); break;
    case 'audit': S.risk = Math.max(0, S.risk - 10); rel('guhan', 5); break;
    case 'wait': { const st = findStock(900100); if (st) st.price = +(st.price * 0.94).toFixed(2); rel('guhan', -5); break; }
    case 'pr': { const st = findStock(900100); if (st) st.price = +(st.price * 1.02).toFixed(2); break; }
    case 'hold': rel('zhoushoucheng', 10); break;
    case 'selloff': { const st = findStock(900100); if (st) st.price = +(st.price * 0.97).toFixed(2); rel('zhoushoucheng', -5); break; }
    case 'buyback': rel('zhoushoucheng', -10); if (em.ipo) em.ipo.heldShares += 1000000; break;
    case 'talk': rel('zhoushoucheng', 15); break;
    case 'pill': doPoisonPill('parent'); break;
    case 'pay': rel('suqing', 10); break;
    case 'switch': { const st = findStock(900100); if (st) st.price = +(st.price * 0.98).toFixed(2); break; }
    case 'overpay': break;
    case 'yield': S.sectors[1].heat = Math.max(5, S.sectors[1].heat - 10); break;
    case 'interview': S.sectors[0].heat = Math.min(100, S.sectors[0].heat + 15); { const st = findStock(900100); if (st) st.price = +(st.price * 1.02).toFixed(2); } break;
    case 'quiet': break;
    case 'stockpile': em.companies.forEach(x => x.dailyProfit = Math.round(x.dailyProfit * 1.05)); break;
    case 'passon': em.companies.forEach(x => x.dailyProfit = Math.round(x.dailyProfit * 0.94)); break;
    case 'recall': S.risk = Math.max(0, S.risk - 8); rel('linzheng', 10); break;
    case 'ignore': S.risk = Math.min(100, S.risk + 10); { const st = findStock(900100); if (st) st.price = +(st.price * 0.95).toFixed(2); } break;
    case 'repay': repayDebt(em.debt); break;
    case 'carry': break;
  }
  log(`剧情「${ev.title}」：选择了「${c.label}」`);
  em.pendingEvent = null;
  $('#eventModal').classList.add('hidden');
  saveSoon(); renderAll();
}
function checkEndings() {
  const em = S.empire;
  if (em.debt > 0 && em.debt > totalAssets()) { unlockEnding('debt'); S.gameOver = true; showEnd('债务崩盘 · 游戏结束', `负债 ${E.fmtMoney(em.debt)} 超过总资产 ${E.fmtMoney(totalAssets())}，资金链断裂。`); }
  else if (em.companies.length >= 6 && totalAssets() >= 1000000000) unlockEnding('conglomerate');
  else if (em.ipo && totalAssets() >= 500000000 && S.control >= 80) unlockEnding('tycoon');
}
function retire() {
  if (totalAssets() < 200000000) { alert('功成身退需总资产 2 亿以上'); return; }
  unlockEnding('retire');
  S.gameOver = true;
  showEnd('功成身退 · 游戏结束', `总资产 ${E.fmtMoney(totalAssets())}，帝国评分 ${empireScore()} 分。<br>你带着帝国离开牌桌。`);
  saveSoon(); renderAll();
}
function empireScore() {
  const em = S.empire;
  let sc = Math.round(totalAssets() / 1000000);
  sc += em.companies.length * 50 + em.spinoffs.length * 80 + (em.ipo ? 150 : 0) + em.endings.length * 100;
  return sc;
}

// ---- tick 推进 ----
function tick() {
  if (!S || S.gameOver) return;
  if (S.empire.pendingEvent) { alert('剧情事件待处理，先选完再继续行情'); return; }
  if (S.tick >= TICKS_PER_DAY) { closeDay(); return; }
  S.tick++;
  for (const k in S.cooldowns) if (S.cooldowns[k] > 0) S.cooldowns[k]--;
  S.wallOrders = S.wallOrders.filter(w => { w.left--; if (w.left <= 0) { log(`${w.kind === 'support' ? '封单托底' : '挂墙压价'}自动撤单`); return false; } return true; });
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
  const wallBuy = S.wallOrders.filter(w => w.kind === 'support').length;
  const wallSell = S.wallOrders.filter(w => w.kind === 'wall').length;
  S.price = +E.walkStep(S.price, S.open, rnd, 0.0035 + wallSell * 0.0004 - wallBuy * 0.0004).toFixed(2);
  S.price = Math.max(1, S.price);
  S.intraday.push(S.price);
  const mainChg = (S.price - S.open) / S.open;
  S.sectors.forEach((sec, si) => {
    sec.heat = Math.max(5, Math.min(100, sec.heat + (rnd() - 0.5) * 4 + mainChg * 30 * (si === 0 ? 1 : 0.3)));
    sec.flow = +((sec.flow * 0.9 + (rnd() - 0.5) * 0.4 + mainChg * 2 * (si === 0 ? 1 : 0.3)).toFixed(2));
    sec.stocks.forEach(st => {
      // 自家上市公司：跟着基本面（利润/板块热度/情绪）走，而不是纯随机
      if (st.listed) {
        const fund = st.listed === 'parent' ? 0.001 : 0.0008;
        const drift = fund + (sec.heat - 50) / 50 * 0.001 + (rnd() - 0.5) * 0.005 + mainChg * 0.05;
        st.price = Math.max(1, +(st.price * (1 + drift)).toFixed(2));
      } else {
        const follow = si === 0 ? 0.6 : 0.2;
        const drift = mainChg * follow * 0.08 + (rnd() - 0.5) * 0.006;
        st.price = Math.max(1, +(st.price * (1 + drift)).toFixed(2));
      }
      st.vol += Math.round(rnd() * 8000);
      st.intra.push(st.price); if (st.intra.length > TICKS_PER_DAY + 1) st.intra.shift();
    });
    const leader = sec.stocks[0];
    const lChg = (leader.price - leader.open) / leader.open;
    if (Math.abs(lChg) > 0.03 && rnd() < 0.3) {
      S.price = +(S.price * (1 + lChg * 0.06 * (si === 0 ? 1 : 0.3))).toFixed(2);
    }
  });
  const secAvg = mainSector().stocks.reduce((a, st) => a + st.price / st.open, 0) / mainSector().stocks.length;
  S.sectorIntra.push(+(100 * secAvg).toFixed(2));
  S.fomo = Math.max(5, Math.min(95, S.fomo + (rnd() - 0.5) * 3 + (S.price > S.open ? 0.4 : -0.4)));
  S.panic = Math.max(5, Math.min(95, S.panic + (rnd() - 0.5) * 3 + (S.price < S.open ? 0.4 : -0.4)));
  S.control = Math.max(5, Math.min(98, S.control + (rnd() - 0.5) * 1));
  // 围猎推进（强度拉满会直接结束游戏）
  siegeTick();
  if (S.gameOver) { renderAll(); return; }
  if (S.tick % 18 === 0 && Math.random() < 0.7) danmu(RETAIL_LINES[Math.floor(Math.random() * RETAIL_LINES.length)], '');
  if (S.tick % 40 === 0 && S.risk > 60) danmu('⚠️ 监管警告：近期交易异常，请注意合规', 'reg');
  // 泡沫高了招做空报告
  if (S.empire.ipo && S.empire.foam > 70 && S.tick % 60 === 0 && rnd() < 0.3) {
    const st = findStock(900100);
    if (st) st.price = +(st.price * 0.95).toFixed(2);
    S.empire.foam = Math.max(0, S.empire.foam - 30);
    danmu('📉 猎鹰做空报告：夸大宣传被戳破，股价 -5%', 'reg');
    log('做空报告：泡沫被戳破，操盘集团 -5%');
  }
  checkStopLoss();
  if (S.tick >= TICKS_PER_DAY) closeDay();
  else { renderAll(); if (S.tick % 5 === 0) saveSoon(); }
}
function empireDailySettlement() {
  // 实业日结：利润、整合、商誉爆雷、分期利息
  const em = S.empire;
  let totalProfit = 0;
  const sectorCount = {};
  em.companies.forEach(c => sectorCount[c.sectorIdx] = (sectorCount[c.sectorIdx] || 0) + 1);
  for (const c of em.companies) {
    c.integration = Math.min(100, c.integration + 8);
    let profit = Math.round(c.dailyProfit * (c.integration / 100) * (sectorCount[c.sectorIdx] >= 2 ? 1.1 : 1));
    if (!c.ddDone && rnd() < 0.15) {
      // 没尽调：暗雷爆雷，商誉减值
      const loss = Math.round(c.valuation * 0.3);
      c.valuation = Math.round(c.valuation * 0.7);
      profit = 0;
      log(`💥 ${c.name}爆雷：${c.hiddenRisk}，商誉减值 ${E.fmtMoney(loss)}，估值 ${E.fmtMoney(c.valuation)}`);
      danmu(`💥 ${c.name}爆雷商誉减值！`, 'reg');
    }
    // 分拆子公司的利润：归母份额进现金/专户，其余留给公众股东，不归玩家
    const sp = em.spinoffs.find(x => x.companyId === c.id);
    const spStock = sp ? findStock(sp.code) : null;
    if (sp && spStock) {
      const parentShare = Math.round(profit * (sp.heldShares / spStock.totalShares));
      sp.treasury = (sp.treasury || 0) + (profit - parentShare); // 剩余利润留在子公司专户
      totalProfit += parentShare; // 归母份额进现金（上市后进母公司专户）
    } else {
      totalProfit += profit;
    }
  }
  if (totalProfit > 0) {
    if (em.ipo) em.treasury += totalProfit;
    else S.cash += totalProfit;
  }
  if (em.debt > 0) {
    const interest = Math.round(em.debt * 0.001);
    S.cash = Math.max(0, S.cash - interest);
    if (interest > 0) log(`分期负债日息 ${E.fmtMoney(interest)}，剩余负债 ${E.fmtMoney(em.debt)}`);
  }
  return totalProfit;
}
function closeDay() {
  S.closed = true;
  const empireProfit = empireDailySettlement();
  const chg = (S.price - S.open) / S.open * 100;
  const grade = chg >= 3 ? 'S · 完美控盘' : chg >= 1 ? 'A · 稳健拉升' : chg >= -1 ? 'B · 横盘震荡' : chg >= -3 ? 'C · 控盘失利' : 'D · 被散户反杀';
  S.history.push({ day: S.day, open: S.open, high: Math.max(...S.intraday), low: Math.min(...S.intraday), close: S.price, vol: Math.round(totalShares() * 0.4 + 800000) });
  if (S.history.length > 120) S.history.shift();
  checkEndings();
  if (S.gameOver) { saveSoon(); renderAll(); return; } // 债务崩盘等终局已弹出结算，不再覆盖
  showEnd(`第 ${S.day} 天收盘 · 评级 ${grade}`, `收盘价 ${S.price}元，涨跌 ${chg.toFixed(2)}%<br>总资产 ${E.fmtMoney(totalAssets())} · 现金 ${E.fmtMoney(S.cash)}${S.empire.ipo ? ' · 专户 ' + E.fmtMoney(S.empire.treasury) : ''}<br>已收割 ${E.fmtMoney(S.harvested)} · 监管风险 ${Math.round(S.risk)}<br>实业净贡献 ${empireProfit >= 0 ? '+' : ''}${E.fmtMoney(empireProfit)} · 帝国评分 ${empireScore()} 分<br>可点「次日延续」继续，或「重新开局」。`);
  log(`第 ${S.day} 天收盘 ${S.price}元（${chg.toFixed(2)}%），评级 ${grade}，实业净贡献 ${E.fmtMoney(empireProfit)}`);
  saveSoon(); renderAll();
}
function nextDay() {
  if (!S) return;
  const lastClose = S.price;
  S.day++; S.tick = 0; S.closed = false;
  S.open = lastClose; S.prevClose = lastClose; S.price = lastClose;
  S.intraday = [lastClose]; S.sectorIntra = [100];
  S.sectors.forEach(sec => sec.stocks.forEach(st => { st.open = st.price; st.prevClose = st.price; st.intra = [st.price]; }));
  // 限售倒计时
  if (S.empire.ipo && S.empire.ipo.lockup > 0) {
    S.empire.ipo.lockup--;
    if (S.empire.ipo.lockup === 0) { log('🔓 操盘集团限售期结束，可以减持了'); danmu('🔓 操盘集团解禁！小心抛压', 'news'); }
  }
  for (const sp of S.empire.spinoffs) {
    if (sp.lockup > 0) { sp.lockup--; if (sp.lockup === 0) log(`🔓 ${sp.name}限售期结束，可以减持了`); }
  }
  if (S.empire.siegeCooldown > 0) S.empire.siegeCooldown--;
  S.stopZones = [
    { price: +(lastClose * 0.97).toFixed(2), density: 70 + Math.floor(rnd() * 20), broken: false },
    { price: +(lastClose * 0.94).toFixed(2), density: 50 + Math.floor(rnd() * 20), broken: false },
    { price: +(lastClose * 0.90).toFixed(2), density: 35 + Math.floor(rnd() * 15), broken: false },
  ];
  S.risk = Math.max(0, S.risk - 8);
  log(`第 ${S.day} 天开盘 ${lastClose}元`);
  danmu(`第 ${S.day} 天开盘`, 'boss');
  checkIpoReady();
  maybeSpawnSiege();
  maybeTriggerEvent();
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
  const secChg = ((sec.stocks.reduce((a, st) => a + (st.price - st.open) / st.open, 0) / sec.stocks.length) * 100);
  $('#sectorLine').textContent = `板块 脑机接口 ${(secChg >= 0 ? '+' : '')}${secChg.toFixed(2)}% · 热度 ${Math.round(sec.heat)}`;
  if (viewing === 'MAIN') {
    $('#stockTitle').innerHTML = `脑机未来 <span class="code">900000</span>`;
    $('#watchTag').textContent = '';
    $('#stockSub').textContent = `脑机接口 · 总股本 2亿股 · 开盘 ${S.open.toFixed(2)}元`;
    $('#bigPrice').textContent = S.price.toFixed(2);
    $('#bigChg').textContent = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}% · ${(S.price - S.open >= 0 ? '+' : '')}${(S.price - S.open).toFixed(2)}元`;
    $('#btnBackMain').classList.add('hidden');
  } else {
    const st = findStock(+viewing);
    if (st) {
      const c2 = (st.price - st.open) / st.open * 100;
      $('#stockTitle').innerHTML = `${st.name} <span class="code">${st.code}</span>${st.listed ? ' · 自家上市公司' : ''}`;
      $('#watchTag').textContent = '看盘中';
      $('#stockSub').textContent = `${st.sector} · 总股本 ${E.fmtNum(st.totalShares)}股 · 开盘 ${st.open.toFixed(2)}元 · 现价 ${st.price.toFixed(2)}元`;
      $('#bigPrice').textContent = st.price.toFixed(2);
      $('#bigChg').textContent = `${c2 >= 0 ? '+' : ''}${c2.toFixed(2)}% · ${(st.price - st.open >= 0 ? '+' : '')}${(st.price - st.open).toFixed(2)}元`;
      $('#btnBackMain').classList.remove('hidden');
    }
  }
  $('#holdSummary').innerHTML = `<span>总实仓 <b>${E.fmtNum(totalShares())} 股</b></span><span>实仓市值 <b>${E.fmtMoney(totalShares() * S.price)}</b></span><span>占流通盘 <b>${(totalShares() / 20000000 * 100).toFixed(1)}%</b></span><span>现价 <b>${S.price.toFixed(2)}元</b></span>`;
  $('#holdSummaryMini').textContent = `总实仓 ${E.fmtNum(totalShares())} 股 · 市值 ${E.fmtMoney(totalShares() * S.price)}`;
  $('#placerTable').innerHTML = PLACERS.map(p => {
    const h = S.placers[p.id]; const tot = totalShares() || 1;
    return `<tr><td>${p.name}（${p.role}）</td><td>${E.fmtNum(h.shares)}</td><td>${E.fmtMoney(h.shares * S.price)}</td><td>${h.shares ? (h.costTotal / h.shares).toFixed(2) : '--'}元</td><td>${(h.shares / tot * 100).toFixed(1)}%</td></tr>`;
  }).join('');
  const lh = Object.entries(S.linkedHeld).map(([code, h]) => { const st = findStock(+code); return st ? `${st.name} ${E.fmtNum(h.shares)}股（${E.fmtMoney(h.shares * st.price)}）` : ''; }).filter(Boolean).join('；');
  $('#linkedHold').textContent = lh ? '联动持仓：' + lh : '联动持仓：暂无';
  $('#fomoBar').style.width = S.fomo + '%'; $('#fomoVal').textContent = Math.round(S.fomo);
  $('#panicBar').style.width = S.panic + '%'; $('#panicVal').textContent = Math.round(S.panic);
  $('#controlBar').style.width = S.control + '%'; $('#controlVal').textContent = Math.round(S.control);
  $('#riskBar').style.width = S.risk + '%'; $('#riskVal').textContent = Math.round(S.risk);
  $('#retailCost').textContent = S.retailCost.toFixed(2) + '元';
  $('#playerCost').textContent = playerCost().toFixed(2) + '元';
  $('#harvested').textContent = E.fmtMoney(S.harvested);
  $('#stopMap').innerHTML = S.stopZones.map(z => `<div class="stop-zone"><span>${z.price.toFixed(2)}元</span><div class="bar" style="width:${z.density}%"></div><span>${z.broken ? '💥 已击穿' : '密度 ' + z.density}</span></div>`).join('');
  $('#cooldowns').innerHTML = COMMANDS.filter(c => (S.cooldowns[c.id] || 0) > 0).map(c => `${c.label}冷却 ${S.cooldowns[c.id]} tick`).join(' · ') || '无冷却中的手段';
  const mp = $('#machinePanel');
  if (S.machine) {
    const m = S.machine;
    mp.classList.remove('hidden');
    mp.innerHTML = `机器单 ${m.active ? (m.paused ? '已暂停' : '进行中') : '已完成/停止'} · ${m.cmdId} · 进度 ${m.done}/${m.totalChunks} 笔 · 已成交 ${E.fmtMoney(m.doneAmount)} · 均价 ${m.avgPrice ? m.avgPrice.toFixed(2) : '--'}元 · 剩余 ${m.totalChunks - m.done} 笔<br>
    <button id="btnMPause">${m.paused ? '继续' : '暂停'}</button> <button id="btnMStop">停止</button>`;
    $('#btnMPause').onclick = () => { m.paused = !m.paused; saveSoon(); renderAll(); };
    $('#btnMStop').onclick = () => { m.active = false; log('机器单已停止，剩余未成交'); saveSoon(); renderAll(); };
  } else mp.classList.add('hidden');
  const lst = findStock(S.linkedCode);
  $('#linkedInfo').textContent = lst ? `${lst.name} ${lst.code} 现价 ${lst.price.toFixed(2)}元（${((lst.price - lst.open) / lst.open * 100).toFixed(2)}%），持仓 ${S.linkedHeld[S.linkedCode] ? E.fmtNum(S.linkedHeld[S.linkedCode].shares) + '股' : '0股'}` : '';
  $('#linkSummary').textContent = lst ? `目标 ${lst.name} · 现价 ${lst.price.toFixed(2)}元` : '';
  const wallSup = S.wallOrders.filter(w => w.kind === 'support').length, wallSell = S.wallOrders.filter(w => w.kind === 'wall').length;
  $('#bookSummary').textContent = `现价 ${S.price.toFixed(2)}元 · 封单 ${wallSup} · 挂墙 ${wallSell}`;
  updateAlerts();
  if (nav === 'dealing') { renderBook(); drawChart(); }
  if (nav === 'market') renderSectors();
  if (nav === 'empire') renderEmpire();
  renderLog();
}
function updateAlerts() {
  const items = [];
  if (S.empire.siege) items.push({ text: `⚔️ 围猎进行中：${S.empire.siege.name}，强度 ${Math.round(S.empire.siege.intensity)} —— 点此去护盘`, go: () => switchNav('empire') || switchEmpireTab('ipo') });
  else if (ipoReady() && !S.empire.ipo) items.push({ text: '🔔 上市条件达成：总资产 2 亿 + 3 家公司，可以敲钟上市了 —— 点此去上市', go: () => { switchNav('empire'); switchEmpireTab('ipo'); } });
  const spReady = S.empire.companies.find(c => spinoffEligible(c) && !S.empire.spinoffs.some(sp => sp.companyId === c.id));
  if (spReady) items.push({ text: `🔔 ${spReady.name}可以分拆上市了 —— 点此去分拆`, go: () => { switchNav('empire'); switchEmpireTab('ipo'); } });
  if (S.empire.pendingEvent) items.push({ text: '📩 有剧情事件待处理 —— 点此查看', go: () => { const ev = EVENTS.find(e => e.id === S.empire.pendingEvent); if (ev) openEventModal(ev); } });
  if (S.risk >= 80) items.push({ text: `⚠️ 监管风险 ${Math.round(S.risk)}，接近立案！`, go: null });
  if (S.empire.debt > 0) items.push({ text: `💳 分期负债 ${E.fmtMoney(S.empire.debt)}，每天收利息`, go: () => { switchNav('empire'); switchEmpireTab('mine'); } });
  const bar = $('#alertBar');
  if (!items.length) { bar.classList.add('hidden'); bar.textContent = ''; bar.onclick = null; return; }
  bar.classList.remove('hidden');
  bar.textContent = items[0].text;
  bar.onclick = items[0].go || null;
  const badge = $('#badgeEmpire');
  badge.textContent = items.length;
  badge.classList.remove('hidden');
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
    const chg = sec.stocks.reduce((a, st) => a + (st.price - st.open) / st.open, 0) / sec.stocks.length * 100;
    const leader = [...sec.stocks].sort((a, b) => (b.price - b.open) / b.open - (a.price - a.open) / a.open)[0];
    const rows = sec.stocks.map(st => {
      const c = (st.price - st.open) / st.open * 100;
      return `<div class="stock-row ${String(st.code) === String(viewing) ? 'viewing' : ''} ${st.listed ? 'own' : ''}" data-code="${st.code}">
        <span>${st.name} ${st.code}${st.listed ? ' 🏠自家' : ''} ${String(st.code) === String(viewing) ? '· 看盘中' : ''}</span>
        <span>${st.price.toFixed(2)}</span><span class="${c >= 0 ? 'up' : 'down'}">${c >= 0 ? '+' : ''}${c.toFixed(2)}%</span>
        <span class="cap">总股本 ${E.fmtNum(st.totalShares)}股</span><span class="small">市值 ${E.fmtMoney(st.price * st.totalShares)}</span><span class="small">持仓 ${S.linkedHeld[st.code] ? E.fmtNum(S.linkedHeld[st.code].shares) : 0}</span>
      </div>`;
    }).join('');
    return `<div class="sector-card" data-sec="${si}"><h3>${sec.name} <span class="${chg >= 0 ? 'up' : 'down'}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</span></h3>
      <div class="small">龙头 ${leader.name}${leader.listed ? ' 🏠自家' : ''} · 资金流向 ${sec.flow >= 0 ? '流入' : '流出'} ${Math.abs(sec.flow).toFixed(1)}亿 · 热度 ${Math.round(sec.heat)}</div>${rows}</div>`;
  }).join('');
  grid.querySelectorAll('.stock-row').forEach(el => el.onclick = (e) => { e.stopPropagation(); viewing = el.dataset.code; switchNav('dealing'); document.getElementById('chartWrap').scrollIntoView({ behavior: 'smooth' }); renderAll(); });
}
// ---- Canvas 图表 ----
function drawChart() {
  const cv = $('#chart'); if (!cv || !S) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H);
  const isMain = viewing === 'MAIN';
  const st = isMain ? null : findStock(+viewing);
  const series = isMain ? S.intraday : (st ? st.intra : [0]);
  const open = isMain ? S.open : (st ? st.open : 0);
  const pcost = playerCost(), rcost = S.retailCost;
  if (chartMode === 'minute') {
    const all = [...series, ...S.sectorIntra.map(v => v / 100 * open)];
    let mn = Math.min(...all, open * 0.98), mx = Math.max(...all, open * 1.02);
    const pad = (mx - mn) * 0.1 || 1; mn -= pad; mx += pad;
    const X = i => 40 + i / (TICKS_PER_DAY) * (W - 50);
    const Y = v => 10 + (1 - (v - mn) / (mx - mn)) * (H - 70);
    const costLine = (val, color, label) => { if (!val) return; ctx.strokeStyle = color; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(40, Y(val)); ctx.lineTo(W - 10, Y(val)); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = color; ctx.fillText(label + val.toFixed(2), 44, Y(val) - 4); };
    ctx.font = '11px sans-serif';
    costLine(pcost, '#fb923c', '玩家成本 '); costLine(rcost, '#c084fc', '散户成本 ');
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.5; ctx.beginPath();
    S.sectorIntra.forEach((v, i) => { const y = Y(v / 100 * open); i ? ctx.lineTo(X(i), y) : ctx.moveTo(X(i), y); }); ctx.stroke();
    // 渐变辉光主线
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#f59e0b'); grad.addColorStop(1, '#fbbf24');
    ctx.strokeStyle = grad; ctx.lineWidth = 2; ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 6; ctx.beginPath();
    series.forEach((v, i) => { i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); }); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#334155';
    series.forEach((v, i) => { if (i % 4) return; const h = 8 + (i % 10); ctx.fillRect(X(i), H - 30, 2, -h); });
    ctx.fillStyle = '#94a3b8'; ctx.fillText(`${isMain ? '脑机未来' : st.name} 分时 · 开 ${open.toFixed(2)}`, 44, 18);
  } else {
    const data = isMain ? [...S.history] : (st && st.hist ? [...st.hist] : [...S.history]);
    if (isMain) data.push({ day: S.day, open: S.open, high: Math.max(...S.intraday), low: Math.min(...S.intraday), close: S.price, vol: 1200000 });
    else if (st) data.push({ day: S.day, open: st.open, high: Math.max(...st.intra), low: Math.min(...st.intra), close: st.price, vol: st.vol });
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
    return;
  }
  cv.onclick = null;
}

// ---- 实业帝国渲染 ----
function renderEmpire() {
  const em = S.empire;
  const ownedVal = empireCompanyValue();
  $('#empireSummary').innerHTML = `<span>公司 <b>${em.companies.length} 家</b></span><span>公司估值 <b>${E.fmtMoney(ownedVal)}</b></span><span>分期负债 <b>${E.fmtMoney(em.debt)}</b></span><span>专户 <b>${E.fmtMoney(em.treasury)}</b></span><span>帝国评分 <b>${empireScore()} 分</b></span>`;
  const ready = ipoReady();
  const pctDone = Math.min(100, Math.round((Math.min(totalAssets(), 200000000) / 200000000 * 0.6 + Math.min(em.companies.length, 3) / 3 * 0.4) * 100));
  $('#ipoProgressBar').style.width = pctDone + '%';
  $('#ipoProgressText').textContent = em.ipo ? '已上市' : `总资产 ${E.fmtMoney(totalAssets())} / 2亿 · 公司 ${em.companies.length} / 3 家 · ${pctDone}%`;
  $('#badgeMine').textContent = em.companies.length;
  $('#badgeMine').classList.toggle('hidden', !em.companies.length);
  $('#badgeNpc').textContent = em.pendingEvent ? '!' : '';
  $('#badgeNpc').classList.toggle('hidden', !em.pendingEvent);

  // 上市护盘页
  let ipoHtml = '';
  if (!em.ipo) {
    ipoHtml = `<h3>操盘集团上市</h3><p class="small">条件：总资产 2 亿 + 拥有 3 家公司。定价越激进，认购越可能不足、首日破发。</p>
    <div class="row"><label>定价</label><div class="chips" id="ipoTierChips">
      <button class="chip active" data-tier="conservative">保守 · 0.9倍</button><button class="chip" data-tier="balanced">均衡 · 1.0倍</button><button class="chip" data-tier="aggressive">激进 · 1.2倍</button></div></div>
    <div class="row"><label>发行比例</label><div class="chips" id="ipoPctChips">
      <button class="chip" data-pct="0.15">15%</button><button class="chip active" data-pct="0.25">25%</button><button class="chip" data-pct="0.35">35%</button></div></div>
    <div class="small" id="ipoPreview"></div>
    <button class="btn-primary" id="btnIPO" ${ready ? '' : 'disabled'}>🔔 ${ready ? '敲钟上市' : '条件未达成'}</button>`;
  } else {
    const st = findStock(900100);
    const hp = holdingPct('parent');
    ipoHtml = `<h3>操盘集团 · 已上市 ${st ? '现价 ' + st.price.toFixed(2) + '元' : ''}</h3>
    <div class="hold-summary"><span>总股本 <b>${st ? E.fmtNum(st.totalShares) : '--'}股</b></span><span>母公司持股 <b>${hp.toFixed(1)}%</b></span><span>限售 <b>${em.ipo.lockup > 0 ? '还剩 ' + em.ipo.lockup + ' 天' : '已解禁'}</b></span><span>专户 <b>${E.fmtMoney(em.treasury)}</b></span><span>泡沫 <b>${em.foam}</b></span></div>
    <div class="row"><button data-act="followon">增发 5%</button><button data-act="buyback">回购注销 1%</button>
    <button data-act="selldown5">减持 5%</button><button data-act="selldown10">减持 10%</button>
    <button data-act="dividend">分红</button><button data-act="disclose">如实披露</button><button data-act="hype">夸大宣传</button><button data-act="pill">毒丸计划</button>
    <button id="btnViewParent">看 K 线</button></div>
    <div class="small">减持限售期内禁用；持股跌破 50% 有人能举牌夺权；夸大宣传攒泡沫，泡沫高了招做空报告。</div>`;
  }
  $('#ipoPanel').innerHTML = ipoHtml;
  const tierBtns = document.querySelectorAll('#ipoTierChips .chip');
  const pctBtns = document.querySelectorAll('#ipoPctChips .chip');
  let tier = 'conservative', pct = 0.25;
  const preview = () => {
    const val = Math.round(totalAssets());
    const price = E.ipoPrice(val, 200000000, tier);
    const pv = $('#ipoPreview');
    if (pv) pv.textContent = `预计发行价 ${price}元 · 发行 ${Math.round(pct * 100)}%（${E.fmtNum(Math.round(200000000 * pct))}股）· 募资约 ${E.fmtMoney(price * 200000000 * pct)} · 上市后总股本 2亿股`;
  };
  tierBtns.forEach(b => b.onclick = () => { tierBtns.forEach(x => x.classList.remove('active')); b.classList.add('active'); tier = b.dataset.tier; preview(); });
  pctBtns.forEach(b => b.onclick = () => { pctBtns.forEach(x => x.classList.remove('active')); b.classList.add('active'); pct = +b.dataset.pct; preview(); });
  preview();
  const btnIPO = $('#btnIPO');
  if (btnIPO) btnIPO.onclick = () => doIPO(tier, pct);
  document.querySelectorAll('#ipoPanel [data-act]').forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'followon') doFollowOn('parent');
    if (a === 'buyback') doBuyback('parent');
    if (a === 'selldown5') doSellDown('parent', 5);
    if (a === 'selldown10') doSellDown('parent', 10);
    if (a === 'dividend') doDividend('parent');
    if (a === 'disclose') doDisclose('parent', true);
    if (a === 'hype') doDisclose('parent', false);
    if (a === 'pill') doPoisonPill('parent');
  });
  const btnVP = $('#btnViewParent');
  if (btnVP) btnVP.onclick = () => { viewing = '900100'; switchNav('dealing'); renderAll(); };

  // 围猎页
  const sg = em.siege;
  $('#siegePanel').innerHTML = sg ? `<h3>⚔️ 围猎进行中：${sg.name}</h3>
    <div class="siege-bar"><i style="width:${sg.intensity}%"></i></div>
    <div class="small">强度 ${Math.round(sg.intensity)} / 100 —— 拉满控制权就没了。每招都有代价和二阶反噬。</div>
    <div class="row">${DEFENCES.map(d => `<button data-def="${d.id}" title="${d.desc}">${d.label}</button>`).join('')}</div>
    <div class="small">${DEFENCES.map(d => `${d.label}：${d.desc}`).join('<br>')}</div>`
    : `<h3>围猎</h3><div class="small">上市后老K、猎鹰做空、二股东举牌、散户抱团会轮着攻你的股价。当前无围猎。</div>`;
  document.querySelectorAll('#siegePanel [data-def]').forEach(b => b.onclick = () => doDefence(b.dataset.def));

  // 分拆页
  let spHtml = '<h3>分拆上市</h3>';
  if (!em.spinoffs.length) spHtml += '<div class="small">暂无分拆子公司。整合 100%、日利润 6 万、估值 600 万的公司可以分拆上市。</div>';
  for (const sp of em.spinoffs) {
    const st = findStock(sp.code);
    spHtml += `<div class="target-card owned"><h3>${sp.name} <span>${st ? st.price.toFixed(2) + '元' : ''}</span></h3>
      <div class="small">总股本 ${st ? E.fmtNum(st.totalShares) : '--'}股 · 母公司持股 ${holdingPct(sp.code).toFixed(1)}% · 限售 ${sp.lockup > 0 ? '还剩 ' + sp.lockup + ' 天' : '已解禁'} · 子公司专户 ${E.fmtMoney(sp.treasury || 0)}</div>
      <div class="row"><button data-spact="followon" data-code="${sp.code}">增发 5%</button><button data-spact="buyback" data-code="${sp.code}">回购 1%</button>
      <button data-spact="sell5" data-code="${sp.code}">减持 5%</button><button data-spact="div" data-code="${sp.code}">分红</button>
      <button data-spact="view" data-code="${sp.code}">看 K 线</button></div></div>`;
  }
  const readySp = em.companies.filter(c => spinoffEligible(c) && !em.spinoffs.some(sp => sp.companyId === c.id));
  for (const c of readySp) {
    spHtml += `<div class="target-card"><h3>${c.name} <span class="ok">可分拆</span></h3><div class="small">整合 ${c.integration}% · 日利润 ${E.fmtMoney(c.dailyProfit)} · 估值 ${E.fmtMoney(c.valuation)}</div>
    <div class="row"><button data-spinoff="${c.id}">分拆上市（均衡定价 · 发行 25%）</button></div></div>`;
  }
  $('#spinoffPanel').innerHTML = spHtml;
  document.querySelectorAll('#spinoffPanel [data-spinoff]').forEach(b => b.onclick = () => doSpinoff(b.dataset.spinoff, 'balanced', 0.25));
  document.querySelectorAll('#spinoffPanel [data-spact]').forEach(b => b.onclick = () => {
    const code = +b.dataset.code, a = b.dataset.spact;
    if (a === 'followon') doFollowOn(code);
    if (a === 'buyback') doBuyback(code);
    if (a === 'sell5') doSellDown(code, 5);
    if (a === 'div') doDividend(code);
    if (a === 'view') { viewing = String(code); switchNav('dealing'); renderAll(); }
  });

  // 我的公司
  $('#myCompanies').innerHTML = em.companies.length ? em.companies.map(c => {
    const sp = em.spinoffs.find(x => x.companyId === c.id);
    return `<div class="target-card owned"><h3>${c.name} <span>${c.sector}</span></h3>
    <div class="small">日利润 ${E.fmtMoney(c.dailyProfit)} · 估值 ${E.fmtMoney(c.valuation)} · 整合 ${c.integration}% · 尽调 ${c.ddDone ? '✅ 已做（暗雷已知）' : '⚠️ 未做（可能爆雷）'}${sp ? ' · 已分拆上市' : ''}</div>
    <div class="small">${c.ddDone ? '暗雷：' + c.hiddenRisk : '暗雷未知'}</div>
    <div class="row"><button data-sell="${c.id}">出售回血</button>${spinoffEligible(c) && !sp ? `<button data-spinoff2="${c.id}">分拆上市</button>` : ''}</div></div>`;
  }).join('') : '<div class="small">暂无公司，去「收购标的」买第一家。</div>';
  document.querySelectorAll('#myCompanies [data-sell]').forEach(b => b.onclick = () => sellCompany(b.dataset.sell));
  document.querySelectorAll('#myCompanies [data-spinoff2]').forEach(b => b.onclick = () => doSpinoff(b.dataset.spinoff2, 'balanced', 0.25));
  $('#debtPanel').innerHTML = em.debt > 0 ? `<div class="row">分期负债 ${E.fmtMoney(em.debt)}（日息 0.1%） <button id="btnRepayAll">全部还清</button> <button id="btnRepayHalf">还一半</button></div>` : '<div class="small">无分期负债。</div>';
  const br = $('#btnRepayAll'); if (br) br.onclick = () => repayDebt(em.debt);
  const bh = $('#btnRepayHalf'); if (bh) bh.onclick = () => repayDebt(Math.round(em.debt / 2));

  // 收购标的
  $('#targetGrid').innerHTML = TARGETS.map(t => {
    const owned = ownedCompany(t.id);
    const dd = em.dd && em.dd[t.id];
    const ask = targetAsk(t);
    return `<div class="target-card ${owned ? 'owned' : ''}"><h3>${t.name} <span>${t.sector}</span></h3>
    <div class="small">日利润 ${E.fmtMoney(t.dailyProfit)} · 估值 ${E.fmtMoney(t.valuation)} · 负债 ${E.fmtMoney(t.debt)}</div>
    <div class="small">护城河：${t.moat}</div>
    <div class="small">${owned ? '✅ 已收购' : dd ? `<span class="risk">暗雷：${t.hiddenRisk}</span> · 尽调后压价 8%` : '暗雷未知 —— 建议先尽调'}</div>
    <div class="small">要价 ${E.fmtMoney(ask)}${dd ? ' → 压价后 ' + E.fmtMoney(Math.round(ask * 0.92)) : ''}</div>
    ${owned ? '' : `<div class="row"><button data-dd="${t.id}" ${dd ? 'disabled' : ''}>尽调 ¥20万</button><button data-buyfull="${t.id}">全款收购</button><button data-buyinst="${t.id}">分期收购（首付40%）</button></div>`}
    </div>`;
  }).join('');
  document.querySelectorAll('#targetGrid [data-dd]').forEach(b => b.onclick = () => doDueDiligence(b.dataset.dd));
  document.querySelectorAll('#targetGrid [data-buyfull]').forEach(b => b.onclick = () => buyCompany(b.dataset.buyfull, 'full'));
  document.querySelectorAll('#targetGrid [data-buyinst]').forEach(b => b.onclick = () => buyCompany(b.dataset.buyinst, 'inst'));

  // 人物剧情
  $('#npcList').innerHTML = em.npcs.map(n => `<div class="npc-row"><span><b>${n.name}</b>（${n.role}）· ${n.note}</span><span>关系 <b>${n.rel}</b> ${n.rel >= 20 ? '· 关系不错' : n.rel <= -20 ? '· 关系很差' : ''}</span></div>`).join('')
    + (em.pendingEvent ? '<div class="row"><button id="btnOpenEvent">📩 有剧情事件待处理，点此查看</button></div>' : '<div class="small">暂无待处理事件。收购公司或上市后，剧情事件会随机触发。</div>');
  const boe = $('#btnOpenEvent');
  if (boe) boe.onclick = () => { const ev = EVENTS.find(e => e.id === em.pendingEvent); if (ev) openEventModal(ev); };

  // 终局图鉴
  $('#endingList').innerHTML = ENDINGS.map(e => `<div class="npc-row"><span><b>${e.name}</b> · ${e.desc}</span><span>${em.endings.includes(e.id) ? '✅ 已达成' : '未达成'}</span></div>`).join('')
    + `<div class="row"><button id="btnRetire">功成身退（总资产 2 亿以上）</button><span class="small">帝国评分 ${empireScore()} 分</span></div>`;
  const btnR = $('#btnRetire');
  if (btnR) btnR.onclick = retire;
}
// ---- 一级/二级页签 ----
function switchNav(name) {
  nav = name;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const view = $('#view-' + name);
  if (view) view.classList.add('active');
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.nav === name));
  if (name === 'market') renderSectors();
  if (name === 'empire') renderEmpire();
  if (name === 'arena') loadArena();
  if (name === 'dealing') drawChart();
}
function switchEmpireTab(name) {
  empireTab = name;
  document.querySelectorAll('#empireTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.emp === name));
  document.querySelectorAll('#view-empire .subview').forEach(v => v.classList.remove('active'));
  const el = $('#emp-' + name);
  if (el) el.classList.add('active');
  renderEmpire();
}
function switchArenaTab(name) {
  arenaTab = name;
  document.querySelectorAll('#arenaTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.arena === name));
  document.querySelectorAll('.mode-card').forEach(b => b.classList.toggle('active', b.dataset.arena === name));
  document.querySelectorAll('#view-arena .subview').forEach(v => v.classList.remove('active'));
  const el = $('#arena-' + name);
  if (el) el.classList.add('active');
  if (name === 'daily') loadArenaDaily();
  if (name === 'clan') loadClan();
  if (name === 'hall') loadHall();
}

// ---- 联机大厅（客户端） ----
async function apiJSON(path, body) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
}
async function loadArena() {
  try {
    const pts = await apiJSON('/api/hall/points?token=' + encodeURIComponent(token));
    if (pts.ok) $('#heroPoints').textContent = pts.points;
    const board = await apiJSON('/api/arena/board');
    if (board.ok && board.board.length) {
      $('#heroTop').textContent = board.board[0].score;
      $('#heroGames').textContent = board.board.length;
      $('#arenaMarquee').textContent = '🏆 今日榜首 ' + board.board[0].who + ' ' + board.board[0].score + ' 分 · ' + board.board.slice(0, 3).map(b => b.who + ' ' + b.score).join(' · ');
    }
  } catch (e) { /* 未登录也能看大厅骨架 */ }
  loadArenaDaily();
}
async function loadArenaDaily() {
  const el = $('#arenaDaily');
  try {
    const t = await apiJSON('/api/arena/today');
    if (!t.ok) { el.innerHTML = '今日同盘加载失败'; return; }
    const board = await apiJSON('/api/arena/board');
    let html = `<h3>📅 每日同盘 · ${t.date}</h3>
    <div class="hold-summary"><span>今日标的 <b>${t.stock.name}</b></span><span>起点 <b>¥100万</b></span><span>共 <b>48 tick</b></span><span>计分局一天只打一次</span></div>
    <div class="row"><button id="btnArenaStart" class="btn-primary">开始今日计分局</button><button id="btnPractice">练习盘（不计分）</button></div>
    <div id="arenaPlay"></div>`;
    if (t.board && t.board.length >= 3) {
      const top = t.board.slice(0, 3);
      html += `<h3>🏆 今日领奖台</h3><div class="podium">${top.map((b, i) => `<div class="step ${i === 0 ? 'first' : ''}"><div>${['🥇', '🥈', '🥉'][i]}</div><b>${b.who}</b><div>${b.score} 分</div><div class="small">收益 ${(b.ret * 100).toFixed(1)}%</div></div>`).join('')}</div>`;
    }
    if (board.ok && board.board.length) {
      html += `<h3>今日榜</h3>` + board.board.slice(0, 10).map(b => `<div class="npc-row"><span>#${b.rank} ${b.who}</span><span>${b.score} 分 · 收益 ${(b.ret * 100).toFixed(1)}%</span><span><button data-replay="${b.who}">回放</button></span></div>`).join('');
      html += `<h3>全服积分榜</h3>` + board.points.map(b => `<div class="npc-row"><span>#${b.rank} ${b.who}</span><span>${b.points} 积分</span></div>`).join('');
    }
    el.innerHTML = html;
    $('#btnArenaStart').onclick = async () => {
      if (!token) { alert('请先注册 / 登录'); return; }
      const j = await apiJSON('/api/arena/start', { token });
      if (!j.ok) { alert(j.error); return; }
      arenaState = { ...j, mode: 'ranked', news: [] };
      renderArenaPlay();
    };
    $('#btnPractice').onclick = () => {
      const day = 'practice-' + new Date().toISOString().slice(0, 10);
      const r = E.mulberry32(E.hashSeed(day));
      const path = [20]; let p = 20;
      for (let i = 1; i <= 48; i++) { p = Math.max(5, +(p * (1 + (r() - 0.5) * 0.02)).toFixed(2)); path.push(p); }
      practiceState = { mode: 'practice', tick: 0, price: 20, cash: 1000000, shares: 0, path };
      arenaState = practiceState;
      renderArenaPlay();
    };
    el.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => showReplay(b.dataset.replay));
  } catch (e) { el.innerHTML = '联机服务未连接（本地单机也能玩操盘室与实业线）'; }
}
function renderArenaPlay() {
  const el = $('#arenaPlay');
  if (!arenaState) return;
  const a = arenaState;
  const val = Math.round(a.cash + a.shares * a.price);
  // 练习盘共用本渲染函数（app.js:1322 起），任何 tick 都要保留退出按钮；
  // 计分局未打满 48 tick 时不给结算入口，由服务端兜底裁决。
  const canSettle = a.mode === 'practice' || a.tick >= 48;
  const settleSlot = canSettle
    ? '<button id="btnArenaSettle">提前结算</button>'
    : `<span class="small">还剩 ${48 - a.tick} tick，打满后自动结算</span>`;
  el.innerHTML = `<div class="card" style="margin:10px 0">
    <div class="hold-summary"><span>tick <b>${a.tick}/48</b></span><span>现价 <b>${a.price.toFixed(2)}元</b></span><span>现金 <b>${E.fmtMoney(a.cash)}</b></span><span>持仓 <b>${E.fmtNum(a.shares)}股</b></span><span>净值 <b>${E.fmtMoney(val)}</b></span></div>
    <div class="progress"><i style="width:${a.tick / 48 * 100}%"></i></div>
    <div id="arenaNews">${(a.news || []).map(n => `<div class="small">${n.real ? '📰' : '⚠️小作文？'} ${n.text}</div>`).join('')}</div>
    <div class="row"><button data-ak="buy" class="btn-primary">买入 ¥30万</button><button data-ak="sell" class="btn-danger">卖出 ¥30万</button><button data-ak="hold">观望推进 1 tick</button>${settleSlot}</div>
    <div class="small">评分看收益、回撤和识破消息：假消息拉升前减仓、澄清后接回有加分。</div></div>`;
  el.querySelectorAll('[data-ak]').forEach(b => b.onclick = () => arenaAction(b.dataset.ak));
  const sb = $('#btnArenaSettle'); if (sb) sb.onclick = arenaSettle;
}
async function arenaAction(kind) {
  const a = arenaState; if (!a) return;
  if (a.mode === 'practice') {
    const price = a.price;
    if (kind === 'buy') { const sh = Math.min(Math.floor(300000 / price / 100) * 100, Math.floor(a.cash / price / 100) * 100); a.cash -= sh * price; a.shares += sh; }
    if (kind === 'sell') { const sh = Math.min(Math.floor(300000 / price / 100) * 100, a.shares); a.cash += sh * price; a.shares -= sh; }
    a.tick++;
    a.price = a.path[a.tick] || a.price;
    if (a.tick >= 48) { const ret = (a.cash + a.shares * a.price - 1000000) / 1000000; $('#arenaPlay').innerHTML = `<div class="card">练习盘结束：收益 ${(ret * 100).toFixed(1)}%，净值 ${E.fmtMoney(a.cash + a.shares * a.price)}（不计分）</div>`; return; }
    renderArenaPlay(); return;
  }
  const j = await apiJSON('/api/arena/action', { token, kind, amount: kind === 'hold' ? 0 : 300000 });
  if (!j.ok) { alert(j.error); return; }
  arenaState = { ...arenaState, tick: j.tick, price: j.price, cash: j.cash, shares: j.shares, news: (arenaState.news || []).concat(j.news || []) };
  if (j.done) { arenaSettle(); return; }
  renderArenaPlay();
}
async function arenaSettle() {
  if (!arenaState) return;
  if (arenaState.mode === 'practice') { arenaState = null; loadArenaDaily(); return; }
  const j = await apiJSON('/api/arena/settle', { token });
  if (!j.ok) { alert(j.error); return; }
  $('#arenaPlay').innerHTML = `<div class="card" style="text-align:center"><h2>结算 · ${j.score} 分</h2><div>收益 ${(j.ret * 100).toFixed(1)}% · 最大回撤 ${(j.maxDD * 100).toFixed(1)}% · 识破加分 +${j.trap}<br>竞猜奖励 +${j.predictWin} 积分 · 我的总积分 ${j.points}</div></div>`;
  arenaState = null;
  loadArenaDaily();
}
async function showReplay(who) {
  const j = await apiJSON('/api/arena/replay?who=' + encodeURIComponent(who));
  if (!j.ok) { alert(j.error); return; }
  const trades = j.trades.map(t => `tick ${t.tick} ${t.kind === 'buy' ? '买' : '卖'} ${E.fmtNum(t.shares)}股 @${t.price}`).join('<br>') || '无交易';
  $('#arenaPlay').innerHTML = `<div class="card"><h3>全知回放 · ${j.who} · ${j.score} 分</h3><div class="small">价格路径：${j.path.map(p => p.toFixed(1)).join(' → ')}</div><div>${trades}</div></div>`;
  $('#arenaPlay').scrollIntoView({ behavior: 'smooth' });
}
async function loadClan() {
  const el = $('#clanPanel');
  try {
    const mine = await apiJSON('/api/clans/mine?token=' + encodeURIComponent(token));
    if (!mine.ok) { el.innerHTML = '请先注册 / 登录'; return; }
    if (!mine.clan) {
      el.innerHTML = `<h3>🤝 帮派财阀对战</h3><div class="small">3–5 人组队抢同一只票，主操盘 / 护盘手 / 情报员 / 实业家四角色。先打 AI 财阀练手，再挂挑战等真人帮派应战。</div>
      <div class="row"><input id="clanName" placeholder="帮派名（最多 12 字）" style="flex:1"><button id="btnClanCreate" class="btn-primary">建帮</button></div>
      <div class="row"><input id="clanCode" placeholder="邀请码" style="flex:1"><button id="btnClanJoin">加入帮派</button></div>
      <div id="clanMsg" class="small"></div>`;
      $('#btnClanCreate').onclick = async () => { const j = await apiJSON('/api/clans/create', { token, name: $('#clanName').value }); $('#clanMsg').textContent = j.ok ? `建帮成功！邀请码 ${j.clan.code}，发给队友加入` : j.error; if (j.ok) loadClan(); };
      $('#btnClanJoin').onclick = async () => { const j = await apiJSON('/api/clans/join', { token, code: $('#clanCode').value }); $('#clanMsg').textContent = j.ok ? '加入成功' : j.error; if (j.ok) loadClan(); };
      return;
    }
    const c = mine.clan;
    el.innerHTML = `<div class="vs-card"><b>「${c.name}」</b><span class="vs">VS</span><b>AI 财阀 · 黑鲨资本</b></div>
    <div class="hold-summary"><span>帮派积分 <b>${c.points}</b></span><span>成员 <b>${c.members.length}/5</b></span><span>邀请码 <b>${c.code}</b></span></div>
    ${c.members.map(m => `<div class="npc-row"><span>${m.who}${m.me ? '（我）' : ''}</span><span>${m.role}</span></div>`).join('')}
    <div class="row"><button id="btnBattleAI" class="btn-primary">⚔️ 挑战 AI 财阀</button><input id="challengeCode" placeholder="对方帮派邀请码" style="flex:1"><button id="btnChallenge">挂挑战</button></div>
    <div class="row"><input id="acceptId" placeholder="对方发来的挑战 battleId" style="flex:1"><button id="btnAccept">应战</button></div>
    <div id="clanMsg" class="small"></div>`;
    $('#btnBattleAI').onclick = async () => { const j = await apiJSON('/api/clans/battle', { token, target: 'ai' }); $('#clanMsg').textContent = j.ok ? (j.win ? `✅ 击败 ${j.foe}（战力 ${j.myPower} vs ${j.foePower}），积分 +100，现 ${j.points}` : `❌ 不敌 ${j.foe}（战力 ${j.myPower} vs ${j.foePower}），积分 -30，现 ${j.points}`) : j.error; if (j.ok) loadClan(); };
    $('#btnChallenge').onclick = async () => { const j = await apiJSON('/api/clans/battle', { token, target: $('#challengeCode').value }); $('#clanMsg').textContent = j.ok ? `已下战书，battleId ${j.battleId}，等对方帮主应战` : j.error; };
    $('#btnAccept').onclick = async () => { const j = await apiJSON('/api/clans/accept', { token, battleId: $('#acceptId').value }); $('#clanMsg').textContent = j.ok ? `开战结果：${j.winner} 获胜` : j.error; if (j.ok) loadClan(); };
  } catch (e) { el.innerHTML = '联机服务未连接'; }
}
async function loadHall() {
  const el = $('#hallPanel');
  try {
    const [feed, live] = await Promise.all([apiJSON('/api/hall/feed'), apiJSON('/api/hall/live')]);
    let html = '<h3>📢 大厅播报</h3>';
    if (feed.ok) html += feed.events.slice(0, 10).map(e => `<div class="small">${e.text}</div>`).join('') || '<div class="small">暂无播报</div>';
    html += '<h3>👀 正在盘中（延迟 3 tick 观战）</h3>';
    if (live.ok && live.live.length) {
      html += live.live.map(l => `<div class="npc-row"><span>${l.who} · tick ${l.tick} · 净值 ${E.fmtMoney(l.value)}</span><span><button data-pred-up="${l.runKey}">猜盈利</button> <button data-pred-down="${l.runKey}">猜亏损</button></span></div>`).join('');
      html += '<div class="small">竞猜猜中 +20 积分，结算时兑现。</div>';
    } else html += '<div class="small">当前无人在线打同盘。</div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-pred-up]').forEach(b => b.onclick = async () => { const j = await apiJSON('/api/hall/predict', { token, runKey: b.dataset.predUp, guess: 'up' }); alert(j.ok ? '已下注：猜盈利' : j.error); });
    el.querySelectorAll('[data-pred-down]').forEach(b => b.onclick = async () => { const j = await apiJSON('/api/hall/predict', { token, runKey: b.dataset.predDown, guess: 'down' }); alert(j.ok ? '已下注：猜亏损' : j.error); });
  } catch (e) { el.innerHTML = '联机服务未连接'; }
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
    if (j.ok && j.state) { S = normalizeSave(j.state); rnd = E.mulberry32(E.hashSeed(S.seed + '-' + S.day)); log('已从账号读取存档，继续第 ' + S.day + ' 天'); }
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
  document.querySelectorAll('.nav-tab').forEach(b => b.onclick = () => switchNav(b.dataset.nav));
  document.querySelectorAll('.mobile-bar button').forEach(b => b.onclick = () => switchNav(b.dataset.nav));
  document.querySelectorAll('#empireTabs .subtab').forEach(b => b.onclick = () => switchEmpireTab(b.dataset.emp));
  document.querySelectorAll('#arenaTabs .subtab').forEach(b => b.onclick = () => switchArenaTab(b.dataset.arena));
  document.querySelectorAll('.mode-card').forEach(b => b.onclick = () => switchArenaTab(b.dataset.arena));
  document.querySelectorAll('.fold-head').forEach(h => h.onclick = () => {
    const body = document.getElementById(h.dataset.fold);
    if (!body) return;
    body.classList.toggle('collapsed');
    h.classList.toggle('open', !body.classList.contains('collapsed'));
  });
  document.querySelectorAll('.tab').forEach(t => t.onclick = () => { document.querySelectorAll('.tab').forEach(x => x.classList.remove('active')); t.classList.add('active'); chartMode = t.dataset.chart; $('#kInfo').textContent = chartMode === 'daily' ? '点击日K柱查看当日开 / 高 / 低 / 收、涨跌幅与成交量。' : '分时图：青色为板块对照线，橙/紫为成本线。'; drawChart(); });
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-mode]').forEach(x => x.classList.remove('active')); b.classList.add('active'); sel.mode = b.dataset.mode; $('#machineRow').classList.toggle('hidden', sel.mode !== 'machine'); });
  $('#danmuSwitch').onchange = (e) => { S.danmuOn = e.target.checked; $('#danmuState').textContent = S.danmuOn ? '开' : '关'; saveSoon(); };
  $('#btnExecute').onclick = executeCommand;
  $('#btnIgnite').onclick = () => linkedTrade('buy');
  $('#btnSuppress').onclick = () => linkedTrade('sell');
  $('#btnBackMain').onclick = () => { viewing = 'MAIN'; renderAll(); };
  $('#btnTick').onclick = () => { tick(); };
  $('#btnAuto').onclick = () => { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; $('#btnAuto').textContent = '▶ 自动推进'; } else { autoTimer = setInterval(tick, 120); $('#btnAuto').textContent = '⏸ 停止自动'; } };
  $('#btnClose').onclick = () => { if (S.tick < TICKS_PER_DAY) { while (S.tick < TICKS_PER_DAY && !S.gameOver) tick(); } else closeDay(); };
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
