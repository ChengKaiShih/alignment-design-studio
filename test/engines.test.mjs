import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";

import {
  loadHighwayStandards, calculateHorizontal, buildRadiusSpiralMatrix,
  calculateSuperelevation, calculateRunoff, calculateVertical, calculateRamp,
  calculateRampWidth, calculateRampSpacing, calculateCrossSection, calculateWidening,
  calculateClearance, calculateTaper, checkLaneBalance,
} from "../src/engine/index.mjs";

const db = await loadHighwayStandards({
  fetcher: async (url) => ({ ok: true, json: async () => JSON.parse(await readFile(url, "utf8")) }),
});
const rural = { speed: 80, maximumPct: 8, zone: "rural-no-ice" };
const crown = { ...rural, crownPct: 2 };
const hasIssue = (answer, code) => answer.issues.some((item) => item.code === code);
const findCheck = (answer, id) => answer.checks.find((item) => item.id === id);

test("Rmin source and strict Rs equality", () => {
  const answer = calculateHorizontal(db, { ...rural, radius: 950, noRunoff: true });
  assert.equal(answer.values.minimumRadiusM, 230);
  assert.equal(answer.values.radiusExemption.minimum, false);
  assert.equal(calculateHorizontal(db, { ...rural, radius: 951, noRunoff: true }).values.mayOmit, true);
  assert.equal(answer.trace.find((row) => row.source?.recordId === "h.rmin").source.pdfPages[0], 32);
});

test("compound curve applies user-approved inclusive appendix limits", () => {
  for (const [speed, adjacentRadiusM, limit] of [[80, 450, 1.5], [70, 600, 2]]) {
    const answer = calculateHorizontal(db, { ...rural, speed, radius: 300, noRunoff: true,
      curveKind: "compound", roadGrade: 3, adjacentRadiusM });
    assert.equal(answer.values.compoundExemption, true);
    assert.equal(answer.values.compoundRatio.limit, limit);
    assert.equal(answer.values.compoundRatio.original, "<");
    assert.equal(answer.values.compoundRatio.operator, "<=");
    assert.deepEqual(answer.values.compoundRatio.toolSource.pdfPages, [81]);
  }
});

test("Ls envelope and clothoid A use one spiral and actual Le", () => {
  const answer = calculateHorizontal(db, { ...rural, radius: 250, angleDeg: 35,
    entrySpiralM: 100, exitSpiralM: 80,
    runoff: { edgeOffsetM: 3.5, laneWidthM: 3.5, startCrossfallPct: -2, endCrossfallPct: 8 } });
  assert.ok(Math.abs(answer.values.runoff.values.minimumM - 47.6) < 1e-10);
  assert.ok(Math.abs(answer.values.spiralMinimum.lengthM - 62.249240121580534) < 1e-10);
  assert.equal(answer.values.entry.parameterM, Math.sqrt(250 * 100));
  assert.ok(Math.abs(answer.values.geometry.arcM - (250 * 35 * Math.PI / 180 - 90)) < 1e-10);
  const incomplete = calculateHorizontal(db, { ...rural, radius: 250 });
  assert.equal(incomplete.status, "待確認");
  assert.equal(incomplete.values.spiralMinimum.lengthM, null);
  assert.equal(answer.checks.find(({ id }) => id === "入口緩和曲線建議長度").status, "符合");
  assert.equal(answer.checks.find(({ id }) => id === "出口緩和曲線建議長度").status, "未達建議");

  const conditions = { ...rural, radius: 1000, runoff: answer.input.runoff };
  const check = (length) => calculateHorizontal(db, { ...conditions, entrySpiralM: length });
  assert.equal(check(40).status, "不符合");
  assert.equal(check(check(100).values.spiralMinimum.lengthM).status, "未達建議");
  assert.equal(check(check(100).values.spiralRecommended.lengthM).status, "符合");
  const missing = check(undefined);
  assert.equal(missing.values.entry, null);
});

test("spiral matrix returns all speed and radius combinations", () => {
  assert.equal(buildRadiusSpiralMatrix(db, { ...rural, speeds: [80, 90], radiiM: [250, 1000], noRunoff: true }).length, 4);
});

test("superelevation preserves original cells, percent display and missing radius", () => {
  const answer = calculateSuperelevation(db, { ...crown, radius: 250 });
  assert.equal(answer.values.listed.eRec, 7.9);
  assert.equal(answer.values.formulaCandidate.displayRecommendedPct, 7.9);
  const unlisted = calculateSuperelevation(db, { ...crown, radius: 251 });
  assert.equal(unlisted.status, "待確認");
  assert.equal(unlisted.values.listed, null);
  assert.ok(hasIssue(unlisted, "superelevation-unlisted"));
  const symbols = calculateSuperelevation(db, { ...crown, radius: 2500 });
  assert.equal(symbols.values.listed.eRec, "RC");
  assert.ok(hasIssue(symbols, "crown-transition"));
});

