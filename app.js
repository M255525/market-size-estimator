/* 市場規模估算：畫面
   範本產生的骨架：跑馬燈、⚙ 常用設定（收合式）、首訪警語、手冊／創作者／加入主畫面／訪客數、
   備份還原、大字、列印浮水印都已接好。功能寫在「主功能」區塊（mainHTML／refresh）。 */
(function(){
'use strict';
var D = window.MSE, PFX = 'mse.';
function lsGet(k){ try{ return localStorage.getItem(PFX + k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(PFX + k, v); }catch(e){} }
function lsDel(k){ try{ localStorage.removeItem(PFX + k); }catch(e){} }
function lsJson(k, d){ try{ var v = JSON.parse(lsGet(k)); return v == null ? d : v; }catch(e){ return d; } }
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]; }); }
function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

var COUNTER = 'https://visitor-badge.laobi.icu/badge?page_id=m255525.marketsizeestimator';
var standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
var TABS = [['def', '① 市場定義'], ['td', '② 由上而下'], ['bu', '③ 由下而上'], ['check', '④ 交叉核對'], ['out', '⑤ 帶進計畫書'], ['about', '說明']];
var V = {tab:lsGet('tab') || 'def'};
if(!TABS.some(function(t){ return t[0] === V.tab; })) V.tab = 'def';

/* ---------- 資料 ---------- */
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function defaults(){
  var s = clone(D.BLANK);
  s.td.steps = [{name:'', pct:'', level:'tam', src:''}, {name:'', pct:'', level:'sam', src:''}, {name:'', pct:'', level:'som', src:''}];
  s.bu.segs = [{name:'', unit:'家', count:'', countSrc:'', freq:1, price:'', priceSrc:'', reach:'', win:''}];
  return s;
}
function load(){ var s = lsJson('state', null); return s && s.meta && s.td && s.bu ? s : defaults(); }
var S = load();
function save(){ lsSet('state', JSON.stringify(S)); }
function getPath(o, path){ return path.split('.').reduce(function(a, k){ return a == null ? a : a[k]; }, o); }
function setPath(o, path, v){ var ks = path.split('.'), last = ks.pop(); var t = ks.reduce(function(a, k){ return a[k]; }, o); t[last] = v; }

