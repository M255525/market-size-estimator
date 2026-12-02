/* 市場規模估算：計算引擎（瀏覽器 window.MSE，node 可 require）
   純函式、不碰 DOM。改了這支檔案跑 node tools/test_engine.mjs
   TAM／SAM／SOM 兩種算法：
   - 由上而下：起點市場金額 × 一連串篩選比例（每一步標明屬於 TAM／SAM／SOM 層）
   - 由下而上：Σ 各客群（客戶數 × 每年購買次數 × 單價），SAM 乘可服務比例，SOM 再乘第 3 年目標取得率
   交叉核對門檻、健檢門檻都是本工具自訂的經驗法則，不是官方規定。 */
(function(root){
'use strict';

function num(v, d){ if(v === '' || v == null) return d; v = Number(v); return isFinite(v) ? v : d; }
function clamp(v, lo, hi, d){ v = num(v, d); return Math.min(hi, Math.max(lo, v)); }
function str(v, max){ return String(v == null ? '' : v).replace(/\s+$/, '').slice(0, max || 200); }
var LEVELS = ['tam', 'sam', 'som'];
var LV_NAME = {tam:'TAM', sam:'SAM', som:'SOM'};
var LV_ZH = {tam:'整體市場', sam:'可服務市場', som:'可取得市場'};

// 交叉核對門檻（自訂經驗法則）：兩種算法相差倍數
var CMP = {ok:1.3, warn:2};
// 健檢門檻（自訂經驗法則）
var RULE = {somShareWarn:10, somShareBad:20, samTamWarn:90, dataAgeWarn:3, planLowInfo:30};

var BLANK = {
  meta:{product:'', customer:'', region:'台灣', year:new Date().getFullYear(), pick:'bu', capacity:'', planRev:'', ramp:[30, 60, 100]},
  td:{baseName:'', base:'', baseSrc:'', baseYear:'', steps:[]},
  bu:{segs:[]}
};

function normStep(s){
  s = s || {};
  return {name:str(s.name, 60), pct:clamp(s.pct, 0, 100, 100), level:LEVELS.indexOf(s.level) >= 0 ? s.level : 'sam', src:str(s.src, 160)};
}
function normSeg(s){
  s = s || {};
  return {
    name:str(s.name, 60), unit:str(s.unit, 6) || '家',
    count:clamp(s.count, 0, 1e10, 0), countSrc:str(s.countSrc, 160),
    freq:clamp(s.freq, 0, 1e6, 1), price:clamp(s.price, 0, 1e12, 0), priceSrc:str(s.priceSrc, 160),
    reach:clamp(s.reach, 0, 100, 100), win:clamp(s.win, 0, 100, 0)
  };
}
// 把使用者輸入（空字串、負數、亂打）整理成合法值；文字欄位保留
function normalize(x){
  x = x || {};
  var m = x.meta || {}, td = x.td || {}, bu = x.bu || {};
  var ramp = Array.isArray(m.ramp) ? m.ramp : BLANK.meta.ramp;
  return {
    meta:{
      product:str(m.product, 80), customer:str(m.customer, 120), region:str(m.region, 40),
      year:Math.round(clamp(m.year, 1990, 2100, new Date().getFullYear())),
      pick:{td:1, bu:1, avg:1}[m.pick] ? m.pick : 'bu',
      capacity:m.capacity === '' || m.capacity == null ? '' : clamp(m.capacity, 0, 1e13, 0),
      planRev:m.planRev === '' || m.planRev == null ? '' : clamp(m.planRev, 0, 1e13, 0),
      ramp:[0, 1, 2].map(function(i){ return clamp(ramp[i], 0, 100, BLANK.meta.ramp[i]); })
    },
    td:{
      baseName:str(td.baseName, 80), base:td.base === '' || td.base == null ? '' : clamp(td.base, 0, 1e15, 0),
      baseSrc:str(td.baseSrc, 160), baseYear:td.baseYear === '' || td.baseYear == null ? '' : Math.round(clamp(td.baseYear, 1990, 2100, 0)),
      steps:(Array.isArray(td.steps) ? td.steps : []).slice(0, 12).map(normStep)
    },
    bu:{segs:(Array.isArray(bu.segs) ? bu.segs : []).slice(0, 8).map(normSeg)}
  };
}

// 由上而下：依層級順序套用（先 TAM 層、再 SAM 層、最後 SOM 層），與步驟在清單中的位置無關
function calcTD(td){
  var base = num(td.base, 0), on = base > 0;
  var cur = base, out = {on:on, base:base, trail:[]};
  LEVELS.forEach(function(lv){
    td.steps.forEach(function(s, i){
      if(s.level !== lv) return;
      cur = cur * s.pct / 100;
      out.trail.push({i:i, name:s.name, pct:s.pct, level:lv, src:s.src, value:cur});
    });
    out[lv] = on ? cur : NaN;
  });
  return out;
}

// 由下而上：每個客群各自算，最後加總
function calcBU(bu){
  var t = {tam:0, sam:0, som:0, cTam:0, cSam:0, cSom:0}, rows = [];
  bu.segs.forEach(function(s){
    var perCust = s.freq * s.price;
    var r = {
      name:s.name, unit:s.unit, perCust:perCust,
      cTam:s.count, cSam:s.count * s.reach / 100, cSom:s.count * s.reach / 100 * s.win / 100
    };
    r.tam = r.cTam * perCust; r.sam = r.cSam * perCust; r.som = r.cSom * perCust;
    rows.push(r);
    t.tam += r.tam; t.sam += r.sam; t.som += r.som; t.cTam += r.cTam; t.cSam += r.cSam; t.cSom += r.cSom;
  });
  var units = rows.map(function(r){ return r.unit; }).filter(function(u, i, a){ return a.indexOf(u) === i; });
  t.on = rows.some(function(r){ return r.tam > 0; });
  if(!t.on){ t.tam = t.sam = t.som = NaN; }
  t.rows = rows; t.unit = units.length === 1 ? units[0] : '';
  return t;
}

// 兩種算法相差幾倍 → 燈號
function compare(a, b){
  if(!(a > 0) || !(b > 0)) return {ratio:NaN, light:'na', diff:NaN};
  var ratio = Math.max(a, b) / Math.min(a, b);
  return {ratio:ratio, diff:(b - a) / ((a + b) / 2) * 100, light:ratio <= CMP.ok ? 'ok' : ratio <= CMP.warn ? 'warn' : 'bad'};
}

function calc(x){
  var p = normalize(x), m = p.meta;
  var td = calcTD(p.td), bu = calcBU(p.bu);
  var r = {p:p, td:td, bu:bu, cmp:{}, pick:{}, checks:[]};
  // 採用值：選的算法沒填就退回另一個
  var pick = m.pick;
  if(pick === 'avg' && !(td.on && bu.on)) pick = bu.on ? 'bu' : 'td';
  if(pick === 'bu' && !bu.on && td.on) pick = 'td';
  if(pick === 'td' && !td.on && bu.on) pick = 'bu';
  r.used = pick;
  LEVELS.forEach(function(lv){
    r.cmp[lv] = compare(td[lv], bu[lv]);
    r.pick[lv] = pick === 'avg' ? (td[lv] + bu[lv]) / 2 : pick === 'td' ? td[lv] : bu[lv];
  });
  r.any = td.on || bu.on;
  // 三年 SOM 爬坡：第 3 年的 SOM 是目標，前兩年依 ramp% 計
  r.years = m.ramp.map(function(pct, i){ return {year:m.year + i + 1, pct:pct, value:r.pick.som * pct / 100, cust:bu.on ? bu.cSom * pct / 100 : NaN}; });
  r.somShare = r.pick.sam > 0 ? r.pick.som / r.pick.sam * 100 : NaN;
  r.samShare = r.pick.tam > 0 ? r.pick.sam / r.pick.tam * 100 : NaN;
  r.checks = checks(p, r);
  r.score = r.checks.reduce(function(s, c){ return s - (c.lv === 'bad' ? 15 : c.lv === 'warn' ? 5 : 0); }, 100);
  if(r.score < 0) r.score = 0;
  return r;
}

// 健檢：每條都附「看哪裡」（where = 分頁），門檻是自訂經驗法則
function checks(p, r){
  var out = [], td = r.td, bu = r.bu, m = p.meta;
  function add(lv, msg, where){ out.push({lv:lv, msg:msg, where:where}); }
  if(!r.any){ add('bad', '還沒有任何數字：至少要填一種算法（由上而下的起點金額，或由下而上的客群）。', 'td'); return out; }
  if(!td.on) add('warn', '只用了由下而上，沒辦法交叉核對；建議再找一個產業產值或市場報告數字做由上而下。', 'td');
  if(!bu.on) add('warn', '只用了由上而下，沒辦法交叉核對；建議用「客戶數 × 單價 × 次數」再算一次。審查委員通常比較相信由下而上。', 'bu');
  if(td.on){
    if(!p.td.baseSrc) add('bad', '由上而下的起點金額沒有資料來源。市場數據沒有出處最容易被扣分，請寫機關或報告名稱。', 'td');
    if(p.td.baseYear && m.year - p.td.baseYear > RULE.dataAgeWarn) add('warn', '起點數字是 ' + p.td.baseYear + ' 年的資料，距今超過 ' + RULE.dataAgeWarn + ' 年，建議找較新的或說明成長率。', 'td');
    if(!p.td.baseYear) add('warn', '起點數字沒有填資料年份。', 'td');
    var noSrc = p.td.steps.map(function(s, i){ return s.src ? '' : (s.name || '第 ' + (i + 1) + ' 步'); }).filter(Boolean);
    if(noSrc.length) add('warn', '這些篩選比例沒寫依據：' + noSrc.join('、') + '。比例是推估的也要寫「推估：理由」。', 'td');
    if(!p.td.steps.some(function(s){ return s.level === 'som'; })) add('warn', '由上而下還沒有 SOM 層的比例（例如預估市占率），SOM 會等於 SAM。', 'td');
  }
  if(bu.on){
    var nc = p.bu.segs.filter(function(s){ return s.count > 0 && !s.countSrc; }).map(function(s){ return s.name || '未命名客群'; });
    if(nc.length) add('warn', '這些客群的客戶數沒寫來源：' + nc.join('、') + '。', 'bu');
    var np = p.bu.segs.filter(function(s){ return s.price > 0 && !s.priceSrc; }).map(function(s){ return s.name || '未命名客群'; });
    if(np.length) add('warn', '這些客群的單價沒寫依據（報價、競品售價或訪談）：' + np.join('、') + '。', 'bu');
    if(p.bu.segs.some(function(s){ return s.count > 0 && s.price > 0 && s.win === 0; })) add('warn', '有客群的目標取得率是 0%，SOM 不會算到它。', 'bu');
  }
  LEVELS.forEach(function(lv){
    var c = r.cmp[lv];
    if(c.light === 'bad') add('bad', LV_NAME[lv] + ' 兩種算法相差 ' + c.ratio.toFixed(1) + ' 倍，至少有一邊的假設要重新檢查（定義範圍是否一致、單位是否同為「每年」）。', 'check');
    else if(c.light === 'warn') add('warn', LV_NAME[lv] + ' 兩種算法相差 ' + c.ratio.toFixed(1) + ' 倍，建議在計畫書說明差距原因。', 'check');
    else if(c.light === 'ok') add('ok', LV_NAME[lv] + ' 兩種算法相差 ' + c.ratio.toFixed(2) + ' 倍，互相印證。', 'check');
  });
  if(r.somShare > RULE.somShareBad) add('bad', '第 3 年 SOM 占 SAM ' + r.somShare.toFixed(1) + '%，對新創或新產品來說偏樂觀，委員可能質疑（本工具以 ' + RULE.somShareBad + '% 為紅燈，自訂經驗法則）。', 'bu');
  else if(r.somShare > RULE.somShareWarn) add('warn', '第 3 年 SOM 占 SAM ' + r.somShare.toFixed(1) + '%，請準備好說明靠什麼通路或合作拿到這個比例。', 'bu');
  if(r.samShare > RULE.samTamWarn) add('warn', 'SAM 占 TAM ' + r.samShare.toFixed(1) + '%，幾乎沒有縮小；請說明實際服務得到的地區、通路或客群限制。', r.used === 'td' ? 'td' : 'bu');
  if(m.capacity !== '' && m.capacity > 0 && r.pick.som > m.capacity) add('bad', '第 3 年 SOM 超過你填的年產能／服務量上限，SOM 應以產能為上限，或說明擴產計畫。', 'check');
  if(m.planRev !== '' && m.planRev > 0 && r.pick.som > 0){
    if(m.planRev > r.pick.som) add('bad', '財務規劃的第 3 年營收高於 SOM，計畫書前後矛盾；請調低營收預估或重新檢查 SOM。', 'check');
    else if(m.planRev < r.pick.som * RULE.planLowInfo / 100) add('ok', '財務規劃的第 3 年營收只占 SOM ' + (m.planRev / r.pick.som * 100).toFixed(0) + '%，屬保守估計，可在計畫書說明。', 'check');
    else add('ok', '財務規劃的第 3 年營收占 SOM ' + (m.planRev / r.pick.som * 100).toFixed(0) + '%，與市場估算一致。', 'check');
  }
  if(!(m.ramp[0] <= m.ramp[1] && m.ramp[1] <= m.ramp[2])) add('warn', '三年爬坡比例沒有逐年增加，請確認。', 'check');
  return out;
}

/* ---------- 數字格式 ---------- */
function trim(v, d){ return Number(v.toFixed(d)).toLocaleString('en-US', {maximumFractionDigits:d}); }
// 金額：億／萬／元
function money(v){
  if(!isFinite(v)) return '—';
  var a = Math.abs(v);
  if(a >= 1e8) return trim(v / 1e8, a >= 1e10 ? 1 : 2) + ' 億元';
  if(a >= 1e4) return trim(v / 1e4, a >= 1e6 ? 0 : 1) + ' 萬元';
  return Math.round(v).toLocaleString('en-US') + ' 元';
}
function count(v, unit){
  if(!isFinite(v)) return '—';
  var a = Math.abs(v);
  var s = a >= 1e8 ? trim(v / 1e8, 2) + ' 億' : a >= 1e4 ? trim(v / 1e4, 1) + ' 萬' : trim(v, a < 10 ? 1 : 0);
  return s + ' ' + (unit || '');
}
function pct(v){ return isFinite(v) ? trim(v, 1) + '%' : '—'; }

/* ---------- 計畫書段落 ---------- */
function srcNote(s){ return s ? s : '【待補資料來源】'; }
function texts(r){
  var p = r.p, m = p.meta, td = r.td, bu = r.bu;
  var prod = m.product || '本計畫產品', cust = m.customer || '目標客戶', region = m.region || '國內';
  var usedName = r.used === 'td' ? '由上而下' : r.used === 'bu' ? '由下而上' : '兩種算法平均';
  var o = {};
  var lines = [];
  if(bu.on){
    bu.rows.forEach(function(row, i){
      var s = p.bu.segs[i];
      if(!(row.tam > 0)) return;
      lines.push((row.name || '客群' + (i + 1)) + '：約 ' + count(row.cTam, row.unit) + '（' + srcNote(s.countSrc) + '），每年購買 ' + trim(s.freq, 2) + ' 次、單價約 ' + money(s.price) + '（' + srcNote(s.priceSrc) + '），可服務比例 ' + pct(s.reach) + '、第 3 年目標取得率 ' + pct(s.win));
    });
  }
  // SBIR：服務需求端市場規模
  var d = prod + '鎖定' + region + '的' + cust + '。依' + usedName + '估算，每年整體市場（TAM）約 ' + money(r.pick.tam) +
    '，本計畫實際服務得到的可服務市場（SAM）約 ' + money(r.pick.sam) + '，預估第 3 年可取得市場（SOM）約 ' + money(r.pick.som) +
    '（占 SAM ' + pct(r.somShare) + '）。';
  if(td.on && bu.on){
    var worst = LEVELS.reduce(function(a, lv){ return r.cmp[lv].ratio > a ? r.cmp[lv].ratio : a; }, 0);
    d += '另以' + (r.used === 'td' ? '由下而上' : '由上而下') + '方法交叉核對，三個層級的差距在 ' + trim(worst, 1) + ' 倍以內' + (worst <= CMP.ok ? '，兩種方法互相印證。' : '，差距原因說明如後。');
  }
  o.demand = d;
  // 估算方法
  var mth = [];
  if(td.on){
    var t = '由上而下：以「' + (p.td.baseName || '市場規模') + '」' + money(td.base) + '（' + srcNote(p.td.baseSrc) + (p.td.baseYear ? '，' + p.td.baseYear + ' 年' : '') + '）為起點';
    td.trail.forEach(function(s){ t += '，' + (s.name ? '乘以' + s.name : '再乘') + ' ' + pct(s.pct) + '（' + LV_NAME[s.level] + '；' + (s.src || '【待補依據】') + '）'; });
    t += '，得 TAM ' + money(td.tam) + '、SAM ' + money(td.sam) + '、SOM ' + money(td.som) + '。';
    mth.push(t);
  }
  if(bu.on){
    mth.push('由下而上：以「客戶數 × 每年購買次數 × 單價」逐一估算各客群，再乘可服務比例得 SAM、乘目標取得率得 SOM，合計 TAM ' + money(bu.tam) + '、SAM ' + money(bu.sam) + '、SOM ' + money(bu.som) + '。各客群假設如下：\n' + lines.map(function(l){ return '・' + l; }).join('\n'));
  }
  o.method = mth.join('\n');
  // 交叉核對說明
  if(td.on && bu.on){
    o.cross = LEVELS.map(function(lv){ var c = r.cmp[lv]; return LV_NAME[lv] + '：由上而下 ' + money(td[lv]) + '、由下而上 ' + money(bu[lv]) + '，相差 ' + trim(c.ratio, 2) + ' 倍'; }).join('；') + '。本計畫採用' + usedName + '的結果' + (r.used === 'bu' ? '，因其直接由客戶數與單價推得、假設可逐項查證。' : r.used === 'td' ? '，因其以公開產業統計為基礎。' : '，以降低單一方法的偏誤。');
  } else o.cross = '';
  // 三年 SOM
  o.ramp = '預估 SOM 逐年擴大：' + r.years.map(function(y){ return y.year + ' 年約 ' + money(y.value) + (isFinite(y.cust) && y.cust > 0 ? '（約 ' + count(y.cust, bu.unit || '個客戶') + '）' : ''); }).join('、') + '。';
  // 產業分析結論（SBIR 用一句話扣回）
  o.conclusion = prod + '所在的' + region + '市場每年約 ' + money(r.pick.tam) + '，其中本計畫可服務的範圍約 ' + money(r.pick.sam) + '；以第 3 年取得 ' + pct(r.somShare) + ' 的保守目標計算，SOM 約 ' + money(r.pick.som) + '，市場規模足以支撐本計畫的營運目標。';
  // 表格（Markdown）
  var head = '| 層級 | 定義 | 採用值 |' + (td.on && bu.on ? ' 由上而下 | 由下而上 | 相差 |' : '') + '\n|---|---|---|' + (td.on && bu.on ? '---|---|---|' : '') + '\n';
  o.table = head + LEVELS.map(function(lv){
    return '| ' + LV_NAME[lv] + ' | ' + LV_ZH[lv] + ' | ' + money(r.pick[lv]) + ' |' + (td.on && bu.on ? ' ' + money(td[lv]) + ' | ' + money(bu[lv]) + ' | ' + trim(r.cmp[lv].ratio, 2) + ' 倍 |' : '');
  }).join('\n');
  // 資料來源清單
  var srcs = [];
  if(td.on) srcs.push(p.td.baseSrc || '【待補：起點數字來源】');
  p.td.steps.forEach(function(s){ if(s.src) srcs.push(s.src); });
  p.bu.segs.forEach(function(s){ if(s.countSrc) srcs.push(s.countSrc); if(s.priceSrc) srcs.push(s.priceSrc); });
  o.sources = srcs.filter(function(s, i, a){ return a.indexOf(s) === i; });
  return o;
}

// 營運計畫書版（Markdown 全文）
function planMarkdown(r){
  var o = texts(r), m = r.p.meta;
  var md = '## 市場分析\n\n### 一、目標市場\n' + (m.product || '本產品') + '的目標客戶為' + (m.region || '國內') + '的' + (m.customer || '目標客戶') + '。\n\n' +
    '### 二、市場規模（TAM／SAM／SOM）\n' + o.demand + '\n\n' + o.table + '\n\n' +
    '- TAM（整體市場）：所有可能需要這類產品或服務的客戶，每年的總支出。\n- SAM（可服務市場）：扣除地區、通路、規格等限制後，本公司實際服務得到的部分。\n- SOM（可取得市場）：考量競爭與自身資源，第 3 年預計實際拿到的部分。\n\n' +
    '### 三、估算方法\n' + o.method + '\n\n' + (o.cross ? '### 四、交叉核對\n' + o.cross + '\n\n' : '') +
    '### ' + (o.cross ? '五' : '四') + '、三年市場取得目標\n' + o.ramp + '\n\n' +
    '### 資料來源\n' + (o.sources.length ? o.sources.map(function(s){ return '- ' + s; }).join('\n') : '- 【待補資料來源】') + '\n';
  return md;
}

// 給 AI 的事實清單：只放規則算好的數字
function facts(r){
  var o = texts(r);
  return [o.demand, o.method, o.cross, o.ramp].filter(Boolean).join('\n');
}
// AI 回覆裡出現、但事實清單沒有的數字（可能是 AI 編的）
function unknownNumbers(aiText, factText){
  function nums(t){ return (String(t).replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []); }
  var known = {}; nums(factText).forEach(function(n){ known[String(Number(n))] = 1; });
  [1, 2, 3].forEach(function(n){ known[n] = 1; });
  return nums(aiText).map(function(n){ return String(Number(n)); }).filter(function(n, i, a){ return !known[n] && a.indexOf(n) === i; });
}

/* ---------- 範例（全部虛構數字，只示範填法） ---------- */
var FAKE = '範例虛構數字，請換成實際來源';
var EXAMPLES = [
  {id:'farm', name:'🌱 小農灌溉感測器（B2B 硬體＋訂閱）', state:{
    meta:{product:'田間灌溉感測模組與雲端灌溉建議服務', customer:'種植蔬果的中小型農戶', region:'台灣', pick:'bu', capacity:30000000, planRev:12000000, ramp:[25, 55, 100]},
    td:{baseName:'國內農業資材與設備年銷售額', base:30000000000, baseSrc:FAKE, baseYear:new Date().getFullYear() - 1, steps:[
      {name:'灌溉與監測設備所占比例', pct:8, level:'tam', src:FAKE},
      {name:'中小型蔬果農戶占比', pct:45, level:'sam', src:FAKE},
      {name:'有意願導入數位工具的比例', pct:35, level:'sam', src:FAKE},
      {name:'第 3 年預估市占率', pct:6, level:'som', src:'推估：依現有合作農會通路'}]},
    bu:{segs:[
      {name:'蔬菜農戶', unit:'戶', count:60000, countSrc:FAKE, freq:1, price:8400, priceSrc:'本計畫訂價：硬體分攤＋年費', reach:35, win:5},
      {name:'果樹農戶', unit:'戶', count:40000, countSrc:FAKE, freq:1, price:9600, priceSrc:'本計畫訂價：硬體分攤＋年費', reach:30, win:4}]}
  }},
  {id:'care', name:'🚐 長照接送媒合平台（B2B2C 服務）', state:{
    meta:{product:'無障礙接送排程與媒合平台', customer:'需要就醫接送的失能長者與其家屬', region:'雙北', pick:'avg', capacity:'', planRev:9000000, ramp:[30, 65, 100]},
    td:{baseName:'全國長照交通接送服務年支出', base:6000000000, baseSrc:FAKE, baseYear:new Date().getFullYear() - 2, steps:[
      {name:'雙北地區占比', pct:30, level:'sam', src:FAKE},
      {name:'透過特約單位派車的比例', pct:60, level:'sam', src:FAKE},
      {name:'第 3 年預估市占率', pct:3, level:'som', src:'推估：依已洽談的 4 家特約單位'}]},
    bu:{segs:[
      {name:'定期洗腎與復健接送', unit:'人', count:12000, countSrc:FAKE, freq:96, price:600, priceSrc:'競品與特約單位報價', reach:55, win:3},
      {name:'一般門診接送', unit:'人', count:50000, countSrc:FAKE, freq:8, price:700, priceSrc:'競品與特約單位報價', reach:55, win:2}]}
  }},
  {id:'pet', name:'🐾 寵物鮮食訂閱（B2C 電商）', state:{
    meta:{product:'客製化寵物鮮食每月訂閱', customer:'飼養犬貓、重視飲食的都會家庭', region:'台灣', pick:'bu', capacity:24000000, planRev:15000000, ramp:[35, 70, 100]},
    td:{baseName:'國內寵物食品年市場規模', base:25000000000, baseSrc:FAKE, baseYear:new Date().getFullYear() - 1, steps:[
      {name:'鮮食與冷凍食品類別占比', pct:12, level:'tam', src:FAKE},
      {name:'網路訂購通路占比', pct:40, level:'sam', src:FAKE},
      {name:'第 3 年預估市占率', pct:2.5, level:'som', src:'推估：依試賣回購率'}]},
    bu:{segs:[
      {name:'中大型犬家庭', unit:'戶', count:300000, countSrc:FAKE, freq:12, price:2200, priceSrc:'本計畫訂價', reach:20, win:2},
      {name:'貓家庭', unit:'戶', count:500000, countSrc:FAKE, freq:12, price:1200, priceSrc:'本計畫訂價', reach:20, win:1.5}]}
  }}
];

var API = {BLANK:BLANK, LEVELS:LEVELS, LV_NAME:LV_NAME, LV_ZH:LV_ZH, CMP:CMP, RULE:RULE, EXAMPLES:EXAMPLES,
  num:num, normalize:normalize, normSeg:normSeg, normStep:normStep, calcTD:calcTD, calcBU:calcBU, compare:compare, calc:calc,
  money:money, count:count, pct:pct, texts:texts, planMarkdown:planMarkdown, facts:facts, unknownNumbers:unknownNumbers};
if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.MSE = API;
})(this);
