import { choice, number, result, ruleValue } from "./result.mjs?v=1.3.0-ramp";

export function calculateRampWidth(db, input) {
  const { innerRadiusM, vehicle, lanes, widthM, leftShoulderM, rightShoulderM } = input;
  number("行車道內緣半徑", innerRadiusM, Number.MIN_VALUE);
  choice("設計車種", vehicle, ["P", "SU", "WB12"]);
  choice("車道數", lanes, [1, 2]);
  const out = result(db, input);
  const row = out.lookup("r.width", innerRadiusM >= 200 ? ">=200" : String(innerRadiusM));
  if (!row) out.issue("ramp-radius-unlisted", "表 4.3.6.2 無精確內緣半徑格位，插值與選列方式待確認。", "r.width");
  const minimumM = row?.[`${lanes === 1 ? "single" : "double"}${vehicle}`] ?? null;
  const totalMinimumM = lanes === 1 ? row?.[`withShoulders${vehicle}`] ?? null : null;
  const shoulder = ruleValue(db, "r.shoulder-min");
  if (widthM !== undefined) {
    number("匝道行車道總寬", widthM, 0);
    out.check("行車道寬", widthM, ">=", minimumM, "m", "required", "r.width");
  }
  for (const [label, width] of [["左側路肩", leftShoulderM], ["右側路肩", rightShoulderM]]) {
    if (width === undefined) continue;
    number(label, width, 0);
    out.check(label, width, ">=", shoulder, "m", "required", "r.shoulder-min");
  }
  if (rightShoulderM !== undefined) {
    out.check("右側路肩建議", rightShoulderM, ">", ruleValue(db, "r.shoulder-right"), "m", "recommended", "r.shoulder-right");
  }
  const totalM = [widthM, leftShoulderM, rightShoulderM].every(Number.isFinite)
    ? widthM + leftShoulderM + rightShoulderM : null;
  if (lanes === 1 && totalM !== null) out.check("單車道含路肩總寬", totalM, ">=", totalMinimumM, "m", "required", "r.width");
  if (totalM !== null && minimumM !== null) {
    out.check("總寬建議上限", totalM, "<=", minimumM + ruleValue(db, "r.shoulder-total"), "m", "recommended", "r.shoulder-total");
  }
  return out.finish({ minimumM, totalMinimumM, totalM });
}

