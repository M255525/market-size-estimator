// node tools/test_engine.mjs
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../data.js');
let n = 0, bad = 0;
const near = (a, b, e = 1e-9) => a === b || Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
function eq(name, got, want){ n++; const ok = typeof want === 'number' ? near(got, want) : JSON.stringify(got) === JSON.stringify(want); if(!ok){ bad++; console.log('✗', name, '\n  得到', got, '\n  應為', want); } }
function ok(name, cond, extra){ n++; if(!cond){ bad++; console.log('✗', name, extra === undefined ? '' : extra); } }
const ex = id => JSON.parse(JSON.stringify(M.EXAMPLES.find(e => e.id === id).state));

// ── 手算：小農灌溉感測器範例 ──
let s = ex('farm'), r = M.calc(s);
// 由下而上：蔬菜 60000×1×8400=5.04億，×35%=1.764億，×5%=882萬；果樹 40000×9600=3.84億，×30%=1.152億，×4%=460.8萬
eq('BU TAM', r.bu.tam, 504000000 + 384000000);
eq('BU SAM', r.bu.sam, 176400000 + 115200000);
eq('BU SOM', r.bu.som, 8820000 + 4608000);
eq('BU SOM 客戶數', r.bu.cSom, 60000 * .35 * .05 + 40000 * .30 * .04);
eq('BU 單位一致時沿用', r.bu.unit, '戶');
// 由上而下：300億×8%=24億；×45%×35%=3.78億；×6%=2268萬
eq('TD TAM', r.td.tam, 2400000000);
eq('TD SAM', r.td.sam, 378000000);
eq('TD SOM', r.td.som, 22680000);
eq('採用由下而上', r.used, 'bu');
eq('採用值 SOM', r.pick.som, 13428000);
eq('TAM 相差倍數', r.cmp.tam.ratio, 2400000000 / 888000000);
eq('TAM 紅燈（>2 倍）', r.cmp.tam.light, 'bad');
eq('SAM 綠燈（≤1.3 倍）', r.cmp.sam.light, 'ok');
eq('SOM 黃燈', r.cmp.som.light, 'warn');
eq('SOM 占 SAM', r.somShare, 13428000 / 291600000 * 100);
eq('第 1 年 SOM（25%）', r.years[0].value, 13428000 * .25);
eq('第 3 年年份', r.years[2].year, s.meta.year ? s.meta.year + 3 : new Date().getFullYear() + 3);
ok('營收預估低於 SOM 不是紅燈', !r.checks.some(c => c.lv === 'bad' && /財務規劃/.test(c.msg)));
ok('有 TAM 相差紅燈', r.checks.some(c => c.lv === 'bad' && /TAM 兩種算法相差 2\.7 倍/.test(c.msg)), r.checks);

// 平均
s.meta.pick = 'avg'; r = M.calc(s);
eq('平均 SAM', r.pick.sam, (378000000 + 291600000) / 2);

// 步驟順序不影響：SOM 層寫在最前面也最後套用
s = ex('farm'); s.td.steps.unshift(s.td.steps.pop()); r = M.calc(s);
eq('層級順序與清單順序無關', r.td.som, 22680000);
eq('TD SAM 不受 SOM 步驟影響', r.td.sam, 378000000);

// 選的算法沒填 → 退回另一個
s = ex('farm'); s.bu.segs = []; r = M.calc(s);
eq('沒有由下而上就用由上而下', r.used, 'td');
eq('交叉核對不適用', r.cmp.sam.light, 'na');
ok('提醒只用一種算法', r.checks.some(c => /只用了由上而下/.test(c.msg)));
s = ex('farm'); s.td.base = ''; s.meta.pick = 'td'; r = M.calc(s);
eq('沒有由上而下就用由下而上', r.used, 'bu');

// 健檢
s = ex('farm'); s.meta.planRev = 20000000; r = M.calc(s);
ok('營收預估超過 SOM 紅燈', r.checks.some(c => c.lv === 'bad' && /財務規劃/.test(c.msg)));
s = ex('farm'); s.meta.capacity = 1000000; r = M.calc(s);
ok('SOM 超過產能紅燈', r.checks.some(c => c.lv === 'bad' && /產能/.test(c.msg)));
s = ex('farm'); s.td.baseSrc = ''; r = M.calc(s);
ok('起點沒來源紅燈', r.checks.some(c => c.lv === 'bad' && /沒有資料來源/.test(c.msg)));
s = ex('farm'); s.bu.segs[0].win = 50; r = M.calc(s);
ok('SOM 占 SAM 過高紅燈', r.checks.some(c => c.lv === 'bad' && /SOM 占 SAM/.test(c.msg)));
s = ex('farm'); s.meta.ramp = [80, 50, 100]; r = M.calc(s);
ok('爬坡沒逐年增加', r.checks.some(c => /爬坡/.test(c.msg)));
s = ex('farm'); s.td.baseYear = s.meta.year - 6; r = M.calc(s);
ok('資料太舊', r.checks.some(c => /距今超過/.test(c.msg)));
r = M.calc(M.BLANK);
ok('空白狀態不報錯且提示', !r.any && r.checks[0].lv === 'bad');
eq('空白狀態分數', r.score, 85);

