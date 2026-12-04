import { details, el } from "./dom.mjs";

const diagrams = {
  horizontal: {
    caption: "R 從圓心量至圓曲線。θ 是入線前進延長方向與出線方向之間的角度。藍色兩段為入口與出口緩和曲線，Ls 沿各段線形量測。",
    line: "M25 213H105 M220 200 A177 177 0 0 0 272 172 M345 83L390 14",
    colored: "M105 213 C148 213 190 210 220 200 M272 172 C300 149 327 111 345 83",
    guide: "M105 213H338 M260 213L345 83 M309 213 A49 49 0 0 0 287 172 M163 33L245 189 M143 187L161 211 M370 133L321 117",
    points: [[105, 213], [220, 200], [272, 172], [345, 83], [260, 213], [163, 33]],
    text: [[65, 181, "入口 Ls"], [374, 139, "出口 Ls"], [214, 111, "R"], [306, 190, "θ"], [248, 238, "PI"], [171, 30, "圓心"]],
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
    caption: "PVC 與 PVT 是豎曲線的起、終點，樁號差為 Lv。PVI 是 G1 與 G2 兩縱坡切線的交點。",
    viewBox: "0 0 520 260",
    line: "M46 72L131 122 Q255 195 389 120 L474 72",
    guide: "M131 122L255 195 389 120 M131 129V228 M389 127V228 M131 221H389",
    points: [[131, 122], [255, 195], [389, 120]],
    text: [[77, 66, "G1"], [423, 64, "G2"], [78, 142, "PVC"], [265, 198, "PVI"], [400, 140, "PVT"], [244, 246, "Lv"]],
  },
  "ramp-width": {
    caption: "匝道寬度查表的半徑，以圓心量到行車道內緣。車道寬在內外緣間沿橫向量測。",
    line: "M99 165 A139 139 0 0 1 238 26 M145 165 A93 93 0 0 1 238 72",
    guide: "M238 165L171 100 M169 99L140 68",
    points: [[238, 165], [171, 100]],
    text: [[246, 182, "圓心"], [184, 146, "R 內緣"], [46, 65, "車道寬"], [259, 77, "行車道內緣"], [259, 34, "行車道外緣"]],
  },
  "ramp-spacing": {
    caption: "以出口接入口為例，沿主線方向量兩鼻端間距。其他排列在選單指定。",
    line: "M42 64H476 M42 112H476 M123 112Q157 112 194 160L217 190 M300 185L337 146Q362 112 395 112",
    guide: "M123 116V158 M395 116V158 M123 149H395",
    points: [[123, 112], [395, 112]],
    text: [[71, 98, "出口鼻端"], [352, 98, "入口鼻端"], [214, 143, "鼻端間距"]],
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

export function pageDiagram(page, title = "幾何簡圖") {
  if (!Object.hasOwn(diagrams, page)) return null;
  const { caption, line, guide, points = [], colored, text, viewBox = "0 0 520 250" } = diagrams[page];
  const image = svgElement("svg", { viewBox, "aria-hidden": "true", focusable: "false" });
  image.append(svgElement("path", { class: "diagram-line", d: line }));
  if (colored) image.append(svgElement("path", { class: "diagram-highlight", d: colored }));
  if (guide) image.append(svgElement("path", { class: "diagram-guide", d: guide }));
  image.append(...points.map(([cx, cy]) => svgElement("circle", { cx, cy, r: 4, class: "diagram-point" })));
  image.append(...text.map(([x, y, string]) => svgElement("text", { x, y }, string)));

  const panel = details(title, el("figure", { class: "page-diagram" },
    image, el("figcaption", {}, caption, " 示意圖未按比例繪製。")));
  panel.className = "card diagram-panel";
  return panel;
}
