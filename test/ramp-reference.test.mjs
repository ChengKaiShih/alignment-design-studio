import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import test from "node:test";
import { rampFigureReference } from "../src/ui/ramp-reference.mjs";

test("ramp reference selects all eight official layouts and their correct source pages", async () => {
  const files = new Set();
  for (const [direction, figure, page, pdfPage, name] of [
    ["exit", "4.3.8.1", "4-14", 70, "出口"],
    ["entry", "4.3.8.2", "4-17", 73, "入口"],
  ]) {
    for (const [layout, layoutName] of [["parallel", "平行式"], ["direct", "直接式"]]) {
      for (const [laneCount, lanes] of [[1, "單車道"], [2, "雙車道"]]) {
        const reference = rampFigureReference({ direction, layout, laneCount });
        assert.equal(reference.figure, figure);
        assert.equal(reference.page, page);
        assert.equal(reference.pdfPage, pdfPage);
        assert.equal(reference.name, `${lanes}${layoutName}${name}匝道`);
        files.add(reference.file);
        await access(new URL(`../src/ui/ramp-figures/${reference.file}`, import.meta.url));
      }
    }
  }
  assert.equal(files.size, 8);
  assert.equal(rampFigureReference({ direction: "exit", layout: "direct", laneCount: 3 }), null);
});
