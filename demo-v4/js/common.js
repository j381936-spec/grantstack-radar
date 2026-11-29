import { MISSING, jurLabel, classifyEligibility } from "./match.js";

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function val(v) {
  return v === undefined || v === null || String(v).trim() === "" ? MISSING : String(v);
}

export async function loadDb() {
  const res = await fetch(new URL("../data/programs.json", import.meta.url));
  if (!res.ok) throw new Error(`programs.json ${res.status}`);
  return res.json();
}

export function getAsOf(todayIso) {
  const q = new URLSearchParams(location.search).get("asof");
  return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : todayIso;
}

function clauseList(p, sel) {
  if (!sel) return "";
  const rows = classifyEligibility(p, sel);
  if (!rows.length) {
    return `<div class="clause-box"><p class="clause-kicker">逐條資格比對</p><p class="stack-line st-未知">資格摘要無分段文字，需確認。</p></div>`;
  }
  return `<div class="clause-box"><p class="clause-kicker">逐條資格比對（依資料庫資格摘要；符合／不符只判斷你選擇的規模）</p>
    <ul class="clause-list">${rows.map((c) => `<li class="st-${esc(c.status)}"><span class="tag-status">${esc(c.status)}</span><span>${esc(c.text)}（${esc(c.reason)}）</span></li>`).join("")}</ul>
  </div>`;
}

function stackList(notes) {
  if (!notes || !notes.length) return "";
  return `<div class="stack-box"><p class="clause-kicker">可疊加提示（只用資料庫已載明的規定）</p>
    ${notes.map((n) => `<p class="stack-line st-${esc(n.status)}"><span class="tag-status">${esc(n.status)}</span> ${esc(n.text)}</p>`).join("")}
  </div>`;
}

export function stackingSummaryHtml(hints) {
  if (!hints || !hints.summary || !hints.summary.length) return "";
  return `<div class="stack-summary">
    <h3>同一個案可疊加哪些補助</h3>
    <p class="calc-method">只用資料庫金額欄或風險註記已明載的疊加、不可重複或須扣除規定。未載明的組合顯示「需確認」，不推測。</p>
    <ul>${hints.summary.map((n) => `<li class="st-${esc(n.status)}"><span class="tag-status">${esc(n.status)}</span> ${esc(n.text)}</li>`).join("")}</ul>
  </div>`;
}

export function programCard(p, cls = "", opts = {}) {
  const url = p.official_url
    ? `<a href="${esc(p.official_url)}" target="_blank" rel="noopener noreferrer">${esc(p.official_url)}</a>`
    : MISSING;
  const dl = (k, v) => `<dt>${k}</dt><dd>${esc(val(v))}</dd>`;
  const clauses = clauseList(p, opts.sel);
  const stack = stackList(opts.stackNotes);
  return `<article class="prog ${cls}" data-id="${esc(p.id)}">
    <h3>${esc(p.name)}</h3>
    <dl>
      ${dl("機關", p.sponsor_org)}
      ${dl("管轄", jurLabel(p.jurisdiction))}
      ${dl("金額或補助內容", p.amount)}
      ${dl("截止日", p.deadline_text || p.deadline_iso)}
      ${dl("自備款／自籌比例", p.co_funding_ratio)}
      ${dl("是否需簡報", p.requires_presentation)}
      ${dl("資格摘要", p.eligibility_summary)}
      <dt>官方連結</dt><dd>${url}</dd>
      ${dl("查核日期", p.source_verified_date)}
    </dl>
    <p class="verify-basis">查核日期取自資料庫欄位 source_verified_date，不是另外編寫的日期。</p>
    ${clauses}
    ${stack}
  </article>`;
}
