import { el, format } from "./dom.mjs";
import { figureDialog } from "./figure-dialog.mjs";

export const crossfallSigns = "沿同一車道側由 PGL 向外讀值。車道外緣高於 PGL 為正、低於為負，等高為 0%。";

function svg(content, viewBox) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  node.setAttribute("viewBox", viewBox);
  node.setAttribute("aria-hidden", "true");
  // Drawing strings contain fixed shapes and finite numeric coordinates only.
  node.innerHTML = content;
  return node;
}

function slopeText(slope) {
  if (Math.abs(slope) < 1e-9) return "0%";
  return `${slope > 0 ? "+" : "−"}${format(Math.abs(slope))}%`;
}

function makeRunoffView() {
  const canvas = el("div", { class: "runoff-canvas" });
  const readout = el("output", { "aria-live": "polite" });
  const note = el("p", { class: "muted" });
  const update = (values, percent) => {
    const [start, end, width, lane] = values;
    if (values.some((value) => !Number.isFinite(value)) || Math.abs(start) > 100 || Math.abs(end) > 100 || width < 0 || lane <= 0) {
      canvas.replaceChildren();
      readout.textContent = "—";
      note.textContent = "請填寫有效的橫坡及車道尺寸以顯示簡圖。";
      return;
    }
    const slope = start + (end - start) * percent / 100;
    const scale = 2.8 / Math.max(1, Math.abs(start) / 12, Math.abs(end) / 12);
    const position = (t, side, e = 0) => {
      const across = width > 0 ? side : 0;
      return [80 + 287 * t + 106 * across, 121 - 57 * t + 30 * across - e * scale * across];
    };
    const point = (...args) => position(...args).join(" ");
    const axis = `M${point(0, 0)}L${point(1, 0)}`;
    const flat = `M${point(0, 0)}L${point(1, 0)}L${point(1, 1)}L${point(0, 1)}Z`;
    const road = `M${point(0, 0)}L${point(1, 0)}L${point(1, 1, end)}L${point(0, 1, start)}Z`;
    const here = percent / 100;
    const edge = `M${point(0, 1, start)}L${point(1, 1, end)}`;
    const section = `M${point(here, 0)}L${point(here, 1, slope)}`;
    const profile = svg(`
      <path class="runoff-plane" d="${flat}"/>
      <path class="runoff-road" d="${road}"/>
      <path class="runoff-flat-line" d="M${point(0, 1)}L${point(1, 1)}"/>
      <path class="runoff-edge" d="${edge}"/>
      <path class="runoff-axis" d="${axis}"/>
      <path class="runoff-section" d="${section}"/>
      <path class="diagram-guide" d="M80 112L69 78 M367 56L357 21 M69 78L357 21 M65 74L73 82 M353 17L361 25 M173 36L269 17 M259 13L269 17L262 24"/>
      <text x="181" y="62">起終點示意範圍</text><text x="99" y="27">行車方向</text>
      <text x="23" y="113">PGL</text><text x="18" y="153">起點 ${slopeText(start)}</text>
      <text x="394" y="29">終點 ${slopeText(end)}</text>
      <text x="18" y="184">0% 基準面</text>
      <text x="286" y="145">車道外緣</text>
    `, "0 0 505 194");

    const x = 100, y = 64, outer = width > 0 ? 338 : x;
    const laneStart = width > 0 ? outer - Math.min(lane / width, 1) * (outer - x) : x;
    const outerY = width > 0 ? y - slope * scale : y;
    const laneTick = width > 0 && lane <= width
      ? `<path class="diagram-guide" d="M${laneStart} 94V110 M${outer} 94V126 M${laneStart} 104H${outer}"/>
         <text x="${(laneStart + outer) / 2}" y="99" text-anchor="middle">車道寬 W</text>` : "";
    const crossSection = svg(`
      <path class="runoff-flat-line" d="M${x} ${y}H${outer}"/>
      <path class="runoff-section" d="M${x} ${y}L${outer} ${outerY}"/>
      <circle class="diagram-point" cx="${x}" cy="${y}" r="4"/>
      <path class="diagram-guide" d="M${x} 80V127 M${outer} 112V127 M${x} 121H${outer}"/>
      ${laneTick}
      <text x="35" y="70">PGL</text><text x="352" y="70">0% 基準線</text><text x="220" y="143" text-anchor="middle">外緣距離 B</text>
    `, "0 0 505 148");
    canvas.replaceChildren(profile, crossSection);
    readout.textContent = `${percent}% 處 · 橫坡 ${slopeText(slope)}`;
    note.textContent = width === 0 ? "B 為 0，示意斷面無橫向展幅。"
      : lane > width ? "W 大於 B，橫斷面僅標出 PGL 至外緣的 B。"
      : "0% 指橫坡為零。橫坡變化經放大，位置採線性內插。";
  };
  return { update, content: el("div", { class: "runoff-view" }, canvas, readout, note) };
}

export function runoffFigure(readValues) {
  const live = makeRunoffView();
  const zoom = makeRunoffView();
  const slider = el("input", { type: "range", min: 0, max: 100, step: 1, value: 0, "aria-label": "觀察位置（%）" });
  const update = () => {
    const values = readValues();
    live.update(values, Number(slider.value));
    if (zoom.content.closest("dialog")?.open) zoom.update(values, Number(slider.value));
  };
  const enlarge = figureDialog("放大", "超高漸變示意", zoom.content);
  enlarge.querySelector("button").addEventListener("click", update);
  slider.addEventListener("input", update);
  const panel = el("section", { class: "card figure-card runoff-figure" },
    el("div", { class: "card-heading" }, el("h2", {}, "超高漸變示意"), enlarge),
    live.content,
    el("label", { class: "runoff-slider" }, "觀察位置", slider));
  update();
  return { panel, update };
}
