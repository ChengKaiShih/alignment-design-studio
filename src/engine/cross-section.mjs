import { choice, decimalDifference, number, result, ruleValue, whole } from "./result.mjs";

export function calculateCrossSection(db, input) {
  const { speed, roadGrade, laneWidthM, singleTwoWay = false, totalWidthM,
    restrictedSpace, urbanMainOrSecondary, urbanSharedRoad, innerShoulderM,
    outerShoulderM, shoulderException, medianM, shoulderCrossfallPct, laneCrossfallPct } = input;
  number("設計速率", speed, Number.MIN_VALUE);
  choice("公路等級", roadGrade, [1, 2, 3, 4, 5, 6]);
  const out = result(db, input);
  const group = speed >= 80 ? "≥80" : speed > 50 ? "50<Vd<80" : "≤50";
  const lane = singleTwoWay ? null : out.lookup("x.lane", group);
  let laneMin = singleTwoWay ? ruleValue(db, "x.single-lane") : lane?.WMin;
  let laneSource = singleTwoWay ? "x.single-lane" : "x.lane";
  if (!singleTwoWay && restrictedSpace === true) {
    const id = speed === 60 && roadGrade >= 3 && urbanMainOrSecondary === true
      ? "x.lane-60" : speed < 30 ? "x.lane-low" : null;
    if (id) {
      laneMin = ruleValue(db, id);
      laneSource = id;
    }
  }
  if (urbanSharedRoad === true) {
    out.issue("external-urban-standard", "與市區道路共線時，最外側車道及適用路肩例外須依市區道路規範確認。", "x.mixed-lane", "x.shoulder-urban");
  }
  if (laneWidthM !== undefined) {
    number("每車道寬", laneWidthM, 0);
    if (urbanSharedRoad !== true) out.check("車道寬下限", laneWidthM, ">=", laneMin, "m", singleTwoWay ? "recommended" : "required", laneSource);
    if (!singleTwoWay && urbanSharedRoad !== true) {
      out.check("車道寬上限", laneWidthM, "<=", lane?.WMax, "m", "required", "x.lane");
    }
  }
  if (singleTwoWay && totalWidthM !== undefined) {
    number("單車道含雙側路肩總寬", totalWidthM, 0);
    out.check("單車道含雙側路肩總寬", totalWidthM, ">=", ruleValue(db, "x.single-total"), "m", "recommended", "x.single-total");
  }

  const shoulder = out.lookup("x.shoulder", roadGrade);
  const shoulderMin = shoulderException === true ? ruleValue(db, "x.shoulder-limited") : null;
  for (const side of ["inner", "outer"]) {
    const width = side === "inner" ? innerShoulderM : outerShoulderM;
    if (width === undefined) continue;
    number(`${side} 路肩寬`, width, 0);
    if (side === "outer" && urbanSharedRoad === true) continue;
    out.check(`${side} 路肩寬`, width, ">=", shoulderMin ?? shoulder?.[`${side}Min`], "m", "required",
      shoulderMin === null ? "x.shoulder" : "x.shoulder-limited");
    if (shoulder) out.check(`${side} 路肩建議寬`, width, ">=", shoulder[`${side}Rec`], "m", "recommended", "x.shoulder");
  }
  if (medianM !== undefined && roadGrade <= 2) {
    number("中央分隔帶含設置之內路肩寬", medianM, 0);
    out.check("中央分隔帶", medianM, ">=", ruleValue(db, "x.median"), "m", "required", "x.median");
  }
  if (shoulderCrossfallPct !== undefined || laneCrossfallPct !== undefined) {
    number("路肩橫坡", shoulderCrossfallPct, -100, 100);
    number("鄰接車道橫坡", laneCrossfallPct, -100, 100);
    out.check("路肩與車道橫坡差", Math.abs(decimalDifference(shoulderCrossfallPct, laneCrossfallPct)), "<=",
      ruleValue(db, "x.shoulder-crossfall"), "%", "required", "x.shoulder-crossfall");
  }
  return out.finish({ laneMinimumM: laneMin ?? null, laneMaximumM: lane?.WMax ?? null, shoulder: shoulder ?? null, exceptionShoulderMinimumM: shoulderMin });
}

