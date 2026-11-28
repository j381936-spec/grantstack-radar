# GrantStack Radar 結帳示範（靜態 POC）

狀態：**僅供示範，尚未部署、未接金流。** 之後若放到 GitHub Pages，路徑會是 `grantstack-radar/demo/`。請用相對路徑開啟，不要當成正式賣場。

這組頁面全是前端靜態檔：沒有後端、沒有 Paddle.js、不會扣款，也沒有信用卡欄位。每一頁都有固定的 DEMO 橫幅，並設了 `<meta name="robots" content="noindex">`。

## 檔案

- `index.html` — 選商品
- `order.html` — 訂單資料（預填虛構公司）
- `pay.html` — 模擬付款
- `report.html` — 在瀏覽器產生並檢視／下載報告
- `css/style.css`
- `js/sample.js` — 虛構範例公司與產業選項
- `js/match.js` — 依國家／州／產業比對 41 筆資料
- `js/common.js` — 語系、暫存訂單
- `data/programs.json` — 由 `/workspace/global-grant-radar/db/programs_tw_us_v1.json` 複製（41 筆，2026-11-28）
- `test/generate-sample-report.mjs` — 用範例公司在本機產生報告
- `samples/eligibility-report-sample.md` — 測試產出的報告

## 怎麼點

在本機進入本資料夾後開一個靜態伺服器（ES modules 需要 http，不要直接用 `file://`）：

```bash
cd /workspace/global-grant-radar/checkout-draft/demo
python3 -m http.server 8765
```

然後用瀏覽器打開 `http://127.0.0.1:8765/`。

1. 首頁選「台美補助資格評估報告／US$990」或「完整申請準備包／US$4,900」（皆為固定價，沒有成功費）。
2. 進入表單時已預填 **範例資料／虛構公司**：青禾示例科技股份有限公司（Horizon Exemplar Tech Co., Ltd.），台灣、新竹市，目標美國州 Texas，產業「AI 與半導體」。可修改或按「恢復範例資料」。
3. 付款頁有醒目的「DEMO — 不會扣款、未接真金流」說明，**沒有**卡號欄位。按「模擬付款並產生報告」。
4. 報告頁會依國家／州／產業比對資料庫，列出官方網址、金額、截止日、自籌比例、簡報要求、資格摘要，以及「已截止」「持股／國籍限制」等標示。可檢視、下載 Markdown 或 HTML，或用瀏覽器「列印／存成 PDF」。準備包會多一段草稿級大綱。

右上角可切換中文／EN（以繁中為主）。

## 本機測試

```bash
node test/generate-sample-report.mjs
```

測試會把範例公司的報告寫到 `samples/eligibility-report-sample.md`。
