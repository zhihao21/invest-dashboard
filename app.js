{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LIVE = 'https://data-api.binance.vision/api/v3/klines?symbol=';
let D, M, coin = 'BTC', iv = '1d', live = false, charts = [];
const fmt = v => Math.abs(v) >= 1000 ? v.toLocaleString('en-US', {maximumFractionDigits: 0}) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(4);
const pct = v => (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';

function ema(a, n) { const k = 2 / (n + 1), o = []; let e; a.forEach((v, i) => { e = i ? v * k + e * (1 - k) : v; o.push(i >= n - 1 ? e : null); }); return o; }
function rsi(c, n = 14) { const o = Array(c.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; }
    if (i >= n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return o; }
function atr(b, n = 14) { let a = null; const o = [];
  b.forEach((x, i) => { const tr = i ? Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4])) : x[2] - x[3];
    a = i < n ? (a ?? 0) + tr / n : (a * (n - 1) + tr) / n; o.push(i >= n - 1 ? a : null); }); return o; }

function sma(a, n) { const o = []; let t = 0; a.forEach((v, i) => { t += v; if (i >= n) t -= a[i - n]; o.push(i >= n - 1 ? t / n : null); }); return o; }
function kd(b, n = 9) { let K = 50, D = 50; return b.map((x, i) => { if (i < n - 1) return null; const w = b.slice(i - n + 1, i + 1), hh = Math.max(...w.map(v => v[2])), ll = Math.min(...w.map(v => v[3]));
  const rsv = hh === ll ? 50 : (x[4] - ll) / (hh - ll) * 100; K = K * 2 / 3 + rsv / 3; D = D * 2 / 3 + K / 3; return [K, D]; }); }
function pivots(b, from, w = 3) { const H = [], L = [];
  for (let i = Math.max(from, w); i < b.length - w; i++) { const s = b.slice(i - w, i + w + 1);
    if (b[i][2] === Math.max(...s.map(v => v[2]))) H.push(i); if (b[i][3] === Math.min(...s.map(v => v[3]))) L.push(i); } return {H, L}; }
function levels(b, x) {
  const n = b.length - 1, p = b[n][4], A = x.a[n], from = Math.max(0, b.length - (iv === '1d' ? 120 : 180));
  let hi = from, lo = from; for (let i = from; i <= n; i++) { if (b[i][2] > b[hi][2]) hi = i; if (b[i][3] < b[lo][3]) lo = i; }
  const H = b[hi][2], Lw = b[lo][3], pv = pivots(b, from, 5), gap = iv === '1d' ? 10 : 15, down = hi < lo, rng = H - Lw;
  const fib = [0.382, 0.5, 0.618].map(r => ({r, v: down ? Lw + rng * r : H - rng * r}));
  let tl = null;
  if (down) { const c = pv.H.filter(i => i > hi + gap && b[i][2] < H); const ok = j => { const sl = (b[j][2] - H) / (j - hi); for (let k = hi + 1; k < j; k++) if (b[k][2] > H + sl * (k - hi) + 0.5 * x.a[k]) return false; return true; }; const j = [...c].reverse().find(i => b[i][2] < H - 2 * x.a[i] && ok(i)) ?? [...c].reverse().find(ok); if (j != null) { tl = {a: hi, b: j, kind: '下降趨勢線', note: '連接兩個波段高點', pa: H, pb: b[j][2]}; } }
  else { const c = pv.L.filter(i => i > lo + gap && b[i][3] > Lw); const ok = j => { const sl = (b[j][3] - Lw) / (j - lo); for (let k = lo + 1; k < j; k++) if (b[k][3] < Lw + sl * (k - lo) - 0.5 * x.a[k]) return false; return true; }; const j = [...c].reverse().find(i => b[i][3] > Lw + 2 * x.a[i] && ok(i)) ?? [...c].reverse().find(ok); if (j != null) { tl = {a: lo, b: j, kind: '上升趨勢線', note: '連接兩個波段低點', pa: Lw, pb: b[j][3]}; } }
  const zw = Math.max(A * 0.3, p * 0.003);
  const ups = pv.H.map(i => b[i][2]).filter(v => v > p + zw).sort((a, c) => a - c), dns = pv.L.map(i => b[i][3]).filter(v => v < p - zw).sort((a, c) => c - a);
  const zone = v => [v - zw, v + zw];
  return {hi, lo, H, Lw, fib, tl, res: ups.slice(0, 2).map(zone), sup: dns.slice(0, 2).map(zone), p, down};
}

