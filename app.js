{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LIVE = 'https://data-api.binance.vision/api/v3/klines?symbol=';
let D, M, coin = 'BTC', iv = '1d', live = false, charts = [];
const fmt = v => v >= 1000 ? v.toLocaleString('en-US', {maximumFractionDigits: 0}) : v >= 1 ? v.toFixed(2) : v.toFixed(4);
const pct = v => (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';

function ema(a, n) { const k = 2 / (n + 1), o = []; let e; a.forEach((v, i) => { e = i ? v * k + e * (1 - k) : v; o.push(i >= n - 1 ? e : null); }); return o; }
function rsi(c, n = 14) { const o = Array(c.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; }
    if (i >= n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return o; }
function atr(b, n = 14) { let a = null; const o = [];
  b.forEach((x, i) => { const tr = i ? Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4])) : x[2] - x[3];
    a = i < n ? (a ?? 0) + tr / n : (a * (n - 1) + tr) / n; o.push(i >= n - 1 ? a : null); }); return o; }

function calc(b) {
  const c = b.map(x => x[4]), e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, 200), r = rsi(c);
  const f = ema(c, 12), s = ema(c, 26), m = c.map((_, i) => f[i] != null && s[i] != null ? f[i] - s[i] : null);
  const mv = m.filter(v => v != null), sg = ema(mv, 9), off = m.length - mv.length, sig = m.map((v, i) => i >= off ? sg[i - off] : null);
  return {c, e20, e50, e200, r, m, sig, a: atr(b)};
}