/* ---------- 畫面 ---------- */
function render(){
  var licTop = '';
  var h ='<div class="print-head"><h1>市場規模估算' + (S.meta.product ? '：' + esc(S.meta.product) : '') + '</h1><div class="small">列印日期 ' + today() + '・數字依使用者輸入的假設推估，資料來源見各段落</div></div>' +
    '<div class="bar"><h1><span class="seal" aria-hidden="true"><svg viewBox="0 0 40 40" width="34" height="34"><circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="23" cy="23" r="10.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="26" cy="26" r="4.6" fill="#E0613F"/></svg></span>市場規模估算<small>TAM／SAM／SOM・由上而下 × 由下而上交叉核對，產出 SBIR 與營運計畫書的市場分析段落</small></h1>' +
    licTop + '<a class="ibtn noprint" href="manual.html">📖 操作手冊</a><button class="ibtn" data-act="print">🖨 列印</button><button class="ibtn" data-act="settings" aria-label="常用設定">⚙</button></div>' +
    '<p class="warn-line">本工具的估算結果取決於你輸入的數字與假設，僅供撰寫計畫書參考；市場數據請註明實際資料來源與查詢日期，送件前自行查證。<button data-act="warn">⚠ 使用警語</button></p>' +
    '<div id="sum" class="sum" aria-live="polite"></div>' +
    '<nav class="tabs" role="tablist">' + TABS.map(function(t){ return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (V.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</nav>' +
    TABS.map(function(t){ return '<section class="panel" data-p="' + t[0] + '" id="panel-' + t[0] + '"' + (V.tab === t[0] ? '' : ' hidden') + '></section>'; }).join('') +
    '<footer class="foot">👤 創作者 Mark Tsai（蔡豐全）・<a href="manual.html">📖 操作手冊</a>・<a href="#" data-act="warn">⚠ 使用警語</a>' + (standalone ? '' : '・<a href="#" data-act="install">📲 加入主畫面</a>') +
    '<br><img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle;margin-top:.4rem"></footer>';
  $('app').innerHTML = h;
  renderForms();
  $('panel-about').innerHTML = aboutHTML();
  refresh();
}
// 表單面板（只有新增／刪除列、載入範例時才重繪）
function renderForms(){
  $('panel-def').innerHTML = defHTML();
  $('panel-td').innerHTML = tdHTML();
  $('panel-bu').innerHTML = buHTML();
}
function inp(path, label, opt){
  opt = opt || {};
  var v = getPath(S, path), type = opt.text ? 'text' : 'number';
  return '<label class="fld' + (opt.cls ? ' ' + opt.cls : '') + '">' + label +
    '<input type="' + type + '"' + (opt.text ? '' : ' inputmode="decimal"') + ' data-f="' + path + '" value="' + esc(v == null ? '' : v) + '"' + (opt.ph ? ' placeholder="' + esc(opt.ph) + '"' : '') + (opt.max ? ' maxlength="' + opt.max + '"' : '') + '>' +
    (opt.eq ? '<span class="eq" data-eq="' + path + '" data-kind="' + opt.eq + '"></span>' : '') +
    (opt.hint ? '<small>' + opt.hint + '</small>' : '') + '</label>';
}
function defHTML(){
  var h = '<div class="card"><h3>先講清楚「市場」是什麼</h3><p class="small">TAM／SAM／SOM 三層的範圍要對同一個產品、同一群客戶、同一段期間（每年）。這一頁的文字會直接寫進計畫書段落。</p><div class="row">' +
    inp('meta.product', '產品或服務', {text:1, max:80, ph:'例：田間灌溉感測模組與雲端建議服務'}) +
    inp('meta.customer', '目標客戶', {text:1, max:120, ph:'例：種植蔬果的中小型農戶'}) +
    inp('meta.region', '市場範圍（地區）', {text:1, max:40, ph:'例：台灣、雙北、東南亞'}) +
    inp('meta.year', '撰寫年度（西元）', {hint:'三年 SOM 從下一年起算'}) + '</div></div>';
  h += '<div class="card"><h3>跟計畫書其他章節對得起來嗎（選填）</h3><div class="row">' +
    inp('meta.planRev', '財務規劃的第 3 年營收（元）', {eq:'money', hint:'填了會檢查營收預估有沒有超過 SOM'}) +
    inp('meta.capacity', '年產能／服務量上限（元）', {eq:'money', hint:'SOM 不應超過你做得出來的量'}) +
    inp('meta.ramp.0', '第 1 年達成 SOM 的 %', {hint:'第 3 年的 SOM 是目標'}) + inp('meta.ramp.1', '第 2 年達成 SOM 的 %') + inp('meta.ramp.2', '第 3 年達成 SOM 的 %') + '</div></div>';
  h += '<div class="card ex"><h3>不知道怎麼填？先看範例</h3><p class="small">三個範例的數字<b>全部虛構</b>，只示範填法；資料來源欄寫的是「範例虛構數字」。</p><div class="btns">' +
    D.EXAMPLES.map(function(e){ return '<button class="btn alt" data-ex="' + e.id + '">' + esc(e.name) + '</button>'; }).join('') +
    '<button class="btn alt" data-act="blank">🧹 清空重填</button></div></div>';
  return h;
}
var LVL = {tam:'TAM 層', sam:'SAM 層', som:'SOM 層'};
function tdHTML(){
  var h = '<div class="card"><h3>由上而下：從大數字一路切到你拿得到的</h3><p class="small">起點用公開的產業產值、市場報告或政府統計，再一步一步乘上比例。每一步標明屬於哪一層：TAM 層把「整個產業」切到「你這類產品」、SAM 層切掉服務不到的地區或通路、SOM 層是預估市占率。<b>計算時依 TAM→SAM→SOM 的層級順序套用。</b></p>' +
    '<div class="row">' + inp('td.baseName', '起點是什麼數字', {text:1, max:80, ph:'例：國內寵物食品年市場規模'}) + inp('td.base', '起點金額（元／年）', {eq:'money'}) +
    inp('td.baseSrc', '資料來源', {text:1, max:160, ph:'機關或報告名稱、表號', cls:'src'}) + inp('td.baseYear', '資料年份（西元）') + '</div></div>';
  h += '<div class="card"><h3>篩選步驟</h3><div class="steps">' + S.td.steps.map(function(s, i){
    var b = 'td.steps.' + i + '.';
    return '<div class="step lv-' + s.level + '"><div class="stephead"><select data-f="' + b + 'level" aria-label="層級">' + ['tam', 'sam', 'som'].map(function(l){ return '<option value="' + l + '"' + (s.level === l ? ' selected' : '') + '>' + LVL[l] + '</option>'; }).join('') + '</select>' +
      '<button class="x" data-del-step="' + i + '" aria-label="刪除這一步">✕</button></div><div class="row">' +
      inp(b + 'name', '篩選條件', {text:1, max:60, ph:'例：網路訂購通路占比'}) + inp(b + 'pct', '比例（%）') + inp(b + 'src', '依據', {text:1, max:160, ph:'來源，或「推估：理由」', cls:'src'}) +
      '</div><div class="stepout" data-step-out="' + i + '"></div></div>';
  }).join('') + '</div><div class="btns"><button class="btn alt" data-act="addStep"' + (S.td.steps.length >= 12 ? ' disabled' : '') + '>＋ 加一步</button></div></div>';
  h += '<div class="card"><h3>由上而下的結果</h3><div id="tdOut"></div></div>';
  return h;
}
function buHTML(){
  var h = '<div class="card"><h3>由下而上：客戶數 × 每年次數 × 單價</h3><p class="small">把客戶分成幾群，每群各自估。<b>TAM</b>＝全部客戶；<b>SAM</b>＝乘上你的通路、地區、規格實際服務得到的比例；<b>SOM</b>＝再乘第 3 年預計拿到的比例。審查委員通常比較相信這種算法，因為每個數字都可以查。</p></div>';
  h += S.bu.segs.map(function(s, i){
    var b = 'bu.segs.' + i + '.';
    return '<div class="card seg"><div class="stephead"><b class="segno">客群 ' + (i + 1) + '</b><button class="x" data-del-seg="' + i + '" aria-label="刪除這個客群">✕</button></div><div class="row">' +
      inp(b + 'name', '客群名稱', {text:1, max:60, ph:'例：中大型犬家庭'}) + inp(b + 'unit', '單位', {text:1, max:6, ph:'家／人／戶'}) +
      inp(b + 'count', '客戶數', {eq:'count'}) + inp(b + 'countSrc', '客戶數來源', {text:1, max:160, ph:'例：○○統計年報、商工登記', cls:'src'}) +
      inp(b + 'freq', '每年購買次數', {hint:'年費制填 1、每月訂閱填 12'}) + inp(b + 'price', '每次單價（元）', {eq:'money'}) +
      inp(b + 'priceSrc', '單價依據', {text:1, max:160, ph:'本計畫訂價、競品售價、訪談', cls:'src'}) +
      inp(b + 'reach', '可服務比例（%）→ SAM', {hint:'你的通路／地區／規格碰得到的比例'}) + inp(b + 'win', '第 3 年目標取得率（%）→ SOM', {hint:'占 SAM 客戶的比例'}) +
      '</div><div class="segout" data-seg-out="' + i + '"></div></div>';
  }).join('');
  h += '<div class="btns"><button class="btn alt" data-act="addSeg"' + (S.bu.segs.length >= 8 ? ' disabled' : '') + '>＋ 加一個客群</button></div>';
  h += '<div class="card"><h3>由下而上的結果</h3><div id="buOut"></div></div>';
  return h;
}

/* ---------- 計算結果（輸入時只更新這些，不重繪表單） ---------- */
var LIGHT = {ok:['🟢', '相近'], warn:['🟡', '有差距'], bad:['🔴', '差很多'], na:['⚪', '無法比較']};
function trio(o, unit){
  return '<div class="trio">' + D.LEVELS.map(function(lv){ return '<div class="t-' + lv + '"><span class="lv">' + D.LV_NAME[lv] + '</span><b class="num">' + D.money(o[lv]) + '</b>' + (unit && unit[lv] ? '<small>' + unit[lv] + '</small>' : '') + '</div>'; }).join('') + '</div>';
}
function refresh(){
  var r = D.calc(S);
  V.r = r;
  // 頂部總覽
  var usedName = {td:'由上而下', bu:'由下而上', avg:'兩種平均'}[r.used];
  var bads = r.checks.filter(function(c){ return c.lv === 'bad'; }).length, warns = r.checks.filter(function(c){ return c.lv === 'warn'; }).length;
  $('sum').innerHTML = r.any ? '<div class="sum-rings">' + ringSVG(r.pick, 92, 'sum') + '</div>' + trio(r.pick) +
    '<div class="sum-side"><span class="score s' + (r.score >= 80 ? 'ok' : r.score >= 60 ? 'warn' : 'bad') + '"><b class="num">' + r.score + '</b><small>健檢分</small></span><small>採用 ' + usedName + '<br>🔴 ' + bads + '・🟡 ' + warns + '</small></div>'
    : '<p class="empty">還沒有數字。先到「① 市場定義」選一個範例看看，或直接到 ② ③ 填你的資料。</p>';
  // 等號提示
  document.querySelectorAll('[data-eq]').forEach(function(el){
    var v = Number(getPath(S, el.dataset.eq));
    el.textContent = getPath(S, el.dataset.eq) === '' || !isFinite(v) || !v ? '' : '＝ ' + (el.dataset.kind === 'money' ? D.money(v) : D.count(v));
  });
  // 由上而下逐步
  r.td.trail.forEach(function(t){ var el = document.querySelector('[data-step-out="' + t.i + '"]'); if(el) el.innerHTML = r.td.on ? '× ' + D.pct(t.pct) + ' → <b class="num">' + D.money(t.value) + '</b>' : ''; });
  var to = $('tdOut');
  if(to) to.innerHTML = r.td.on ? trio(r.td) + '<ol class="trail"><li>起點 ' + esc(S.td.baseName || '市場規模') + ' <b class="num">' + D.money(r.td.base) + '</b></li>' +
    r.td.trail.map(function(t){ return '<li class="lv-' + t.level + '">' + LVL[t.level] + '・' + esc(t.name || '（未命名）') + ' × ' + D.pct(t.pct) + ' → <b class="num">' + D.money(t.value) + '</b></li>'; }).join('') + '</ol>'
    : '<p class="empty">填入起點金額就會開始算。</p>';
  // 由下而上逐群
  r.bu.rows.forEach(function(row, i){ var el = document.querySelector('[data-seg-out="' + i + '"]'); if(el) el.innerHTML = row.tam > 0 ? '每位客戶每年 <b class="num">' + D.money(row.perCust) + '</b>・TAM <b class="num">' + D.money(row.tam) + '</b>・SAM <b class="num">' + D.money(row.sam) + '</b>（' + D.count(row.cSam, row.unit) + '）・SOM <b class="num">' + D.money(row.som) + '</b>（' + D.count(row.cSom, row.unit) + '）' : '<span class="small">填入客戶數與單價就會算。</span>'; });
  var bo = $('buOut');
  if(bo) bo.innerHTML = r.bu.on ? trio(r.bu, {tam:D.count(r.bu.cTam, r.bu.unit || '個客戶'), sam:D.count(r.bu.cSam, r.bu.unit || '個客戶'), som:D.count(r.bu.cSom, r.bu.unit || '個客戶')}) : '<p class="empty">至少填一個客群的客戶數與單價。</p>';
  $('panel-check').innerHTML = checkHTML(r);
  $('panel-out').innerHTML = outHTML(r);
}

// 同心圓：面積與金額成比例（SOM 太小時最小半徑 5）
function ringSVG(o, size, id){
  var R = size / 2 - 3, tam = o.tam;
  if(!(tam > 0)) return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + R + '" class="rg-empty"/></svg>';
  function rad(v){ return Math.max(5, R * Math.sqrt(Math.max(0, v) / tam)); }
  var rs = rad(o.sam), rm = Math.min(rad(o.som), rs), cx = size / 2, cy = size / 2;
  // 內圈貼著右下內切
  var sx = cx + (R - rs) * .7071, sy = cy + (R - rs) * .7071, mx = sx + (rs - rm) * .7071, my = sy + (rs - rm) * .7071;
  return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="TAM ' + D.money(o.tam) + '、SAM ' + D.money(o.sam) + '、SOM ' + D.money(o.som) + '">' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" class="rg-tam"/><circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="' + rs.toFixed(1) + '" class="rg-sam"/><circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="' + rm.toFixed(1) + '" class="rg-som"/></svg>';
}
function checkHTML(r){
  if(!r.any) return '<div class="card"><p class="empty">還沒有數字可以核對。</p></div>';
  var both = r.td.on && r.bu.on;
  var h = '<div class="card"><h3>兩種算法並排</h3><div class="pair">' +
    '<figure><figcaption>由上而下</figcaption>' + ringSVG(r.td, 170) + (r.td.on ? trio(r.td) : '<p class="empty">未填</p>') + '</figure>' +
    '<figure><figcaption>由下而上</figcaption>' + ringSVG(r.bu, 170) + (r.bu.on ? trio(r.bu) : '<p class="empty">未填</p>') + '</figure></div>';
  if(both){
    h += '<table class="cmp"><thead><tr><th>層級</th><th>由上而下</th><th>由下而上</th><th>相差</th><th>燈號</th></tr></thead><tbody>' + D.LEVELS.map(function(lv){
      var c = r.cmp[lv], mx = Math.max(r.td[lv], r.bu[lv]);
      return '<tr><th>' + D.LV_NAME[lv] + '<small>' + D.LV_ZH[lv] + '</small></th>' +
        '<td><span class="bar-h td" style="width:' + (r.td[lv] / mx * 100).toFixed(1) + '%"></span><b class="num">' + D.money(r.td[lv]) + '</b></td>' +
        '<td><span class="bar-h bu" style="width:' + (r.bu[lv] / mx * 100).toFixed(1) + '%"></span><b class="num">' + D.money(r.bu[lv]) + '</b></td>' +
        '<td class="num">' + c.ratio.toFixed(2) + ' 倍</td><td>' + LIGHT[c.light][0] + ' ' + LIGHT[c.light][1] + '</td></tr>';
    }).join('') + '</tbody></table><p class="small">燈號門檻：相差 ≤ ' + D.CMP.ok + ' 倍綠燈、≤ ' + D.CMP.warn + ' 倍黃燈、超過紅燈（本工具自訂的經驗法則，不是官方規定）。相差很大時，最常見的原因是兩邊的範圍定義不同（例如一邊含批發、一邊只有零售），或單位不一致（每月 vs 每年）。</p>';
  }
  h += '</div><div class="card noprint-btn"><h3>計畫書要採用哪一個</h3><div class="seg-pick" role="radiogroup">' +
    [['bu', '由下而上', '假設可逐項查證，委員較常接受'], ['td', '由上而下', '以公開產業統計為基礎'], ['avg', '兩種平均', '兩邊都有依據時折衷']].map(function(o){
      return '<button role="radio" aria-checked="' + (S.meta.pick === o[0]) + '" data-pick="' + o[0] + '"' + (o[0] === 'avg' && !both ? ' disabled' : '') + '><b>' + o[1] + '</b><small>' + o[2] + '</small></button>';
    }).join('') + '</div>' + (r.used !== S.meta.pick ? '<p class="small">你選的算法還沒填，暫時改用另一種。</p>' : '') + '</div>';
  h += '<div class="card"><h3>三年可取得市場（SOM）爬坡</h3><table class="ramp"><thead><tr><th>年度</th><th>達成 SOM</th><th>金額</th><th>客戶數</th></tr></thead><tbody>' +
    r.years.map(function(y){ return '<tr><td class="num">' + y.year + '</td><td class="num">' + D.pct(y.pct) + '</td><td class="num">' + D.money(y.value) + '</td><td class="num">' + (isFinite(y.cust) ? D.count(y.cust, r.bu.unit) : '—') + '</td></tr>'; }).join('') +
    '</tbody></table><p class="small">第 3 年 SOM 占 SAM <b>' + D.pct(r.somShare) + '</b>、SAM 占 TAM <b>' + D.pct(r.samShare) + '</b>。比例在「① 市場定義」調整。</p></div>';
  h += '<div class="card"><h3>計畫書健檢 <span class="small">（' + r.score + ' 分＝100 − 紅燈×15 − 黃燈×5）</span></h3><ul class="checks">' +
    r.checks.map(function(c){ return '<li class="ck-' + c.lv + '">' + {ok:'🟢', warn:'🟡', bad:'🔴'}[c.lv] + ' ' + esc(c.msg) + (c.where !== 'check' ? ' <button class="look" data-tab="' + c.where + '">看這裡</button>' : '') + '</li>'; }).join('') +
    '</ul><p class="small">門檻（SOM 占 SAM 超過 ' + D.RULE.somShareWarn + '% 黃燈、' + D.RULE.somShareBad + '% 紅燈；資料超過 ' + D.RULE.dataAgeWarn + ' 年…）都是本工具自訂的經驗法則，各計畫審查重點不同，請依實際情況判斷。</p></div>';
  return h;
}
function block(id, title, target, text){
  return '<div class="card out-block"><div class="ob-head"><div><h3>' + title + '</h3><small>' + target + '</small></div><button class="btn alt" data-copy="' + id + '">📋 複製</button></div><div class="ob-text" id="ob-' + id + '">' + esc(text).replace(/\n/g, '<br>') + '</div></div>';
}
var OUT = {};
function outHTML(r){
  if(!r.any) return '<div class="card"><p class="empty">先在 ② 或 ③ 填數字，這裡會自動寫好段落。</p></div>';
  var t = D.texts(r);
  OUT = {demand:t.demand, method:t.method, cross:t.cross, ramp:t.ramp, conclusion:t.conclusion, table:t.table, plan:D.planMarkdown(r)};
  var h = '<div class="card"><p class="small">段落裡的 <b>【待補資料來源】</b> 表示你還沒填來源，送件前一定要補上。SBIR 計畫書產生器的「市場規模評估」與「產業分析結論」欄位可以直接貼上；營運計畫書可以下載整段 Markdown 或 Word。</p>' +
    '<div class="btns"><button class="btn" data-act="dlDoc">⬇ 下載 Word（.doc）</button><button class="btn alt" data-act="dlMd">⬇ 下載 Markdown</button><button class="btn alt" data-copy="plan">📋 複製營運計畫書全文</button><button class="btn alt" data-act="print">🖨 列印／存 PDF</button></div></div>';
  h += block('demand', 'SBIR・服務需求端市場規模', '貼到 SBIR 計畫書產生器「市場規模評估 → 服務需求端市場規模」', t.demand + (t.cross ? '\n' + t.cross : ''));
  h += block('method', '估算方法與假設', '貼在市場規模段落之後，或營運計畫書「市場分析」', t.method);
  h += block('ramp', '三年市場取得目標', '可接在「營運分析與財務規劃」的銷售預估前面', t.ramp);
  h += block('conclusion', 'SBIR・產業分析結論（市場面一句話）', '貼到「產業分析結論」再接上你的缺口與趨勢論述', t.conclusion);
  h += '<div class="card out-block"><div class="ob-head"><div><h3>市場規模表</h3><small>Markdown 表格，貼到支援表格的編輯器</small></div><button class="btn alt" data-copy="table">📋 複製</button></div>' + tableHTML(r) + '</div>';
  h += '<div class="card"><h3>資料來源清單</h3>' + (t.sources.length ? '<ol class="srcs">' + t.sources.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '<p class="empty">還沒有填任何來源。</p>') + '</div>';
  h += '<div class="card noprint"><h3>🤖 AI 幫忙</h3><p class="small">AI 只改寫文字、列出委員可能的提問，<b>數字一律以本工具算的為準</b>。AI 回覆裡若出現上面沒有的數字，會標出來提醒你查證。沒有金鑰也可以複製提示詞，貼到任何 AI。</p>' +
    '<div class="btns"><button class="btn" data-ai="polish">✨ 潤飾成計畫書口吻</button><button class="btn alt" data-ai-copy="polish">📋 複製提示詞</button><button class="btn" data-ai="ask">❓ 委員可能會問什麼</button><button class="btn alt" data-ai-copy="ask">📋 複製提示詞</button></div><div id="aiOut" class="ai-out"></div></div>';
  return h;
}
function tableHTML(r){
  var both = r.td.on && r.bu.on;
  return '<table class="cmp mini"><thead><tr><th>層級</th><th>定義</th><th>採用值</th>' + (both ? '<th>由上而下</th><th>由下而上</th><th>相差</th>' : '') + '</tr></thead><tbody>' + D.LEVELS.map(function(lv){
    return '<tr><th>' + D.LV_NAME[lv] + '</th><td>' + D.LV_ZH[lv] + '</td><td class="num"><b>' + D.money(r.pick[lv]) + '</b></td>' + (both ? '<td class="num">' + D.money(r.td[lv]) + '</td><td class="num">' + D.money(r.bu[lv]) + '</td><td class="num">' + r.cmp[lv].ratio.toFixed(2) + ' 倍</td>' : '') + '</tr>';
  }).join('') + '</tbody></table>';
}
// AI 提示詞：只放規則算好的事實，要求 AI 不要改數字
function aiPrompt(kind){
  var r = D.calc(S), f = D.facts(r);
  var rule = '規則：不可以更改、四捨五入或新增任何數字、統計、資料來源、年份；原文標【待補…】的地方保留原樣；不要模仿任何真實人物的口吻。';
  if(kind === 'ask') return '你是熟悉台灣政府研發補助（例如 SBIR）與創業計畫書審查的委員。下面是一份計畫書的市場規模估算。請用繁體中文（台灣用語）列出 6 個審查委員最可能追問的問題，每題附一句「建議怎麼準備答案」。只能根據下面的內容提問，不要自己補數字。\n' + rule + '\n\n' + f;
  return '請把下面的市場規模估算改寫成正式、精簡的計畫書段落（繁體中文、台灣用語，約 250～350 字，分 2～3 段）。\n' + rule + '\n\n' + f;
}
function copyText(text, msg){
  function fb(){ var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); toast(msg); }catch(e){ toast('複製失敗，請手動選取'); } ta.remove(); }
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(msg); }, fb); else fb();
}
function runAI(kind){
  var out = $('aiOut');
  if(!window.TOOL_AI || !TOOL_AI.ready()){ out.textContent = '還沒有設定 AI 金鑰：到 ⚙ 常用設定 →「🤖 AI 設定」填入，或按「📋 複製提示詞」貼到任何 AI。'; return; }
  out.textContent = 'AI 思考中…';
  var f = D.facts(D.calc(S));
  TOOL_AI.callLLM(aiPrompt(kind), null, false, function(m){ out.textContent = m; }).then(function(t){
    var unk = D.unknownNumbers(t, f);
    out.innerHTML = esc(t).replace(/\n/g, '<br>') + (unk.length ? '<p class="ai-flag">⚠ AI 回覆裡有這些數字不在本工具的估算中，請查證或刪除：' + unk.map(esc).join('、') + '</p>' : '') + '<p class="small">以上由 AI 產生，請自行確認內容正確再使用。</p>';
  }, function(e){ out.textContent = '❌ ' + e.message; });
}
function aboutHTML(){
  return '<div class="card"><h3>TAM／SAM／SOM 是什麼</h3><ul class="defs">' +
    '<li><b class="t-tam">TAM</b> 整體市場：所有可能需要這類產品的客戶，每年總共花多少錢。</li>' +
    '<li><b class="t-sam">SAM</b> 可服務市場：扣掉你的地區、通路、規格碰不到的部分，剩下你「服務得到」的。</li>' +
    '<li><b class="t-som">SOM</b> 可取得市場：考慮競爭和自己的資源，幾年內（本工具用第 3 年）實際拿得到的。</li></ul></div>' +
    '<div class="card"><h3>為什麼要用兩種算法</h3><p><b>由上而下</b>從產業產值往下切，快但容易「切一刀 1%」就了事；<b>由下而上</b>從客戶數與單價往上加，每個數字都要有根據。兩種結果差不多，代表假設站得住；差很多，就是在提醒你某個假設要再查。</p>' +
    '<p class="small">燈號與健檢的門檻是本工具自訂的經驗法則，不代表任何補助計畫的審查標準。範例數字全部虛構。詳細步驟請看 <a href="manual.html">📖 操作手冊</a>。</p></div>';
}

