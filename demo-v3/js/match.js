/** Pure calculation for the free estimator. No DOM. Runs in the browser and in Node.
 *  Every number comes from data/programs.json (copy of db/programs_tw_us_v1.json). */

export const MISSING = "資料庫未載明";

/* Display names only; the option VALUES come from the database fields (sector_id, jurisdiction). */
const SECTOR_ZH = {
  S1: "AI 算力與半導體供應鏈",
  S2: "能源、儲能與美國潔淨能源稅抵免",
  S3: "生技、精準醫療與醫材",
  S4: "美國工程、製造回流與國防軍民兩用",
  S5: "太空、機器人與量子",
  S6: "AI 金融與量化研發"
};
const JUR_ZH = {
  Taiwan: "台灣",
  "US-Federal": "美國聯邦",
  "US-Texas": "美國德州",
  "US-Arizona": "美國亞利桑那州"
};

/* Company size is NOT a structured field in the database. It is derived from the
 * eligibility_summary text: wording that limits the program to SBA / SBIR / STTR /
 * 中小企業 / 小型企業 marks it "small-business only". */
export const SMALL_ONLY_RE = /SBA|SBIR|STTR|中小企業|小型企業/;
export const SIZE_OPTIONS = [
  { value: "any", label: "不限／不確定" },
  { value: "sme", label: "中小企業或小型企業" },
  { value: "large", label: "大型企業（排除限中小企業的計畫）" }
];

export function isSmallOnly(p) {
  return SMALL_ONLY_RE.test(p.eligibility_summary || "");
}

export function isStateJur(j) {
  return typeof j === "string" && j.startsWith("US-") && j !== "US-Federal";
}

export function sectorOptions(db) {
  return Object.keys(db.sectors).map((id) => ({
    value: id,
    label: `${SECTOR_ZH[id] || db.sectors[id]}（${id}）`
  }));
}

export function regionOptions(db) {
  const seen = [];
  for (const p of db.programs) if (!seen.includes(p.jurisdiction)) seen.push(p.jurisdiction);
  const order = ["Taiwan", "US-Federal"];
  seen.sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  return seen.map((j) => ({
    value: j,
    label: isStateJur(j) ? `${JUR_ZH[j] || j}（含美國聯邦計畫）` : JUR_ZH[j] || j
  }));
}

export function jurLabel(j) {
  return JUR_ZH[j] || j || MISSING;
}