export function calculateRamp(db, input) {
  const { direction, layout, mainSpeed, rampPointSpeed, rampDesignSpeed,
    form, laneCount = 1, gradePct, rampGradePct, mainGradePct, mainRadiusM, mainSuperelevationPct,
    mainGradeException, decisionSightCase, decisionSightSpeed, mergeAreaSpeed, crossfallDifferencePct, setbackM, noseSpeed, tunnelSeparationM, actual = {} } = input;
  choice("匝道方向", direction, ["entry", "exit"]);
  choice("出入口型式", layout, ["parallel", "direct"]);
  choice("匝道車道數", laneCount, [1, 2]);
  number("主線設計速率", mainSpeed, Number.MIN_VALUE);
  number("指定點可達速率 V′", rampPointSpeed, 0);
  const out = result(db, input);
  const exit = direction === "exit";
  const base = {};
  const sources = {};
  const speedTable = exit ? "r.dl" : "r.al-bl";
  const speedFields = exit ? ["DL"] : ["AL", "BL"];
  const pointSpeedLimit = Math.min(mainSpeed - 20, 80);
  if (rampPointSpeed > pointSpeedLimit) {
    out.check("匝道指定點可達速率 V′（本工具採用上限）", rampPointSpeed, "<=", pointSpeedLimit, "km/h");
  }
  function read(id, keys, ...coordinates) {
    const row = out.lookup(id, ...coordinates);
    const blankSpeedCombination = id === speedTable && keys.every((key) => row?.[key] === null);
    if (blankSpeedCombination) {
      const table = exit ? "4.3.8.1" : "4.3.8.4";
      out.noncompliance("ramp-point-speed-blank", `表 ${table} 中，主線 ${mainSpeed} km/h、V′ ${rampPointSpeed} km/h 的格位為空白，此速率組合不符合。`, id);
    }
    for (const key of keys) {
      base[key] = Number.isFinite(row?.[key]) ? row[key] : null;
      sources[key] = id;
      if (base[key] === null && !blankSpeedCombination) {
        const raw = row?.[key];
        out.issue(`missing-${key}`, `${key} 在原表為${raw === "—" ? "破折號" : raw === null ? "空格" : "無對應格位"}，適用性待確認。`, id);
      }
    }
  }

  read(speedTable, speedFields, mainSpeed, rampPointSpeed);
  if (exit) {
    if (layout === "parallel") read("r.dt-dp", ["DT", "DP"], mainSpeed);
    else read("r.ds", ["DS"], mainSpeed);
    if (setbackM !== undefined || noseSpeed !== undefined) {
      number("鼻端退縮距離 C", setbackM, 0);
      number("鼻端處平均行駛速率", noseSpeed, 0);
      base.DZ = out.formula("r.dz", { C: setbackM, VrNose: noseSpeed }, 0.3 * setbackM * noseSpeed);
      sources.DZ = "r.dz";
    }
    if (tunnelSeparationM !== undefined) {
      number("鼻端至主線隧道出口距離", tunnelSeparationM, 0);
      out.check("隧道出口間距", tunnelSeparationM, ">=", ruleValue(db, "r.tunnel-exit"), "m", "recommended", "r.tunnel-exit");
    }
  } else {
    read("r.at-ml", layout === "parallel" || laneCount === 2 ? ["AT", "ML"] : ["ML"], mainSpeed);
  }
  if (laneCount === 2) {
    if (decisionSightSpeed !== undefined) number("SD 適用設計速率", decisionSightSpeed, Number.MIN_VALUE);
    const sd = decisionSightSpeed === undefined ? null : out.lookup("v.decision-sight", decisionSightSpeed);
    if (decisionSightCase !== undefined) choice("應變視距情境", decisionSightCase, [1, 2, 3, 4]);
    base.SD = sd?.[`Sd${decisionSightCase}`] ?? null;
    sources.SD = "r.sd";
    if (base.SD === null) out.issue("ramp-decision-sight", "雙車道匝道 SD 須確認應變視距情境與適用設計速率。", "r.sd", "v.decision-sight");
  }

  const adjusted = { ...base };
  const correctionCandidates = {};
  if (gradePct !== undefined) number("加減速車道帶符號縱坡", gradePct, -100, 100);
  if (gradePct === undefined || Math.abs(gradePct) > 2) {
    const row = gradePct === undefined ? null : out.lookup("r.grade-factors", gradePct);
    const keys = exit ? ["DL"] : ["AL", "BL", "ML"];
    const factor = exit ? row?.DLFactor : row?.[`ALFactor${mainSpeed}`];
    for (const key of keys) {
      adjusted[key] = null;
      if (!Number.isFinite(factor) || base[key] === null) continue;
      // The listed lengths are in whole metres and the factors in hundredths.
      const minimumM = base[key] * Math.round(factor * 100) / 100;
      adjusted[key] = correctionCandidates[key] = out.decision("r.grade-factors",
        { key, baseM: base[key], factor, gradePct }, minimumM);
      sources[key] = "r.grade-factors";
    }
    if (!Number.isFinite(factor)) {
      const reason = gradePct === undefined ? "未填加減速車道縱坡"
        : "表 4.3.8.5 未列此縱坡或主線速率的修正係數";
      out.issue("ramp-grade-correction", `${reason}，修正後最小長度待確認。`, "r.grade-factors", speedTable);
    }
  }

  if (rampDesignSpeed !== undefined) {
    number("匝道設計速率", rampDesignSpeed, Number.MIN_VALUE);
    for (const limit of db.record("r.speed-ratio").values) {
      out.check("匝道與主線設計速率比", rampDesignSpeed / mainSpeed, limit.operator, limit.value,
        "ratio", "required", "r.speed-ratio", "r.speed-exception");
    }
    if (form !== undefined) {
      choice("匝道線形類型", form, ["loop", "semi-directional", "directional"]);
      const id = `r.speed-${form}`;
      out.check("匝道速率建議", rampDesignSpeed, ">=", ruleValue(db, id), "km/h", "recommended", id);
    }
    if (rampGradePct !== undefined) {
      number("匝道縱坡", rampGradePct, -100, 100);
      const row = out.lookup("r.grade", rampDesignSpeed);
      out.check("匝道縱坡", Math.abs(rampGradePct), "<=", row?.GMax, "%", "required", "r.grade");
      if (row) out.check("匝道縱坡建議", Math.abs(rampGradePct), "<=", row.GRec, "%", "recommended", "r.grade");
    }
  } else if (rampGradePct !== undefined || form !== undefined) {
    out.issue("ramp-design-speed-missing", "匝道縱坡與線形類型須另提供匝道設計速率，V′ 為指定點可達速率。", "r.grade");
  }

  if (mainGradePct !== undefined) {
    number("分匯流區主線縱坡", mainGradePct, -100, 100);
    const row = out.lookup("r.mainline-grade", mainSpeed);
    const extra = mainGradeException === true ? ruleValue(db, "r.mainline-grade-exception") : 0;
    out.check("分匯流區主線縱坡", Math.abs(mainGradePct), "<=", row ? row.GMax + extra : null,
      "%", "required", "r.mainline-grade", ...(extra ? ["r.mainline-grade-exception"] : []));
  }
  if (mainRadiusM !== undefined || mainSuperelevationPct !== undefined) {
    const row = out.lookup("r.mainline-curve", mainSpeed);
    if (mainRadiusM !== undefined) {
      number("分匯流區主線半徑", mainRadiusM, Number.MIN_VALUE);
      out.check("分匯流區主線最小半徑", mainRadiusM, ">=", row?.RMin, "m", "required", "r.mainline-curve");
      if (row) out.check("分匯流區主線建議半徑", mainRadiusM, ">=", row.RRec, "m", "recommended", "r.mainline-curve");
    }
    if (mainSuperelevationPct !== undefined) {
      number("分匯流區主線超高率", mainSuperelevationPct, 0, 100);
      out.check("分匯流區主線最大超高率", mainSuperelevationPct, "<=", row?.emax, "%", "required", "r.mainline-curve");
    }
  }

  if (mergeAreaSpeed !== undefined || crossfallDifferencePct !== undefined) {
    number("分匯流區速率", mergeAreaSpeed, Number.MIN_VALUE);
    number("橫向坡差絕對值", crossfallDifferencePct, 0, 200);
    const key = mergeAreaSpeed <= 30 ? "≤30" : mergeAreaSpeed >= 60 ? "≥60" : String(mergeAreaSpeed);
    const row = out.lookup("r.turn-crossfall", key);
    out.check("分匯流區橫向坡差", crossfallDifferencePct, "<=", row?.slopeDiffMax, "%", "required", "r.turn-crossfall");
    if (row) out.check("分匯流區橫向坡差建議", crossfallDifferencePct, "<=", row.slopeDiffRec, "%", "recommended", "r.turn-crossfall");
    else out.issue("merge-crossfall-speed", "分匯流區速率無對應的表列坡差，適用方式待確認。", "r.turn-crossfall");
  }

  for (const [key, value] of Object.entries(actual)) {
    number(key, value, 0);
    if (!(key in adjusted)) out.issue(`not-applicable-${key}`, `${key} 無此出入口型式的判定基準。`);
    else out.check(key, value, ">=", adjusted[key], "m", "required", sources[key]);
  }
  return out.finish({ baseLengthsM: base, applicableLengthsM: adjusted, correctionCandidatesM: correctionCandidates });
}