/* ---------- 彈窗、警語、設定 ---------- */
function openModal(h){ $('modalBox').innerHTML = h; $('modal').classList.add('show'); $('modalBox').scrollTop = 0; var f = $('modalBox').querySelector('button,a,input'); if(f) f.focus(); }
function closeModal(){ $('modal').classList.remove('show'); }
var toastT;
function toast(m){ var o = document.querySelector('.toast'); if(o) o.remove(); var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function(){ t.remove(); }, 3000); }
// 使用警語：頁面上看得到（warn-line、頁尾、⚙），首次造訪自動跳出一次
var WARN_HTML = '<h2>⚠ 使用警語</h2><ul>' +
  '<li>本工具的估算結果取決於你輸入的數字與假設，僅供撰寫計畫書參考；市場數據請註明實際資料來源與查詢日期，送件前自行查證。</li>' +
  '<li>資料只存在這台裝置的瀏覽器，不會上傳；換裝置前請先在 ⚙ 下載備份檔。</li>' +
  '<li>交叉核對燈號與計畫書健檢的門檻（相差倍數、SOM 占 SAM 比例、資料年份等）是本工具自訂的經驗法則，不是 SBIR 或任何補助計畫的審查標準，也不保證通過審查。</li>' +
  '<li>三個範例的數字全部虛構，只示範填法，不可當成真實市場數據引用。</li>' +
  '<li>選用的 AI 功能只改寫文字；AI 可能出錯或編造數字，使用前請逐句核對。AI 產生的內容請自行確認權利後再使用。</li>' +
  '<li>本工具為非官方工具，與經濟部或任何補助計畫主辦單位無隸屬或合作關係。</li></ul>';
