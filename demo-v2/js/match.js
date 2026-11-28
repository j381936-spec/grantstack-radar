/** Pure matching + report text. No DOM. Usable in the browser and in Node. */

const AS_OF = "2026-11-28";

const OWNERSHIP_RE = /13\s*CFR\s*121\.702|SBA|持股|美籍|永久居民|永居|台資|陸資|ownership|owned by|U\.?S\.?\s+citizen|small business concern|SBIR|STTR/i;

function parseIso(iso) {
  if (!iso) return null;
  const m = String(iso).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function daysUntil(iso, asOf = AS_OF) {
  const d = parseIso(iso);
  const t = parseIso(asOf);
  if (!d || !t) return null;
  return Math.round((d - t) / 86400000);
}

export function flagsFor(program, asOf = AS_OF) {
  const flags = [];
  const days = daysUntil(program.deadline_iso, asOf);
  if (days !== null && days < 0) flags.push({ id: "expired", zh: "已截止", en: "Expired", kind: "risk" });
  if (program.status_as_of === "closing_soon" || (days !== null && days >= 0 && days <= 30)) {
    flags.push({ id: "closing_soon", zh: "即將截止／即將到期", en: "Closing soon", kind: "warn" });
  }
  if (program.status_as_of === "pre_release") flags.push({ id: "pre_release", zh: "尚未正式開放", en: "Pre-release / not yet open", kind: "warn" });
  if (program.status_as_of === "官方未公告") flags.push({ id: "unannounced", zh: "時程或資格官方未公告", en: "Timeline or eligibility not yet announced", kind: "info" });
  const blob = `${program.eligibility_summary || ""} ${program.notes_risks || ""}`;
  if (OWNERSHIP_RE.test(blob)) flags.push({ id: "ownership_limits", zh: "有持股／國籍或陸資限制", en: "Ownership / nationality limits", kind: "risk" });
  const pres = String(program.requires_presentation || "");
  if (/需要/.test(pres) && !/不適用|未公告|未要求|否（/.test(pres)) {
    flags.push({ id: "presentation", zh: "可能需要簡報或出席審查", en: "Presentation may be required", kind: "info" });
  }
  const jur = program.jurisdiction || "";
  if (jur.startsWith("US")) flags.push({ id: "us_entity", zh: "通常需要美國實體或符合美方資格", en: "Typically needs a US entity or US eligibility", kind: "info" });
  if (jur === "Taiwan") flags.push({ id: "tw_entity", zh: "通常需要台灣登記實體", en: "Typically needs a Taiwan-registered entity", kind: "info" });
  return flags;
}

function stateJurisdiction(state) {
  if (!state) return null;
  const s = String(state).trim().toLowerCase();
  if (s === "arizona" || s === "az") return "US-Arizona";
  if (s === "texas" || s === "tx") return "US-Texas";
  return null;
}

/**
 * Match programs by sector + geography.
 * Taiwan applicants: all Taiwan programs in the sector + US federal + selected US state (if any).
 * US applicants: US federal + selected state + Taiwan programs in the sector (cross-border counterparts).
 * Location (county/city) is recorded but the current 41-row database has no county-level programs.
 */
export function matchPrograms(db, intake, asOf = AS_OF) {
  const sectorId = intake.industry;
  const country = intake.country === "US" ? "US" : "TW";
  const stateJur = stateJurisdiction(country === "US" ? intake.location : intake.targetUsState);
  const programs = (db.programs || []).filter((p) => {
    const inSector = p.sector_id === sectorId || (Array.isArray(p.sectors_secondary) && p.sectors_secondary.includes(sectorId));
    if (!inSector) return false;
    const j = p.jurisdiction;
    if (j === "US-Federal") return true;
    if (j === "Taiwan") return true;
    if (stateJur && j === stateJur) return true;
    return false;
  });

  const ranked = programs.map((p) => {
    const flags = flagsFor(p, asOf);
    let rank = 0;
    if (country === "TW" && p.jurisdiction === "Taiwan") rank += 20;
    if (country === "US" && p.jurisdiction === "US-Federal") rank += 16;
    if (stateJur && p.jurisdiction === stateJur) rank += 24;
    if (flags.some((f) => f.id === "expired")) rank -= 50;
    if (flags.some((f) => f.id === "closing_soon")) rank += 8;
    return { program: p, flags, rank };
  });
  ranked.sort((a, b) => b.rank - a.rank || String(a.program.name).localeCompare(String(b.program.name), "zh-Hant"));
  return {
    asOf,
    country,
    stateJur,
    sectorId,
    matched: ranked,
    unmatchedNote: {
      zh: "比對範圍是資料庫中該產業的台灣計畫、美國聯邦計畫，以及你選的美國州計畫（目前庫內僅有亞利桑那與德州的州級計畫）。縣市／郡層級目前沒有獨立列檔。未列計畫不代表不存在。",
      en: "Matches are Taiwan programs, US federal programs, and programs for the US state you selected in this sector (the current file only has Arizona and Texas at state level). County or city-level programs are not listed separately. Absence from this list does not mean no program exists."
    }
  };
}

export function industryLabel(id, industries, lang) {
  const row = (industries || []).find((s) => s.id === id);
  if (!row) return id;
  return lang === "en" ? row.en : row.zh;
}

function flagLine(flags, lang) {
  if (!flags.length) return lang === "en" ? "None flagged." : "未另外標示。";
  return flags.map((f) => (lang === "en" ? f.en : f.zh)).join(lang === "en" ? "; " : "；");
}

export function programToMarkdown(item, lang) {
  const p = item.program;
  const L = (zh, en) => (lang === "en" ? en : zh);
  const lines = [];
  lines.push(`### ${p.name}`);
  lines.push("");
  lines.push(`- ${L("機關", "Sponsor")}: ${p.sponsor_org || "—"}`);
  lines.push(`- ${L("管轄", "Jurisdiction")}: ${p.jurisdiction || "—"}`);
  lines.push(`- ${L("類型", "Type")}: ${p.funding_type || "—"}`);
  lines.push(`- ${L("金額或補助內容", "Amount")}: ${p.amount || "—"}`);
  lines.push(`- ${L("截止／窗口", "Deadline / window")}: ${p.deadline_text || p.deadline_iso || "—"}`);
  lines.push(`- ${L("自籌／配合款", "Co-funding")}: ${p.co_funding_ratio || "—"}`);
  lines.push(`- ${L("是否需簡報", "Presentation")}: ${p.requires_presentation || "—"}`);
  lines.push(`- ${L("資格摘要", "Eligibility notes")}: ${p.eligibility_summary || "—"}`);
  if (p.notes_risks) lines.push(`- ${L("風險或提醒", "Risks / notes")}: ${p.notes_risks}`);
  lines.push(`- ${L("標示", "Flags")}: ${flagLine(item.flags, lang)}`);
  lines.push(`- ${L("官方網址", "Official URL")}: ${p.official_url || "—"}`);
  lines.push(`- ${L("資料查證日", "Source verified")}: ${p.source_verified_date || "—"}`);
  lines.push("");
  return lines.join("\n");
}

export const DISCLAIMERS = {
  zh: [
    "本報告僅供資訊參考，不構成法律、稅務、會計、投資或財務建議，也不保證任何補助、稅抵免、融資或合約會被核准。",
    "送件與申報須由客戶自行向主管機關提出，並以官方網址最新公告為準。",
    "費用為固定價格，不以核准、撥款或抵減金額為條件，也不是成功費。",
    "此類固定費用不得列為美國聯邦補助的可報銷成本，也不得以聯邦補助款支付（參照 2 CFR § 200.459）。",
    "就美國聯邦採購合約，不得以或有費用聘人爭取或取得合約（參照 FAR 52.203-5）。",
    "本服務不是代為準備或簽署美國稅務申報（參照 Treasury Circular 230）。",
    "示範報告依 2026-11-28 匯出的 41 筆資料庫產生，不是完整清單，也可能已過時。"
  ],
  en: [
    "This report is for information only. It is not legal, tax, accounting, investment or financial advice, and it does not guarantee that any grant, tax credit, financing or contract will be awarded.",
    "The customer must submit applications and filings themselves. Always re-check the official URL before applying.",
    "Fees are fixed-price. They are not contingent on an award, disbursement or credit amount, and they are not a success fee.",
    "These fixed fees must not be charged to, budgeted in, or used as cost-share for a US federal award (see 2 CFR § 200.459).",
    "For US federal procurement contracts, contingent fees to obtain a contract are restricted (see FAR 52.203-5).",
    "This is not tax-return preparation or signing (see Treasury Circular 230).",
    "This demo report is generated from a 41-program database exported on 2026-11-28. It is not a complete inventory and may be out of date."
  ]
};

export function renderMarkdown(intake, result, meta, lang) {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const productName = meta.productName;
  const lines = [];
  lines.push(`# ${L("台美補助資格評估報告（示範）", "Taiwan × US Grant Eligibility Report (demo)")}`);
  lines.push("");
  lines.push(`> ${L("這是示範報告，不是正式交付件。資料標示為範例／虛構時，不得當成真實客戶檔。", "This is a demo report, not a paid deliverable. If the intake is labeled fictional, do not treat it as a real client file.")}`);
  lines.push("");
  lines.push(`## ${L("訂單與公司資料", "Order and company")}`);
  lines.push("");
  if (intake.isSample) lines.push(`- **${L("範例資料／虛構公司", "Sample data / fictional company")}**`);
  lines.push(`- ${L("公司", "Company")}: ${intake.company}`);
  lines.push(`- ${L("國家", "Country")}: ${intake.country === "US" ? L("美國", "United States") : L("台灣", "Taiwan")}`);
  lines.push(`- ${L("所在地", "Location")}: ${intake.location || "—"}`);
  if (intake.targetUsState) lines.push(`- ${L("目標美國州", "Target US state")}: ${intake.targetUsState}`);
  lines.push(`- ${L("產業", "Industry")}: ${meta.industryLabel}`);
  lines.push(`- ${L("階段", "Stage")}: ${meta.stageLabel}`);
  lines.push(`- ${L("人數帶", "Headcount band")}: ${meta.headcountLabel}`);
  lines.push(`- ${L("商品", "Product")}: ${productName} (US$${meta.priceUsd.toLocaleString("en-US")})`);
  lines.push(`- ${L("比對基準日", "As-of date")}: ${result.asOf} (Asia/Taipei)`);
  lines.push("");
  lines.push(`## ${L("計畫說明", "Project")}`);
  lines.push("");
  lines.push(intake.project || "—");
  lines.push("");
  lines.push(`## ${L("比對結果", "Matches")}`);
  lines.push("");
  lines.push(lang === "en" ? result.unmatchedNote.en : result.unmatchedNote.zh);
  lines.push("");
  lines.push(`${L("共", "Total")} ${result.matched.length} ${L("筆符合本次產業與地區條件的計畫。", "program(s) matched this sector and geography.")}`);
  lines.push("");
  const tw = result.matched.filter((x) => x.program.jurisdiction === "Taiwan");
  const us = result.matched.filter((x) => x.program.jurisdiction !== "Taiwan");
  if (tw.length) {
    lines.push(`## ${L("台灣側", "Taiwan")}`);
    lines.push("");
    tw.forEach((item) => lines.push(programToMarkdown(item, lang)));
  }
  if (us.length) {
    lines.push(`## ${L("美國側", "United States")}`);
    lines.push("");
    us.forEach((item) => lines.push(programToMarkdown(item, lang)));
  }
  if (meta.includePrepOutline) {
    lines.push(`## ${L("申請準備包草稿大綱（示範）", "Application prep pack outline (demo)")}`);
    lines.push("");
    lines.push(L(
      "以下只是示範用的草稿級大綱，不是完整申請文件，也不能代替官方表格。正式商品會在賣方審閱後再交付。",
      "This is a draft-grade outline for the demo only. It is not a complete application and does not replace official forms. The paid product is described as being reviewed by the seller before delivery."
    ));
    lines.push("");
    lines.push(L("1. 資格檢核表：逐項對照官方資格、持股與實體所在地、截止日與簡報要求。", "1. Eligibility checklist: official criteria, ownership and entity location, deadlines, and presentation requirements."));
    lines.push(L("2. 應備文件清單：依各計畫 official checklist／申請須知列出，缺漏處標為待補。", "2. Document list: taken from each program’s official checklist, with gaps marked as to-be-provided."));
    lines.push(L("3. 申請書大綱：背景、技術或投資內容、時程與預算架構（不含代替客戶簽署或送件）。", "3. Application outline: background, technical or investment content, schedule and budget structure (no filing or signature on the customer’s behalf)."));
    lines.push(L("4. 送件順序建議：只處理資料庫已載明的衝突或重複領取提醒，不新增未查證的規則。", "4. Suggested filing sequence: only conflicts or stacking notes already in the database; no unsourced rules."));
    lines.push("");
  }
  lines.push(`## ${L("重要聲明", "Disclaimers")}`);
  lines.push("");
  (lang === "en" ? DISCLAIMERS.en : DISCLAIMERS.zh).forEach((d) => lines.push(`- ${d}`));
  lines.push("");
  return lines.join("\n");
}
