import {
  SAMPLE_COMPANY,
  PRODUCTS,
  INDUSTRIES,
  STAGES,
  HEADCOUNTS,
  TW_LOCATIONS,
  US_STATES
} from "./sample.js";
import { matchPrograms, renderMarkdown, DISCLAIMERS } from "./match.js";

const LANG_KEY = "gsr_demo_v2_lang";
const ORDER_KEY = "gsr_demo_v2_order";

function lang() {
  return localStorage.getItem(LANG_KEY) === "en" ? "en" : "zh";
}

function setLang(next) {
  localStorage.setItem(LANG_KEY, next === "en" ? "en" : "zh");
  document.documentElement.lang = next === "en" ? "en" : "zh-Hant";
}

function t(zh, en) {
  return lang() === "en" ? en : zh;
}

function productMeta(id) {
  return PRODUCTS[id] || PRODUCTS.eligibility_990;
}

function labelOf(list, id) {
  const row = list.find((x) => x.id === id);
  if (!row) return id || "—";
  return lang() === "en" ? row.en : row.zh;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(n) {
  return `US$${Number(n).toLocaleString("en-US")}`;
}

function saveOrder(order) {
  sessionStorage.setItem(ORDER_KEY, JSON.stringify(order));
}

function loadOrder() {
  try {
    const raw = sessionStorage.getItem(ORDER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function bindLangToggle() {
  const btn = document.getElementById("lang-toggle");
  if (!btn) return;
  btn.textContent = lang() === "en" ? "中文" : "EN";
  btn.onclick = () => {
    setLang(lang() === "en" ? "zh" : "en");
    const page = document.body.dataset.page;
    if (page === "checkout") {
      renderCheckout();
      btn.textContent = lang() === "en" ? "中文" : "EN";
    } else {
      location.reload();
    }
  };
}

function fillSelect(el, items, value, labelFn) {
  el.innerHTML = "";
  for (const item of items) {
    const opt = document.createElement("option");
    if (typeof item === "string") {
      opt.value = item;
      opt.textContent = item;
    } else {
      opt.value = item.id;
      opt.textContent = labelFn(item);
    }
    el.appendChild(opt);
  }
  if (value) el.value = value;
}

async function loadDb() {
  const res = await fetch(new URL("../data/programs.json", import.meta.url));
  if (!res.ok) throw new Error(`Failed to load programs.json (${res.status})`);
  return res.json();
}

function defaultOrder(productId) {
  return {
    step: 1,
    paid: false,
    product: productId === "prep_4900" ? "prep_4900" : "eligibility_990",
    company: { ...SAMPLE_COMPANY, product: productId === "prep_4900" ? "prep_4900" : "eligibility_990" }
  };
}

/* ---------- landing preview ---------- */
async function initLanding() {
  bindLangToggle();
  const metaEl = document.getElementById("preview-meta");
  const grid = document.getElementById("preview-grid");
  const countEl = document.getElementById("preview-count");
  if (!metaEl || !grid) return;
  try {
    const db = await loadDb();
    const intake = { ...SAMPLE_COMPANY };
    const result = matchPrograms(db, intake);
    const shown = result.matched.slice(0, 3);
    metaEl.innerHTML = `${escapeHtml(intake.company)} · ${escapeHtml(labelOf(INDUSTRIES, intake.industry))} · ${escapeHtml(intake.location)} / ${escapeHtml(intake.targetUsState)}`;
    grid.innerHTML = shown
      .map((item) => {
        const p = item.program;
        return `<article class="mini-prog">
          <h4>${escapeHtml(p.name)}</h4>
          <p>${escapeHtml(p.jurisdiction)} · ${escapeHtml(p.sponsor_org || "")}</p>
          <p>${escapeHtml(p.deadline_text || p.deadline_iso || "")}</p>
        </article>`;
      })
      .join("");
    countEl.textContent = t(
      `資料庫 ${db.programs.length} 筆；此次範例公司比對到 ${result.matched.length} 筆（此處先列出前 ${shown.length} 筆）。`,
      `${db.programs.length} programs in the database; this sample company matched ${result.matched.length} (showing the first ${shown.length} here).`
    );
  } catch (err) {
    metaEl.textContent = t(
      "無法載入資料庫。請改用本機或 GitHub Pages 的 HTTP 開啟（不要用 file://）。",
      "Could not load the database. Open this demo over HTTP (local server or GitHub Pages), not file://."
    );
    console.error(err);
  }
}

/* ---------- checkout ---------- */
let dbCache = null;
let order = null;

function currentIntake() {
  const c = order.company;
  return { ...c, product: order.product, isSample: true };
}

function renderSteps() {
  const items = document.querySelectorAll("#steps-track li");
  items.forEach((li) => {
    const n = Number(li.dataset.step);
    li.classList.toggle("is-current", n === order.step);
    li.classList.toggle("is-done", n < order.step);
  });
}

function renderSummary() {
  const el = document.getElementById("order-summary");
  if (!el) return;
  const p = productMeta(order.product);
  const c = order.company;
  const name = lang() === "en" ? p.nameEn : p.nameZh;
  el.innerHTML = `
    <h3>${t("訂單摘要", "Order summary")}</h3>
    <div class="summary-row"><span>${t("商品", "Product")}</span><strong>${escapeHtml(name)}</strong></div>
    <div class="summary-row"><span>${t("計價", "Pricing")}</span><strong>${t("一次付清、固定價格", "One-time, fixed price")}</strong></div>
    <div class="summary-row"><span>${t("成功費", "Success fee")}</span><strong>${t("無", "None")}</strong></div>
    <div class="summary-row"><span>${t("公司", "Company")}</span><strong>${escapeHtml(c.company || "—")}</strong></div>
    <div class="summary-row"><span>${t("標示", "Label")}</span><strong>${t("範例資料／虛構公司", "Sample data / fictional company")}</strong></div>
    <div class="summary-total"><span>${t("合計", "Total")}</span><span>${money(p.priceUsd)}</span></div>
    <p class="muted">${t("此為模擬結帳，不會扣款，也不會開立收據。賣方：【台灣公司名稱】。", "This is a simulated checkout. Nothing is charged and no receipt is issued. Seller: 【台灣公司名稱】.")}</p>
  `;
}

function renderStep1() {
  const panel = document.getElementById("step-panel");
  const current = order.product;
  panel.innerHTML = `
    <h2>${t("1. 選擇商品", "1. Choose a product")}</h2>
    <p class="sec-lead" style="margin-bottom:20px">${t("兩項都是一次付清的固定價格，沒有成功抽成。此示範不會收款。", "Both are one-time fixed prices with no success fee. This demo does not collect payment.")}</p>
    <div class="product-pick" id="product-pick">
      ${["eligibility_990", "prep_4900"]
        .map((id) => {
          const p = PRODUCTS[id];
          const on = id === current ? "is-on" : "";
          const badge = id === "prep_4900" ? `<span class="sample-tag">${t("最完整", "Most complete")}</span>` : "";
          return `<label class="pick ${on}">
            <input type="radio" name="product" value="${id}" ${id === current ? "checked" : ""}>
            <div>
              <h3>${escapeHtml(lang() === "en" ? p.nameEn : p.nameZh)} ${badge}</h3>
              <p>${escapeHtml(lang() === "en" ? p.blurbEn : p.blurbZh)}</p>
            </div>
            <div class="amt">${money(p.priceUsd)}</div>
          </label>`;
        })
        .join("")}
    </div>
    <div class="actions">
      <button type="button" class="btn btn-gold" id="to-step-2">${t("下一步：公司資料", "Next: company details")}</button>
      <a class="btn btn-ghost-dark" href="index.html">${t("返回介紹頁", "Back to the landing page")}</a>
    </div>
  `;
  panel.querySelectorAll("input[name=product]").forEach((input) => {
    input.addEventListener("change", () => {
      order.product = input.value;
      order.company.product = input.value;
      saveOrder(order);
      renderStep1();
      renderSummary();
    });
  });
  document.getElementById("to-step-2").onclick = () => {
    order.step = 2;
    saveOrder(order);
    renderCheckout();
  };
}

function renderStep2() {
  const panel = document.getElementById("step-panel");
  const c = order.company;
  panel.innerHTML = `
    <h2>${t("2. 公司資料", "2. Company details")}</h2>
    <div class="sample-callout">
      <strong>${t("範例資料／虛構公司", "Sample data / fictional company")}</strong> —
      ${t("以下已預填示範用假資料，不是真實客戶。你可以改填，但仍請視為虛構情境。", "The form is prefilled with fictional demo data, not a real client. You may edit the fields; still treat the intake as a sample scenario.")}
    </div>
    <form id="company-form" class="form-grid">
      <label class="field full">${t("公司名稱", "Company name")}
        <input name="company" required value="${escapeHtml(c.company)}">
      </label>
      <label class="field">${t("國家", "Country")}
        <select name="country">
          <option value="TW" ${c.country === "TW" ? "selected" : ""}>${t("台灣", "Taiwan")}</option>
          <option value="US" ${c.country === "US" ? "selected" : ""}>${t("美國", "United States")}</option>
        </select>
      </label>
      <label class="field" id="loc-field">${t("所在地", "Location")}</label>
      <label class="field" id="state-field"></label>
      <label class="field">${t("產業", "Industry")}
        <select name="industry" id="industry"></select>
      </label>
      <label class="field">${t("階段", "Stage")}
        <select name="stage" id="stage"></select>
      </label>
      <label class="field">${t("人數帶", "Headcount band")}
        <select name="headcount" id="headcount"></select>
      </label>
      <label class="field full">${t("計畫說明", "Project description")}
        <textarea name="project" required>${escapeHtml(c.project)}</textarea>
      </label>
    </form>
    <div class="actions">
      <button type="button" class="btn btn-ghost-dark" id="back-1">${t("上一步", "Back")}</button>
      <button type="button" class="btn btn-gold" id="to-step-3">${t("下一步：模擬付款", "Next: simulated payment")}</button>
    </div>
  `;
  fillSelect(document.getElementById("industry"), INDUSTRIES, c.industry, (x) => (lang() === "en" ? x.en : x.zh));
  fillSelect(document.getElementById("stage"), STAGES, c.stage, (x) => (lang() === "en" ? x.en : x.zh));
  fillSelect(document.getElementById("headcount"), HEADCOUNTS, c.headcount, (x) => (lang() === "en" ? x.en : x.zh));
  bindLocationFields();
  document.querySelector("select[name=country]").addEventListener("change", bindLocationFields);
  document.getElementById("back-1").onclick = () => {
    readCompanyForm();
    order.step = 1;
    saveOrder(order);
    renderCheckout();
  };
  document.getElementById("to-step-3").onclick = () => {
    const form = document.getElementById("company-form");
    if (!form.reportValidity()) return;
    readCompanyForm();
    order.step = 3;
    saveOrder(order);
    renderCheckout();
  };
}

function bindLocationFields() {
  const c = order.company;
  const country = document.querySelector("select[name=country]").value;
  const locField = document.getElementById("loc-field");
  const stateField = document.getElementById("state-field");
  if (country === "US") {
    locField.innerHTML = `${t("所在州", "US state")}<select name="location" id="location"></select>`;
    fillSelect(document.getElementById("location"), US_STATES, US_STATES.includes(c.location) ? c.location : "Texas");
    stateField.innerHTML = "";
  } else {
    locField.innerHTML = `${t("所在地（台灣）", "Location (Taiwan)")}<select name="location" id="location"></select>`;
    fillSelect(document.getElementById("location"), TW_LOCATIONS, TW_LOCATIONS.includes(c.location) ? c.location : "新竹市");
    stateField.innerHTML = `${t("目標美國州（選填，資料庫目前含德州與亞利桑那）", "Target US state (optional; the database currently includes Texas and Arizona)")}<select name="targetUsState" id="targetUsState"><option value="">${t("不指定", "None")}</option></select>`;
    const sel = document.getElementById("targetUsState");
    ["Arizona", "Texas"].forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      sel.appendChild(opt);
    });
    sel.value = c.targetUsState || "Texas";
  }
}

function readCompanyForm() {
  const form = document.getElementById("company-form");
  if (!form) return;
  const data = new FormData(form);
  order.company = {
    ...SAMPLE_COMPANY,
    isSample: true,
    company: String(data.get("company") || "").trim(),
    country: data.get("country") === "US" ? "US" : "TW",
    location: String(data.get("location") || "").trim(),
    targetUsState: data.get("country") === "US" ? "" : String(data.get("targetUsState") || "").trim(),
    industry: String(data.get("industry") || "S1"),
    stage: String(data.get("stage") || "rd_expansion"),
    headcount: String(data.get("headcount") || "50-199"),
    project: String(data.get("project") || "").trim(),
    product: order.product
  };
}

function renderStep3() {
  const panel = document.getElementById("step-panel");
  const p = productMeta(order.product);
  panel.innerHTML = `
    <h2>${t("3. 付款（模擬）", "3. Payment (simulated)")}</h2>
    <div class="sample-callout">
      ${t("沒有信用卡或其他付款欄位。按下按鈕只會在這個瀏覽器產生報告，不會向支付機構送出資料，也不會扣款。", "There are no card or other payment fields. The button only generates the report in this browser. Nothing is sent to a payment processor, and nothing is charged.")}
    </div>
    <div class="pay-box">
      <h3>${escapeHtml(lang() === "en" ? p.nameEn : p.nameZh)}</h3>
      <p>${money(p.priceUsd)} · ${t("一次付清、固定價格、無成功費", "One-time, fixed price, no success fee")}</p>
      <button type="button" class="btn btn-gold" id="simulate-pay">${t("模擬付款並產生報告", "Simulate payment and generate the report")}</button>
    </div>
    <div class="actions">
      <button type="button" class="btn btn-ghost-dark" id="back-2">${t("上一步", "Back")}</button>
    </div>
  `;
  document.getElementById("back-2").onclick = () => {
    order.step = 2;
    saveOrder(order);
    renderCheckout();
  };
  document.getElementById("simulate-pay").onclick = async () => {
    const btn = document.getElementById("simulate-pay");
    btn.disabled = true;
    btn.textContent = t("產生報告中…", "Generating the report…");
    try {
      if (!dbCache) dbCache = await loadDb();
      order.paid = true;
      order.step = 4;
      order.generatedAt = new Date().toISOString();
      saveOrder(order);
      renderCheckout();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = t("模擬付款並產生報告", "Simulate payment and generate the report");
      alert(t("無法載入資料庫，報告沒有產生，也沒有扣款。", "The database could not be loaded. No report was generated, and nothing was charged."));
      console.error(err);
    }
  };
}

function flagClass(kind) {
  if (kind === "risk") return "flag-risk";
  if (kind === "warn") return "flag-warn";
  return "flag-info";
}

function programHtml(item) {
  const p = item.program;
  const row = (zh, en, val) => `<dt>${t(zh, en)}</dt><dd>${escapeHtml(val || "—")}</dd>`;
  const url = p.official_url
    ? `<a href="${escapeHtml(p.official_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.official_url)}</a>`
    : "—";
  const flags = (item.flags || [])
    .map((f) => `<span class="flag ${flagClass(f.kind)}">${escapeHtml(lang() === "en" ? f.en : f.zh)}</span>`)
    .join("");
  return `<article class="prog">
    <h3>${escapeHtml(p.name)}</h3>
    <div class="flags">${flags || `<span class="flag flag-info">${t("未另外標示", "None flagged")}</span>`}</div>
    <dl>
      ${row("機關", "Sponsor", p.sponsor_org)}
      ${row("管轄", "Jurisdiction", p.jurisdiction)}
      ${row("類型", "Type", p.funding_type)}
      ${row("金額或補助內容", "Amount", p.amount)}
      ${row("截止／窗口", "Deadline / window", p.deadline_text || p.deadline_iso)}
      ${row("自籌／配合款", "Co-funding", p.co_funding_ratio)}
      ${row("是否需簡報", "Presentation", p.requires_presentation)}
      ${row("資格摘要", "Eligibility notes", p.eligibility_summary)}
      ${p.notes_risks ? row("風險或提醒", "Risks / notes", p.notes_risks) : ""}
      <dt>${t("官方網址", "Official URL")}</dt><dd>${url}</dd>
      ${row("資料查證日", "Source verified", p.source_verified_date)}
    </dl>
  </article>`;
}

function renderReportHtml(intake, result, meta) {
  const pName = meta.productName;
  const tw = result.matched.filter((x) => x.program.jurisdiction === "Taiwan");
  const us = result.matched.filter((x) => x.program.jurisdiction !== "Taiwan");
  const kv = (zh, en, val) => `<dt>${t(zh, en)}</dt><dd>${val}</dd>`;
  const outline = meta.includePrepOutline
    ? `<h2>${t("申請準備包草稿大綱（示範）", "Application prep pack outline (demo)")}</h2>
       <p>${t("以下只是示範用的草稿級大綱，不是完整申請文件，也不能代替官方表格。正式商品會在賣方審閱後再交付。", "This is a draft-grade outline for the demo only. It is not a complete application and does not replace official forms. The paid product is described as being reviewed by the seller before delivery.")}</p>
       <div class="outline"><ol>
         <li>${t("資格檢核表：逐項對照官方資格、持股與實體所在地、截止日與簡報要求。", "Eligibility checklist: official criteria, ownership and entity location, deadlines, and presentation requirements.")}</li>
         <li>${t("應備文件清單：依各計畫 official checklist／申請須知列出，缺漏處標為待補。", "Document list: taken from each program’s official checklist, with gaps marked as to-be-provided.")}</li>
         <li>${t("申請書大綱：背景、技術或投資內容、時程與預算架構（不含代替客戶簽署或送件）。", "Application outline: background, technical or investment content, schedule and budget structure (no filing or signature on the customer’s behalf).")}</li>
         <li>${t("送件順序建議：只處理資料庫已載明的衝突或重複領取提醒，不新增未查證的規則。", "Suggested filing sequence: only conflicts or stacking notes already in the database; no unsourced rules.")}</li>
       </ol></div>`
    : "";
  const dis = (lang() === "en" ? DISCLAIMERS.en : DISCLAIMERS.zh)
    .map((d) => `<li>${escapeHtml(d)}</li>`)
    .join("");
  return `
    <article class="report-doc" id="report-doc">
      <header>
        <p class="report-kicker">${t("示範報告 · 未扣款", "Demo report · not charged")}</p>
        <h1>${t("台美補助資格評估報告（示範）", "Taiwan × US Grant Eligibility Report (demo)")}</h1>
      </header>
      <p class="lede-note">${t("這是示範報告，不是正式交付件。資料標示為範例／虛構時，不得當成真實客戶檔。", "This is a demo report, not a paid deliverable. If the intake is labeled fictional, do not treat it as a real client file.")}</p>
      <h2>${t("訂單與公司資料", "Order and company")}</h2>
      <dl class="kv">
        ${kv("標示", "Label", `<span class="sample-tag">${t("範例資料／虛構公司", "Sample data / fictional company")}</span>`)}
        ${kv("公司", "Company", escapeHtml(intake.company))}
        ${kv("國家", "Country", intake.country === "US" ? t("美國", "United States") : t("台灣", "Taiwan"))}
        ${kv("所在地", "Location", escapeHtml(intake.location || "—"))}
        ${intake.targetUsState ? kv("目標美國州", "Target US state", escapeHtml(intake.targetUsState)) : ""}
        ${kv("產業", "Industry", escapeHtml(meta.industryLabel))}
        ${kv("階段", "Stage", escapeHtml(meta.stageLabel))}
        ${kv("人數帶", "Headcount band", escapeHtml(meta.headcountLabel))}
        ${kv("商品", "Product", `${escapeHtml(pName)} (${money(meta.priceUsd)})`)}
        ${kv("比對基準日", "As-of date", `${escapeHtml(result.asOf)} (Asia/Taipei)`)}
      </dl>
      <h2>${t("計畫說明", "Project")}</h2>
      <p>${escapeHtml(intake.project || "—")}</p>
      <h2>${t("比對結果", "Matches")}</h2>
      <p>${escapeHtml(lang() === "en" ? result.unmatchedNote.en : result.unmatchedNote.zh)}</p>
      <p><strong>${t("共", "Total")} ${result.matched.length} ${t("筆符合本次產業與地區條件的計畫。", "program(s) matched this sector and geography.")}</strong></p>
      ${tw.length ? `<h2>${t("台灣側", "Taiwan")}</h2>${tw.map(programHtml).join("")}` : ""}
      ${us.length ? `<h2>${t("美國側", "United States")}</h2>${us.map(programHtml).join("")}` : ""}
      ${outline}
      <h2>${t("重要聲明", "Disclaimers")}</h2>
      <ul class="disclaimer">${dis}</ul>
    </article>
  `;
}

function buildMeta(intake) {
  const p = productMeta(order.product);
  return {
    productName: lang() === "en" ? p.nameEn : p.nameZh,
    priceUsd: p.priceUsd,
    industryLabel: labelOf(INDUSTRIES, intake.industry),
    stageLabel: labelOf(STAGES, intake.stage),
    headcountLabel: labelOf(HEADCOUNTS, intake.headcount),
    includePrepOutline: order.product === "prep_4900"
  };
}

function renderStep4() {
  const panel = document.getElementById("step-panel");
  if (!dbCache) {
    panel.innerHTML = `<p class="err">${t("資料庫尚未載入。", "The database has not loaded yet.")}</p>`;
    return;
  }
  const intake = currentIntake();
  const result = matchPrograms(dbCache, intake);
  const meta = buildMeta(intake);
  const md = renderMarkdown(intake, result, meta, lang() === "en" ? "en" : "zh");
  panel.innerHTML = `
    <div class="report-tools">
      <button type="button" class="btn btn-navy" id="download-md">${t("下載 Markdown", "Download Markdown")}</button>
      <button type="button" class="btn btn-ghost-dark" id="print-report">${t("列印／存成 PDF", "Print / save as PDF")}</button>
      <button type="button" class="btn btn-ghost-dark" id="restart">${t("再走一遍", "Run the demo again")}</button>
    </div>
    ${renderReportHtml(intake, result, meta)}
  `;
  document.getElementById("download-md").onclick = () => {
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "grantstack-radar-demo-report.md";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  document.getElementById("print-report").onclick = () => window.print();
  document.getElementById("restart").onclick = () => {
    const product = order.product;
    order = defaultOrder(product);
    saveOrder(order);
    renderCheckout();
  };
}

function renderCheckout() {
  bindLangToggle();
  renderSteps();
  renderSummary();
  if (order.step === 1) renderStep1();
  else if (order.step === 2) renderStep2();
  else if (order.step === 3) renderStep3();
  else renderStep4();
}

async function initCheckout() {
  bindLangToggle();
  const params = new URLSearchParams(location.search);
  const qProduct = params.get("product");
  order = loadOrder() || defaultOrder(qProduct);
  if (qProduct === "eligibility_990" || qProduct === "prep_4900") {
    if (order.step < 4) {
      order.product = qProduct;
      order.company.product = qProduct;
    }
  }
  if (order.step === 4 && !order.paid) order.step = 1;
  saveOrder(order);
  renderCheckout();
  try {
    dbCache = await loadDb();
    if (order.step === 4) renderCheckout();
  } catch (err) {
    console.error(err);
  }
}

const page = document.body.dataset.page;
if (page === "landing") initLanding();
if (page === "checkout") initCheckout();
