import { loadDb, getAsOf, esc, programCard } from "./common.js";
import { estimate, sectorOptions, regionOptions, SIZE_OPTIONS, fmtMoney, todayIso, dbStats, PRODUCTS } from "./match.js";

const $ = (id) => document.getElementById(id);
let db, asOf;

function fill(el, opts, firstLabel) {
  el.innerHTML = `<option value="all">${esc(firstLabel)}</option>` + opts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("");
}

function paintStats() {
  const s = dbStats(db, asOf);
  $("stat-scatter").textContent = `資料庫 ${s.total} 筆計畫就分散在 ${s.orgs} 個主辦單位、${s.jurs} 個管轄區`;
  $("stat-deadline").textContent = `${s.within30} 筆 30 天內截止；另有 ${s.noDeadline} 筆無明確截止日（滾動受理或官方未公告）（基準日 ${asOf}）`;
  $("stat-cofund").textContent = `${s.coFunding} 筆載明自籌要求；${s.presentation} 筆明確需簡報、${s.presentationUnknown} 筆官方未公告是否需簡報`;
}

function currentSel() {
  return { sector: $("sel-sector").value, size: $("sel-size").value, region: $("sel-region").value };
}

function render(r, sel) {
  const t = r.totals;
  const lines = [];
  if (t.TWD.n) lines.push(`<div class="v small">NT$：${esc(fmtMoney("TWD", t.TWD.lo))} ～ ${esc(fmtMoney("TWD", t.TWD.hi))}</div><div class="s">${t.TWD.n} 筆有載明上限</div>`);
  if (t.USD.n) lines.push(`<div class="v small">US$：${esc(fmtMoney("USD", t.USD.lo))} ～ ${esc(fmtMoney("USD", t.USD.hi))}</div><div class="s">${t.USD.n} 筆有載明上限</div>`);
  if (!lines.length) lines.push(`<div class="v small">資料庫未載明</div><div class="s">符合的計畫皆未載明單案金額上限</div>`);
  const nearest = r.nearest
    ? `<div class="v small">${esc(r.nearest.deadline_iso)}</div><div class="s">${esc(r.nearest.name)}</div>`
    : `<div class="v small">資料庫未載明</div><div class="s">符合的計畫皆未載明截止日</div>`;
  const box = $("result-box");
  if (!r.count) {
    box.innerHTML = `<div class="empty-note">依此條件，資料庫中沒有可能符合的計畫（已排除已截止者）。可改選「不限」再試。資料庫僅 ${db.count} 筆，不是完整清單。</div>`;
    box.hidden = false;
    $("unlock-mount").innerHTML = "";
    return;
  }
  const hidden = r.count - r.top.length;
  box.innerHTML = `
    <div class="stat-row" id="stat-row">
      <div class="stat"><div class="k">可能符合筆數</div><div class="v" id="out-count">${r.count}</div><div class="s">資料庫共 ${db.count} 筆；已排除 ${esc(asOf)} 前已截止者</div></div>
      <div class="stat"><div class="k">已載明上限的金額區間（幣別分開）</div><div id="out-amount">${lines.join("")}</div><div class="s">另有 ${r.noCap} 筆未載明單案上限／稅務抵減／非現金，不計入</div></div>
      <div class="stat"><div class="k">最近截止日</div><div id="out-nearest">${nearest}</div></div>
    </div>
    <p class="calc-method">金額區間算法：只讀「金額」欄位中明寫「≤／不超過／最高／可得」的單案上限；NT$ 與 US$ 分開加總、不換算不混算。下限＝每筆最小已載明上限之合計，上限＝每筆最大已載明上限之合計，是「全部申請到頂」的理論值，不代表會核准。規模條件依資格摘要文字判斷（含 SBA／SBIR／STTR／中小企業字樣視為限中小企業）。</p>
    <div class="free-head"><h3>免費先看前 ${r.top.length} 筆（依最近截止日排序）</h3><span class="sample-tag">免費</span></div>
    <div id="free-list">${r.top.map((p) => programCard(p, "free-prog")).join("")}</div>
    ${hidden > 0 ? `<div class="locked-note">還有 ${hidden} 筆符合的計畫、完整資格摘要與風險標示在完整報告中。</div>` : ""}
  `;
  box.hidden = false;
  mountUnlock(sel);
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

function mountUnlock(sel) {
  const q = new URLSearchParams({ sector: sel.sector, size: sel.size, region: sel.region, asof: asOf });
  const card = (p, featured) => `
    <article class="price-card ${featured ? "featured" : ""}">
      ${featured ? '<span class="badge">最完整</span>' : ""}
      <h3>${esc(p.nameZh)}</h3>
      <div class="price-amt">US$${p.priceUsd.toLocaleString("en-US")}</div>
      <p class="price-cadence">一次付清 · 固定價格 · 沒有成功費</p>
      <ul>
        <li>${esc(p.blurbZh)}</li>
        ${featured
          ? "<li>外加申請準備草稿大綱（檢核表、文件清單、送件順序建議）</li><li>正式商品為草稿級，交付前須經賣方審閱</li>"
          : "<li>資格摘要、風險標示與官方來源連結</li><li>正式商品標示於 48 小時內交付</li>"}
      </ul>
      <a class="btn ${featured ? "btn-gold" : "btn-navy"} btn-wide" href="checkout.html?product=${p.id}&${q.toString()}">解鎖完整報告（模擬付款）</a>
    </article>`;
  $("unlock-mount").innerHTML = `
    <section class="unlock-sec" id="unlock">
      <div class="wrap">
        <p class="sec-kicker">解鎖完整報告</p>
        <h2>喜歡剛才的結果？再解鎖完整報告</h2>
        <p class="sec-lead">以上是免費的。想看全部 ${$("out-count").textContent} 筆與完整資格／風險標示，可選下列固定價格商品。以下點擊走「模擬付款」，沒有任何卡號欄位，不會扣款。</p>
        <div class="price-grid">${card(PRODUCTS.eligibility_990, false)}${card(PRODUCTS.prep_4900, true)}</div>
        <p class="fee-note">兩項都是固定價格，不以核准、撥款或抵減金額為條件，也不是成功費。</p>
        <p class="fee-note">退款條款草案，待確認。草案曾建議「若未在 14 天內交付則全額退款」；此條尚未核准，不是現在的承諾。</p>
        <p class="sim-note">此為示範：點擊後只會進入模擬付款頁，不會向任何支付機構送出資料。</p>
      </div>
    </section>`;
}

async function init() {
  try {
    db = await loadDb();
  } catch (e) {
    $("calc-error").hidden = false;
    $("calc-error").textContent = "資料庫載入失敗：" + e.message + "（請透過 HTTP 開啟，不要用 file://）";
    return;
  }
  asOf = getAsOf(todayIso());
  fill($("sel-sector"), sectorOptions(db), "所有產業");
  fill($("sel-region"), regionOptions(db), "不限地區（台灣＋美國）");
  $("sel-size").innerHTML = SIZE_OPTIONS.map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join("");
  $("asof").textContent = asOf;
  paintStats();
  $("calc-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const sel = currentSel();
    render(estimate(db, sel, asOf), sel);
  });
}
init();