/* ---------- amount caps ---------- */
const UNIT = { 萬: 1e4, 億: 1e8, M: 1e6 };
const CAP_RE = /(?:≤|不超過|最高|可得)[^\d；;。（(]{0,10}?(NT\$|US\$)\s*([\d,]+(?:\.\d+)?)\s*(萬|億|M)?/g;
const OR_RE = /或(NT\$|US\$)\s*([\d,]+(?:\.\d+)?)\s*(萬|億|M)?/g;

function toNum(num, unit) {
  return parseFloat(num.replace(/,/g, "")) * (UNIT[unit] || 1);
}

/** Explicit per-project caps written in `amount` (≤ / 不超過 / 最高 / 可得 + NT$ or US$).
 *  Tax credits and text without an explicit cap return null (counted as "金額未載明上限"). */
export function parseCaps(p) {
  if (p.funding_type === "tax_credit") return null;
  const text = p.amount || "";
  const caps = { TWD: [], USD: [] };
  for (const re of [CAP_RE, OR_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      caps[m[1] === "NT$" ? "TWD" : "USD"].push(toNum(m[2], m[3]));
    }
  }
  if (!caps.TWD.length && !caps.USD.length) return null;
  const out = {};
  for (const cur of ["TWD", "USD"]) {
    if (caps[cur].length) out[cur] = { lo: Math.min(...caps[cur]), hi: Math.max(...caps[cur]) };
  }
  return out;
}

/* ---------- dates ---------- */
export function todayIso(now = new Date()) {
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, "0"), d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ---------- main calculation ---------- */
export function estimate(db, sel, asOf) {
  const programs = db.programs;
  const matched = programs.filter((p) => {
    if (sel.sector !== "all" && p.sector_id !== sel.sector) return false;
    if (sel.region !== "all") {
      if (isStateJur(sel.region)) {
        if (p.jurisdiction !== sel.region && p.jurisdiction !== "US-Federal") return false;
      } else if (p.jurisdiction !== sel.region) return false;
    }
    if (sel.size === "large" && isSmallOnly(p)) return false;
    if (p.deadline_iso && p.deadline_iso < asOf) return false; // already closed
    return true;
  });

  const totals = { TWD: { n: 0, lo: 0, hi: 0 }, USD: { n: 0, lo: 0, hi: 0 } };
  let noCap = 0;
  for (const p of matched) {
    const caps = parseCaps(p);
    if (!caps) { noCap++; continue; }
    for (const cur of Object.keys(caps)) {
      totals[cur].n++;
      totals[cur].lo += caps[cur].lo;
      totals[cur].hi += caps[cur].hi;
    }
  }

  const dated = matched.filter((p) => p.deadline_iso).sort((a, b) => a.deadline_iso.localeCompare(b.deadline_iso) || a.id.localeCompare(b.id));
  const undated = matched.filter((p) => !p.deadline_iso).sort((a, b) => a.id.localeCompare(b.id));
  const ranked = [...dated, ...undated];
  return {
    asOf,
    count: matched.length,
    matched: ranked,
    totals,
    noCap,
    nearest: dated.length ? dated[0] : null,
    top: ranked.slice(0, 3)
  };
}

/* ---------- formatting ---------- */
export function fmtMoney(cur, n) {
  const f = (x) => Math.round(x).toLocaleString("en-US");
  if (cur === "TWD") return `NT$${f(n)}`;
  return `US$${f(n)}`;
}

/* ---------- stats for the pain section (all from the database) ---------- */
export function dbStats(db, asOf) {
  const progs = db.programs;
  const orgs = new Set(progs.map((p) => p.sponsor_org)).size;
  const jurs = new Set(progs.map((p) => p.jurisdiction)).size;
  const d0 = new Date(asOf + "T00:00:00Z").getTime();
  const within = (p, days) => p.deadline_iso && p.deadline_iso >= asOf && (new Date(p.deadline_iso + "T00:00:00Z").getTime() - d0) / 86400000 <= days;
  return {
    total: progs.length,
    orgs,
    jurs,
    within30: progs.filter((p) => within(p, 30)).length,
    noDeadline: progs.filter((p) => !p.deadline_iso).length,
    coFunding: progs.filter((p) => String(p.co_funding_ratio || "").startsWith("自籌")).length,
    presentation: progs.filter((p) => String(p.requires_presentation || "").startsWith("需要")).length,
    presentationUnknown: progs.filter((p) => p.requires_presentation === "官方未公告").length
  };
}

export const DISCLAIMERS = [
  "本報告僅供資訊參考，不構成法律、稅務、會計、投資或財務建議，也不保證任何補助、稅抵免、融資或合約會被核准。",
  "送件與申報須由客戶自行向主管機關提出，並以官方網址最新公告為準。",
  "費用為固定價格，不以核准、撥款或抵減金額為條件，也不是成功費。",
  "此類固定費用不得列為美國聯邦補助的可報銷成本，也不得以聯邦補助款支付（參照 2 CFR § 200.459）。",
  "就美國聯邦採購合約，不得以或有費用聘人爭取或取得合約（參照 FAR 52.203-5）。",
  "本服務不是代為準備或簽署美國稅務申報（參照 Treasury Circular 230）。",
  "示範報告依 2026-11-28 匯出的 41 筆資料庫產生，不是完整清單，也可能已過時。"
];

export const PRODUCTS = {
  eligibility_990: {
    id: "eligibility_990",
    priceUsd: 990,
    nameZh: "台美補助資格評估報告",
    blurbZh: "依你選的產業、規模與地區，比對資料庫中的計畫，產出附官方來源的資格評估報告。示範為即時產生；正式商品標示於 48 小時內交付。"
  },
  prep_4900: {
    id: "prep_4900",
    priceUsd: 4900,
    nameZh: "完整申請準備包",
    blurbZh: "含資格評估，外加申請準備草稿大綱。示範只產生草稿級大綱；正式商品標示為草稿級、交付前須經賣方審閱。"
  }
};
