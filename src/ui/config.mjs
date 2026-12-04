const fields = {
  speed: "設計速率 (km/h)", radius: "平曲線半徑 R (m)", maximumPct: "最大超高率 emax (%)",
  zone: "區位與氣候", angleDeg: "切線交角 Δ (°)", entrySpiralM: "入口緩和曲線長度 Ls (m)",
  exitSpiralM: "出口緩和曲線長度 Ls (m)", runoff: "超高漸變參數 (JSON)", crownPct: "正常路拱幅度 (%)",
  road: "路段類型", exemptionBasis: "免設超高基準", edgeOffsetM: "PGL 至最外側車道邊線 B (m)",
  laneWidthM: "單一車道寬 W (m)", startCrossfallPct: "起點橫坡 (%)",
  endCrossfallPct: "終點超高／橫坡 (%)", crownReversal: "正常與反向路拱間的區段",
  incomingPct: "起點縱坡 g₁ (%)", outgoingPct: "終點縱坡 g₂ (%)", lengthM: "實設長度 (m)",
  pviStationM: "PVI 樁號 (m)", pviElevationM: "PVI 高程 (m)", direction: "出入口",
  layout: "出入口型式", mainSpeed: "主線設計速率 (km/h)", rampPointSpeed: "匝道指定點可達速率 V′ (km/h)",
  gradePct: "加減速車道帶符號縱坡 (%)", laneCount: "匝道車道數",
  innerRadiusM: "行車道內緣半徑 (m)", lanes: "車道數", vehicle: "設計車種",
  sequence: "匝道排列", actualM: "實設值 (m)", roadGrade: "公路等級",
  innerShoulderM: "內側路肩 (m)", outerShoulderM: "外側路肩 (m)", tangentWidthM: "直線段行車道總寬 (m)",
  context: "檢核場景", clearanceM: "實設淨高 (m)", widthChangeM: "橫向寬度變化 (m)",
  before: "分匯流前的車道數", after: "分匯流後的車道數", speeds: "設計速率陣列 (km/h)",
  radiiM: "半徑陣列 (m)", noRunoff: "確認無超高漸變需求",
};

const zones = { "rural-no-ice": "鄉區 · 一般", "rural-ice": "鄉區 · 冰雪", urban: "市區" };
const runoff = { edgeOffsetM: 3.5, laneWidthM: 3.5, startCrossfallPct: -2, endCrossfallPct: 8 };
const horizontal = { speed: 80, radius: 250, maximumPct: 8, zone: "rural-no-ice", angleDeg: 35, entrySpiralM: 100, exitSpiralM: 80, runoff };
export const config = {
  horizontal: ["平曲線", "平面線形", horizontal, { zone: zones }],
  "spiral-matrix": ["R－A－Ls 矩陣", "平面線形", { speeds: [60, 80, 100], radiiM: [230, 400, 800], maximumPct: 8, zone: "rural-no-ice", runoff }, { zone: zones }],
  superelevation: ["超高率", "超高設計", { speed: 80, radius: 250, maximumPct: 8, crownPct: 2, zone: "rural-no-ice", road: "mainline", exemptionBasis: "recommended" }, { zone: zones, road: { mainline: "主線", ramp: "匝環道" }, exemptionBasis: { minimum: "容許最小值", recommended: "建議值" } }],
  runoff: ["超高漸變長度", "超高設計", { speed: 80, ...runoff, crownReversal: false }],
  vertical: ["豎曲線", "縱面線形", { speed: 80, incomingPct: -0.75, outgoingPct: 0.75, lengthM: 45, pviStationM: 1000, pviElevationM: 100 }],
  ramp: ["匝道分匯流", "匝道設計", { direction: "exit", layout: "parallel", mainSpeed: 80, rampPointSpeed: 40, gradePct: 0, laneCount: 1 }, { direction: { entry: "入口", exit: "出口" }, layout: { parallel: "平行式", direct: "直接式" }, laneCount: { 1: "單車道", 2: "雙車道" } }],
  "ramp-width": ["匝道寬度", "匝道設計", { innerRadiusM: 100, lanes: 1, vehicle: "WB12" }, { vehicle: { P: "小客車", SU: "貨車", WB12: "中型半聯結車" } }],
  "ramp-spacing": ["鼻端間距", "匝道設計", { speed: 80, sequence: "exit-entry", actualM: 120 }, { sequence: { same: "連續入口或連續出口", "exit-entry": "出口接入口", "entry-exit": "入口接出口" } }],
  "cross-section": ["車道與路肩", "橫斷面", { speed: 80, roadGrade: 2, laneWidthM: 3.5, innerShoulderM: 1, outerShoulderM: 2.5 }],
  widening: ["曲線加寬", "橫斷面", { speed: 50, radius: 100, vehicle: "BUS", lanes: 2, tangentWidthM: 7 }, { vehicle: { SU: "貨車", BUS: "大客車", WB12: "中型半聯結車", WB15: "大型半聯結車" } }],
  clearance: ["淨空", "橫斷面", { context: "crossing", clearanceM: 4.7 }, { context: { tunnel: "隧道", bridge: "橋梁", crossing: "立體交叉", "slow-crossing": "立體交叉專用慢車道" } }],
  taper: ["漸縮", "橫斷面", { context: "underpass", speed: 80, widthChangeM: 1.5, lengthM: 60 }, { context: { overpass: "跨越橋", underpass: "穿越道", "lane-drop": "車道縮減", "climb-in": "爬坡車道前置", "climb-out": "爬坡車道後置" } }],
  "lane-balance": ["車道平衡", "橫斷面", { context: "merge", before: [3, 1], after: 3 }, { context: { merge: "匯流", diverge: "分流", "lane-drop": "逐次縮減" } }],
};
export const label = (key) => fields[key] ?? key;
export const samples = [
  { id: "H-01", operation: "horizontal", input: horizontal },
  { id: "V-01", operation: "vertical", input: config.vertical[2] },
  { id: "R-01", operation: "ramp", input: config.ramp[2] },
];
