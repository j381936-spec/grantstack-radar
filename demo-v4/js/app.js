import {
  estimateV4, estimate, fitOf, LEVEL_ZH, TYPE_ZH, sectorOptions, regionOptions, SIZE_OPTIONS,
  fmtMoney, todayIso, dbStats, jurLabel, daysLeft, MISSING
} from "./match.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const val = (v) => (v === undefined || v === null || String(v).trim() === "" ? MISSING : String(v));

let db, asOf;
const sel = { sector: "S1", region: "all", size: "any", types: Object.keys(TYPE_ZH) };

function getAsOf() {
  const q = new URLSearchParams(location.search).get("asof");
  return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : todayIso();
}

function chips(el, opts, key, multi = false) {
  el.innerHTML = opts.map((o) => {
    const on = multi ? sel[key].includes(o.value) : sel[key] === o.value;
    return `<button type="button" class="chip-btn${on ? " on" : ""}" data-v="${esc(o.value)}" aria-pressed="${on}">${esc(o.label)}</button>`;
  }).join("");
  el.onclick = (e) => {
    const b = e.target.closest(".chip-btn");
    if (!b) return;
    const v = b.dataset.v;
    if (multi) {
      const s = new Set(sel[key]);
      s.has(v) ? s.delete(v) : s.add(v);
      if (!s.size) return;
      sel[key] = [...s];
    } else sel[key] = v;
    chips(el, opts, key, multi);
  };
}

function badge(level) {
  return `<span class="lvl lvl-${level}">${LEVEL_ZH[level]}</span>`;
}

function heroPreview() {
  const r = estimate(db, { sector: "S1", region: "all", size: "any" }, asOf);
  $("hc-count").textContent = r.count;
  $("hc-list").innerHTML = r.matched.slice(0, 3).map((p) => {
    const f = fitOf(p, { size: "any" }, asOf);
    const why = f.reasons.filter((x) => x.k !== "ok").slice(0, 2).map((x) => `<li class="r-${x.k}">${esc(x.t)}</li>`).join("");
    return `<div class="hc-item"><div class="hc-row"><b>${esc(p.name)}</b>${badge(f.level)}</div><div class="hc-meta">${esc(p.sponsor_org)} · ${esc(jurLabel(p.jurisdiction))}</div><ul class="why">${why}</ul></div>`;
  }).join("");
}

function paintStats() {
  const s = dbStats(db, asOf);
  $("st-scatter").innerHTML = `資料庫 <b>${s.total}</b> 筆計畫，分散在 <b>${s.orgs}</b> 個主辦單位、<b>${s.jurs}</b> 個管轄區`;
  $("st-deadline").innerHTML = `<b>${s.within30}</b> 筆 30 天內截止；<b>${s.noDeadline}</b> 筆沒有明確截止日（基準日 ${esc(asOf)}）`;
  $("st-cofund").innerHTML = `<b>${s.coFunding}</b> 筆載明需自籌；<b>${s.presentationUnknown}</b> 筆官方未公告是否需簡報`;
  document.querySelectorAll(".js-total").forEach((e) => (e.textContent = s.total));
  document.querySelectorAll(".js-asof").forEach((e) => (e.textContent = asOf));
}

function progRow(p, i) {
  const f = fitOf(p, sel, asOf);
  const open = i < 3;
  const url = p.official_url ? `<a href="${esc(p.official_url)}" target="_blank" rel="noopener noreferrer">官方頁面 ↗</a>` : MISSING;
  return `<details class="prog prog-${f.level}"${open ? " open" : ""}>
    <summary>
      <div class="prog-h"><span class="prog-name">${esc(p.name)}</span>${badge(f.level)}</div>
      <div class="prog-meta">${esc(TYPE_ZH[p.funding_type] || p.funding_type)} · ${esc(p.sponsor_org)} · ${esc(jurLabel(p.jurisdiction))}</div>
    </summary>
    <div class="prog-body">
      <div class="why-box"><div class="why-t">為什麼相關、要注意什麼</div><ul class="why">${f.reasons.map((x) => `<li class="r-${x.k}">${esc(x.t)}</li>`).join("")}</ul></div>
      <dl class="facts">
        <dt>金額／補助內容</dt><dd>${esc(val(p.amount))}</dd>
        <dt>截止</dt><dd>${esc(val(p.deadline_text || p.deadline_iso))}</dd>
        <dt>資格摘要</dt><dd>${esc(val(p.eligibility_summary))}</dd>
        <dt>來源</dt><dd>${url} · 查證日 ${esc(val(p.source_verified_date))}</dd>
      </dl>
    </div>
  </details>`;
}

