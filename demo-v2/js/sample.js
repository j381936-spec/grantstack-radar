/** Fictional sample company — clearly labeled in the UI. Not a real client. */
export const SAMPLE_COMPANY = {
  isSample: true,
  company: "青禾示例科技股份有限公司（Horizon Exemplar Tech Co., Ltd.）",
  country: "TW",
  location: "新竹市",
  targetUsState: "Texas",
  industry: "S1",
  stage: "rd_expansion",
  headcount: "50-199",
  project:
    "【虛構情境】在新竹開發先進封裝與 AI 加速模組，並規劃於德州或亞利桑那設立封測產線。此為示範用假資料，並非真實公司或真實計畫。",
  product: "eligibility_990"
};

export const PRODUCTS = {
  eligibility_990: {
    id: "eligibility_990",
    priceUsd: 990,
    nameZh: "台美補助資格評估報告",
    nameEn: "Taiwan × US Grant Eligibility Report",
    blurbZh: "依你填的國家、產業與地區，比對資料庫中的計畫，產出附官方來源的資格評估報告。示範為即時產生；正式商品標示於 48 小時內交付。",
    blurbEn: "Matches your country, sector and location against the program database and produces a source-linked eligibility report. This demo generates instantly; the paid product is described as delivery within 48 hours."
  },
  prep_4900: {
    id: "prep_4900",
    priceUsd: 4900,
    nameZh: "完整申請準備包",
    nameEn: "Full Application Prep Pack",
    blurbZh: "含資格評估，外加申請準備草稿大綱。示範只產生草稿級大綱；正式商品標示為草稿級、交付前須經賣方審閱。",
    blurbEn: "Includes the eligibility report plus a draft-grade application outline. In this demo the outline is generated on the page; the paid product is described as draft-grade and reviewed by the seller before delivery."
  }
};

export const INDUSTRIES = [
  { id: "S1", zh: "AI 與半導體", en: "AI & Semiconductors" },
  { id: "S2", zh: "能源、儲能與 IRA 潔淨能源", en: "Energy, Storage & IRA Clean Energy" },
  { id: "S3", zh: "生技與醫材", en: "Biotech & MedTech" },
  { id: "S4", zh: "美國工程、回流與國防", en: "US Engineering, Reshoring & Defense" },
  { id: "S5", zh: "太空、機器人與量子", en: "Space, Robotics & Quantum" },
  { id: "S6", zh: "AI 金融與量化研發", en: "AI Finance & Quant R&D" }
];

export const STAGES = [
  { id: "idea", zh: "構想／尚未立案", en: "Idea / not yet incorporated" },
  { id: "rd_expansion", zh: "研發中，規劃擴產或赴美", en: "R&D, planning expansion or a US site" },
  { id: "pilot", zh: "試產／示範場域", en: "Pilot / demonstration" },
  { id: "production", zh: "量產或營運中", en: "In production or operating" }
];

export const HEADCOUNTS = [
  { id: "1-9", zh: "1–9 人", en: "1–9 employees" },
  { id: "10-49", zh: "10–49 人", en: "10–49 employees" },
  { id: "50-199", zh: "50–199 人", en: "50–199 employees" },
  { id: "200+", zh: "200 人以上", en: "200+ employees" }
];

export const TW_LOCATIONS = [
  "基隆市","台北市","新北市","桃園市","新竹市","新竹縣","苗栗縣","台中市","彰化縣","南投縣",
  "雲林縣","嘉義市","嘉義縣","台南市","高雄市","屏東縣","宜蘭縣","花蓮縣","台東縣","澎湖縣","金門縣","連江縣"
];

export const US_STATES = [
  "Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia",
  "Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland",
  "Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey",
  "New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina",
  "South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming","District of Columbia"
];
