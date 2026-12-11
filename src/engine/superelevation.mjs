import { choice, decimalDifference, number, result, roundTenth, ruleValue } from "./result.mjs";

export const ZONES = ["urban", "rural-no-ice", "rural-ice"];

function tableId(zone, crownPct) {
  const index = [1.5, 2].indexOf(crownPct);
  return index < 0 ? null : `s.e-table-${(zone === "urban" ? 3 : 1) + index}`;
}

export function calculateSuperelevation(db, input) {
  const { speed, radius, maximumPct, crownPct, zone,
    road = "mainline", exemptionBasis, actualPct } = input;
  number("設計速率", speed, Number.MIN_VALUE);
  number("半徑", radius, Number.MIN_VALUE);
  number("最大超高率", maximumPct, Number.MIN_VALUE, 100);
  number("正常路拱幅度", crownPct, Number.MIN_VALUE, 100);
  choice("地區", zone, ZONES);
  choice("路段", road, ["mainline", "ramp"]);
  if (exemptionBasis !== undefined) choice("免設超高採用基準", exemptionBasis, ["minimum", "recommended"]);
  const out = result(db, input);
  const context = out.lookup("s.emax", zone);
  const max = maximumPct / 100;
  if (max < context.emaxLower || max > context.emaxUpper) {
    out.issue("maximum-outside-range", "選用的最大超高率超出該區位與氣候的表列範圍。", "s.emax");
  }

  const curve = out.lookup("h.rmin", speed);
  const radiusMin = curve?.[`RminE${maximumPct}`];
  if (!Number.isFinite(radiusMin)) {
    out.issue("radius-minimum-unlisted", "表 3.4 無此速率與最大超高率組合。", "h.rmin");
  } else {
    out.check("Rmin", radius, ">=", radiusMin, "m", "required", "h.rmin");
  }

  const rn = out.lookup("s.rn", speed);
  const adoptedRn = exemptionBasis === "minimum" ? rn?.RnMin : exemptionBasis === "recommended" ? rn?.RnRec : undefined;
  const rnFromCrown = crownPct < 3.5
    ? out.formula("s.rn-formula", { speed, eCrown: -crownPct / 100 }, speed ** 2 / (127 * (0.035 - crownPct / 100)))
    : null;
  if (rnFromCrown === null) {
    out.issue("crown-outside-rn-formula", "正常路拱與摩擦係數使 Rn 公式分母不為正。", "s.rn-formula");
  }
  const exemption = rn ? {
    minimum: { radius: rn.RnMin, eligible: radius >= rn.RnMin },
    recommended: { radius: rn.RnRec, eligible: radius >= rn.RnRec },
  } : null;
  if (zone === "urban" && rn) {
    for (const option of Object.values(exemption)) {
      if (radius === option.radius) {
        option.eligible = null;
        out.issue("urban-rn-equality", "R 等於表列 Rn，表 3.5.6 與市區式 5 的等號適用方式待確認。", "s.rn", "s.e-5");
        break;
      }
    }
  }

  const table = tableId(zone, crownPct);
  const listed = table ? out.lookup(table, speed, maximumPct, radius) : null;
  const fs = out.lookup("s.friction", speed)?.[road];
  const vr = out.lookup("s.average-speed", speed)?.Vr;
  let candidate = null;
  if (Number.isFinite(fs) && Number.isFinite(vr)) {
    const rMinFormula = out.formula("s.rmin-formula", { speed, max, fs }, speed ** 2 / (127 * (max + fs)));
    const rr = out.formula("s.rr", { vr, max }, vr ** 2 / (127 * max));
    const terms = { radius, rr, rMinFormula, max };
    if (zone === "urban") {
      if (radius <= rr && rr > rMinFormula) {
        const raw = out.formula("s.e-4", terms, max * rMinFormula / (rr - rMinFormula) * (rr / radius - 1));
        candidate = { pct: raw * 100, displayPct: roundTenth(raw * 100) };
      } else if (radius > rr && adoptedRn !== undefined && radius !== adoptedRn) {
        candidate = { crown: radius > adoptedRn ? "NC" : "RC", radius, adoptedRn };
        out.decision("s.e-5", { radius, rr, adoptedRn }, candidate.crown);
      } else {
        out.issue("urban-branch-undetermined", "市區式需要可辨識的 Rn 基準，或公式適用範圍待確認。", "s.e-4", "s.e-5", "s.rn");
      }
    } else {
      const lower = out.formula("s.e-3", terms, max * rMinFormula / radius);
      if (radius <= rr && rr <= rMinFormula) {
        out.issue("superelevation-formula-domain", "Rr 不大於公式 Rmin，建議超高公式適用性待確認。", "s.e-1");
      } else {
        const rec = radius <= rr
          ? out.formula("s.e-1", terms, max * (1 - (1 - rMinFormula / radius) ** 2 / (2 * (1 - rMinFormula / rr))))
          : out.formula("s.e-2", terms, max * (rr / radius) * (1 - (rr - rMinFormula) / (2 * radius)));
        candidate = { minimumPct: lower * 100, recommendedPct: rec * 100,
          displayMinimumPct: roundTenth(lower * 100), displayRecommendedPct: roundTenth(rec * 100) };
      }
    }
  } else {
    out.issue("friction-unlisted", "無對應的橫向摩擦係數或平均行駛速率。", "s.friction", "s.average-speed");
  }

  if (!listed) {
    out.issue("superelevation-unlisted", "超高原表無精確格位。公式結果僅供比對，採用值待確認。", ...(table ? [table] : ["s.emax"]));
  } else if ([listed.eMin, listed.eRec, listed.eCell].some((item) => typeof item === "string")) {
    out.issue("crown-transition", "原表含 NC 或 RC 路拱符號，需依實際斷面與適用條件確認。", table, "s.rn");
  } else if (candidate && (zone === "urban"
    ? listed.eCell !== candidate.displayPct
    : listed.eMin !== candidate.displayMinimumPct || listed.eRec !== candidate.displayRecommendedPct)) {
    out.issue("formula-table-discrepancy", "四捨五入後的公式值與原表值有差異，已並列供確認。", table, ...(zone === "urban" ? ["s.e-4"] : ["s.e-1", "s.e-2", "s.e-3"]));
  }

  if (actualPct !== undefined) {
    number("實設超高率", actualPct, -100, 100);
    out.check("實設超高率上限", actualPct, "<=", maximumPct, "%", "required", "s.emax");
    if (listed && Number.isFinite(listed.eMin) && !out.hasIssues()) {
      out.check("actual-e", actualPct, ">=", listed.eMin, "%", "required", table);
    } else {
      out.issue("actual-e-review", "實設超高率須連同路拱、公式差異與市區調整條件確認。", ...(table ? [table] : ["s.emax"]));
    }
  }
  return out.finish({ minimumRadiusM: Number.isFinite(radiusMin) ? radiusMin : null,
    tableId: table, listed: listed ?? null, formulaCandidate: candidate,
    exemption, adoptedRnM: adoptedRn ?? null, rnFromCrownM: rnFromCrown });
}

