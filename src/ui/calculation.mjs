import { operations } from "../batch.mjs?v=1.3.1";
import { validateMaximumPct } from "../maximum-superelevation.mjs";
import { noseReference, pageDiagram } from "./diagrams.mjs?v=1.3.0";
import { engineeringGuide, pagePurpose } from "./engineering-guide.mjs?v=1.3.1";
import { crossfallSigns, runoffFigure } from "./runoff-figure.mjs?v=1.3.1";
import { rampLengths, rampReferencePanel } from "./ramp-reference.mjs?v=1.3.1";
import { maximumPctLabel, maximumPctSelect, updateMaximumPctSelect } from "./maximum-pct-select.mjs";
import { config, label } from "./config.mjs?v=1.3.0";
import { action, details, download, el, format, heading, pill, sourceLinks, table } from "./dom.mjs";

const valueLabels = {
  minimumRadiusM: "容許最小半徑 R (m)", minimumLengthM: "容許最小總長 (m)",
  recommendedLengthM: "建議總長 (m)", minimumM: "容許最短長度／最小寬度 (m)",
  recommendedM: "建議值 (m)", thresholdM: "淨空門檻 (m)",
  totalMinimumM: "含路肩總寬下限 (m)", targetM: "所需漸縮長 (m)", neededM: "加寬量 (m)",
  laneMinimumM: "最小車道寬 (m)", laneMaximumM: "最大車道寬 (m)",
  adoptedRnM: "採用免設半徑 Rn (m)", rnFromCrownM: "路拱公式 Rn (m)",
  differencePctPoints: "縱坡差（百分點）", mayOmit: "可免設", deltaE: "橫坡變化量（比值）",
  listedM: "表列加寬 (m)", calculatedM: "公式加寬 (m)", perLaneM: "每車道加寬 (m)",
  totalM: "總寬 (m)", type: "豎曲線型式", ratio: "漸縮比", branchTotal: "支線車道數合計",
  target: "目標車道數", dropped: "減少車道數",
};

function optionControl(name, initial, choices) {
  if (choices) {
    const select = el("select", { name }, Object.entries(choices).map(([key, title]) => el("option", { value: key }, title)));
    select.value = initial;
    return select;
  }
  if (typeof initial === "boolean") {
    const input = el("input", { name, type: "checkbox" });
    input.checked = initial;
    return input;
  }
  if (typeof initial === "object") {
    const textarea = el("textarea", { name, rows: Array.isArray(initial) ? 1 : 4, spellcheck: "false" });
    textarea.value = JSON.stringify(initial, null, Array.isArray(initial) ? 0 : 2);
    return textarea;
  }
  return el("input", { name, type: "number", step: "any", value: initial });
}

function readField(initial, control) {
  if (typeof initial === "boolean") return control.checked;
  if (control.value.trim() === "") return undefined;
  if (typeof initial === "number") return Number(control.value);
  if (typeof initial === "object") return JSON.parse(control.value);
  return control.value;
}

function intersperseLinks(links) {
  return links.flatMap((link, index) => index ? [", ", link] : [link]);
}

function spiralLengthChecks({ values, checks }) {
  if (!values.spiralMinimum) return null;
  const rows = [["入口緩和曲線", values.entry], ["出口緩和曲線", values.exit]].map(([name, actual]) => {
    const minimum = checks.find(({ id }) => id === name);
    const recommended = checks.find(({ id }) => id === `${name}建議長度`);
    let verdict = minimum?.status ?? "待確認";
    if (minimum?.status === "符合" && actual?.lengthM > 0) {
      verdict = recommended?.status === "符合" ? "達建議值"
        : recommended ? "符合容許值，未達建議值" : "符合容許值，建議長度待確認";
    } else if (actual?.lengthM === 0 && values.mayOmit === true) {
      verdict = "依免設條件可免設";
    }
    return [name, format(actual?.lengthM), verdict];
  });
  const controlling = [[values.spiralMinimum, values.runoff?.values.minimumM],
    [values.spiralRecommended, values.runoff?.values.recommendedM]].map(([spiral, runoffM]) => {
    if (spiral.lengthM == null) return "待確認";
    if (!runoffM || spiral.comfortM > runoffM) return "舒適性";
    return spiral.comfortM === runoffM ? "舒適性及超高漸變" : "超高漸變";
  });
  return el("section", {}, el("h3", {}, "實設緩和曲線長度檢核"),
    table(["區段", "實設長度 (m)", "檢核結果"], rows),
    el("p", { class: "muted" }, `控制條件　容許最短長度：${controlling[0]}；建議長度：${controlling[1]}。`));
}

