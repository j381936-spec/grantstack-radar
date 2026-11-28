import { INDUSTRIES, STAGES, HEADCOUNTS, PRODUCTS } from "./sample.js";

const STORAGE_KEY = "gsr_demo_order_v1";

export function lang() {
  return localStorage.getItem("gsr_demo_lang") === "en" ? "en" : "zh";
}

export function setLang(next) {
  localStorage.setItem("gsr_demo_lang", next === "en" ? "en" : "zh");
  document.documentElement.lang = next === "en" ? "en" : "zh-Hant";
}

export function t(zh, en) {
  return lang() === "en" ? en : zh;
}

export function saveOrder(order) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(order));
}

export function loadOrder() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearOrder() {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function labelOf(list, id) {
  const row = list.find((x) => x.id === id);
  if (!row) return id || "—";
  return lang() === "en" ? row.en : row.zh;
}

export function industryName(id) {
  return labelOf(INDUSTRIES, id);
}

export function stageName(id) {
  return labelOf(STAGES, id);
}

export function headcountName(id) {
  return labelOf(HEADCOUNTS, id);
}

export function productMeta(id) {
  return PRODUCTS[id] || PRODUCTS.eligibility_990;
}

export function applyChrome() {
  document.documentElement.lang = lang() === "en" ? "en" : "zh-Hant";
  const banner = document.getElementById("demo-banner");
  if (banner) {
    banner.innerHTML = lang() === "en"
      ? 'DEMO — no real payment, no charges, not a live checkout. <span>Sample data only.</span>'
      : 'DEMO — 不會扣款、未接真金流，這不是正式結帳。<span>僅供示範。</span>';
  }
  const btn = document.getElementById("lang-toggle");
  if (btn) {
    btn.textContent = lang() === "en" ? "中文" : "EN";
    btn.onclick = () => {
      setLang(lang() === "en" ? "zh" : "en");
      location.reload();
    };
  }
}

export function fillSelect(el, items, value, labelFn) {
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
