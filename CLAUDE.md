# market-size-estimator — 市場規模估算

用由上而下與由下而上兩種算法估 TAM／SAM／SOM 並交叉核對，產出 SBIR 與營運計畫書的市場分析段落（2026-12-02 由 tool-scaffold 建立骨架）

- 純靜態：`index.html`（CSS）＋`data.js`（計算引擎 `window.MSE`，node 可 require）＋`app.js`（畫面）＋`watermark.js`（`TOOL_WATERMARK` 馬克老師浮水印，列印用）＋`manual.html`＋PWA。
- 本機預覽 port **8931**（`.claude/launch.json` 的 `market-size-estimator`）。visitor-badge `m255525.marketsizeestimator`（手冊 `.manual`）。
- **2026-12-02 已上線** <https://m255525.github.io/market-size-estimator/>（`publish.mjs`：建 repo＋push → 開 Pages → 補 master 部署規則 → workflow_dispatch）。程式牆 `REPO_META`、github-dashboard、AI 工具導航已登記。改版後升 `service-worker.js` 的 `CACHE_NAME` 再 push。

## 規則（`data.js`，改了跑 `node tools/test_engine.mjs`）
- 由上而下 `calcTD`：起點金額 × 各步驟比例，**依 TAM→SAM→SOM 層級順序套用**（同層依清單順序），起點 0／空白＝沒填。
- 由下而上 `calcBU`：每客群 客戶數×每年次數×單價＝TAM；×可服務比例＝SAM；再×第 3 年目標取得率＝SOM；全部客群單位相同才顯示合計客戶數單位。
- 採用值 `pick`：bu／td／avg；選的算法沒填自動退回另一個（`r.used`）。三年爬坡＝SOM × ramp%。
- 交叉核對 `CMP`：相差倍數 ≤1.3 綠、≤2 黃、以上紅；健檢 `RULE`（SOM 占 SAM 10% 黃／20% 紅、SAM 占 TAM >90% 黃、資料超過 3 年黃、營收預估 > SOM 紅、SOM > 產能紅）——**全部是自訂經驗法則，畫面與手冊都要寫明不是審查標準**。健檢分＝100−紅×15−黃×5。
- 段落 `texts()`／`planMarkdown()`：沒填來源一律寫【待補資料來源】／【待補依據】，不可自動補任何數字或來源。範例 `EXAMPLES` 3 個，來源欄寫「範例虛構數字」，**不可放真實統計冒充**。
- SBIR 計畫書產生器的匯入 JSON 會 `deepMerge(EMPTY_STATE, data)` 整份覆蓋，所以這裡只提供逐段複製，不做 JSON 帶入。

## 架構
- localStorage 前綴 `mse.`：`state`、`tab`、`fold`、`fsize`、`warnSeen`、`marquee`。
- 輸入只呼叫 `refresh()`，不重繪表單（焦點才不會跑掉）；欄位 change 時**只有數值真的被修正才重繪**，否則會吃掉使用者的下一次點擊。
- 備份 JSON `app:'market-size-estimator'`。測試掛鉤 `window._tool`。
- 畫風：經濟研究報告紙（米色方格紙、深藍綠墨 `#14454C`、朱紅 `#C8452F`），TAM／SAM／SOM 三色同心圓（SVG 面積與金額成比例、內圈貼右下，SOM 最小半徑 5）；圖示由 `tools/make_icons.py` 程式自繪同心圓。
- 狀態 `S = {meta, td:{steps}, bu:{segs}}`，欄位 `data-f` 用點路徑（`bu.segs.0.count`）；新增／刪除列才重繪該分頁，其餘只 `refresh()`。列印只印 ④⑤ 分頁。

## AI（BYOK）
- `ai.js`：7 家 `callLLM`＋`geminiModelFix` 複製自 `政府補助認證產生器/shop-opening-checklist/ai.js`（正本改了這裡也要改）。金鑰存 `mse.ai`，只在這台瀏覽器。⚙「🤖 AI 設定」。
- 原則：AI 只做解說與文字，數字與判斷一律由 `data.js` 規則決定；每個 AI 功能都要有「📋 複製提示詞」（沒金鑰也能用）。

## 標準配備
跑馬燈（工作區公告 GAS，滑鼠移入暫停，不可關）、⚙ 常用設定（收合式：資料／顯示／關於本工具）、首訪警語＋頁面入口、`manual.html#creator` 完整版（改 `tools/manual_body.html` 後跑 `python tools/build_manual.py`，創作者區塊從賞鳥地圖範本複製）、PWA、訪客計數器、列印浮水印。

## 測試
- `node tools/test_engine.mjs`：小農範例手算（兩種算法三層、燈號、爬坡）、層級順序、退回算法、各健檢、格式、正規化、段落、AI 數字比對＋2000 組亂數（TAM≥SAM≥SOM），6058 項。
- `python tools/e2e_mse.py [截圖資料夾]`（Playwright，自己在 port 8941 起伺服器）：標準配備（警語、跑馬燈、收合設定、關於本工具、大字、備份還原、SW、manifest、手冊創作者、列印浮水印、390px）＋主功能。

## AI 備援
**AI 備援共用檔 `ai-backup.js`**（2026-12-30 加，正本在 `小工具/tool-scaffold/template/`，改正本後跑 `node ai-backup-sync.mjs --write`，不要直接改這份）：攔截送往 6 家 AI 官方網址的請求——停用的舊模型名稱自動換新、額度用完／忙碌／下架時換同一家其他模型（Gemini 都有免費額度的全試，其他家只往更便宜的換）、失敗時丟出中文原因與處理方法；要在其他程式之前載入。
