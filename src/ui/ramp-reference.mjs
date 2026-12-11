import { details, el, format, table } from "./dom.mjs";

const lengths = {
  DL: ["減速長度", "從匝道車道寬度達主線車道寬度的位置，量至指定可達速率 V′ 的對應點。"],
  DT: ["減速車道漸變段長度", "從減速車道開始加寬的位置，量至該漸變段終點。雙車道配置各段位置見原圖。"],
  DP: ["平行段長度", "從車道漸變段終點量至分流鼻端。"],
  DS: ["岔出長度", "從直接式出口的車道漸變段起點量至分流鼻端。"],
  DZ: ["鼻端鋪面漸縮長度", "原圖從分流鼻端量至鼻端緩衝區的鋪面漸縮終點。"],
  AL: ["加速長度", "從加速起點可達速率 V′ 的對應點量至匯入操作區終點。"],
  BL: ["入口前加速長度", "從加速起點可達速率 V′ 的對應點量至匯入操作區起點。"],
  ML: ["匯入操作長度", "從匝道內側邊緣距主線邊緣 0.6 m 處，量至匝道外側邊緣距主線邊緣 2.1 m 處。"],
  AT: ["加速車道漸變段長度", "原圖以 AT 標出加速車道的寬度漸變區段。"],
  SD: ["平行車道長度", "雙車道匝道為維持車道平衡所加設的平行車道區段。起訖見所選型式的原圖。"],
};

export function rampLengths(values, issues) {
  if (!values.applicableLengthsM) return null;
  const speedCombinationBlank = issues.some(({ code }) => code === "ramp-point-speed-blank");
  return el("section", { class: "ramp-lengths" }, el("h3", {}, "匝道長度與量測範圍"),
    table(["符號與名稱", "應設置之最小長度 (m)", "判讀位置"], Object.entries(values.applicableLengthsM)
      .map(([symbol, value]) => {
        const [label, meaning] = lengths[symbol];
        const blank = speedCombinationBlank && ["DL", "AL", "BL"].includes(symbol);
        const displayed = blank ? "速率組合不符合" : value == null ? "待確認" : symbol === "DZ" ? `${format(value)}（公式值）` : format(value);
        return [`${symbol} ${label}`, displayed, meaning];
      })));
}

export function rampFigureReference({ direction, layout, laneCount = 1 }) {
  if (!["exit", "entry"].includes(direction) || !["parallel", "direct"].includes(layout) || ![1, 2].includes(laneCount)) return null;
  const exit = direction === "exit";
  return {
    figure: exit ? "4.3.8.1" : "4.3.8.2",
    page: exit ? "4-14" : "4-17",
    pdfPage: exit ? 70 : 73,
    file: `${direction}-${layout}-${laneCount}.webp`,
    name: `${laneCount === 1 ? "單" : "雙"}車道${layout === "parallel" ? "平行式" : "直接式"}${exit ? "出口" : "入口"}匝道`,
  };
}

export function rampReferencePanel(db, inputs) {
  const region = el("div", { "aria-live": "polite" });
  const panel = details("匝道規範原圖", region);
  panel.className = "card diagram-panel ramp-reference";
  function update(input) {
    const reference = rampFigureReference(input);
    if (!reference) {
      region.replaceChildren();
      panel.hidden = true;
      return;
    }
    const { figure, page, pdfPage, file, name } = reference;
    const imageUrl = new URL(`./ramp-figures/${file}`, import.meta.url).href;
    const { pdfUrl } = db.reference("r.sd");
    region.replaceChildren(el("div", { class: "figure-tools" },
      el("a", { href: imageUrl, target: "_blank", rel: "noopener" }, "放大原圖")),
      el("figure", { class: "page-diagram" },
      el("a", { href: imageUrl, target: "_blank", rel: "noopener", "aria-label": `放大${name}原圖` },
        el("img", { src: imageUrl, alt: `${name}，圖 ${figure}` })),
      el("figcaption", {}, `${name} · 115 年 7 月版圖 ${figure} · 第 ${page} 頁`,
        el("br"), el("a", { href: `${pdfUrl}#page=${pdfPage}`, target: "_blank", rel: "noopener" }, "查看規範整頁"))));
    panel.hidden = false;
  }
  update(inputs);
  return { panel, update };
}