function lanesHtml(r) {
  const lane = (t) => {
    const ps = r.lanes[t];
    if (!sel.types.includes(t)) return "";
    return `<div class="lane"><div class="lane-h"><span>${esc(TYPE_ZH[t])}</span><b>${ps.length}</b></div>
      <ul>${ps.slice(0, 4).map((p) => `<li>${esc(p.name)}</li>`).join("") || "<li class='muted'>此條件下沒有</li>"}${ps.length > 4 ? `<li class="muted">…另 ${ps.length - 4} 筆</li>` : ""}</ul></div>`;
  };
  return `<div class="lanes">${Object.keys(TYPE_ZH).map(lane).join("")}
    <div class="lane lane-esg"><div class="lane-h"><span>企業 ESG 預算</span><b>【假設】</b></div>
      <ul><li>規劃中的第五道：把供應鏈減碳、綠色採購等企業預算接在政府資金之後。</li><li class="muted">資料庫尚未收錄，此道為示意，不是資料。</li></ul></div>
  </div>
  <p class="note">疊加不是單純相加。例如資料庫中的台灣產創條例 10-2 研發投資抵減，官方條件寫明「支出須減除政府補助」；美國聯邦補助也有成本不得重複列報的規定。實際可否並用，以各計畫官方須知為準。</p>`;
}

const rng = (cur, x) => (x.lo === x.hi ? fmtMoney(cur, x.hi) : `${fmtMoney(cur, x.lo)}～${fmtMoney(cur, x.hi)}`);