test("urban Rn equality is pending and retains both sources", () => {
  const answer = calculateSuperelevation(db, { ...crown, zone: "urban", radius: 2000, exemptionBasis: "minimum" });
  assert.equal(answer.values.exemption.minimum.eligible, null);
  const issue = answer.issues.find(({ code }) => code === "urban-rn-equality");
  assert.deepEqual(issue.sources.map(({ recordId }) => recordId), ["s.rn", "s.e-5"]);
});

test("runoff uses two and three second lower bounds and retains Gr source", () => {
  const input = { edgeOffsetM: 3.5, laneWidthM: 3.5, startCrossfallPct: -2, endCrossfallPct: 2, crownReversal: true };
  const answer = calculateRunoff(db, { ...input, speed: 120 });
  assert.ok(Math.abs(answer.values.minimumM - 120 * 2 / 3.6) < 1e-10);
  assert.equal(answer.values.recommendedM, 100);
  assert.ok(answer.trace.some(({ source }) => source?.recordId === "s.gr"));

  const layout = { ...input, speed: 80, crownReversal: false, endCrossfallPct: 6 };
  const spiral = calculateRunoff(db, layout);
  assert.equal(spiral.values.deltaE, 0.06);
  assert.equal(spiral.values.minimumM, 80 * 2 / 3.6);
  assert.equal(spiral.values.recommendedM, 80 * 3 / 3.6);
  assert.equal(spiral.values.tangentRunoutSeparate, true);
  assert.equal(calculateRunoff(db, { ...layout, curveSharePct: 30 }).values.deltaE, 0.08);
  assert.equal(calculateRunoff(db, { ...layout, startCrossfallPct: 2 }).values.deltaE, 0.04);
  assert.equal(calculateRunoff(db, { ...layout, endCrossfallPct: undefined }).status, "待確認");
});

test("vertical absolute minimum overrides K and supports control stations", () => {
  const answer = calculateVertical(db, { speed: 80, incomingPct: -0.75, outgoingPct: 0.75,
    lengthM: 45, pviStationM: 1000, pviElevationM: 100 });
  assert.equal(answer.values.curve.kMin, 24);
  assert.equal(answer.values.curve.minimumM, 45);
  assert.equal(answer.values.control.pvc.stationM, 977.5);
  assert.equal(answer.values.control.extremum.stationM, 1000);
});

test("vertical waiver requires both Vd ≤ 40 and difference strictly below 0.5", () => {
  const base = { speed: 40, incomingPct: -0.3, lengthM: 0 };
  assert.equal(calculateVertical(db, { ...base, outgoingPct: 0.199 }).values.mayOmit, true);
  assert.equal(calculateVertical(db, { ...base, outgoingPct: 0.2 }).values.mayOmit, false);
  assert.equal(calculateVertical(db, { ...base, speed: 50, outgoingPct: 0.199 }).status, "不符合");
});

test("ramp distinguishes V′=0, unlisted combinations, and layout", () => {
  const base = { direction: "exit", layout: "parallel", mainSpeed: 80, gradePct: 0 };
  const answer = calculateRamp(db, { ...base, rampPointSpeed: 0 });
  assert.deepEqual(answer.values.baseLengthsM, { DL: 130, DT: 55, DP: 80 });
  assert.deepEqual(calculateRamp(db, { ...base, layout: "direct", rampPointSpeed: 0 }).values.baseLengthsM, { DL: 130, DS: 125 });
  const blank = calculateRamp(db, { ...base, rampPointSpeed: 80 });
  const dash = calculateRamp(db, { ...base, rampPointSpeed: 70 });
  assert.equal(blank.status, "不符合");
  assert.equal(blank.issues[0].status, "不符合");
  assert.match(blank.issues[0].message, /表 4\.3\.8\.1.*空白/);
  assert.match(dash.issues[0].message, /破折號/);
  const validAtLimit = calculateRamp(db, { ...base, rampPointSpeed: 60 });
  assert.equal(validAtLimit.status, "已計算");
  assert.equal(validAtLimit.values.baseLengthsM.DL, 80);
  const unlisted = calculateRamp(db, { ...base, rampPointSpeed: 55 });
  assert.equal(unlisted.status, "待確認");

  const entry = { ...base, direction: "entry" };
  const entryBlank = calculateRamp(db, { ...entry, rampPointSpeed: 70 });
  assert.equal(entryBlank.status, "不符合");
  assert.equal(entryBlank.issues.length, 1);
  assert.match(entryBlank.issues[0].message, /表 4\.3\.8\.4.*空白/);
  const entryDash = calculateRamp(db, { ...entry, rampPointSpeed: 60 });
  assert.equal(entryDash.status, "待確認");
  const aboveToolLimit = calculateRamp(db, { ...entry, mainSpeed: 120, rampPointSpeed: 90 });
  assert.equal(aboveToolLimit.status, "不符合");
  assert.equal(aboveToolLimit.checks[0].limit, 80);
  assert.equal(aboveToolLimit.values.baseLengthsM.AL, 240);
});

