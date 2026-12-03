import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadHighwayStandards } from "../src/engine/index.mjs";
import { maximumPctOptions } from "../src/maximum-superelevation.mjs";

const db = await loadHighwayStandards({
  fetcher: async (url) => ({ ok: true, json: async () => JSON.parse(await readFile(url, "utf8")) }),
});

test("emax options intersect the zone range and available radius-table columns", () => {
  assert.deepEqual(maximumPctOptions(db, "rural-no-ice"), [6, 8, 10]);
  assert.deepEqual(maximumPctOptions(db, "rural-ice"), [6, 8]);
  assert.deepEqual(maximumPctOptions(db, "urban"), [4, 6, 8]);
  assert.deepEqual(maximumPctOptions(db, ""), []);
});
