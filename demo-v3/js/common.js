import { MISSING, jurLabel } from "./match.js";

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

export function programCard(p, cls = "") {
  const url = p.official_url
    ? `<a href="${esc(p.official_url)}" target="_blank" rel="noopener noreferrer">${esc(p.official_url)}</a>`
    : MISSING;
  const dl = (k, v) => `<dt>${k}</dt><dd>${esc(val(v))}</dd>`;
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
      ${dl("資料查證日", p.source_verified_date)}
    </dl>
  </article>`;
}