function render() {
  const r = estimateV4(db, sel, asOf);
  const box = $("result");
  box.hidden = false;
  if (!r.count) {
    box.innerHTML = `<div class="empty">此條件下資料庫沒有可能相關的計畫（已排除已截止者）。可改選「台灣＋美國」或放寬資金類型再試。資料庫共 ${db.count} 筆，不是完整清單。</div>`;
    $("after-result").innerHTML = "";
    return;
  }
  const t = r.totals;
  const money = [];
  if (t.TWD.n) money.push(`<div class="kpi-v">${esc(rng("TWD", t.TWD))}</div><div class="kpi-s">台灣 ${t.TWD.n} 筆有寫明上限，單案上限加總</div>`);
  if (t.USD.n) money.push(`<div class="kpi-v">${esc(rng("USD", t.USD))}</div><div class="kpi-s">美國 ${t.USD.n} 筆有寫明上限，單案上限加總</div>`);
  if (!money.length) money.push(`<div class="kpi-v sm">${MISSING}</div><div class="kpi-s">符合的計畫皆未寫明單案上限</div>`);
  const near = r.nearest
    ? `<div class="kpi-v sm">${esc(r.nearest.deadline_iso)}</div><div class="kpi-s">${esc(r.nearest.name)}（剩 ${daysLeft(r.nearest, asOf)} 天）</div>`
    : `<div class="kpi-v sm">${MISSING}</div><div class="kpi-s">符合者皆無明確截止日</div>`;
  box.innerHTML = `
    <div class="res-head">
      <div><p class="kicker">你的免費結果</p><h3>找到 <span class="big">${r.count}</span> 筆可能相關的計畫</h3>
      <p class="muted">資料庫共 ${db.count} 筆 · 已排除 ${esc(asOf)} 前截止者 · 其中 ${r.within30} 筆 30 天內截止</p></div>
      <button class="btn btn-ghost" type="button" id="print">存成 PDF／列印</button>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="kpi-k">可能相關</div><div class="kpi-v">${r.count}</div><div class="kpi-s">${Object.keys(TYPE_ZH).filter((k) => r.lanes[k].length).map((k) => `${TYPE_ZH[k]} ${r.lanes[k].length}`).join(" · ")}</div></div>
      <div class="kpi"><div class="kpi-k">已寫明上限的金額（幣別分開）</div>${money.join("")}<div class="kpi-s muted">另 ${r.noCap} 筆未寫明上限、為稅抵免或非現金，不計入。這是「全部申請到頂」的理論值，不代表會核准。</div></div>
      <div class="kpi"><div class="kpi-k">最近截止</div>${near}</div>
    </div>
    <h4 class="sub">資金疊加路徑</h4>
    ${lanesHtml(r)}
    <h4 class="sub">逐筆結果（全部免費顯示，依截止日排序；前 3 筆已展開）</h4>
    <div class="progs">${r.matched.map(progRow).join("")}</div>`;
  $("print").onclick = () => window.print();
  renderAfter(r);
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAfter(r) {
  $("after-result").innerHTML = `
  <section class="sec" id="next">
    <div class="wrap">
      <p class="kicker">看完結果之後</p>
      <h2>需要有人幫你逐條核對時，再考慮付費</h2>
      <p class="sec-lead">上面的 ${r.count} 筆結果都是免費的。付費內容是「人工深度核對」，下面先給你看報告長什麼樣子（示意資料）。</p>
      <div class="report">
        <div class="report-h"><b>深度報告預覽</b><span class="tag">示意資料</span></div>
        <table class="rp">
          <thead><tr><th>計畫</th><th>資格逐條核對</th><th>自籌款試算</th><th>文件清單</th><th>建議送件順序</th></tr></thead>
          <tbody>${r.matched.slice(0, 3).map((p, i) => `<tr><td>${esc(p.name)}</td><td class="blur">○ ○ ○ ✓ ✓</td><td class="blur">NT$ ○○○ 萬</td><td class="blur">○ 項</td><td class="blur">第 ${i + 1} 順位</td></tr>`).join("")}</tbody>
        </table>
        <p class="muted">模糊欄位為示意，不是試算結果；正式報告由人工依官方須知逐條填寫。</p>
      </div>
      <div class="plans">
        <article class="plan">
          <h3>免費試算</h3><div class="price">NT$0</div>
          <ul><li>你剛剛用的全部功能</li><li>逐筆官方連結與查證日</li><li>疊加路徑與截止提醒</li></ul>
          <a class="btn btn-ghost btn-block" href="#try">再試一次</a>
        </article>
        <article class="plan">
          <h3>資格評估報告</h3><div class="price">US$990 <small>【假設】定價待確認</small></div>
          <ul><li>依你的條件逐條核對資格</li><li>自籌款與時程試算</li><li>固定價格，不收成功費</li></ul>
          <button class="btn btn-primary btn-block js-demo" type="button">預約 15 分鐘說明（示範）</button>
        </article>
        <article class="plan">
          <h3>申請準備包</h3><div class="price">US$4,900 <small>【假設】定價待確認</small></div>
          <ul><li>含資格評估報告</li><li>申請文件清單與草稿大綱</li><li>交付前由人工審閱</li></ul>
          <button class="btn btn-ghost btn-block js-demo" type="button">預約 15 分鐘說明（示範）</button>
        </article>
      </div>
      <p class="note center">示範頁不收費、不收資料；按鈕只會跳出說明視窗。送件由企業自行提出，我們不保證核准。</p>
    </div>
  </section>`;
  document.querySelectorAll(".js-demo").forEach((b) => (b.onclick = () => $("demo-dialog").showModal()));
}

async function main() {
  asOf = getAsOf();
  const res = await fetch(new URL("../data/programs.json", import.meta.url));
  db = await res.json();
  paintStats();
  heroPreview();
  const sectors = sectorOptions(db).map((o) => ({ value: o.value, label: o.label.replace(/（S\d）$/, "") }));
  chips($("q-sector"), [...sectors, { value: "all", label: "全部產業" }], "sector");
  const regions = [{ value: "all", label: "台灣＋美國" }, ...regionOptions(db)];
  chips($("q-region"), regions, "region");
  chips($("q-size"), SIZE_OPTIONS.map((o) => ({ value: o.value, label: o.label.replace("（排除限中小企業的計畫）", "") })), "size");
  chips($("q-type"), Object.entries(TYPE_ZH).map(([value, label]) => ({ value, label })), "types", true);
  $("run").onclick = render;
  $("dlg-close").onclick = () => $("demo-dialog").close();
  if (new URLSearchParams(location.search).has("run")) render();
}

main().catch((e) => {
  $("result").hidden = false;
  $("result").innerHTML = `<div class="empty">資料載入失敗：${esc(e.message)}</div>`;
});