function analyse(b, x) {
  const n = b.length - 1, p = x.c[n], L = [], per = iv === '1d' ? '天' : '根 4 小時 K ';
  const e20 = x.e20[n], e50 = x.e50[n], e200 = x.e200[n], r = x.r[n], h = x.m[n] - x.sig[n], hp = x.m[n - 1] - x.sig[n - 1];
  const hi20 = Math.max(...b.slice(-20).map(v => v[2])), lo20 = Math.min(...b.slice(-20).map(v => v[3]));
  const hi60 = Math.max(...b.slice(-60).map(v => v[2])), lo60 = Math.min(...b.slice(-60).map(v => v[3]));
  const look = iv === '1d' ? 30 : 42, ch = p / x.c[n - look] - 1;
  let trend = '盤整';
  if (e200 != null) {
    if (p > e20 && e20 > e50 && e50 > e200) trend = '多頭排列';
    else if (p < e20 && e20 < e50 && e50 < e200) trend = '空頭排列';
    L.push(`收盤 ${fmt(p)} 在 EMA200(${fmt(e200)})${p > e200 ? '之上，長期趨勢偏多' : '之下，長期趨勢偏空'}，距離 ${pct(p / e200 - 1)}。`);
  } else L.push('資料不足 200 根，EMA200 還算不出來。');
  L.push(`均線：EMA20 ${fmt(e20)}、EMA50 ${fmt(e50)}，${e20 > e50 ? 'EMA20 在 EMA50 之上(短期轉強)' : 'EMA20 在 EMA50 之下(短期偏弱)'}；整體判讀為「${trend}」。`);
  let cross = null; for (let i = n; i > n - 30 && i > 50; i--) { const a = x.e20[i] - x.e50[i], q = x.e20[i - 1] - x.e50[i - 1]; if (a * q < 0) { cross = [n - i, a > 0]; break; } }
  if (cross) L.push(`${cross[0] === 0 ? '本根' : cross[0] + ' ' + per + '前'} EMA20 ${cross[1] ? '上穿' : '下穿'} EMA50(${cross[1] ? '黃金交叉' : '死亡交叉'})。`);
  L.push(`RSI ${r.toFixed(1)}：${r >= 70 ? '超買區，追高要小心' : r <= 30 ? '超賣區，可能有反彈但趨勢未必轉向' : r >= 50 ? '中性偏強' : '中性偏弱'}。`);
  L.push(`MACD 柱狀 ${h >= 0 ? '為正' : '為負'}${h * hp < 0 ? '，本根剛翻' + (h > 0 ? '正' : '負') : h > hp ? '，正在增強' : '，正在減弱'}。`);
  L.push(`近 20 ${per}區間 ${fmt(lo20)}～${fmt(hi20)}；近 60 ${per}區間 ${fmt(lo60)}～${fmt(hi60)}。${p >= hi20 * 0.99 ? '價格貼近 20 期高點。' : p <= lo20 * 1.01 ? '價格貼近 20 期低點。' : ''}`);
  L.push(`波動：ATR(14) ${fmt(x.a[n])}，約為價格的 ${(x.a[n] / p * 100).toFixed(1)}%。若以 1.5 倍 ATR 設停損，距離約 ${(1.5 * x.a[n] / p * 100).toFixed(1)}%。`);
  $('#kv').innerHTML = [['趨勢', trend], [iv === '1d' ? '30 日漲跌' : '7 日漲跌', pct(ch)], ['RSI(14)', r.toFixed(1)], ['ATR%', (x.a[n] / p * 100).toFixed(1) + '%'], ['20 期支撐', fmt(lo20)], ['20 期壓力', fmt(hi20)]]
    .map(([k, v]) => `<div><span class="mute">${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  $('#an').innerHTML = L.map(t => `<li>${esc(t)}</li>`).join('');
  $('#anh').textContent = `技術面分析：${coin}/USDT ${iv === '1d' ? '日線' : '4 小時'}`;
}

function mk(el, h) {
  return LightweightCharts.createChart(el, {height: h, autoSize: true, layout: {background: {color: '#fff'}, textColor: '#5d6670', fontFamily: 'Inter'},
    grid: {vertLines: {color: '#f0f3f5'}, horzLines: {color: '#f0f3f5'}}, rightPriceScale: {borderColor: '#dde3e8', minimumWidth: 80},
    timeScale: {borderColor: '#dde3e8', timeVisible: iv === '4h', rightOffset: 4}, crosshair: {mode: 0},
    localization: {timeFormatter: t => new Date(t * 1000).toLocaleString('zh-TW', {timeZone: 'Asia/Taipei', hour12: false, month: 'numeric', day: 'numeric', ...(iv === '4h' ? {hour: '2-digit', minute: '2-digit'} : {year: 'numeric'})})}});
}

function draw() {
  charts.forEach(c => c.remove()); charts = [];
  const b = D[coin][iv], x = calc(b), t = b.map(v => v[0]);
  const line = (a, color, w = 2) => a.map((v, i) => v == null ? null : {time: t[i], value: v}).filter(Boolean);
  const c1 = mk($('#chart'), $('#chart').clientHeight);
  const cs = c1.addCandlestickSeries({upColor: '#d6312b', downColor: '#16935a', borderVisible: false, wickUpColor: '#d6312b', wickDownColor: '#16935a'});
  cs.setData(b.map(v => ({time: v[0], open: v[1], high: v[2], low: v[3], close: v[4]})));
  [[x.e20, '#e3a008'], [x.e50, '#2e6f8e'], [x.e200, '#7b3fa0']].forEach(([a, col]) => c1.addLineSeries({color: col, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false}).setData(line(a)));
  const vs = c1.addHistogramSeries({priceScaleId: 'v', priceFormat: {type: 'volume'}, lastValueVisible: false, priceLineVisible: false});
  c1.priceScale('v').applyOptions({scaleMargins: {top: .82, bottom: 0}});
  vs.setData(b.map(v => ({time: v[0], value: v[5], color: v[4] >= v[1] ? 'rgba(214,49,43,.25)' : 'rgba(22,147,90,.25)'})));
  const c2 = mk($('#rsi'), 120); const rs = c2.addLineSeries({color: '#2e6f8e', lineWidth: 2, priceLineVisible: false}); rs.setData(line(x.r));
  [70, 30].forEach(p => rs.createPriceLine({price: p, color: '#c9d4db', lineStyle: 2, axisLabelVisible: false}));
  const c3 = mk($('#macd'), 120);
  c3.addHistogramSeries({priceLineVisible: false, lastValueVisible: false}).setData(x.m.map((v, i) => v == null || x.sig[i] == null ? null : {time: t[i], value: v - x.sig[i], color: v - x.sig[i] >= 0 ? 'rgba(214,49,43,.5)' : 'rgba(22,147,90,.5)'}).filter(Boolean));
  c3.addLineSeries({color: '#121212', lineWidth: 1, priceLineVisible: false, lastValueVisible: false}).setData(line(x.m));
  c3.addLineSeries({color: '#e3a008', lineWidth: 1, priceLineVisible: false, lastValueVisible: false}).setData(line(x.sig));
  charts = [c1, c2, c3];
  const show = iv === '1d' ? 180 : 240;
  c1.timeScale().setVisibleLogicalRange({from: b.length - show, to: b.length + 4});
  let lock = false; charts.forEach(c => c.timeScale().subscribeVisibleLogicalRangeChange(r => { if (lock || !r) return; lock = true; charts.forEach(o => o !== c && o.timeScale().setVisibleLogicalRange(r)); lock = false; }));
  $('#chart').ondblclick = () => c1.timeScale().setVisibleLogicalRange({from: b.length - show, to: b.length + 4});
  const n = b.length - 1, d1 = D[coin]['1d'], dc = d1[d1.length - 1][4] / d1[d1.length - 2][4] - 1;
  $('#px').textContent = fmt(b[n][4]); $('#chg').innerHTML = `<b class="${dc >= 0 ? 'up' : 'dn'}">${esc(pct(dc))}</b> <span class="mute">今日(UTC)</span>`;
  $('#sym').textContent = `${coin}/USDT · ${live ? '即時行情' : '快照 ' + M.snapshot_utc + ' UTC'}`;
  analyse(b, x);
}

function coins() {
  $('#coins').innerHTML = M.coins.map(c => { const d = D[c]['1d'], ch = d[d.length - 1][4] / d[d.length - 2][4] - 1;
    return `<button data-c="${c}" class="${c === coin ? 'on' : ''}">${c}<small class="${ch >= 0 ? 'up' : 'dn'}">${esc(pct(ch))}</small></button>`; }).join('');
}

function statics() {
  $('#models').innerHTML = M.models.map(m => `<div class="card"><div class="bar"><h3 style="margin:0">${esc(m.name)} <span class="mute">${esc(m.code)}</span></h3><span class="sig">今日訊號：無(未通過測試)</span></div>
  <p class="mute">${esc(m.kind)}｜${esc(m.state)}</p><p>${esc(m.one_liner)}</p>
  <div class="kpis">${m.kpis.map(k => `<div><b>待測試</b>${esc(k)}</div>`).join('')}</div>
  <h3>判斷方式</h3><ul class="an">${m.how.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
  <h3>什麼時候開始有訊號</h3><ol class="tl">${m.next.map(t => `<li><time>${esc(t.date)}</time>${esc(t.text)}</li>`).join('')}</ol></div>`).join('');
  $('#lim').innerHTML = M.limits.map(([v, k]) => `<div class="panel"><b>${esc(v)}</b><span class="mute">${esc(k)}</span></div>`).join('');
  $('#foot').innerHTML = `行情來源：${esc(M.source)}。模型狀態日期 ${esc(M.as_of)}。網站不會下單，也不連任何交易帳戶；所有交易由你在 BitoPro 手動進行。勝率、PF、期望值等在測試前一律標「待測試」，不放估計值。K 線圖：TradingView Lightweight Charts(Apache-2.0)。`;
}

async function goLive() {
  try {
    const get = async (c, i, n) => (await (await fetch(`${LIVE}${c}USDT&interval=${i}&limit=${n}`)).json()).map(r => [r[0] / 1000, +r[1], +r[2], +r[3], +r[4], +r[5]]);
    const out = {}; await Promise.all(M.coins.map(async c => { out[c] = {'1d': await get(c, '1d', 400), '4h': await get(c, '4h', 600)}; }));
    D = out; live = true; coins(); draw();
    $('#stamp').textContent = '即時行情 · 更新於 ' + new Date().toLocaleString('zh-TW', {timeZone: 'Asia/Taipei', hour12: false});
  } catch (e) { /* stay on snapshot */ }
}

$('#coins').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; coin = b.dataset.c; coins(); draw(); });
$('#ivs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; iv = b.dataset.iv; document.querySelectorAll('#ivs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });

Promise.all([fetch('data/candles.json').then(r => r.json()), fetch('data/meta.json').then(r => r.json())]).then(([c, m]) => {
  D = c; M = m; $('#stamp').textContent = `行情快照 ${M.snapshot_utc} UTC(正在嘗試抓即時行情…)`;
  coins(); statics(); draw(); goLive().then(() => { if (!live) $('#stamp').textContent = `行情快照 ${M.snapshot_utc} UTC`; });
  setInterval(goLive, 60000);
}).catch(() => { $('#stamp').textContent = '資料載入失敗'; });
}