export function calculateRampSpacing(db, input) {
  const { speed, sequence, actualM } = input;
  number("行駛路段設計速率", speed, Number.MIN_VALUE);
  choice("連續匝道次序", sequence, ["same", "exit-entry", "entry-exit"]);
  const out = result(db, input);
  const row = out.lookup("r.nose", speed);
  if (!row) out.issue("spacing-speed-unlisted", "表 4.3.9 無此速率。", "r.nose");
  const id = `r.nose-${sequence}`;
  const factor = { same: 1, "exit-entry": 0.5, "entry-exit": 2 }[sequence];
  const minimumM = row ? out.formula(id, { Lr: row.LrMin }, factor * row.LrMin) : null;
  const recommendedM = row ? out.formula(id, { Lr: row.LrRec }, factor * row.LrRec) : null;
  if (sequence === "entry-exit") out.issue("weaving-length", "入口接出口仍須另行評估交織長度。", "r.nose", id);
  if (actualM !== undefined) {
    number("實設鼻端間距", actualM, 0);
    out.check("鼻端間距", actualM, ">=", minimumM, "m", "required", "r.nose", id);
    if (row) out.check("鼻端間距建議", actualM, ">=", recommendedM, "m", "recommended", "r.nose", id);
  }
  return out.finish({ minimumM, recommendedM });
}