function showWarn(){ openModal(WARN_HTML + '<div class="vstack"><button class="btn" data-act="close">我知道了</button></div>'); }
function sec(id, title, val, body){ return '<details class="set-sec" data-sec="' + id + '"><summary><span class="sst">' + title + '</span><span class="ssv">' + esc(val) + '</span></summary><div class="set-body">' + body + '</div></details>'; }
function openSettings(){
  var xl = lsGet('fsize') === 'xl';
  openModal('<div class="bar"><h2 style="flex:1 1 0">⚙ 常用設定</h2><button class="ibtn" data-act="foldall">全部展開／收合</button></div>' +
    sec('data', '資料', '只存在這台裝置', '<p class="small">換電腦或手機前先下載備份檔，再到新裝置還原。</p><div class="vstack"><button class="btn" data-act="backup">下載備份檔</button><button class="btn alt" data-act="restore">從備份檔還原</button><button class="btn red" data-act="wipe">清除全部資料</button></div><input type="file" id="restoreFile" accept=".json,application/json" hidden>') +
    sec('ai', '🤖 AI 設定', window.TOOL_AI ? TOOL_AI.status() : '', window.TOOL_AI ? TOOL_AI.settingsHTML() : '') +
    sec('view', '顯示', xl ? '大字' : '標準字', '<div class="vstack"><button class="btn' + (xl ? ' alt' : '') + '" data-fontsize="m">標準字</button><button class="btn' + (xl ? '' : ' alt') + '" data-fontsize="xl">大字</button></div>') +
    sec('about', '關於本工具', '', '<p>👤 創作者 Mark Tsai（蔡豐全）<br><a href="manual.html#creator">創作者資料與聯絡方式</a></p><div class="vstack"><a class="btn alt" href="manual.html">📖 操作手冊</a><button class="btn alt" data-act="warn">⚠ 使用警語</button>' +
      (standalone ? '' : '<button class="btn alt" data-act="install">📲 加入主畫面</button>') + '</div><p class="small" style="margin-top:.5rem">訪客數 <img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle"></p>') +
    '<div class="vstack"><button class="btn" data-act="close">關閉</button></div>');
  var open = lsJson('fold', []);
  document.querySelectorAll('.set-sec').forEach(function(d){ d.open = open.indexOf(d.dataset.sec) >= 0; d.addEventListener('toggle', saveFold); });
  $('restoreFile').addEventListener('change', restoreFile);
  if(window.TOOL_AI) TOOL_AI.bind(function(){ openSettings(); var d = document.querySelector('.set-sec[data-sec="ai"]'); if(d) d.open = true; });
}
function saveFold(){ var o = []; document.querySelectorAll('.set-sec').forEach(function(d){ if(d.open) o.push(d.dataset.sec); }); lsSet('fold', JSON.stringify(o)); }
function applyView(){ document.documentElement.dataset.fsize = lsGet('fsize') === 'xl' ? 'xl' : 'm'; }

