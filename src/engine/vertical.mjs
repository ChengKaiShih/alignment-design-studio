import { choice, decimalDifference, number, result, ruleValue } from "./result.mjs";

export function calculateVertical(db, input) {
  const { speed, incomingPct, outgoingPct, lengthM, pviStationM, pviElevationM,
    ice, tunnelVentilation, drainageSensitive, crossfallPct, inHorizontalCurve } = input;
  number("設計速率", speed, Number.MIN_VALUE);
  number("前坡", incomingPct, -100, 100);
  number("後坡", outgoingPct, -100, 100);
  if (tunnelVentilation !== undefined) choice("隧道通風", tunnelVentilation, ["mechanical", "natural"]);
  if (lengthM !== undefined) number("豎曲線長度", lengthM, 0);
  if (pviStationM !== undefined) number("PVI 樁號", pviStationM);
  if (pviElevationM !== undefined) number("PVI 高程", pviElevationM);
  const out = result(db, input);

  const grades = out.lookup("v.grade", speed);
  if (!grades) out.issue("grade-unlisted", "表 3.10.2 無此速率。", "v.grade");
  for (const [side, grade] of [["前坡", incomingPct], ["後坡", outgoingPct]]) {
    const absolute = Math.abs(grade);
    out.check(side, absolute, "<=", grades?.GMax, "%", "required", "v.grade");
    out.check(`${side}建議值`, absolute, "<=", grades?.GRec, "%", "recommended", "v.grade");
    if (ice === true) out.check(`${side}冰雪條件`, absolute, "<=", ruleValue(db, "v.grade-ice"), "%", "required", "v.grade-ice");
    if (drainageSensitive === true) out.check(`${side}排水`, absolute, ">=", ruleValue(db, "v.grade-drainage"), "%", "recommended", "v.grade-drainage");
    if (tunnelVentilation !== undefined) {
      const id = tunnelVentilation === "mechanical" ? "v.grade-tunnel-mech" : "v.grade-tunnel-no-mech";
      out.check(`${side}隧道縱坡`, absolute, "<", ruleValue(db, id), "%", "recommended", id);
    }
  }

  // Compare differences in decimal percentage points without cancellation near 0.5%.
  const difference = decimalDifference(outgoingPct, incomingPct);
  const type = difference === 0 ? "none" : difference < 0 ? "crest" : "sag";
  const waiver = db.record("v.curve-waiver").values;
  const mayOmit = type === "none" || (speed <= waiver[0].value && Math.abs(difference) < waiver[1].value);
  let curve = null;
  if (type !== "none") {
    const row = out.lookup("v.curve", speed);
    if (!row) out.issue("vertical-curve-unlisted", "表 3.13 無此設計速率。", "v.curve");
    else {
      const kMin = row[`${type}KMin`];
      const kRec = row[`${type}KRec`];
      const calculate = (K) => out.formula("v.lv",
        { K, G1: incomingPct, G2: outgoingPct, LvAbsoluteMin: row.LvAbsoluteMin },
        Math.max(K * Math.abs(difference), row.LvAbsoluteMin));
      curve = { kMin, kRec, absoluteMinimumM: row.LvAbsoluteMin, minimumM: calculate(kMin), recommendedM: calculate(kRec) };
    }
    if (lengthM !== undefined && (lengthM > 0 || !mayOmit)) {
      out.check("Lv", lengthM, ">=", curve?.minimumM, "m", "required", "v.lv", "v.curve");
      if (lengthM > 0) out.check("Lv 建議值", lengthM, ">=", curve?.recommendedM, "m", "recommended", "v.lv", "v.curve");
    }
  }

  let control = null;
  if (lengthM > 0) {
    if (type === "none" || pviStationM === undefined || pviElevationM === undefined) {
      out.issue("vertical-geometry-context", "對稱拋物線控制點需要坡度變化、PVI 樁號與高程。");
    } else {
      const half = lengthM / 2;
      const g1 = incomingPct / 100;
      const g2 = outgoingPct / 100;
      const pvc = { stationM: pviStationM - half, elevationM: pviElevationM - g1 * half };
      const pvt = { stationM: pviStationM + half, elevationM: pviElevationM + g2 * half };
      const x = -incomingPct * lengthM / difference;
      const extremum = x > 0 && x < lengthM ? {
        stationM: pvc.stationM + x,
        elevationM: out.geometry("z = zPVC + g1*x + (g2-g1)*x^2/(2*Lv)", "m",
          { x, g1, g2, lengthM, zPVC: pvc.elevationM }, pvc.elevationM + g1 * x + (g2 - g1) * x * x / (2 * lengthM)),
      } : null;
      control = { pvc, pvi: { stationM: pviStationM, elevationM: pviElevationM }, pvt, extremum };
    }
  }

  let combined = null;
  if (crossfallPct !== undefined) {
    number("超高率", crossfallPct, -100, 100);
    if (inHorizontalCurve !== true) out.issue("combined-grade-context", "需確認是否為平曲線縱坡路段才能套用合成坡度門檻。", "v.combined-grade");
    else {
      const group = speed >= 100 && speed <= 120 ? "120～100"
        : speed >= 80 && speed <= 90 ? "90～80" : speed >= 60 && speed <= 70 ? "70～60" : String(speed);
      const max = out.lookup("v.combined-grade", group)?.IMax;
      combined = [incomingPct, outgoingPct].map((G) => out.formula("v.combined-grade-formula", { G, e: crossfallPct }, Math.hypot(G, crossfallPct)));
      out.check("合成坡度", Math.max(...combined), "<=", max, "%", "required", "v.combined-grade");
      if (ice === true) out.check("冰雪合成坡度", Math.max(...combined), "<=", ruleValue(db, "v.combined-ice"), "%", "required", "v.combined-ice");
    }
  }

  return out.finish({ type, differencePctPoints: Math.abs(difference), mayOmit, curve, control, combinedPct: combined });
}