export function showResult(output, includeSources = true) {
  if (Array.isArray(output)) return table(["設計速率 (km/h)", "R (m)", "最小 Ls (m)", "最小 A (m)", "建議 Ls (m)", "建議 A (m)", "狀態"], output.map((row) => [
    row.input.speed, row.input.radius, format(row.values.spiralMinimum.lengthM), format(row.values.spiralMinimum.parameterM),
    format(row.values.spiralRecommended.lengthM), format(row.values.spiralRecommended.parameterM), pill(row.status),
  ]));
  const { values, checks, issues, status, trace } = output;
  const metrics = Object.entries(values).filter(([key]) => Object.hasOwn(valueLabels, key));
  const metricLabels = values.deltaE === undefined ? valueLabels : {
    ...valueLabels,
    minimumM: "容許最短漸變長度 Lₑ (m)",
    recommendedM: "建議漸變長度 Lₑ (m)",
    deltaE: "橫坡變化量 Δe（比值）",
  };
  if (values.spiralMinimum) metrics.splice(1, 0, ["容許最短緩和曲線長度 Ls (m)", values.spiralMinimum.lengthM], ["對應 A (m)", values.spiralMinimum.parameterM], ["建議緩和曲線長度 Ls (m)", values.spiralRecommended.lengthM]);
  if (values.curve) metrics.unshift(["控制最短豎曲線長度 Lᵥ (m)", values.curve.minimumM],
    ["容許 K (m／百分點)", values.curve.kMin], ["建議 K (m／百分點)", values.curve.kRec]);
  for (const [key, value] of Object.entries(values.formulaCandidate ?? {})) {
    const names = { displayMinimumPct: "公式容許超高 (%)", displayRecommendedPct: "公式建議超高 (%)", displayPct: "市區公式超高 (%)", crown: "公式路拱" };
    if (names[key]) metrics.push([names[key], value]);
  }
  const refs = new Map();
  for (const source of [
    ...trace.map((item) => item.source),
    ...checks.flatMap((item) => item.sources),
    ...issues.flatMap((item) => item.sources),
  ]) {
    if (source) refs.set(source.recordId, source);
  }
  const control = values.control && table(["控制點", "樁號 (m)", "高程 (m)"],
    [["PVC", values.control.pvc], ["PVI", values.control.pvi], ["PVT", values.control.pvt], ["高低點", values.control.extremum]]
      .filter(([, point]) => point)
      .map(([name, point]) => [name, format(point.stationM), format(point.elevationM)]));
  const listed = values.listed && Object.entries(values.listed)
    .filter(([key]) => ["eMin", "eRec", "eCell"].includes(key));
  const summary = el("div", {},
    pill(status),
    metrics.length ? el("div", { class: "kpis" }, metrics.map(([key, value]) => el("div", { class: "kpi" },
      el("span", {}, metricLabels[key] ?? key), el("strong", {}, key === "type" ? ({ crest: "凸型", sag: "凹型", none: "等坡" }[value] ?? format(value)) : format(value))))) : null,
    rampLengths(values, issues),
    spiralLengthChecks(output),
    (values.tangentRunoutSeparate || values.runoff?.values.tangentRunoutSeparate) ? el("p", { class: "muted" },
      "緩和曲線的漸變長度以 0% 至全超高計算。相鄰直線的路拱消除段另行佈設，並確認正常路拱至反向路拱區間的超高漸變率。") : null,
    control,
    listed?.length ? table(["超高原表", "表列值 (%) 或路拱"],
      listed.map(([key, value]) => [{ eMin: "容許值", eRec: "建議值", eCell: "市區表列值" }[key], format(value)])) : null,
    issues.length ? el("ul", { class: "issue-list" }, issues.map((item) => el("li", {}, item.message))) : null,
    checks.length ? details("比較與檢核結果", table(["檢核項目", "實設值", "條件", "門檻", "結果"],
      checks.map((check) => [check.id, `${format(check.actual)} ${check.unit}`, check.operator,
        `${format(check.limit)} ${check.unit}`, pill(check.status)]))) : null,
    includeSources && refs.size ? details("規範來源", el("ul", { class: "source-list" }, [...refs.values()].map((source) =>
      el("li", {}, `${source.reference} · ${source.recordId} · `, intersperseLinks(sourceLinks(source)))))) : null,
    details("完整數值與計算追溯", el("pre", {}, JSON.stringify(output, null, 2))));
  return summary;
}

