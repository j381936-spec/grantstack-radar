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

/* Display order only: focus high-growth tracks first. No sectors or rows are removed. */
export const SECTOR_ORDER = ["S1", "S5", "S4", "S2", "S3", "S6"];

export function sectorOptions(db) {
  const ids = Object.keys(db.sectors);
  ids.sort((a, b) => {
    const ia = SECTOR_ORDER.indexOf(a), ib = SECTOR_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  return ids.map((id) => ({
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
  "費用為核准前收取的固定價格，不以核准、撥款或抵減金額為條件。",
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


/* ---------- eligibility clauses (conservative: only size can be auto-judged) ---------- */
export const SIZE_CLAUSE_RE = /SBA|SBIR|STTR|中小企業|小型企業/;

export function splitClauses(text) {
  return String(text || "")
    .split(/[；。]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Compare one eligibility_summary clause against the three calculator filters.
 *  符合 / 不符 only when the selected size clearly satisfies or contradicts a size rule.
 *  Everything else is 需確認 — we do not infer from region or sector alone. */
export function classifyClause(clause, sel) {
  const sizeClause = SIZE_CLAUSE_RE.test(clause);
  if (sizeClause && sel.size === "sme") {
    return { status: "符合", reason: "依你選擇的「中小企業或小型企業」" };
  }
  if (sizeClause && sel.size === "large") {
    return { status: "不符", reason: "你選擇「大型企業」，此條限定中小或小型企業" };
  }
  return { status: "需確認", reason: "本次試算條件不足以判斷此條" };
}

export function classifyEligibility(p, sel) {
  return splitClauses(p.eligibility_summary).map((text) => ({ text, ...classifyClause(text, sel) }));
}

/* ---------- stacking: only verbatim database wording ---------- */
const IIA10_IDS = ["tw-iia-10-1", "tw-iia-10-2"];

function blob(p) {
  return `${p.amount || ""} ${p.notes_risks || ""}`;
}

/** Build per-program and summary stacking notes from explicit DB text only. */
export function stackingHints(matched) {
  const ids = new Set(matched.map((p) => p.id));
  const byId = Object.fromEntries(matched.map((p) => [p.id, []]));
  const summary = [];
  const nameOf = (id) => (matched.find((p) => p.id === id) || {}).name || id;

  function add(id, text, status) {
    if (!byId[id]) byId[id] = [];
    byId[id].push({ text, status });
  }

  const twGrants = matched.filter((p) => p.jurisdiction === "Taiwan" && p.funding_type === "government_grant");
  const taxCredits = matched.filter((p) => p.funding_type === "tax_credit");

  if (ids.has("tw-biotech-act-credits")) {
    const counterparts = IIA10_IDS.filter((id) => ids.has(id));
    let text = "資料庫註記：「不得與產創條例第10條等重複抵減」。";
    if (counterparts.length) {
      text += ` 本次結果含：${counterparts.map(nameOf).join("、")}。是否構成重複抵減，須回官方條文確認，不在此推定。`;
    } else {
      text += " 本次結果未同時列出資料庫中的產創條例第10條之1／之2。與其他計畫可否併用，資料庫未另載明，需確認。";
    }
    add("tw-biotech-act-credits", text, "需確認");
    for (const id of counterparts) {
      add(id, "資料庫於「生技醫藥產業發展條例 租稅優惠」註記：「不得與產創條例第10條等重複抵減」。是否適用本案，須回官方條文確認。", "需確認");
    }
    summary.push({ text, status: "需確認" });

    const p = matched.find((x) => x.id === "tw-biotech-act-credits");
    if (p && blob(p).includes("須減除政府補助款") && twGrants.length) {
      const deduct = "資料庫註記：「須減除政府補助款」。若與本次政府補助用於同一研發支出，須依該註記扣除；是否為同一支出，需確認。本次政府補助：" + twGrants.map((x) => x.name).join("、") + "。";
      add("tw-biotech-act-credits", deduct, "需確認");
      summary.push({ text: deduct, status: "需確認" });
    }
  }

  if (ids.has("tw-iia-10-2")) {
    const p = matched.find((x) => x.id === "tw-iia-10-2");
    if (p && (blob(p).includes("減除政府補助") || blob(p).includes("領政府補助須扣除"))) {
      const others = twGrants.filter((x) => x.id !== "tw-iia-10-2");
      let text = "資料庫註記：「同一支出若領政府補助須扣除」（金額欄亦載「支出須減除政府補助款」）。此為扣除規則，不是禁止併用。";
      if (others.length) {
        text += " 若與本次列出的政府補助用於同一支出，須依該註記扣除：" + others.map((x) => x.name).join("、") + "。是否為同一支出，需確認。";
      } else {
        text += " 本次結果未同時列出其他台灣政府補助。";
      }
      add("tw-iia-10-2", text, "需確認");
      summary.push({ text, status: "需確認" });
    }
    if (p && (p.amount || "").includes("合併50%")) {
      const others = taxCredits.filter((x) => x.id !== "tw-iia-10-2");
      if (others.length) {
        const text = "資料庫金額欄載明：「合併50%」。與本次其他投資抵減併用時，資料庫載有合計上限；細節須回官方條文確認。其他抵減：" + others.map((x) => x.name).join("、") + "。";
        add("tw-iia-10-2", text, "需確認");
        summary.push({ text, status: "需確認" });
      }
    }
  }

  if (ids.has("tw-iia-10-1")) {
    const p = matched.find((x) => x.id === "tw-iia-10-1");
    if (p && (p.amount || "").includes("合併其他抵減≤50%")) {
      const others = taxCredits.filter((x) => x.id !== "tw-iia-10-1");
      if (others.length) {
        const text = "資料庫金額欄載明：「合併其他抵減≤50%」。與本次其他投資抵減併用時，資料庫載有合計上限。其他抵減：" + others.map((x) => x.name).join("、") + "。";
        add("tw-iia-10-1", text, "需確認");
        summary.push({ text, status: "需確認" });
      } else if (!byId["tw-iia-10-1"].length) {
        add("tw-iia-10-1", "資料庫金額欄載明：「合併其他抵減≤50%」。本次結果未同時列出其他投資抵減。", "需確認");
      }
    }
  }

  for (const p of matched) {
    if (!byId[p.id] || !byId[p.id].length) {
      add(p.id, "資料庫未載明本計畫與其他計畫可否疊加或是否須扣除，顯示需確認，不推測。", "需確認");
    }
  }

  if (!summary.length) {
    summary.push({ text: "本次列出的計畫之間，資料庫未載明可否疊加或是否須扣除。全部顯示需確認，不推測。", status: "需確認" });
  }

  return { byId, summary };
}


/* ---------- vernacular tags from existing database fields only ---------- */
export function fundingKind(p) {
  if (p.funding_type === "government_grant") return { key: "grant", label: "補助款" };
  if (p.funding_type === "tax_credit") return { key: "tax", label: "稅抵" };
  return { key: "other", label: "其他" };
}

export function presentationKind(p) {
  const raw = String(p.requires_presentation || "").trim();
  if (!raw || raw === "官方未公告") return { key: "unknown", label: "未載明是否要簡報或面試" };
  if (raw.startsWith("需要")) return { key: "yes", label: "要簡報或面試" };
  if (raw.startsWith("否") || raw.includes("免口頭簡報")) return { key: "no", label: "不用口頭簡報" };
  if (raw.startsWith("公告未要求")) return { key: "not-required", label: "公告未要求簡報" };
  if (raw.startsWith("不適用")) return { key: "na", label: "不適用簡報" };
  return { key: "unknown", label: "未載明是否要簡報或面試" };
}

export function deadlineDisplay(p) {
  // Short tag: prefer the ISO date. Full official wording stays in the card body.
  if (p.deadline_iso) return p.deadline_iso;
  const raw = String(p.deadline_text || "").trim();
  return raw || "未載明";
}

export function verifiedDate(p) {
  return String(p.source_verified_date || "").trim() || "未載明";
}
