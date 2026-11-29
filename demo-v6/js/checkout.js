import { loadDb, getAsOf, esc, programCard, stackingSummaryHtml } from "./common.js";
import { estimate, sectorOptions, SIZE_OPTIONS, todayIso, PRODUCTS, DISCLAIMERS, stackingHints } from "./match.js";

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const product = PRODUCTS[q.get("product")] || PRODUCTS.eligibility_report;

function labelOf(opts, value, fallback) {
  const hit = opts.find((o) => o.value === value);
  return hit ? hit.label : (value === "all" ? fallback : value);
}

function renderSummary(db, sel, asOf) {
  $("order-summary").innerHTML = `
    <h2>訂單摘要</h2>
    <dl>
      <dt>商品</dt><dd>${esc(product.nameZh)}</dd>
      <dt>價格</dt><dd>${esc(product.priceLabel)}（示範，不會扣款；以新台幣計價）</dd>
      <dt>產業</dt><dd>${esc(labelOf(sectorOptions(db), sel.sector, "所有產業"))}</dd>
      <dt>規模</dt><dd>${esc(labelOf(SIZE_OPTIONS, sel.size, sel.size))}</dd>
      <dt>試算基準日</dt><dd>${esc(asOf)}</dd>
    </dl>
    <p class="sim-note">本頁沒有信用卡欄位，也不會連到支付機構。</p>
  `;
}

function stepPay(sel, asOf) {
  return `
    <h1>模擬付款</h1>
    <p class="lede-note">這不是正式結帳。沒有卡號欄、不會扣款、也沒有接真金流。</p>
    <p>商品：<strong>${esc(product.nameZh)}</strong>（${esc(product.priceLabel)}，一次付清，核准前固定費，以新台幣計價）</p>
    <p>${esc(product.blurbZh)}</p>
    <p>這是核准前收取的固定價格，不以核准、撥款或抵減金額為條件。不是全程代寫，費用不從補助款支付，也不保證通過，更不能代替你上場面試或簡報。</p>
    <p class="fee-note">退款條款草案，待確認。草案曾建議「若未在 14 天內交付則全額退款」；此條尚未核准，不是現在的承諾。</p>
    <form id="pay-form">
      <button type="submit" class="btn btn-gold btn-wide" id="pay-btn">確認模擬付款（不會扣款）</button>
    </form>
  `;
}

function stepReport(db, sel, asOf, r) {
  const hints = stackingHints(r.matched);
  const outline = product.id === "prep_pack" ? `
    <section class="report-block">
      <h2>申請準備草稿大綱（示範級）</h2>
      <ol>
        <li>核對官方網頁與「最後核對官方原文」的日期是否仍有效。</li>
        <li>依資格摘要逐條蒐集證明文件（公司登記、規模證明、計畫內容）。</li>
        <li>若資料已寫明不可重複抵減或須扣除已領補助，先回官方條文確認。</li>
        <li>依截止日排出送件順序；未載明截止日者先查最新公告。</li>
        <li>簡報或面試由你自行上場；本商品不代替上臺。</li>
      </ol>
      <p class="lede-note">以上為草稿級示意，不是完整計畫書，也須經賣方審閱後才算正式交付。</p>
    </section>` : "";
  return `
    <h1>示範報告已產生</h1>
    <p class="lede-note">這是示範報告，不是正式交付件。全部資料來自 17 筆台灣計畫資料庫，沒有任何虛構公司資料。</p>
    <p><strong>共 ${r.count} 筆符合本次產業與規模條件的台灣計畫</strong>（已排除 ${esc(asOf)} 前已截止者）。每筆都標示「最後核對官方原文」的日期。</p>
    ${stackingSummaryHtml(hints)}
    ${r.matched.map((p) => programCard(p, "", { sel, stackNotes: hints.byId[p.id] })).join("")}
    ${outline}
    <h2>聲明</h2>
    <ul class="disc-list">${DISCLAIMERS.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
    <p><a class="btn btn-navy" href="index.html#calc">回到免費試算</a></p>
  `;
}

async function init() {
  const db = await loadDb();
  const asOf = getAsOf(q.get("asof") || todayIso());
  const sel = { sector: q.get("sector") || "all", size: q.get("size") || "any" };
  renderSummary(db, sel, asOf);
  $("step-panel").innerHTML = stepPay(sel, asOf);
  $("pay-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const r = estimate(db, sel, asOf);
    $("step-panel").innerHTML = stepReport(db, sel, asOf, r);
    $("step-panel").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}
init();