function calc(b) {
  const c = b.map(x => x[4]), e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, 200), r = rsi(c);
  const f = ema(c, 12), s = ema(c, 26), m = c.map((_, i) => f[i] != null && s[i] != null ? f[i] - s[i] : null);
  const mv = m.filter(v => v != null), sg = ema(mv, 9), off = m.length - mv.length, sig = m.map((v, i) => i >= off ? sg[i - off] : null);
  return {c, e20, e50, e200, r, m, sig, a: atr(b), m5: sma(c, 5), m10: sma(c, 10), m20: sma(c, 20), kd: kd(b)};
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
  const lv = x.lv; if (lv) {
    if (lv.tl) L.push(`${lv.tl.kind}：${lv.down ? '從波段高點 ' + fmt(lv.H) + ' 連到次高點 ' + fmt(lv.tl.pb) : '從波段低點 ' + fmt(lv.Lw) + ' 連到次低點 ' + fmt(lv.tl.pb)}；延伸到本根約 ${fmt(lv.tl.pa + (lv.tl.pb - lv.tl.pa) / (lv.tl.b - lv.tl.a) * (n - lv.tl.a))}，價格目前在線的${lv.p > lv.tl.pa + (lv.tl.pb - lv.tl.pa) / (lv.tl.b - lv.tl.a) * (n - lv.tl.a) ? '上方' : '下方'}。`);
    L.push(`黃金分割(波段 ${fmt(lv.Lw)}～${fmt(lv.H)})：38.2% ${fmt(lv.fib[0].v)}、50% ${fmt(lv.fib[1].v)}、61.8% ${fmt(lv.fib[2].v)}。`);
    if (lv.res[0]) L.push(`最近壓力區 ${fmt(lv.res[0][0])}～${fmt(lv.res[0][1])}，距離 ${pct(lv.res[0][0] / lv.p - 1)}。`);
    if (lv.sup[0]) L.push(`最近支撐區 ${fmt(lv.sup[0][0])}～${fmt(lv.sup[0][1])}，距離 ${pct(lv.sup[0][1] / lv.p - 1)}。`);
    const k = x.kd[n]; if (k) L.push(`KD：K ${k[0].toFixed(1)}、D ${k[1].toFixed(1)}，${k[0] > k[1] ? 'K 在 D 之上' : 'K 在 D 之下'}${k[0] >= 80 ? '，高檔區' : k[0] <= 20 ? '，低檔區' : ''}。`);
  }
  L.push(`波動：ATR(14) ${fmt(x.a[n])}，約為價格的 ${(x.a[n] / p * 100).toFixed(1)}%。若以 1.5 倍 ATR 設停損，距離約 ${(1.5 * x.a[n] / p * 100).toFixed(1)}%。`);
  $('#kv').innerHTML = [['趨勢', trend], [iv === '1d' ? '30 日漲跌' : '7 日漲跌', pct(ch)], ['RSI(14)', r.toFixed(1)], ['ATR%', (x.a[n] / p * 100).toFixed(1) + '%'], ['20 期支撐', fmt(lo20)], ['20 期壓力', fmt(hi20)]]
    .map(([k, v]) => `<div><span class="mute">${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  $('#an').innerHTML = L.map(t => `<li>${esc(t)}</li>`).join('');
  $('#anh').textContent = `技術面分析：${coin}/USDT ${iv === '1d' ? '日線' : '4 小時'}`;
}

function mk(el, h) {
  return LightweightCharts.createChart(el, {height: h, autoSize: true, layout: {background: {color: '#0d1117'}, textColor: '#aab3c0', fontFamily: 'Inter'},
    grid: {vertLines: {color: '#1a212b'}, horzLines: {color: '#1a212b'}}, rightPriceScale: {borderColor: '#2a3340', minimumWidth: 80},
    timeScale: {borderColor: '#2a3340', timeVisible: iv === '4h', rightOffset: 4}, crosshair: {mode: 0},
    localization: {timeFormatter: t => new Date(t * 1000).toLocaleString('zh-TW', {timeZone: 'Asia/Taipei', hour12: false, month: 'numeric', day: 'numeric', ...(iv === '4h' ? {hour: '2-digit', minute: '2-digit'} : {year: 'numeric'})})}});
}

function draw() {
  charts.forEach(c => c.remove()); charts = [];
  const b = D[coin][iv], x = calc(b), t = b.map(v => v[0]);
  const line = a => a.map((v, i) => v == null ? {time: t[i]} : {time: t[i], value: v});
  const c1 = mk($('#chart'), $('#chart').clientHeight);
  const cs = c1.addCandlestickSeries({upColor: '#f0453a', downColor: '#2ed47a', borderVisible: false, wickUpColor: '#f0453a', wickDownColor: '#2ed47a'});
  cs.setData(b.map(v => ({time: v[0], open: v[1], high: v[2], low: v[3], close: v[4]})));
  const MA = [['5 日', x.m5, '#e3a008', 1], ['10 日', x.m10, '#2a9fd6', 1], ['20 日', x.m20, '#7b3fa0', 2], ['EMA200', x.e200, '#c9a0a0', 1]];
  MA.forEach(([, a, col, w]) => c1.addLineSeries({color: col, lineWidth: w, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false}).setData(line(a)));
  const lv = levels(b, x), nn = b.length - 1, step = b[1][0] - b[0][0];
  const pl = (price, color, title, style = 2, w = 1) => cs.createPriceLine({price, color, lineWidth: w, lineStyle: style, axisLabelVisible: !!title, title});
  lv.fib.forEach(f => pl(f.v, '#9b7fc0', `回撤 ${(f.r * 100).toFixed(1)}%`, 2));
  lv.res.forEach((z, i) => { pl(z[0], '#e67e6e', '', 0, 1); pl(z[1], '#e67e6e', i ? '' : '壓力區', 0, 1); });
  lv.sup.forEach((z, i) => { pl(z[0], '#4fb38a', i ? '' : '支撐區', 0, 1); pl(z[1], '#4fb38a', '', 0, 1); });
  [[lv.res, 'rgba(230,126,110,.18)'], [lv.sup, 'rgba(79,179,138,.18)']].forEach(([zs, col]) => zs.forEach(z => {
    const bs = c1.addBaselineSeries({baseValue: {type: 'price', price: z[0]}, topFillColor1: col, topFillColor2: col, topLineColor: 'rgba(0,0,0,0)', bottomFillColor1: 'rgba(0,0,0,0)', bottomFillColor2: 'rgba(0,0,0,0)', bottomLineColor: 'rgba(0,0,0,0)', lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false});
    bs.setData(t.slice(Math.max(0, nn - 160)).map(tt => ({time: tt, value: z[1]}))); }));
  if (lv.tl) { const {a, b: j, pa, pb} = lv.tl, sl = (pb - pa) / (j - a), ext = nn + 6;
    c1.addLineSeries({color: '#e0a526', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false}).setData([{time: t[a], value: pa}, {time: t[j], value: pb}]);
    const ex = []; for (let i = j; i <= ext; i++) ex.push({time: i <= nn ? t[i] : t[nn] + (i - nn) * step, value: pa + sl * (i - a)});
    c1.addLineSeries({color: '#e0a526', lineWidth: 2, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false}).setData(ex); }
  const mk2 = [{time: t[lv.hi], position: 'aboveBar', color: '#c0392b', shape: 'circle', text: '波段高點 ' + fmt(lv.H)}, {time: t[lv.lo], position: 'belowBar', color: '#1e8a5a', shape: 'circle', text: '波段低點 ' + fmt(lv.Lw)}];
  if (lv.tl) mk2.push({time: t[lv.tl.b], position: lv.down ? 'aboveBar' : 'belowBar', color: '#e0a526', shape: 'circle', text: ''});
  cs.setMarkers(mk2.sort((p, q) => p.time - q.time));
  $('#leg').innerHTML = '<span class="mute">移動平均線</span>' + MA.map(([k, a, col]) => `<span><i style="background:${col}"></i>${esc(k)} ${a[nn] == null ? '—' : esc(fmt(a[nn]))}</span>`).join('') + (lv.tl ? `<span><i style="background:#e0a526"></i>${esc(lv.tl.kind)}(${esc(lv.tl.note)})</span>` : '') + '<span><i style="background:#e67e6e"></i>壓力區</span><span><i style="background:#4fb38a"></i>支撐區</span><span><i style="background:#9b7fc0"></i>黃金分割回撤</span>';
  const rows = [[lv.H, '波段高點', 'zr'], ...lv.fib.map(f => [f.v, `回撤 ${(f.r * 100).toFixed(1)}%`, 'zf']), ...lv.res.map((z, i) => [z[1], `${i ? '上方' : '近端'}壓力區`, 'zr', z]), ...lv.sup.map((z, i) => [z[1], `${i ? '下方' : '短線'}支撐區`, 'zs', z]), [lv.Lw, '波段低點', 'zs'], [lv.p, '參考價(最新收盤)', 'ref']].sort((p, q) => q[0] - p[0]);
  $('#lv').innerHTML = rows.map(([v, k, c, z]) => `<div class="${c === 'ref' ? 'ref' : ''}"><span class="${c}">${esc(k)}</span><b>${esc(z ? fmt(z[0]) + '–' + fmt(z[1]) : fmt(v))}</b></div>`).join('');
  x.lv = lv;
  const vs = c1.addHistogramSeries({priceScaleId: 'v', priceFormat: {type: 'volume'}, lastValueVisible: false, priceLineVisible: false});
  c1.priceScale('v').applyOptions({scaleMargins: {top: .82, bottom: 0}});
  vs.setData(b.map(v => ({time: v[0], value: v[5], color: v[4] >= v[1] ? 'rgba(214,49,43,.25)' : 'rgba(22,147,90,.25)'})));
  const c2 = mk($('#kd'), 110); const kk = x.kd.map(v => v && v[0]), dd = x.kd.map(v => v && v[1]);
  const ks = c2.addLineSeries({color: '#e3a008', lineWidth: 1, priceLineVisible: false}); ks.setData(line(kk));
  c2.addLineSeries({color: '#2a9fd6', lineWidth: 1, priceLineVisible: false}).setData(line(dd));
  [80, 20].forEach(p => ks.createPriceLine({price: p, color: '#3a4452', lineStyle: 2, axisLabelVisible: false}));
  $('#kdl').textContent = `KD(9,3,3)　K ${kk[kk.length - 1].toFixed(2)}　D ${dd[dd.length - 1].toFixed(2)}`;
  $('#macdl').textContent = `MACD(12,26,9)　DIF ${fmt(x.m[x.m.length - 1])}　訊號線 ${fmt(x.sig[x.sig.length - 1])}`;
  const c3 = mk($('#macd'), 110);
  c3.addHistogramSeries({priceLineVisible: false, lastValueVisible: false}).setData(x.m.map((v, i) => v == null || x.sig[i] == null ? {time: t[i]} : {time: t[i], value: v - x.sig[i], color: v - x.sig[i] >= 0 ? 'rgba(240,69,58,.6)' : 'rgba(46,212,122,.6)'}));
  c3.addLineSeries({color: '#e8ecf3', lineWidth: 1, priceLineVisible: false, lastValueVisible: false}).setData(line(x.m));
  c3.addLineSeries({color: '#e3a008', lineWidth: 1, priceLineVisible: false, lastValueVisible: false}).setData(line(x.sig));
  charts = [c1, c3, c2];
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