export function calculateRunoff(db, input, { withSpiral = true } = {}) {
  const { speed, edgeOffsetM, laneWidthM, startCrossfallPct, endCrossfallPct,
    crownReversal = false, availableM, curveSharePct } = input;
  const fields = [
    ["設計速率", speed, Number.MIN_VALUE],
    ["縱坡基線至最外側車道邊線寬度", edgeOffsetM, 0],
    ["車道寬", laneWidthM, Number.MIN_VALUE],
    ["起點橫坡", startCrossfallPct, -100, 100],
    ["終點橫坡", endCrossfallPct, -100, 100],
  ];
  for (const [name, value, min, max] of fields) {
    if (value !== undefined) number(name, value, min, max);
  }
  if (typeof crownReversal !== "boolean") throw new TypeError("crownReversal 必須為布林值");
  const out = result(db, input);
  const missing = fields.filter(([, value]) => value === undefined).map(([name]) => name);
  const gr = speed === undefined ? null : out.lookup("s.gr", speed);
  const tangentRunoutSeparate = withSpiral && curveSharePct === undefined && !crownReversal
    && startCrossfallPct * endCrossfallPct < 0;
  const runoffStartPct = tangentRunoutSeparate ? 0 : startCrossfallPct;
  const deltaE = missing.length ? null : Math.abs(decimalDifference(endCrossfallPct, runoffStartPct)) / 100;
  let minimum = null;
  let recommended = null;
  if (missing.length) {
    out.issue("runoff-input-missing", `缺少${missing.join("、")}，超高漸變長度待確認。`, "s.le");
  } else if (!gr) {
    out.issue("runoff-speed-unlisted", "無表列最大超高漸變率。", "s.gr");
  } else if (deltaE === 0) {
    minimum = recommended = 0;
  } else {
    const floor = crownReversal ? ruleValue(db, "s.crown-rate") : 0;
    const calculate = (Gr, time) => out.formula("s.le",
      { B: edgeOffsetM, W: laneWidthM, deltaE, Gr, Vd: speed, s: time },
      Math.max((edgeOffsetM + laneWidthM) * deltaE / (2 * Gr), speed * time / 3.6));
    const maxGr = 1 / gr.GrMaxDenominator;
    const recGr = 1 / gr.GrRecDenominator;
    if (maxGr >= floor) minimum = calculate(maxGr, ruleValue(db, "s.runoff-time-min"));
    else out.issue("incompatible-runoff-gradient", "正常與反向路拱間的 Gr 下限大於表列容許最大值，漸變長度待確認。", "s.gr", "s.crown-rate");
    if (recGr >= floor) recommended = calculate(recGr, ruleValue(db, "s.runoff-time-rec"));
    else out.issue("incompatible-recommended-gradient", "正常與反向路拱間的 Gr 下限大於表列建議值，建議長度待確認。", "s.gr", "s.crown-rate");
  }
  if (availableM !== undefined) {
    number("可用漸變長度", availableM, 0);
    out.check("Le", availableM, ">=", minimum, "m", "required", "s.le", "s.gr");
  }
  if (curveSharePct !== undefined) {
    number("無緩和曲線時位於圓曲線的百分比", curveSharePct, 0, 100);
    out.check("curve-share", curveSharePct, "<=", 50, "%", "required", "s.runoff-location");
    out.check("curve-share-rec-min", curveSharePct, ">=", 20, "%", "recommended", "s.runoff-location");
    out.check("curve-share-rec-max", curveSharePct, "<=", 40, "%", "recommended", "s.runoff-location");
  }
  const values = { minimumM: minimum, recommendedM: recommended, deltaE };
  if (tangentRunoutSeparate) values.tangentRunoutSeparate = true;
  return out.finish(values);
}
