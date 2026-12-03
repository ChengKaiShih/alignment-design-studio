import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { batchSummary, fromMatrix, normalizeRows, parseDelimited, runBatch, toCsv } from "../src/batch.mjs";
import { loadHighwayStandards } from "../src/engine/index.mjs";

const db = await loadHighwayStandards({
  fetcher: async (url) => ({ ok: true, json: async () => JSON.parse(await readFile(url, "utf8")) }),
});

test("CSV round trip preserves quotes, multiline input, zero and the text identifier", () => {
  const input = { direction: "exit", layout: "direct", mainSpeed: 80, rampPointSpeed: 0, gradePct: 0, memo: '測試 "A"\n第二行' };
  const matrix = [["id", "operation", "input_json"], ["0001", "ramp", JSON.stringify(input, null, 2)]];
  const rows = fromMatrix(parseDelimited(toCsv(matrix)));
  assert.deepEqual(rows, [{ id: "0001", operation: "ramp", input }]);
  assert.ok(Number.isFinite(runBatch(db, rows)[0].output.values.baseLengthsM.DL));
});

test("an invalid row cannot suppress a valid check or its export", () => {
  const rows = normalizeRows({ rows: [
    { id: "bad", operation: "horizontal", input_json: "{" },
    { id: "H-01", operation: "horizontal", speed: 80, radius: 200, maximumPct: 8, zone: "rural-no-ice", noRunoff: true },
  ] });
  const output = runBatch(db, rows);
  assert.equal(output[0].status, "輸入錯誤");
  assert.ok(output[0].error);
  assert.equal(output[1].status, "不符合");
  assert.equal(output[1].output.values.minimumRadiusM, 230);
  assert.equal(batchSummary(output)[2][3], "motc-highway-11507");
});

test("batch rejects emax missing from either table's available options", () => {
  const common = { speed: 80, radius: 250, noRunoff: true };
  const results = runBatch(db, normalizeRows([
    { id: "no-slot", operation: "horizontal", ...common, zone: "urban", maximumPct: 7 },
    { id: "outside-zone", operation: "horizontal", ...common, zone: "rural-ice", maximumPct: 10 },
    { id: "valid", operation: "horizontal", ...common, zone: "rural-no-ice", maximumPct: 8 },
  ]));
  assert.equal(results[0].status, "輸入錯誤");
  assert.match(results[0].error, /4%、6%、8%/);
  assert.equal(results[1].status, "輸入錯誤");
  assert.match(results[1].error, /6%、8%/);
  assert.equal(results[2].output.values.minimumRadiusM, 230);
});