export function calculateWidening(db, input) {
  const { speed, radius, vehicle, lanes, tangentWidthM, actualM } = input;
  number("設計速率", speed, Number.MIN_VALUE);
  number("平曲線半徑", radius, Number.MIN_VALUE);
  whole("車道數", lanes, 1);
  number("直線段行車道總寬", tangentWidthM, Number.MIN_VALUE);
  choice("加寬設計車種", vehicle, ["SU", "BUS", "WB12", "WB15"]);
  const out = result(db, input);
  const { X, Y } = out.lookup("x.widening-vehicle", vehicle);
  const tableNumber = lanes === 2 ? [6, 6.5, 7, 7.3].indexOf(tangentWidthM) + 2 : 1;
  const table = tableNumber >= 2 && ["BUS", "WB15"].includes(vehicle) ? `x.widening-${tableNumber}` : null;
  const listedM = table ? out.lookup(table, vehicle, radius, speed)?.deltaW ?? null : null;
  let calculatedM = null;
  if (radius ** 2 < Y) {
    out.issue("widening-domain", "平曲線半徑超出車輛加寬公式的實數範圍。", "x.widening");
  } else {
    const Uc = 2.5 + Math.sqrt(radius ** 2 + X) - Math.sqrt(radius ** 2 - Y);
    const Cc = (speed + 90) / 200;
    const Zc = 0.1 * speed / Math.sqrt(radius);
    calculatedM = out.formula("x.widening", { N: lanes, R: radius, Vd: speed, X, Y, Wn: tangentWidthM, Uc, Cc, Zc },
      lanes * (Uc + Cc) + Zc - tangentWidthM);
  }

  const limit = ruleValue(db, "x.widening-waiver");
  const compare = listedM ?? calculatedM;
  const disagreement = listedM !== null && calculatedM !== null && (listedM < limit) !== (calculatedM < limit);
  if (disagreement) {
    out.issue("widening-waiver-discrepancy", "原表與公式位在 0.5 m 免設門檻的不同側，是否免設待確認。", table, "x.widening", "x.widening-waiver");
  }
  const mayOmit = compare === null || disagreement ? null : compare < limit;
  const neededM = mayOmit === null ? null : mayOmit ? 0 : compare;
  if (actualM !== undefined) {
    number("全行車道實設加寬", actualM, 0);
    out.check("加寬量", actualM, ">=", neededM, "m", "required", table && listedM !== null ? table : "x.widening", "x.widening-waiver");
  }
  return out.finish({ listedM, calculatedM, mayOmit, neededM, perLaneM: neededM === null ? null : neededM / lanes });
}

export function calculateClearance(db, input) {
  const { context, clearanceM, restrictedVehicleHeightM } = input;
  const ids = { tunnel: "x.tunnel-clear", bridge: "x.bridge-clear",
    crossing: "x.grade-separated-clear", "slow-crossing": "x.grade-separated-slow-clear" };
  choice("淨空場景", context, Object.keys(ids));
  number("實際淨高", clearanceM, 0);
  const out = result(db, input);
  let thresholdM;
  if (restrictedVehicleHeightM !== undefined) {
    if (context === "slow-crossing") throw new RangeError("專用慢車道請依專用場景檢核");
    number("最大可通行設計車種高度", restrictedVehicleHeightM, Number.MIN_VALUE);
    const id = `x.restricted-clear-${context}`;
    thresholdM = out.formula(id, { Hmax: restrictedVehicleHeightM }, restrictedVehicleHeightM + 0.5);
    out.check("限制車種淨高", clearanceM, ">", thresholdM, "m", "required", id);
  } else {
    const id = ids[context];
    const criterion = db.record(id).values[0];
    thresholdM = criterion.value;
    out.check("淨高", clearanceM, criterion.operator, thresholdM, "m", "recommended", id);
  }
  return out.finish({ thresholdM });
}

export function calculateTaper(db, input) {
  const { context, speed, widthChangeM, lengthM } = input;
  const options = { overpass: [5, true], underpass: [2, true], "lane-drop": [2, false],
    "climb-in": [5, false], "climb-out": [2, false] };
  choice("漸縮場景", context, Object.keys(options));
  number("設計速率", speed, Number.MIN_VALUE);
  number("橫向縮減寬度", widthChangeM, Number.MIN_VALUE);
  const out = result(db, input);
  const id = `x.taper-${context}`;
  const [divisor, required] = options[context];
  const ratio = out.formula(id, { Vd: speed }, speed / divisor);
  const targetM = out.geometry("L = taperRatio * widthChange", "m", { ratio, widthChangeM }, ratio * widthChangeM);
  if (lengthM !== undefined) {
    number("實設漸縮長度", lengthM, 0);
    out.check("漸縮長度", lengthM, ">=", targetM, "m", required ? "required" : "recommended", id);
  }
  return out.finish({ ratio, targetM });
}

export function checkLaneBalance(db, input) {
  const { context, before, after } = input;
  choice("車道平衡場景", context, ["merge", "diverge", "lane-drop"]);
  const out = result(db, input);
  if (context === "lane-drop") {
    whole("縮減前車道數", before, 1);
    whole("縮減後車道數", after, 1);
    if (after > before) throw new RangeError("縮減後車道數不可大於縮減前");
    const dropped = before - after;
    out.check("單次縮減車道數", dropped, "<=", ruleValue(db, "x.lane-drop"), "1", "required", "x.lane-drop");
    return out.finish({ dropped });
  }

  const merge = context === "merge";
  const branches = merge ? before : after;
  const single = merge ? after : before;
  if (!Array.isArray(branches) || branches.length < 2) throw new TypeError("分匯流支線須至少兩支");
  branches.forEach((count) => whole("支線車道數", count, 1));
  whole("單側總車道數", single, 1);
  const id = `x.balance-${context}`;
  const total = branches.reduce((sum, count) => sum + count, 0);
  const target = out.formula(id, merge ? { beforeTotal: total } : { afterTotal: total }, total - 1);
  out.check("車道平衡", single, merge ? ">=" : "=", target, "1", "required", id);
  return out.finish({ branchTotal: total, target });
}
