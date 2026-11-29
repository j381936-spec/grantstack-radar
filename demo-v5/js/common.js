import { MISSING, jurLabel, classifyEligibility, fundingKind, presentationKind, deadlineDisplay, verifiedDate } from "./match.js";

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
  return `<div class="clause-box"><p class="clause-kicker">逐條資格比對（依資格摘要；符合／不符只判斷你選擇的規模）</p>
    <ul class="clause-list">${rows.map((c) => `<li class="st-${esc(c.status)}"><span class="tag-status">${esc(c.status)}</span><span>${esc(c.text)}（${esc(c.reason)}）</span></li>`).join("")}</ul>
  </div>`;
}

function stackList(notes) {
  if (!notes || !notes.length) return "";
  return `<div class="stack-box"><p class="clause-kicker">能不能一起用（只用資料裡已寫明的規定）</p>
    ${notes.map((n) => `<p class="stack-line st-${esc(n.status)}"><span class="tag-status">${esc(n.status)}</span> ${esc(n.text)}</p>`).join("")}
  </div>`;
}

export function stackingSummaryHtml(hints) {
  if (!hints || !hints.summary || !hints.summary.length) return "";
  return `<div class="stack-summary">
    <h3>同一個案能不能一起用</h3>
    <p class="calc-method">只用資料裡金額或風險註記已明寫的規定。沒寫明的組合顯示「需確認」，不推測。</p>
    <ul>${hints.summary.map((n) => `<li class="st-${esc(n.status)}"><span class="tag-status">${esc(n.status)}</span> ${esc(n.text)}</li>`).join("")}</ul>
  </div>`;
}

export function programTags(p) {
  const fund = fundingKind(p);
  const pres = presentationKind(p);
  const dl = deadlineDisplay(p);
  return `<ul class="prog-tags">
    <li class="tag-fund tag-${esc(fund.key)}">${esc(fund.label)}</li>
    <li class="tag-pres tag-${esc(pres.key)}">${esc(pres.label)}</li>
    <li class="tag-deadline">截止日：${esc(dl)}</li>
  </ul>`;
}

export function programCard(p, cls = "", opts = {}) {
  const url = p.official_url
    ? `<a href="${esc(p.official_url)}" target="_blank" rel="noopener noreferrer">${esc(p.official_url)}</a>`
    : MISSING;
  const dl = (k, v) => `<dt>${k}</dt><dd>${esc(val(v))}</dd>`;
  const clauses = clauseList(p, opts.sel);
  const stack = stackList(opts.stackNotes);
  const verified = verifiedDate(p);
  return `<article class="prog ${cls}" data-id="${esc(p.id)}">
    <h3>${esc(p.name)}</h3>
    ${programTags(p)}
    <dl>
      ${dl("機關", p.sponsor_org)}
      ${dl("管轄", jurLabel(p.jurisdiction))}
      ${dl("金額或補助內容", p.amount)}
      ${dl("截止日", p.deadline_text || p.deadline_iso || "未載明")}
      ${dl("自備款／自籌比例", p.co_funding_ratio)}
      ${dl("是否需簡報", p.requires_presentation)}
      ${dl("資格摘要", p.eligibility_summary)}
      <dt>官方連結</dt><dd>${url}</dd>
      ${dl("最後核對官方原文", verified)}
    </dl>
    <p class="verify-basis">「最後核對官方原文」是我們最後一次核對該筆官方網頁的日期，不是另外編的。</p>
    ${clauses}
    ${stack}
  </article>`;
}
