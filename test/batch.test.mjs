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
