import { details, el } from "./dom.mjs";
import { figureDialog } from "./figure-dialog.mjs";

const diagrams = {
  horizontal: {
    caption: "沿行車方向依序經過 TS（直緩）、SC（緩圓）、CS（圓緩）、ST（緩直）。Ls 沿各段緩和曲線量測；Δ 由入線前進延長方向轉至出線方向。",
    viewBox: "0 -47 500 253",
    line: "M45 153H125 M346.3 30.4L373 -12",
    curve: "M214.4 145.5 A178 178 0 0 0 292.5 102.2",
    colored: "M125 153L132.5 153 140 153 147.5 152.9 155 152.7 162.5 152.5 170 152.1 177.5 151.5 184.9 150.8 192.4 149.8 199.8 148.6 207.1 147.2 214.4 145.5 M292.5 102.2L297.8 96.9 302.9 91.5 307.9 85.8 312.6 80 317.2 74.1 321.6 68 325.9 61.9 330.1 55.7 334.2 49.4 338.3 43.1 342.3 36.7 346.3 30.4",
    guide: "M125 153H325 M269.6 153L346.3 30.4 M311 153A41.4 41.4 0 0 0 292 118 M169.9 -26.9L256.2 128.8",
    dimensions: "M125 159V184 M214.4 151V184 M125 179L168 179L214.4 172 M120 179H130 M210 173L219 171 M295 108L362 151 M351 32L416 75 M359 148L413 72 M355 145L363 151 M410 69L418 75",
    points: [[125, 153], [214.4, 145.5], [292.5, 102.2], [346.3, 30.4], [269.6, 153], [169.9, -26.9]],
    text: [[109, 137, "TS"], [201, 129, "SC"], [262, 96, "CS"], [310, 32, "ST"], [255, 177, "PI"],
      [315, 136, "Δ"], [216, 57, "半徑 R"], [181, -28, "圓心"], [132, 201, "入口 Ls"], [389, 126, "出口 Ls"]],
  },
  superelevation: {
    caption: "同一行車方向的橫斷面。正常路拱兩側各有橫坡，超高斷面則依旋轉配置形成向彎道內側的橫坡。",
    line: "M44 129L139 105 230 129 M277 138L473 95",
    guide: "M44 129H230 M139 90V157 M277 138H473",
    points: [[139, 105], [373, 117]],
    text: [[98, 75, "正常路拱"], [344, 75, "超高斷面"], [67, 178, "內側"], [176, 178, "外側"], [279, 178, "內側"], [439, 178, "外側"], [388, 127, "e"]],
  },
  runoff: {
    caption: "兩個橫斷面沿相同方向觀看。PGL 為縱坡基線，W 是單一車道寬，B 從 PGL 橫向量至最外側車道邊線。圖例以往右抬高為正，兩端均沿同一方向讀橫坡。",
    viewBox: "0 0 520 236",
    line: "M27 124L82 105L229 131 M286 128L341 105L488 70",
    guide: "M82 105H229 M341 105H488 M82 105V212 M341 105V212 M148 117V171 M229 131V212 M488 70V212 M82 165H148 M82 204H229 M341 204H488 M219 147L229 131 M473 52L488 70",
    points: [[82, 105], [148, 117], [229, 131], [341, 105], [488, 70]],
    text: [[27, 35, "起點橫斷面"], [286, 35, "終點橫斷面"], [106, 99, "起點 −2%"], [369, 126, "終點 +6%"], [31, 158, "PGL"], [289, 158, "PGL"], [103, 185, "W"], [144, 225, "B"], [405, 225, "B"], [151, 159, "外側邊線"], [393, 54, "外側邊線"]],
  },
  vertical: {
    caption: "PVI 是兩條坡度切線交點。g₂ − g₁ 是坡度代數差，Lᵥ 是 PVC 至 PVT 的樁號差。K 為每變化一個百分點所需的曲線長度。",
    viewBox: "28 35 460 224",
    line: "M131 122Q255 195 389 120",
    guide: "M46 72L255 195 474 72",
    dimensions: "M131 129V222 M389 127V222 M131 215H389 M126 215H136 M384 215H394",
    points: [[131, 122], [255, 195], [389, 120]],
    text: [[66, 65, "起點縱坡 g₁"], [351, 65, "終點縱坡 g₂"], [78, 146, "PVC"], [266, 199, "PVI"],
      [402, 141, "PVT"], [204, 239, "豎曲線長度 Lᵥ"]],
  },
  "ramp-width": {
    caption: "匝道寬度查表的半徑，以圓心量到行車道內緣。車道寬在內外緣間沿橫向量測。",
    line: "M99 165 A139 139 0 0 1 238 26 M145 165 A93 93 0 0 1 238 72",
    guide: "M238 165L171 100 M169 99L140 68",
    points: [[238, 165], [171, 100]],
    text: [[246, 182, "圓心"], [184, 146, "R 內緣"], [46, 65, "車道寬"], [259, 77, "行車道內緣"], [259, 34, "行車道外緣"]],
  },
  "ramp-spacing": {
    caption: "依 TxDOT Roadway Design Manual 圖 15-22 的鼻端幾何重繪。",
    viewBox: "0 0 550 262",
    road: "M24 65H520V109H330V132C407 149 476 176 520 197V239C474 214 371 172 291 146Q221 115 158 108H24Z",
    gore: "M158 108H330V132Q230 113 158 108Z",
    line: "M24 65H520 M24 108H520 M158 108Q230 113 330 132L520 197 M24 151H158Q225 152 291 174L520 239 M330 108V132",
    guide: "M24 87H520 M181 130Q284 145 456 205 M185 111L187 108 M205 114L211 108 M226 117L235 108 M248 121L259 108 M270 124L283 108 M293 127L307 108 M316 131L329 111",
    dimensions: "M158 108L140 37H65 M330 120L380 39H511 M247 117L234 169H308 M440 108L418 55",
    points: [[330, 120], [158, 108, "nose-painted"]],
    text: [[42, 59, "主線 →"], [48, 28, "標線鼻端"], [376, 29, "實體鼻端"], [382, 56, "行車道邊線"],
      [333, 202, "出口匝道 →"], [168, 196, "槽化標線區"]],
  },
  "cross-section": {
    caption: "在橫斷面上分清行車道與路肩。左右位置應依行車方向及圖面所採橫斷面確認。",
    line: "M46 116H474 M115 81V143 M257 81V143 M402 81V143",
    guide: "M46 107V136 M474 107V136 M46 141H115 M115 141H257 M257 141H402 M402 141H474",
    text: [[38, 166, "內側路肩"], [155, 166, "行車道"], [303, 166, "行車道"], [406, 166, "外側路肩"]],
  },
  widening: {
    caption: "比較直線段行車道總寬與曲線段所需總寬。曲線段加寬量的實際分配須依配置確認。",
    line: "M48 76H132 Q197 76 286 117 Q371 156 469 156 M48 120H130 Q195 120 270 159 Q363 207 469 207",
    guide: "M82 77V120 M438 157V205 M406 194H469",
    text: [[45, 149, "直線段總寬"], [321, 223, "曲線段總寬"], [396, 184, "加寬"]],
  },
  clearance: {
    caption: "淨高以車行面至上方障礙物底緣的垂直距離量測。圖示為跨越道路的構造物。",
    line: "M51 55H469V83H51Z M51 180H469",
    guide: "M259 88V174 M248 90H270 M248 172H270",
    text: [[62, 43, "構造物底部"], [276, 139, "實設淨高"], [64, 203, "車行面"]],
  },
  taper: {
    caption: "橫向寬度變化量與沿路線的漸縮長度分別量測。示意一側路寬逐漸增加。",
    line: "M41 112H156L370 71H475 M41 157H475",
    guide: "M156 113H370 M370 71V112 M156 115V196 M370 115V196 M156 188H370",
    text: [[384, 102, "寬度變化"], [227, 181, "漸縮長度"], [51, 143, "道路內側"]],
  },
  "lane-balance": {
    caption: "以匯流為例，匯流前分別輸入主支線車道數，匯流後輸入合併路段車道數。",
    line: "M45 63H481 M45 127H233 Q295 127 366 153H481 M43 218L211 142 Q252 124 298 130",
    guide: "M45 94H481 M265 123Q316 126 373 144H481 M66 221L214 156",
    text: [[57, 51, "主線"], [73, 193, "支線"], [377, 52, "匯流後"]],
  },

};

