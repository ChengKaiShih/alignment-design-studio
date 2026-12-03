import { batchSummary, fromMatrix, normalizeRows, parseDelimited, runBatch, toCsv } from "../batch.mjs?v=1.1.0";
import { parseLandXml } from "../landxml.mjs";
import { readWorkbook, writeWorkbook } from "../workbook.mjs";
import { config, samples } from "./config.mjs";
import { action, details, download, el, heading, pill, table } from "./dom.mjs";
import { showResult } from "./calculation.mjs?v=1.1.0";
import { validateMaximumPct } from "../maximum-superelevation.mjs";
import { pageDiagram } from "./diagrams.mjs";
import { maximumPctLabel, maximumPctSelect, updateMaximumPctSelect } from "./maximum-pct-select.mjs";

const limit = 10000;

function templateRows(sampleRows) {
  return [["id", "operation", "input_json"], ...sampleRows.map(({ id, operation, input }) => [id, operation, JSON.stringify(input)])];
}

export function batchPage(main, db) {
  const input = el("textarea", { rows: 12, "aria-label": "批次 JSON", spellcheck: "false" });
  input.value = JSON.stringify({ rows: samples }, null, 2);
  const file = el("input", { type: "file", accept: ".json,.csv,.tsv,.xlsx,.xml,.landxml", "aria-label": "批次檔案" });
  const notice = el("div", { "aria-live": "polite" });
  const output = el("div", { "aria-live": "polite" });
  const speed = el("input", { type: "number", min: 1, step: "any", placeholder: "例如 80" });
  const emax = maximumPctSelect();
  const zone = el("select", {}, el("option", { value: "" }, "請選擇"),
    el("option", { value: "rural-no-ice" }, "鄉區 · 一般"), el("option", { value: "rural-ice" }, "鄉區 · 冰雪"), el("option", { value: "urban" }, "市區"));
  const refreshMaximumPct = () => updateMaximumPctSelect(emax, db, zone.value);
  refreshMaximumPct();
  zone.addEventListener("change", refreshMaximumPct);
  const getDefaults = () => {
    const defaults = { speed: Number(speed.value), maximumPct: Number(emax.value), zone: zone.value };
    validateMaximumPct(db, "horizontal", defaults);
    return defaults;
  };
  let generation = 0;
  let importedRows;

  function invalidate() {
    generation++;
    importedRows = undefined;
    output.replaceChildren();
    notice.replaceChildren();
  }
  input.addEventListener("input", invalidate);

  function error(region, failure) {
    region.replaceChildren(el("p", { class: "error" }, failure.message));
  }

  file.addEventListener("change", async () => {
    invalidate();
    const request = generation;
    const selected = file.files[0];
    if (!selected) return;
    notice.replaceChildren(el("p", { class: "muted" }, "正在讀取檔案…"));
    try {
      if (selected.size > 24 * 1024 * 1024) throw new RangeError("檔案須在 24 MiB 以內");
      const extension = selected.name.split(".").at(-1).toLowerCase();
      const content = extension === "xlsx" ? null : await selected.text();
      let warnings = [];
      let rows;
      if (extension === "xlsx") rows = fromMatrix(await readWorkbook(selected));
      else if (extension === "json") rows = normalizeRows(JSON.parse(content));
      else if (extension === "csv" || extension === "tsv") rows = fromMatrix(parseDelimited(content, extension === "tsv" ? "\t" : ","));
      else if (extension === "xml" || extension === "landxml") ({ rows, warnings } = parseLandXml(content, getDefaults()));
      else throw new TypeError("請選擇 XLSX、CSV、TSV、JSON 或 LandXML");
      if (request !== generation) return;
      if (rows.length > limit) throw new RangeError(`批次最多 ${limit.toLocaleString()} 筆`);
      importedRows = rows;
      input.value = JSON.stringify({ rows }, null, 2);
      notice.replaceChildren(el("p", { class: "muted" }, `已匯入 ${rows.length} 筆，可先核對下方資料。`),
        warnings.length ? details(`匯入提示（${warnings.length}）`, el("ul", { class: "issue-list" },
          warnings.slice(0, 100).map((warning) => el("li", {}, warning)),
          warnings.length > 100 ? el("li", {}, `另有 ${warnings.length - 100} 則提示。`) : null)) : null);
    } catch (failure) {
      if (request === generation) error(notice, failure);
    } finally {
      file.value = "";
    }
  });

  function execute() {
    output.replaceChildren();
    try {
      const rows = importedRows ?? normalizeRows(JSON.parse(input.value));
      if (rows.length > limit) throw new RangeError(`批次最多 ${limit.toLocaleString()} 筆`);
      const results = runBatch(db, rows);
      const truncated = results.length > 100;
      const counts = new Map();
      for (const item of results) counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
      const preview = results.slice(0, 100);
      const summary = batchSummary(results);
      const report = el("div", {});
      const inspect = (entry) => {
        report.replaceChildren(el("h3", {}, entry.id), entry.output ? showResult(entry.output) : el("p", { class: "error" }, entry.error));
      };
      output.append(el("section", { class: "card" }, el("h2", {}, "批次結果"),
        el("p", { class: "muted" }, `${results.length} 筆 · ${[...counts].map(([status, count]) => `${status} ${count}`).join(" · ")}`),
        el("div", { class: "tools" },
          action("匯出 CSV", () => download("alignment-batch.csv", toCsv(summary), "text/csv;charset=utf-8"), true),
          action("匯出 Excel", () => {
            try { download("alignment-batch.xlsx", writeWorkbook(summary)); }
            catch (failure) { error(report, failure); }
          }, true),
          action("匯出完整 JSON", () => download("alignment-batch.json", JSON.stringify({ edition: db.edition, rows: results }, null, 2)), true)),
        truncated ? el("p", { class: "muted" }, "畫面顯示前 100 筆，匯出包含完整批次。") : null,
        table(["識別碼", "檢核類型", "結果", "明細"], preview.map((entry) => [
          entry.id, config[entry.operation]?.[0] ?? entry.operation, pill(entry.status), action("查看", () => inspect(entry), true),
        ])), report));
    } catch (failure) {
      error(output, failure);
    }
  }

  const template = templateRows(samples);
  main.replaceChildren(heading("批次檢核", "資料交換", "匯入多筆線形資料，檢查結果並保留每筆的規範依據。"),
    pageDiagram("batch"), el("div", { class: "deck" }, el("section", { class: "card" },
      el("div", { class: "card-heading" }, el("h2", {}, "匯入資料"), el("div", { class: "tools" },
        action("CSV 範本", () => download("alignment-template.csv", toCsv(template), "text/csv;charset=utf-8"), true),
        action("Excel 範本", () => download("alignment-template.xlsx", writeWorkbook(template)), true),
        action("JSON 範本", () => download("alignment-template.json", JSON.stringify({ rows: samples }, null, 2)), true))),
      el("div", { class: "tools" }, file, action("載入範例", () => { invalidate(); input.value = JSON.stringify({ rows: samples }, null, 2); }, true)),
      details("Civil 3D 2021 · LandXML 匯入設定", el("div", {},
        el("p", { class: "muted" }, "匯入前填寫本檔共用的設計條件。不同設計速率的路段可分檔匯入，或在下方逐筆調整。"),
        el("div", { class: "form-fields" }, el("label", {}, "設計速率 (km/h)", speed), el("label", {}, maximumPctLabel, emax), el("label", {}, "區位", zone)),
        el("p", { class: "muted" }, "支援公尺制的圓曲線與對稱豎曲線。平曲線的超高漸變條件請另填；遇到斷鏈會略過該定線。"))),
      notice,
      el("label", { class: "batch-editor" }, "輸入預覽與編輯", input),
      el("div", { class: "tools spaced" }, action("執行批次檢核", execute))), output));
}
