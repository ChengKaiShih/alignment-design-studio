import { choice, number, result, ruleValue } from "./result.mjs";
import { calculateRunoff, ZONES } from "./superelevation.mjs?v=1.3.1";

export function calculateHorizontal(db, input, { useSpiralRunoff = true } = {}) {
  const { speed, radius, maximumPct, zone, angleDeg, entrySpiralM,
    exitSpiralM, runoff, noRunoff, terrainConstraint, curveKind = "simple",
    roadGrade, adjacentRadiusM, circularSegmentsM, actualLengthM } = input;
  number("設計速率", speed, Number.MIN_VALUE);
  number("圓曲線半徑", radius, Number.MIN_VALUE);
  number("最大超高率", maximumPct, Number.MIN_VALUE, 100);
  choice("區位", zone, ZONES);
  choice("曲線組合", curveKind, ["simple", "compound", "reverse"]);
  if (roadGrade !== undefined) choice("公路等級", roadGrade, [1, 2, 3, 4, 5, 6]);
  if (runoff && noRunoff) throw new RangeError("超高漸變資料與無漸變選項互斥");
  for (const [key, flag] of [["terrainConstraint", terrainConstraint], ["noRunoff", noRunoff]]) {
    if (flag !== undefined && typeof flag !== "boolean") throw new TypeError(`${key} 必須為布林值`);
  }
  const out = result(db, input);
  const range = out.lookup("s.emax", zone);
  if (maximumPct / 100 < range.emaxLower || maximumPct / 100 > range.emaxUpper) {
    out.issue("maximum-outside-range", "選用的最大超高率超出該區位與氣候的表列範圍。", "s.emax");
  }

  const minimumRadius = out.lookup("h.rmin", speed)?.[`RminE${maximumPct}`];
  if (Number.isFinite(minimumRadius)) {
    out.check("Rmin", radius, ">=", minimumRadius, "m", "required", "h.rmin");
  } else {
    out.issue("radius-minimum-unlisted", "表 3.4 無此速率與最大超高率組合。", "h.rmin");
  }

  const rs = out.lookup("h.rs", speed);
  const radiusExemption = rs ? { minimum: radius > rs.RsMin, recommended: radius > rs.RsRec } : null;
  const waiverSpeed = ruleValue(db, "h.spiral-low-speed-waiver");
  const terrainExemption = speed <= waiverSpeed ? terrainConstraint ?? null : false;
  let compoundRatio = null;
  let compoundExemption = false;
  if (curveKind === "compound") {
    if (roadGrade === undefined || roadGrade <= 2) {
      out.issue("compound-placement", "一、二級公路原則避免複曲線，需確認公路等級及個案條件。", "h.compound-placement");
    }
    if (adjacentRadiusM === undefined || speed < 40) {
      compoundExemption = null;
      out.issue("compound-ratio-context", "缺相鄰圓曲線半徑，或速率未涵蓋於 §3.7.1 的半徑比條件。", "h.compound-high", "h.compound-mid");
    } else {
      number("相鄰圓曲線半徑", adjacentRadiusM, Number.MIN_VALUE);
      const id = speed >= 80 ? "h.compound-high" : "h.compound-mid";
      const { value: limit, operator: original, toolDecision } = db.record(id).values[0];
      const actual = Math.max(radius, adjacentRadiusM) / Math.min(radius, adjacentRadiusM);
      const operator = toolDecision?.operator ?? original;
      compoundRatio = out.decision(id, { radius, adjacentRadiusM },
        { actual, limit, operator, original, toolSource: toolDecision?.source });
      compoundExemption = operator === "<=" ? actual <= limit : actual < limit;
      if (!compoundExemption) {
        out.issue("compound-ratio-exceeded", "相鄰半徑比超出採用門檻，須連同免設條件及圓曲線間的緩和曲線配置確認。", id, "h.compound-placement");
      }
    }
  }

  let mayOmit = radiusExemption?.minimum || terrainExemption || compoundExemption
    ? true : !rs || terrainExemption === null || compoundExemption === null ? null : false;
  if (curveKind === "reverse" && (roadGrade === undefined || roadGrade <= 2)) {
    mayOmit = roadGrade === undefined ? null : false;
    if (roadGrade === undefined) out.issue("reverse-grade", "反向曲線需確認公路等級，第一、二級路應設緩和曲線。", "h.reverse-placement");
  }
  const withSpiral = useSpiralRunoff && curveKind === "simple" && !(entrySpiralM === 0 && exitSpiralM === 0);
  const runoffResult = runoff ? calculateRunoff(db, { ...runoff, speed }, { withSpiral }) : null;
  const runoffMin = noRunoff ? 0 : runoffResult?.values.minimumM;
  const runoffRec = noRunoff ? 0 : runoffResult?.values.recommendedM;
  if (mayOmit !== true && runoffMin == null) {
    out.issue("missing-runoff", "缺少有效的 Le 或無漸變依據，緩和曲線最短長度待確認。", "h.ls", "s.le");
  }
  if (runoffResult?.issues.length) {
    out.issue("runoff-review", "超高漸變計算含待確認項目。", "h.ls", "s.le", "s.gr");
  }

  function spiral(jId, j, le) {
    if (!rs || !(j > 0)) return { comfortM: null, lengthM: null, parameterM: null };
    out.formula(jId, { Vd: speed }, j);
    const comfortM = speed ** 3 / (47 * j * radius);
    if (le == null) {
      out.decision("h.ls", { Vd: speed, J: j, R: radius, LeMin: null }, { comfortM });
      return { comfortM, lengthM: null, parameterM: null };
    }
    const lengthM = out.formula("h.ls", { Vd: speed, J: j, R: radius, LeMin: le }, Math.max(comfortM, le));
    return { comfortM, lengthM, parameterM: out.geometry("A = sqrt(R*Ls)", "m", { radius, lengthM }, Math.sqrt(radius * lengthM)) };
  }

  const spiralMinimum = spiral("h.j-max", 1.1 - speed / 200, runoffMin);
  const spiralRecommended = spiral("h.j-rec", 0.7 - speed / 400, runoffRec);
  function providedSpiral(label, length) {
    if (length === undefined) return null;
    number(label, length, 0);
    if (length > 0) {
      out.check(label, length, ">=", spiralMinimum.lengthM, "m", "required", "h.ls");
      if (useSpiralRunoff && Number.isFinite(spiralRecommended.lengthM)) {
        out.check(`${label}建議長度`, length, ">=", spiralRecommended.lengthM, "m", "recommended", "h.ls");
      }
    }
    else if (mayOmit === false) out.check(label, length, ">", 0, "m", "required", "h.spiral-radius-waiver", "h.spiral-low-speed-waiver");
    else if (mayOmit === null) out.issue("spiral-waiver-review", "未設緩和曲線，免設條件待確認。", "h.spiral-radius-waiver", "h.spiral-low-speed-waiver");
    return { lengthM: length, parameterM: out.geometry("A = sqrt(R*Ls)", "m", { radius, length }, Math.sqrt(radius * length)) };
  }

  const entry = providedSpiral("入口緩和曲線", entrySpiralM);
  const exit = providedSpiral("出口緩和曲線", exitSpiralM);
  const lengths = out.lookup("h.same-direction", speed);
  let recommendedLength = null;
  let geometry = null;
  if (angleDeg !== undefined) {
    number("同向組切線交角", angleDeg, Number.MIN_VALUE, 180);
    if (lengths) recommendedLength = angleDeg >= 6 ? lengths.lengthRecThetaGe6
      : out.formula("h.small-angle", { N: lengths.lengthRecThetaLt6Numerator, theta: angleDeg },
        lengths.lengthRecThetaLt6Numerator / (angleDeg + 6));
    if (curveKind === "simple" && entry && exit) {
      const arcAngleRad = angleDeg * Math.PI / 180 - (entry.lengthM + exit.lengthM) / (2 * radius);
      if (arcAngleRad <= 0) out.issue("no-positive-circular-arc", "交角不足以容納指定緩和曲線及正長度圓弧。");
      else {
        const arcM = out.geometry("Lc = R*(theta - (LsIn+LsOut)/(2*R))", "m",
          { radius, angleDeg, entrySpiralM, exitSpiralM }, radius * arcAngleRad);
        geometry = { arcAngleRad, arcM, totalM: arcM + entry.lengthM + exit.lengthM };
      }
    }
  }
  if (actualLengthM !== undefined) number("同向曲線組實設總長", actualLengthM, 0);
  const length = actualLengthM ?? geometry?.totalM;
  if (length !== undefined) {
    out.check("同向曲線組最短長度", length, ">=", lengths?.lengthMin, "m", "required", "h.same-direction");
    if (recommendedLength !== null) out.check("同向曲線組建議長度", length, ">=", recommendedLength, "m", "recommended", "h.same-direction");
  }
  if (curveKind === "compound" && circularSegmentsM !== undefined) {
    if (!Array.isArray(circularSegmentsM) || circularSegmentsM.length < 2) throw new TypeError("複曲線各圓段須至少兩段");
    const minimum = out.lookup("h.compound-arc", speed)?.LcMin;
    circularSegmentsM.forEach((segment, index) => {
      number("複曲線圓段長", segment, 0);
      out.check(`圓段 ${index + 1}`, segment, ">=", minimum, "m", "required", "h.compound-arc");
    });
  }
  return out.finish({ minimumRadiusM: Number.isFinite(minimumRadius) ? minimumRadius : null,
    radiusExemption, terrainExemption, compoundExemption, mayOmit, compoundRatio, runoff: runoffResult,
    spiralMinimum, spiralRecommended, entry, exit, geometry, minimumLengthM: lengths?.lengthMin ?? null, recommendedLengthM: recommendedLength });
}

export function buildRadiusSpiralMatrix(db, { radiiM, speeds, ...options }) {
  if (!Array.isArray(radiiM) || !radiiM.length || !Array.isArray(speeds) || !speeds.length) {
    throw new TypeError("矩陣需要非空的半徑及速度陣列");
  }
  return speeds.flatMap((speed) => radiiM.map((radius) =>
    calculateHorizontal(db, { ...options, speed, radius }, { useSpiralRunoff: false })));
}
