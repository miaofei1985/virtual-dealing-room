// engine.js — 确定性种子价格引擎（纯函数，无外部依赖）
// mulberry32：给定种子，每次结果可复现；买卖冲击、情绪、板块联动都在此叠加。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 生成 59 天虚构日K历史（确定性）
function genHistory(seedStr, startPrice) {
  const rnd = mulberry32(hashSeed(seedStr));
  const out = [];
  let p = startPrice * 0.82;
  for (let i = 0; i < 59; i++) {
    const open = p;
    const drift = (rnd() - 0.48) * 0.04;
    const close = open * (1 + drift);
    const high = Math.max(open, close) * (1 + rnd() * 0.015);
    const low = Math.min(open, close) * (1 - rnd() * 0.015);
    const vol = Math.round(800000 + rnd() * 2500000);
    out.push({ day: i + 1, open: +open.toFixed(2), high: +high.toFixed(2), low: +low.toFixed(2), close: +close.toFixed(2), vol });
    p = close;
  }
  return out;
}
// 单 tick 随机游走（均值回归到开盘价附近，避免无限漂移）
function walkStep(price, openPrice, rnd, vol) {
  const meanRev = (openPrice - price) / openPrice * 0.15;
  const shock = (rnd() - 0.5) * 2 * vol;
  return price * (1 + meanRev + shock);
}
// 买卖冲击：金额越大冲击越大；机器单单笔冲击按手数折算，远小于一笔大单
// amount: 元；price: 现价；returns 涨跌幅（小数）
function impactPct(amount, price, isMachineChunk) {
  const shares = amount / price;
  const base = shares / 2000000; // 相对 200万股流通盘的比例感
  const pct = Math.tanh(base * 0.9) * 0.09; // 单笔大单上限约 9%：2000万约 +3.9%，1000万约 +2.0%
  return isMachineChunk ? pct * 0.18 : pct;
}
function fmtMoney(n) {
  if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(2) + '亿';
  if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(1) + '万';
  return Math.round(n) + '元';
}
function fmtNum(n) { return Number(n).toLocaleString('zh-CN'); }
// 暴露给浏览器全局（app.js 用）
window.DealingEngine = { mulberry32, hashSeed, genHistory, walkStep, impactPct, fmtMoney, fmtNum };
