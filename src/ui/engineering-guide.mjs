import { details, el, sourceLinks } from "./dom.mjs";

const guides = {
  horizontal: ["檢核最小半徑、緩和曲線長度與同向曲線總長。",
    "R 是圓曲線半徑，Δ 是兩切線的轉向角，Ls 分別沿入口與出口緩和曲線量測。",
    "設計速率、最大超高率及超高漸變條件會影響門檻。",
    "先按表列門檻選配半徑，再檢查兩端實設 Ls 及可用長度。", ["h.rmin", "h.ls", "h.same-direction"]],
  "spiral-matrix": ["比較各設計速率、半徑組合所需的緩和曲線長度及參數 A。",
    "列為設計速率與半徑的組合，Ls 是長度，A 是緩和曲線參數。",
    "調整 R 或漸變條件會改變各組合的 Ls 與 A。",
    "先篩選可用的半徑，再以平曲線功能核對實設線形。", ["h.rmin", "h.ls"]],
  superelevation: ["比較平曲線的表列超高率、公式候選值與免設超高基準。",
    "e 是橫坡超高率，emax 是設計上限，正常路拱供選擇適用表列。",
    "速率、半徑、區位及路拱會影響適用的查表或公式。",
    "表列值和公式不同或結果待確認時，應先核對適用條件。", ["s.emax", "s.rn"]],
  runoff: ["計算容許最短及建議超高漸變長度。",
    "B 為縱坡基線（PGL）至最外側車道邊線的寬度，W 為單一車道寬。Le 沿道路縱向量測。",
    "相同轉換條件下，橫坡差或轉動寬度越大，漸變率項所需的長度越長。既有計算亦考量行駛時間。",
    "一般緩和曲線以 0% 至全超高計算；正常路拱至 0% 另在相鄰直線段佈設。無緩和曲線則依 §3.5.2 分配。", ["s.gr", "s.le"]],
  vertical: ["檢核縱坡轉換所需的豎曲線長度，並求控制點樁號與高程。",
    "g₁、g₂ 沿樁號增加方向取帶符號縱坡。坡度代數差為 g₂ − g₁，結果欄以其絕對值表示。",
    "K = Lᵥ / |g₂ − g₁|，是每變化一個百分點所需的長度。坡差越大，依 K 算得的所需長度越長，另受絕對最短長度控制。",
    "用 PVC、PVI、PVT 及曲線高低點校核縱斷面配置。", ["v.grade", "v.curve", "v.lv"]],
  ramp: ["檢核車輛進出主線所需的加減速、漸變及匯入長度。",
    "DL、DT、DP、DS 等符號的量測起訖見結果表及所選原圖。",
    "出入口、型式與車道數決定適用項目。主線速率、指定點可達速率 V′ 和縱坡影響長度。",
    "縱坡絕對值超過 2% 時，依表 4.3.8.5 修正出口 DL 或入口 AL、BL、ML。AT 維持原表。按原圖量測後，與結果表的最小長度比較。", ["r.sd", "r.grade-factors"]],
  "ramp-width": ["依行車道內緣半徑、車道數及設計車種查核匝道寬度。",
    "R 從圓心量到匝道行車道內緣。單車道查表另有含路肩總寬。",
    "車種或半徑改變時，所需寬度可能改變。",
    "以設計車種核對匝道行車道及路肩空間。", ["r.width", "r.shoulder-min"]],
  "ramp-spacing": ["檢核連續匝道之間是否有足夠的操作距離。",
    "實設鼻端間距應與所選連續匝道次序的門檻比較。",
    "行駛速率與入口、出口的排列決定門檻。",
    "入口接出口時仍須評估交織長度。鼻端位置可用參考圖辨識。", ["r.nose"]],
  "cross-section": ["查核行車道、路肩及適用的橫斷面尺寸。",
    "行車道寬與內、外側路肩寬各自量測。",
    "車道寬與路肩門檻受設計速率、公路等級及適用條件影響。",
    "用分項結果核對實設橫斷面。", ["x.lane", "x.shoulder"]],
  widening: ["查核曲線路段為設計車種所需的行車道加寬。",
    "加寬量以直線段行車道總寬為比較基準。",
    "半徑、速率、車種及車道數會影響加寬量。",
    "確認曲線段總寬及各車道的加寬分配。", ["x.widening", "x.widening-waiver"]],
  clearance: ["依構造物或立體交叉情境檢核道路垂直淨空。",
    "淨高是車行面至上方障礙物底緣的垂直距離。",
    "適用的門檻依隧道、橋梁、交叉或限車種條件而異。",
    "找出最低障礙點，與車行面標高比較。", []],
  taper: ["依車道銜接情境檢核寬度變化所需的漸縮長度。",
    "橫向寬度變化與沿道路方向的漸縮長度分別量測。",
    "所選情境、速率與寬度變化決定適用長度。",
    "以實設漸縮段長度檢查是否有足夠的配置空間。", []],
  "lane-balance": ["檢核匝道分匯流或車道縮減前後的車道數。",
    "依情境填寫分支各車道數及共同路段車道數。",
    "支線合計車道數與分匯流型式會影響目標車道數。",
    "用結果核對連續路段的車道配置。", []],
};

export const pagePurpose = (operation) => guides[operation][0];

function sourceText(source) {
  const section = String(source.clause ?? "").replace(/^\s*§\s*/, "");
  const ref = source.reference?.trim();
  return [section && `§ ${section}`, ref && ref.replace(/^§\s*/, "") !== section ? ref : ""].filter(Boolean).join(" · ");
}

export function engineeringGuide(db, operation, output) {
  const [, meanings, effects, practice, baseline] = guides[operation];
  const traces = (Array.isArray(output) ? output : [output]).flatMap((item) => item.trace);
  const formulas = new Map();
  const references = new Map();
  for (const id of baseline) references.set(id, db.reference(id));
  for (const item of traces) {
    if (!item.source) continue;
    references.set(item.source.recordId, item.source);
    if (item.type === "formula") formulas.set(item.source.recordId, item);
  }
  for (const item of (Array.isArray(output) ? output : [output])) {
    for (const check of [...item.checks, ...item.issues]) {
      for (const source of check.sources) references.set(source.recordId, source);
    }
  }
  const groups = new Map();
  for (const source of references.values()) {
    const key = `${sourceText(source)}|${source.pdfPages?.join(",")}`;
    groups.set(key, source);
  }
  return details("工程說明與規範依據", el("div", { class: "engineering-guide" },
    ...[["參數意義", meanings], ["參數影響", effects], ["實務應用", practice]].map(([label, body]) =>
      el("p", {}, el("strong", {}, label), "　", body)),
    el("h3", {}, "本次計算公式"),
    formulas.size ? el("ul", { class: "source-list" }, [...formulas.values()].map(({ source, expression }) =>
      el("li", {}, el("code", {}, expression), " · ", sourceText(source))))
      : el("p", {}, "本次條件以查表或條文門檻判定。"),
    el("h3", {}, "規範依據"),
    el("p", {}, "交通部《公路路線設計規範》115 年 7 月版"),
    el("ul", { class: "source-list" }, [...groups.values()].map((source) =>
      el("li", {}, sourceText(source), " · ", sourceLinks(source).flatMap((link, index) => index ? ["、", link] : [link]))))));
}
