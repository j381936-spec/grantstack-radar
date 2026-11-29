import { loadDb, getAsOf, esc, programCard, val, stackingSummaryHtml } from "./common.js";
import { estimate, sectorOptions, regionOptions, SIZE_OPTIONS, todayIso, PRODUCTS, DISCLAIMERS, stackingHints } from "./match.js";

const q = new URLSearchParams(location.search);
const product = PRODUCTS[q.get("product")] || PRODUCTS.eligibility_990;
const panel = document.getElementById("step-panel");
const side = document.getElementById("order-summary");
let db, sel, asOf, paid = false;

function labelOf(opts, v, all) {
  if (v === "all") return all;
  const o = opts.find((x) => x.value === v);
  return o ? o.label : v;
}

function summary() {
  side.innerHTML = `<h3>訂單摘要</h3>
    <dl class="kv" style="grid-template-columns:90px 1fr">
      <dt>商品</dt><dd>${esc(product.nameZh)}</dd>
      <dt>價格</dt><dd>US$${product.priceUsd.toLocaleString("en-US")}（示範，不會扣款）</dd>
      <dt>產業</dt><dd>${esc(labelOf(sectorOptions(db), sel.sector, "所有產業"))}</dd>
      <dt>規模</dt><dd>${esc(labelOf(SIZE_OPTIONS, sel.size, "不限"))}</dd>
      <dt>地區</dt><dd>${esc(labelOf(regionOptions(db), sel.region, "不限地區"))}</dd>
      <dt>基準日</dt><dd>${esc(asOf)}</dd>
    </dl>
    <p class="muted">退款條款草案，待確認。草案曾建議「若未在 14 天內交付則全額退款」；此條尚未核准，不是現在的承諾。</p>
    <p class="muted"><a href="index.html#calc">← 回到免費試算</a></p>`;
}

function stepPay() {
  const r = estimate(db, sel, asOf);
  panel.innerHTML = `
    <h2>模擬付款</h2>
    <p>你剛才的免費試算結果是 <strong>${r.count}</strong> 筆可能符合。解鎖後會看到全部 ${r.count} 筆的完整資料。</p>
    <p class="fee-note">這是模擬付款：沒有卡號欄位，不會向任何支付機構送出資料，也不會扣款。此為核准前收取的固定費，不是全程代寫；費用不從補助款支付，不保證通過，也不能代替你上場面試或簡報。</p>
    <p>商品：<strong>${esc(product.nameZh)}</strong>（US$${product.priceUsd.toLocaleString("en-US")}，一次付清，核准前固定費）</p>
    <p>${esc(product.blurbZh)}</p>
    <button type="button" class="btn btn-gold btn-wide" id="sim-pay">模擬付款完成（不扣款）</button>
    <p class="sim-note">點擊只會在本頁顯示示範報告。</p>`;
  document.getElementById("sim-pay").onclick = () => { paid = true; stepReport(); };
}

function stepReport() {
  const r = estimate(db, sel, asOf);
  const hints = stackingHints(r.matched);
  const tw = r.matched.filter((p) => p.jurisdiction === "Taiwan");
  const us = r.matched.filter((p) => p.jurisdiction !== "Taiwan");
  const outline = product.id === "prep_4900" ? `
    <h2>申請準備包草稿大綱（示範）</h2>
    <p>以下只是示範用的草稿級大綱，不是完整申請文件，也不能代替官方表格。正式商品會在賣方審閱後再交付。</p>
    <div class="outline"><ol>
      <li>資格檢核表：逐項對照官方資格、持股與實體所在地、截止日與簡報要求。</li>
      <li>應備文件清單：依各計畫官方須知列出，資料庫未載明處標為待補。
        <ul>${r.matched.slice(0, 10).map((p) => `<li>${esc(p.name)}：${esc(val(p.required_docs))}</li>`).join("")}</ul>
        ${r.matched.length > 10 ? `<p>（示範僅列前 10 筆。）</p>` : ""}</li>
      <li>申請書大綱：背景、技術或投資內容、時程與預算架構（不含代替客戶簽署或送件）。</li>
      <li>送件順序建議：只處理資料庫已載明的截止日與簡報要求，不新增未查證的規則。</li>
    </ol></div>` : "";
  panel.innerHTML = `
    <div class="report-tools">
      <button type="button" class="btn btn-ghost-dark" id="print-report">列印／存成 PDF</button>
      <a class="btn btn-ghost-dark" href="index.html#calc">再試算一次</a>
    </div>
    <article class="report-doc" id="report-doc">
      <header>
        <p class="report-kicker">示範報告 · 未扣款</p>
        <h1>${esc(product.nameZh)}（示範）</h1>
      </header>
      <p class="lede-note">這是示範報告，不是正式交付件。全部資料來自 41 筆資料庫，沒有任何虛構公司資料。</p>
      <p><strong>共 ${r.count} 筆符合本次產業、規模與地區條件的計畫</strong>（已排除 ${esc(asOf)} 前已截止者）。每筆都標示「最後核對官方原文」的日期。</p>
      ${stackingSummaryHtml(hints)}
      ${tw.length ? `<h2>台灣側（${tw.length}）</h2>${tw.map((p) => programCard(p, "", { sel, stackNotes: hints.byId[p.id] })).join("")}` : ""}
      ${us.length ? `<h2>美國側（${us.length}）</h2>${us.map((p) => programCard(p, "", { sel, stackNotes: hints.byId[p.id] })).join("")}` : ""}
      ${outline}
      <h2>重要聲明</h2>
      <ul class="disclaimer">${DISCLAIMERS.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
    </article>`;
  document.getElementById("print-report").onclick = () => window.print();
}

async function init() {
  try { db = await loadDb(); } catch (e) { panel.innerHTML = `<p class="err">資料庫載入失敗：${esc(e.message)}</p>`; return; }
  asOf = getAsOf(todayIso());
  sel = { sector: q.get("sector") || "all", size: q.get("size") || "any", region: q.get("region") || "all" };
  summary();
  stepPay();
}
init();