function svgElement(tag, attributes, content) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (content) element.textContent = content;
  return element;
}

function drawing(page) {
  const { caption, road, gore, line, curve, guide, dimensions, points = [], colored, text, viewBox = "0 0 520 250" } = diagrams[page];
  const image = svgElement("svg", { viewBox, "aria-hidden": "true", focusable: "false" });
  for (const [className, d] of [["diagram-road", road], ["diagram-gore", gore], ["diagram-line", line], ["diagram-highlight", colored],
    ["diagram-curve", curve], ["diagram-guide", guide], ["diagram-dimension", dimensions]]) {
    if (d) image.append(svgElement("path", { class: className, d }));
  }
  image.append(...points.map(([cx, cy, className = "diagram-point"]) => svgElement("circle", { cx, cy, r: 4, class: className })));
  image.append(...text.map(([x, y, string]) => svgElement("text", { x, y }, string)));
  const noseNotice = page === "ramp-spacing" ? [
    el("p", {}, "交通部《公路路線設計規範》於連續匝道鼻端間距相關條文中，未明確圖示鼻端量測基準。本圖參考美國道路設計手冊之鼻端幾何定義繪製，供工程人員辨識參考，非交通部規範原圖。"),
    el("a", { href: "https://www.txdot.gov/content/txdotoms/us/en/manuals/des/rdw/chapter-15-grade-separations-and-interchanges-/15-7-ramps---direct-connectors-/15-7-3-ramp-geometrics.html",
      target: "_blank", rel: "noopener noreferrer" }, "TxDOT Roadway Design Manual · 圖 15-22"),
  ] : [];
  return el("figure", { class: `page-diagram diagram-${page}` },
    image, el("figcaption", {}, caption, " 示意圖未按比例繪製。", ...noseNotice));
}

export function pageDiagram(page, title = "幾何簡圖", inline = false) {
  if (!Object.hasOwn(diagrams, page) || page === "ramp-spacing") return null;
  const enlarge = figureDialog("放大", title, drawing(page));
  if (inline) return el("section", { class: "card figure-card" },
    el("div", { class: "card-heading" }, el("h2", {}, title), enlarge), drawing(page));

  const panel = details(title, el("div", {}, el("div", { class: "figure-tools" }, enlarge), drawing(page)));
  panel.className = "card diagram-panel";
  return panel;
}

export function noseReference() {
  return figureDialog("參考圖例", "出口匝道鼻端辨識", drawing("ramp-spacing"));
}
