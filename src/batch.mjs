import * as engine from "./engine/index.mjs?v=1.3.0-ramp";
import { validateMaximumPct } from "./maximum-superelevation.mjs";

export const operations = Object.freeze({
  horizontal: engine.calculateHorizontal,
  "spiral-matrix": engine.buildRadiusSpiralMatrix,
  superelevation: engine.calculateSuperelevation,
  runoff: engine.calculateRunoff,
  vertical: engine.calculateVertical,
  ramp: engine.calculateRamp,
  "ramp-width": engine.calculateRampWidth,
  "ramp-spacing": engine.calculateRampSpacing,
  "cross-section": engine.calculateCrossSection,
  widening: engine.calculateWidening,
  clearance: engine.calculateClearance,
  taper: engine.calculateTaper,
  "lane-balance": engine.checkLaneBalance,
});

export function normalizeRows(data) {
  const rows = Array.isArray(data) ? data : data?.rows;
  if (!Array.isArray(rows) || !rows.length) throw new TypeError("批次輸入需有至少一筆 rows");
  return rows.map((row, index) => {
    const source = row && typeof row === "object" && !Array.isArray(row) ? row : {};
    const { id, operation, input, input_json: encoded, ...columns } = source;
    const normalized = { id: String(id ?? "").trim() || String(index + 1), operation: String(operation ?? "").trim() };
    try {
      const value = input !== undefined ? input : encoded !== undefined && encoded !== "" ? JSON.parse(encoded)
        : Object.fromEntries(Object.entries(columns).filter(([, value]) => value !== "" && value != null));
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("input 必須為 JSON 物件");
      return { ...normalized, input: value };
    } catch (error) {
      return { ...normalized, input: null, error: error.message };
    }
  });
}

export function runBatch(db, rows) {
  return rows.map((row) => {
    try {
      if (row.error) throw new TypeError(row.error);
      if (!Object.hasOwn(operations, row.operation)) throw new RangeError(`未支援檢核類型 ${row.operation || "（空白）"}`);
      validateMaximumPct(db, row.operation, row.input);
      const output = operations[row.operation](db, row.input);
      const items = Array.isArray(output) ? output : [output];
      const rank = ["不符合", "待確認", "未達建議", "符合", "已計算"];
      const status = rank.find((key) => items.some((item) => item.status === key));
      return { ...row, status, output };
    } catch (error) {
      return { ...row, status: "輸入錯誤", error: error.message };
    }
  });
}

export function parseDelimited(text, separator = ",") {
  const input = text.replace(/^\uFEFF/, "");
  const matrix = [];
  let row = [];
  let field = "";
  let state = "start";
  function endField() {
    row.push(field);
    field = "";
    state = "start";
  }
  function endRow() {
    endField();
    if (row.some((item) => item.trim() !== "")) matrix.push(row);
    row = [];
  }

  for (let index = 0; index < input.length; index++) {
    const character = input[index];
    if (state === "quoted") {
      if (character !== '"') field += character;
      else if (input[index + 1] === '"') {
        field += '"';
        index++;
      } else state = "closed";
      continue;
    }
    if (character === separator) endField();
    else if (character === "\r" || character === "\n") {
      endRow();
      if (character === "\r" && input[index + 1] === "\n") index++;
    } else if (state === "closed") throw new SyntaxError("結束引號後須接分隔符號或換列");
    else if (character === '"') {
      if (state !== "start") throw new SyntaxError("含引號的 CSV 欄位須以雙引號包住");
      state = "quoted";
    } else {
      field += character;
      state = "plain";
    }
  }
  if (state === "quoted") throw new SyntaxError("CSV 引號未閉合");
  if (field || row.length || state === "closed") endRow();
  return matrix;
}

export function fromMatrix(matrix) {
  const [headers, ...rows] = matrix;
  const keys = headers?.map((key) => String(key).trim());
  if (!keys?.includes("operation") || !rows.length) throw new TypeError("表格需包含 operation 欄及至少一筆資料");
  if (keys.some((key) => !key) || new Set(keys).size !== keys.length) throw new TypeError("表格欄名不得空白或重複");
  return normalizeRows(rows
    .filter((row) => row.some((value) => String(value ?? "").trim()))
    .map((row, index) => {
      if (row.length > keys.length && row.slice(keys.length).some((cell) => String(cell ?? "").trim())) {
        throw new TypeError(`第 ${index + 2} 列有超出表頭的欄位`);
      }
      return Object.fromEntries(keys.map((key, col) => {
        const value = row[col] ?? "";
        if (["id", "operation", "input_json"].includes(key)) return [key, String(value)];
        const clean = typeof value === "string" ? value.trim() : value;
        if (typeof clean === "string" && /^(true|false|null|-?\d+(\.\d+)?([eE][+-]?\d+)?)$/.test(clean)) return [key, JSON.parse(clean.replace(/^(-?)0+(?=\d)/, "$1"))];
        if (typeof clean === "string" && /^[\[{]/.test(clean)) {
          try { return [key, JSON.parse(clean)]; } catch { return [key, clean]; }
        }
        return [key, clean];
      }));
    }));
}

function safeCsvText(value) {
  const text = String(value ?? "");
  return typeof value === "string" && /^[\t\r\n\s]*[=+\-@]/.test(text) ? `'${text}` : text;
}

export function toCsv(matrix) {
  return "\uFEFF" + matrix.map((row) => row.map((value) => `"${safeCsvText(value).replaceAll('"', '""')}"`).join(",")).join("\r\n") + "\r\n";
}

export function batchSummary(results) {
  return [["id", "operation", "status", "edition", "input_json", "note"], ...results.map((item) => {
    const outputs = Array.isArray(item.output) ? item.output : item.output ? [item.output] : [];
    const notes = outputs.flatMap(({ issues, checks }) => [
      ...issues.map(({ message }) => message),
      ...checks.filter(({ status }) => status !== "符合").map(({ id, status }) => `${id} ${status}`),
    ]);
    return [item.id, item.operation, item.status, outputs[0]?.edition ?? "", JSON.stringify(item.input), item.error ?? [...new Set(notes)].join("／")];
  })];
}