test("ramp correction uses signed table factors and preserves configuration lengths", () => {
  const exit = { direction: "exit", layout: "parallel", mainSpeed: 80, rampPointSpeed: 0 };
  const checkExit = (gradePct) => calculateRamp(db, { ...exit, gradePct });
  assert.deepEqual(checkExit(4).values.applicableLengthsM, { DL: 110.5, DT: 55, DP: 80 });
  assert.equal(checkExit(-4).values.applicableLengthsM.DL, 157.3);
  for (const gradePct of [2, -2]) {
    const answer = checkExit(gradePct);
    assert.equal(answer.values.applicableLengthsM.DL, 130);
    assert.ok(!hasIssue(answer, "ramp-grade-correction"));
  }
  for (const gradePct of [undefined, 3.5, -7]) {
    const answer = checkExit(gradePct);
    assert.equal(answer.values.applicableLengthsM.DL, null);
    assert.ok(hasIssue(answer, "ramp-grade-correction"));
  }
  const entry = { ...exit, direction: "entry", rampPointSpeed: 40, gradePct: 4 };
  assert.deepEqual(calculateRamp(db, entry).values.applicableLengthsM, { AL: 264, BL: 72, AT: 70, ML: 160 });
  assert.deepEqual(calculateRamp(db, { ...entry, mainSpeed: 120, rampPointSpeed: 0, gradePct: -6 })
    .values.applicableLengthsM, { AL: 336, BL: 189, AT: 95, ML: 99 });
  assert.deepEqual(calculateRamp(db, { ...entry, mainSpeed: 110 }).values.applicableLengthsM,
    { AL: null, BL: null, AT: 90, ML: null });
  const dash = calculateRamp(db, { ...entry, mainSpeed: 60 });
  assert.equal(dash.values.applicableLengthsM.BL, null);
  assert.ok(hasIssue(dash, "missing-BL"));
});

test("ramp width uses inner radius and distinguishes lane and total", () => {
  const answer = calculateRampWidth(db, { innerRadiusM: 250, lanes: 1, vehicle: "WB12" });
  assert.equal(answer.values.minimumM, 4.3);
  assert.equal(answer.values.totalMinimumM, 6.2);
  assert.equal(calculateRampWidth(db, { innerRadiusM: 145, lanes: 2, vehicle: "WB12" }).status, "待確認");
  const nose = calculateRampSpacing(db, { speed: 80, sequence: "entry-exit" });
  assert.equal(nose.values.minimumM, 240);
  assert.equal(nose.status, "待確認");
});

test("lane width exception is conditional on road grade and restricted space", () => {
  const common = { speed: 60, roadGrade: 3, laneWidthM: 3, urbanMainOrSecondary: true };
  assert.equal(calculateCrossSection(db, { ...common, restrictedSpace: true }).status, "符合");
  assert.equal(calculateCrossSection(db, common).status, "不符合");
});

test("widening retains zero, and crossing clearance differs from tunnel clearance", () => {
  const widen = calculateWidening(db, { speed: 20, radius: 3000, vehicle: "BUS", lanes: 2, tangentWidthM: 6.5 });
  assert.equal(widen.values.listedM, 0);
  assert.equal(widen.values.mayOmit, true);
  assert.equal(calculateClearance(db, { context: "tunnel", clearanceM: 4.6 }).status, "符合");
  assert.equal(calculateClearance(db, { context: "crossing", clearanceM: 4.6 }).status, "未達建議");
  assert.equal(calculateClearance(db, { context: "bridge", clearanceM: 4.5, restrictedVehicleHeightM: 4 }).status, "不符合");
});

test("lane balance handles merge, diverge, and sequential lane drops", () => {
  assert.equal(checkLaneBalance(db, { context: "merge", before: [3, 1], after: 3 }).status, "符合");
  assert.equal(checkLaneBalance(db, { context: "diverge", before: 3, after: [3, 2] }).status, "不符合");
  assert.equal(checkLaneBalance(db, { context: "lane-drop", before: 4, after: 2 }).status, "不符合");
  const taper = calculateTaper(db, { context: "underpass", speed: 80, widthChangeM: 1.5, lengthM: 60 });
  assert.equal(taper.values.targetM, 60);
  assert.equal(findCheck(taper, "漸縮長度").status, "符合");
});