// 格式
eq('億元', M.money(2400000000), '24 億元');
eq('億元兩位小數', M.money(888000000), '8.88 億元');
eq('萬元', M.money(13428000), '1,343 萬元');
eq('小額萬元一位小數', M.money(46080), '4.6 萬元');
eq('元', M.money(8400), '8,400 元');
eq('NaN', M.money(NaN), '—');
eq('客戶數', M.count(21000, '戶'), '2.1 萬 戶');

// 正規化
let p = M.normalize({meta:{pick:'xx', ramp:['', -5, 300]}, td:{base:-10, steps:[{pct:150, level:'zz'}]}, bu:{segs:[{count:'', price:-1, reach:120}]}});
eq('pick 非法用 bu', p.meta.pick, 'bu');
eq('ramp 空白用預設', p.meta.ramp, [30, 0, 100]);
eq('負起點變 0', p.td.base, 0);
eq('比例上限 100', p.td.steps[0].pct, 100);
eq('層級非法用 sam', p.td.steps[0].level, 'sam');
eq('可服務比例上限', p.bu.segs[0].reach, 100);
eq('單位預設', p.bu.segs[0].unit, '家');

// 段落
s = ex('farm'); r = M.calc(s); let t = M.texts(r);
ok('需求端段落含三個數字', t.demand.includes('8.88 億元') && t.demand.includes('2.92 億元') && t.demand.includes('1,343 萬元'), t.demand);
ok('方法段落列出客群', t.method.includes('蔬菜農戶') && t.method.includes('由上而下'));
ok('交叉核對段落', t.cross.includes('相差'));
ok('表格 3 列', t.table.split('\n').length === 5);
s.td.steps[0].src = ''; t = M.texts(M.calc(s));
ok('沒依據標待補', t.method.includes('【待補依據】'));
let md = M.planMarkdown(M.calc(ex('pet')));
ok('營運計畫書 Markdown', md.startsWith('## 市場分析') && md.includes('### 資料來源'));
ok('AI 數字比對：抓到編造數字', M.unknownNumbers('市場約 999 億元，成長 8.88', M.facts(M.calc(ex('farm')))).join() === '999');

// 三個範例都能算
M.EXAMPLES.forEach(e => { const y = M.calc(e.state); ok(e.id + ' 兩種算法都有值', y.td.on && y.bu.on && y.pick.som > 0); });

// 亂數：不會出現 NaN、TAM ≥ SAM ≥ SOM
for(let i = 0; i < 2000; i++){
  const R = () => Math.random();
  const x = {meta:{pick:['td', 'bu', 'avg'][i % 3], ramp:[R() * 100, R() * 100, R() * 100], planRev:R() < .5 ? '' : R() * 1e8},
    td:{base:R() * 1e11, steps:Array.from({length:Math.floor(R() * 5)}, () => ({pct:R() * 130 - 10, level:['tam', 'sam', 'som'][Math.floor(R() * 3)]}))},
    bu:{segs:Array.from({length:1 + Math.floor(R() * 4)}, () => ({count:R() * 1e6, freq:R() * 20, price:R() * 1e5, reach:R() * 110, win:R() * 60}))}};
  const y = M.calc(x);
  ok('亂數 #' + i + ' 數值有限', ['tam', 'sam', 'som'].every(k => isFinite(y.pick[k])), x);
  ok('亂數 #' + i + ' TAM≥SAM≥SOM', y.pick.tam * (1 + 1e-12) >= y.pick.sam && y.pick.sam * (1 + 1e-12) >= y.pick.som, y.pick);
  ok('亂數 #' + i + ' 段落產生', typeof M.planMarkdown(y) === 'string');
}

console.log((bad ? '✗ ' : '✓ ') + (n - bad) + '/' + n + ' 通過');
process.exit(bad ? 1 : 0);