/* ---------- 檔案 ---------- */
function download(name, text, type){ var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function restoreFile(ev){
  var f = ev.target.files[0]; if(!f) return;
  var rd = new FileReader();
  rd.onload = function(){
    try{ var j = JSON.parse(rd.result); if(j.app !== 'market-size-estimator' || !j.state || !j.state.meta) throw 0; S = D.normalize(j.state); save(); closeModal(); render(); toast('已還原備份'); }
    catch(e){ toast('這不是市場規模估算的備份檔'); }
  };
  rd.readAsText(f);
}

// 只處理本工具產生的 Markdown：## ###、- 清單、| 表格、段落
function mdToHtml(md){
  var out = [], lines = md.split(/\n/), i = 0;
  while(i < lines.length){
    var l = lines[i];
    if(/^### /.test(l)){ out.push('<h3>' + esc(l.slice(4)) + '</h3>'); i++; }
    else if(/^## /.test(l)){ out.push('<h2>' + esc(l.slice(3)) + '</h2>'); i++; }
    else if(/^\|/.test(l)){ var rows = []; while(i < lines.length && /^\|/.test(lines[i])){ if(!/^\|-/.test(lines[i])) rows.push(lines[i].split('|').slice(1, -1).map(function(c){ return c.trim(); })); i++; } out.push('<table>' + rows.map(function(r, k){ var tg = k ? 'td' : 'th'; return '<tr>' + r.map(function(c){ return '<' + tg + '>' + esc(c) + '</' + tg + '>'; }).join('') + '</tr>'; }).join('') + '</table>'); }
    else if(/^(- |・)/.test(l)){ var it = []; while(i < lines.length && /^(- |・)/.test(lines[i])){ it.push('<li>' + esc(lines[i].replace(/^(- |・)/, '')) + '</li>'); i++; } out.push('<ul>' + it.join('') + '</ul>'); }
    else if(l.trim()){ out.push('<p>' + esc(l) + '</p>'); i++; }
    else i++;
  }
  return out.join(String.fromCharCode(10));
}

/* ---------- 事件 ---------- */
var ACT = {
  settings:openSettings, close:closeModal, warn:showWarn, print:function(){ window.print(); },
  foldall:function(){ var d = document.querySelectorAll('.set-sec'), any = Array.prototype.some.call(d, function(x){ return !x.open; }); d.forEach(function(x){ x.open = any; }); saveFold(); },
  blank:function(){ openModal('<h2>清空重填？</h2><p>目前填的內容會清掉（可以先到 ⚙ 下載備份）。</p><div class="vstack"><button class="btn red" data-act="blankYes">清空</button><button class="btn alt" data-act="close">取消</button></div>'); },
  blankYes:function(){ S = defaults(); save(); closeModal(); renderForms(); refresh(); toast('已清空'); },
  addStep:function(){ S.td.steps.push({name:'', pct:'', level:'sam', src:''}); save(); $('panel-td').innerHTML = tdHTML(); refresh(); var q = document.querySelectorAll('#panel-td .step input'); if(q.length) q[q.length - 3].focus(); },
  addSeg:function(){ S.bu.segs.push({name:'', unit:(S.bu.segs[0] || {}).unit || '家', count:'', countSrc:'', freq:1, price:'', priceSrc:'', reach:'', win:''}); save(); $('panel-bu').innerHTML = buHTML(); refresh(); var q = document.querySelectorAll('#panel-bu .seg'); q[q.length - 1].querySelector('input').focus(); },
  dlMd:function(){ download('市場規模估算-' + (S.meta.product || '未命名').slice(0, 20) + '.md', OUT.plan || '', 'text/markdown;charset=utf-8'); },
  dlDoc:function(){
    var body = mdToHtml(OUT.plan || '');
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>市場分析</title><style>body{font-family:"標楷體","Microsoft JhengHei";font-size:12pt;line-height:1.6}h2{font-size:16pt}h3{font-size:13pt}table{border-collapse:collapse}td,th{border:1px solid #444;padding:4px 8px}</style></head><body>' + body + '</body></html>';
    download('市場規模估算-' + (S.meta.product || '未命名').slice(0, 20) + '.doc', '﻿' + html, 'application/msword');
  },
  backup:function(){ download('市場規模估算備份-' + today() + '.json', JSON.stringify({app:'market-size-estimator', v:1, saved:new Date().toISOString(), state:S}, null, 1), 'application/json'); },
  restore:function(){ $('restoreFile').click(); },
  wipe:function(){ openModal('<h2>清除全部資料？</h2><p>這台裝置上的資料都會刪掉，無法復原。建議先下載備份檔。</p><div class="vstack"><button class="btn red" data-act="wipeYes">確定清除</button><button class="btn alt" data-act="close">取消</button></div>'); },
  wipeYes:function(){ lsDel('state'); S = defaults(); closeModal(); render(); toast('已清除'); },
  install:function(){
    var m = ios ? '請按 Safari 下方的「分享」圖示，選「加入主畫面」。' : '請按瀏覽器網址列右側的安裝圖示，或右上角選單的「安裝應用程式／加到主畫面」。';
    if(window._dp){ window._dp.prompt(); window._dp.userChoice.then(function(){ window._dp = null; }); }
    else openModal('<h2>📲 加入主畫面</h2><p>' + m + '</p><div class="vstack"><button class="btn" data-act="close">知道了</button></div>');
  }
};
document.addEventListener('click', function(ev){
  var el = ev.target.closest('[data-act],[data-tab],[data-fontsize],[data-ex],[data-del-step],[data-del-seg],[data-pick],[data-copy],[data-ai],[data-ai-copy]');
  if(!el){ if(ev.target.id === 'modal') closeModal(); return; }
  var ds = el.dataset;
  if(ds.act){ if(el.tagName === 'A') ev.preventDefault(); if(ACT[ds.act]) ACT[ds.act](); return; }
  if(ds.ex){ var e = D.EXAMPLES.filter(function(x){ return x.id === ds.ex; })[0]; S = clone(e.state); S.meta.year = new Date().getFullYear(); S = D.normalize(S); save(); renderForms(); refresh(); toast('已載入範例（數字全部虛構）'); return; }
  if(ds.delStep){ S.td.steps.splice(+ds.delStep, 1); save(); $('panel-td').innerHTML = tdHTML(); refresh(); return; }
  if(ds.delSeg){ S.bu.segs.splice(+ds.delSeg, 1); save(); $('panel-bu').innerHTML = buHTML(); refresh(); return; }
  if(ds.pick){ S.meta.pick = ds.pick; save(); refresh(); return; }
  if(ds.copy){ copyText(OUT[ds.copy] || '', '已複製，可以貼到計畫書'); return; }
  if(ds.ai){ runAI(ds.ai); return; }
  if(ds.aiCopy){ copyText(aiPrompt(ds.aiCopy), '已複製提示詞，可以貼到任何 AI'); return; }
  if(ds.tab){ if(el.classList.contains('look')) window.scrollTo(0, 0); V.tab = ds.tab; lsSet('tab', V.tab); document.querySelectorAll('.tabs button').forEach(function(b){ b.setAttribute('aria-selected', b.dataset.tab === V.tab); }); document.querySelectorAll('.panel').forEach(function(s){ s.hidden = s.dataset.p !== V.tab; }); return; }
  if(ds.fontsize){ lsSet('fsize', ds.fontsize); applyView(); openSettings(); return; }
});
document.addEventListener('input', function(ev){
  var t = ev.target, ds = t.dataset;
  if(ds.f){ setPath(S, ds.f, t.type === 'number' ? (t.value === '' ? '' : Number(t.value)) : t.value); save();
    if(t.tagName === 'SELECT'){ $('panel-td').innerHTML = tdHTML(); }
    refresh(); }
});
// 離開欄位時把空白或超出範圍的數字整理回合法值（只有真的被修正才動，避免吃掉使用者的下一次點擊）
document.addEventListener('change', function(ev){
  var t = ev.target;
  if(t.dataset.f && t.type === 'number' && t.value !== ''){ var k = t.dataset.f, n = getPath(D.normalize(S), k); if(n !== undefined && getPath(S, k) !== n){ setPath(S, k, n); t.value = n; save(); refresh(); } }
});
document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && $('modal').classList.contains('show')) closeModal(); });

/* ---------- 跑馬燈（工作區共用公告，不可關） ---------- */
function initMarquee(){
  var URL_ = "https://script.google.com/macros/s/AKfycbwKX0DNNbY8y4nf90BFTHtxgfqJcHHcZasRrgycl4QAe52_hkjMWSkYk4xOsqU-JPCROw/exec";
  var REFRESH = 20 * 60 * 1000, bar = $('marqueeBar'), track = $('marqueeTrack'), lastKey = null;
  function appendText(c, text){ var re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, li = 0, m; while((m = re.exec(text))){ if(m.index > li) c.appendChild(document.createTextNode(text.slice(li, m.index))); var a = document.createElement('a'); a.href = m[2]; a.textContent = m[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.color = 'inherit'; a.style.textDecoration = 'underline'; c.appendChild(a); li = re.lastIndex; } if(li < text.length) c.appendChild(document.createTextNode(text.slice(li))); }
  function renderM(items){
    if(!items || !items.length) return;
    var k = JSON.stringify(items); if(k === lastKey) return; lastKey = k; track.innerHTML = '';
    var fr = document.createDocumentFragment();
    function pass(){ items.forEach(function(it, i){ if(i > 0) fr.appendChild(document.createTextNode('　★　')); appendText(fr, String(it)); }); }
    pass(); fr.appendChild(document.createTextNode('　★　')); pass(); track.appendChild(fr);
    bar.classList.add('show'); document.body.classList.add('has-marquee');
    track.style.animationDuration = Math.max(track.scrollWidth / 2 / 60, 12) + 's';
  }
  function fetchM(){ fetch(URL_, {method:'POST', body:JSON.stringify({serial:''})}).then(function(r){ return r.json(); }).then(function(d){ if(d && Array.isArray(d.marquee) && d.marquee.length){ lsSet('marquee', JSON.stringify(d.marquee)); renderM(d.marquee); } }).catch(function(){}); }
  renderM(lsJson('marquee', [])); fetchM(); setInterval(fetchM, REFRESH);
}

/* ---------- 啟動 ---------- */
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window._dp = e; });
if('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('service-worker.js').catch(function(){});
(function(){ if(!window.TOOL_WATERMARK) return; var w = document.createElement('div'); w.id = 'pdfWatermark'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = '<img alt="" src="' + window.TOOL_WATERMARK + '">'; document.body.appendChild(w); })();
applyView(); render(); initMarquee();
if(!lsGet('warnSeen')){ lsSet('warnSeen', '1'); showWarn(); }
// 測試掛鉤
window._tool = {render:render, mdToHtml:mdToHtml, get S(){ return S; }, get V(){ return V; }, get OUT(){ return OUT; }};
})();