export function calculation(main, db, operation) {
  const [title, group, initial, choices = {}] = config[operation];
  const target = el("div", { "aria-live": "polite" });
  const exportResult = action("下載計算 JSON", () => download(`${operation}-result.json`, JSON.stringify(last, null, 2)), true);
  const fields = Object.entries(initial).filter(([name]) => name !== "runoff").map(([name, value]) => {
    const control = name === "maximumPct" ? maximumPctSelect() : optionControl(name, value, choices[name]);
    const title = name === "maximumPct" ? maximumPctLabel
      : operation === "vertical" && name === "lengthM" ? "實設豎曲線長度 Lᵥ (m)"
      : operation === "ramp-spacing" && name === "actualM" ? "實設鼻端間距 (m)"
      : label(name);
    return [name, value, control, el("label", { class: typeof value === "object" ? "wide" : "" }, title, control)];
  });
  const rampReference = operation === "ramp" ? rampReferencePanel(db, initial) : null;
  const rampFigureFields = fields.filter(([name]) => ["direction", "layout", "laneCount"].includes(name));
  if (rampReference) {
    for (const [, , control] of rampFigureFields) {
      control.addEventListener("change", () => {
        const selected = Object.fromEntries(rampFigureFields.map(([name, value, field]) => [name, readField(value, field)]));
        rampReference.update(selected);
        last = undefined;
        exportResult.disabled = true;
        target.replaceChildren(el("p", { class: "muted" }, "匝道配置已變更，請重新計算。"));
      });
    }
  }
  const runoffValues = initial.runoff ? { ...initial.runoff, crownReversal: false } : null;
  const runoffToggle = runoffValues && optionControl("includeRunoff", true);
  const runoffFields = runoffValues && Object.entries(runoffValues).map(([name, value]) =>
    [name, value, optionControl(name, value)]);
  const runoffSection = runoffFields && el("details", { open: operation !== "horizontal" },
    el("summary", {}, "超高漸變條件"),
    el("label", { class: "check-label" }, runoffToggle, "納入超高漸變長度"),
    el("div", { class: "form-fields" }, runoffFields.map(([name, , control]) =>
      el("label", {}, label(name), control))),
    el("p", { class: "muted", id: "crossfall-signs" }, crossfallSigns),
    operation === "horizontal" ? pageDiagram("runoff", "超高漸變橫斷面") : null);
  if (runoffToggle) runoffToggle.addEventListener("change", () => {
    for (const [, , control] of runoffFields) control.disabled = !runoffToggle.checked;
  });
  const runoffNames = ["startCrossfallPct", "endCrossfallPct", "edgeOffsetM", "laneWidthM"];
  const rolloutFields = operation === "runoff" ? runoffNames.map((key) => fields.find(([name]) => name === key)) : [];
  const runoffIllustration = rolloutFields.length ? runoffFigure(() =>
    rolloutFields.map(([, initial, control]) => readField(initial, control))) : null;
  for (const [, , control] of rolloutFields) control.addEventListener("input", runoffIllustration.update);
  for (const [name, , control] of [...rolloutFields, ...(runoffFields ?? [])]) {
    if (name === "startCrossfallPct" || name === "endCrossfallPct") control.setAttribute("aria-describedby", "crossfall-signs");
  }
  const extra = el("textarea", { rows: 4, placeholder: '{ "actualM": 180 }', "aria-label": "其他引擎欄位 JSON", spellcheck: "false" });
  let last;
  const maximumControl = fields.find(([name]) => name === "maximumPct")?.[2];
  const zoneControl = fields.find(([name]) => name === "zone")?.[2];
  if (maximumControl && zoneControl) {
    updateMaximumPctSelect(maximumControl, db, zoneControl.value, initial.maximumPct);
    function requestRecalculation() {
      last = undefined;
      exportResult.disabled = true;
      target.replaceChildren(el("p", { class: "muted" }, maximumControl.value
        ? "設計條件已變更，請重新計算。" : "請先選擇適用於此區位的最大超高率。"));
    }
    zoneControl.addEventListener("change", () => {
      updateMaximumPctSelect(maximumControl, db, zoneControl.value);
      requestRecalculation();
    });
    maximumControl.addEventListener("change", requestRecalculation);
  }
  const runoffResultStatus = operation === "runoff"
    ? el("p", { class: "muted", role: "status", hidden: true }, "設計輸入已變更，目前顯示上次計算結果。")
    : null;
  function calculate() {
    if (runoffResultStatus) runoffResultStatus.hidden = true;
    try {
      const overrides = JSON.parse(extra.value.trim() || "{}");
      if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) throw new TypeError("其他引擎欄位須為 JSON 物件");
      const inputs = Object.fromEntries(fields.map(([name, initial, control]) => [name, readField(initial, control)])
        .filter(([, value]) => value !== undefined));
      if (runoffToggle?.checked) inputs.runoff = Object.fromEntries(runoffFields.map(([name, value, control]) =>
        [name, readField(value, control)]));
      const effectiveInput = { ...inputs, ...overrides };
      validateMaximumPct(db, operation, effectiveInput);
      last = operations[operation](db, effectiveInput);
      rampReference?.update(last.input);
      target.replaceChildren(showResult(last, false), engineeringGuide(db, operation, last));
      exportResult.disabled = false;
    } catch (error) {
      last = undefined;
      target.replaceChildren(el("p", { class: "error" }, error.message));
      exportResult.disabled = true;
    }
  }
  const loadSample = action("還原範例", () => {
    if (runoffToggle) runoffToggle.checked = true;
    for (const [, value, control] of [...fields, ...(runoffFields ?? [])]) {
      control.disabled = false;
      if (typeof value === "boolean") control.checked = value;
      else control.value = typeof value === "object" ? JSON.stringify(value, null, Array.isArray(value) ? 0 : 2) : value;
    }
    if (maximumControl) updateMaximumPctSelect(maximumControl, db, zoneControl.value, initial.maximumPct);
    extra.value = "";
    runoffIllustration?.update();
    calculate();
  }, true);
  const useForm = el("form", { class: "card", onsubmit: (event) => { event.preventDefault(); calculate(); } },
    el("h2", {}, "設計輸入"),
    el("div", { class: "form-fields" }, fields.map((field) => field[3])),
    runoffSection,
    operation === "runoff" ? el("p", { class: "muted", id: "crossfall-signs" }, crossfallSigns) : null,
    details("其他引擎欄位", el("div", {}, el("p", { class: "muted" }, "依 API 欄名填寫 JSON，可補上實設值或例外條件。相同欄位以本區為準。"), extra)),
    el("div", { class: "tools spaced" }, el("button", { class: "action", type: "submit" }, "計算與檢核"), loadSample));
  if (runoffResultStatus) {
    useForm.addEventListener("input", () => {
      runoffResultStatus.hidden = !last;
    });
  }
  const inlineDiagram = runoffIllustration?.panel ??
    (["horizontal", "vertical"].includes(operation) ? pageDiagram(operation, "幾何簡圖", true) : null);
  const intro = heading(title, group, pagePurpose(operation));
  if (operation === "ramp-spacing") intro.append(noseReference());
  const resultPanel = el("section", { class: "card calculation-results" },
    el("div", { class: "card-heading" }, el("h2", {}, "計算結果"), exportResult), runoffResultStatus, target);
  const content = [
    intro,
    inlineDiagram ? null : rampReference?.panel ?? pageDiagram(operation),
    el("div", { class: inlineDiagram ? "grid calculation-grid with-figure" : "grid calculation-grid" },
      useForm, inlineDiagram, resultPanel),
  ];
  main.replaceChildren(...content.filter(Boolean));
  calculate();
}
