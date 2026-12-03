import { details, el } from "./dom.mjs";

const diagrams = {
  horizontal: {
    caption: "PI 是兩切線的交點。交角 θ 由切線延長方向量起，R 由圓心量到圓曲線，同一組線形可有入口及出口兩段緩和曲線。",
    line: "M46 144H105 C133 144 154 142 174 137 C221 126 252 109 290 83 C308 70 324 60 347 45 L412 3",
    guide: "M105 144H195 L347 45 M195 144H276 M241 144 Q244 130 234 119 M259 212L216 123",
    points: [[195, 144], [259, 212]],
    text: [[175, 169, "PI"], [254, 132, "θ"], [223, 179, "R"], [55, 117, "入口 Ls"], [353, 81, "出口 Ls"]],
  },
  "spiral-matrix": {
    caption: "橫列是設計速率，直欄是半徑。每組速率與半徑各自計算緩和曲線長 Ls 及參數 A。",
    line: "M155 62H455V202H155Z M155 105H455 M155 154H455 M268 62V202 M368 62V202",
    accent: "M270 107H366V152H270Z",
    text: [[187, 91, "R₁"], [301, 91, "R₂"], [402, 91, "R₃"], [58, 136, "速率 V₁"], [58, 185, "速率 V₂"], [290, 138, "Ls、A"]],
  },
  superelevation: {
    caption: "同一行車方向的橫斷面。正常路拱兩側各有橫坡，超高斷面則依旋轉配置形成向彎道內側的橫坡。",
    line: "M44 129L139 105 230 129 M277 138L473 95",
    guide: "M44 129H230 M139 90V157 M277 138H473",
    points: [[139, 105], [373, 117]],
    text: [[98, 75, "正常路拱"], [344, 75, "超高斷面"], [67, 178, "內側"], [176, 178, "外側"], [279, 178, "內側"], [439, 178, "外側"], [388, 127, "e"]],
  },
  runoff: {
    caption: "展開示意超高漸變兩端的橫斷面。Le 沿路線量測，B 是縱坡基線至最外側車道邊線的橫向距離。",
    line: "M44 139L124 119L209 140 M304 145L384 119L473 91",
    guide: "M124 119V207 M384 119V207 M124 197H384 M473 91V161 M384 153H473",
    points: [[124, 119], [384, 119]],
    text: [[63, 88, "起點橫坡"], [329, 82, "終點橫坡"], [36, 175, "旋轉基線"], [246, 222, "Le"], [419, 178, "B"]],
  },
  vertical: {
    caption: "PVI 為兩縱坡切線交點。PVC 與 PVT 是豎曲線的起、終點，兩者的樁號差為 Lv。",
    line: "M46 72L131 122 Q255 195 389 120 L474 72",
    guide: "M131 122L255 195 389 120 M131 122V214 M389 120V214 M131 205H389",
    points: [[131, 122], [255, 195], [389, 120]],
    text: [[77, 60, "G1"], [423, 60, "G2"], [80, 126, "PVC"], [264, 191, "PVI"], [399, 123, "PVT"], [244, 229, "Lv"]],
  },
  ramp: {
    caption: "以出口為例，主線旁配置減速車道，再分離至匝道。鼻端與變速車道的長度符號依出入口及配置型式判定。",
    line: "M43 72H475 M43 126H475 M100 126L160 156H311 Q369 156 463 204",
    guide: "M160 159V202 M309 162V202 M160 194H309",
    points: [[310, 156]],
    text: [[60, 58, "主線"], [196, 183, "減速車道"], [292, 145, "鼻端"], [397, 171, "出口匝道"]],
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
  catalog: {
    caption: "先以主題、關鍵字或表號找到規範記錄，再用該表的索引欄縮小範圍。",
    line: "M36 74H166V151H36Z M194 74H324V151H194Z M352 74H482V151H352Z M167 111H193 M325 111H351",
    text: [[60, 119, "主題搜尋"], [218, 119, "選擇原表"], [376, 119, "篩選表列"]],
  },
  batch: {
    caption: "匯入檔案後先核對預覽，執行批次檢核，再查看每筆結果或匯出。識別碼用來追溯各筆輸入。",
    line: "M36 74H166V151H36Z M194 74H324V151H194Z M352 74H482V151H352Z M167 111H193 M325 111H351",
    text: [[60, 119, "匯入資料"], [218, 119, "執行檢核"], [376, 119, "查看結果"]],
  },
};

function svgElement(tag, attributes, content) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (content) element.textContent = content;
  return element;
}

export function pageDiagram(page) {
  const { caption, line, guide, points = [], accent, text } = diagrams[page];
  const image = svgElement("svg", { viewBox: "0 0 520 235", "aria-hidden": "true", focusable: "false" });
  if (accent) image.append(svgElement("path", { class: "diagram-accent", d: accent }));
  image.append(svgElement("path", { class: "diagram-line", d: line }));
  if (guide) image.append(svgElement("path", { class: "diagram-guide", d: guide }));
  image.append(...points.map(([cx, cy]) => svgElement("circle", { cx, cy, r: 4, class: "diagram-point" })));
  image.append(...text.map(([x, y, string]) => svgElement("text", { x, y }, string)));

  const panel = details("操作簡圖（Beta）", el("figure", { class: "page-diagram" },
    image, el("figcaption", {}, caption, " 示意圖未按比例繪製。")));
  panel.className = "card diagram-panel";
  return panel;
}
