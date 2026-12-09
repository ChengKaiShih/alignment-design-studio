export const REVIEW = "待確認";

export function number(name, value, min = -Infinity, max = Infinity) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} 必須為 ${min} 至 ${max} 間的有限數值`);
  }
  return value;
}

export function choice(name, value, allowed) {
  if (!allowed.includes(value)) throw new RangeError(`${name} 僅支援 ${allowed.join("、")}`);
  return value;
}

export function whole(name, value, min = 0) {
  number(name, value, min);
  if (!Number.isInteger(value)) throw new RangeError(`${name} 必須為整數`);
  return value;
}

export function decimalDifference(left, right) {
  function parts(number) {
    const [mantissa, exponent = "0"] = number.toString().split("e");
    const digits = mantissa.split(".")[1]?.length ?? 0;
    return [BigInt(mantissa.replace(".", "")), Number(exponent) - digits];
  }
  const [a, aExponent] = parts(left);
  const [b, bExponent] = parts(right);
  const base = Math.min(aExponent, bExponent);
  const difference = a * 10n ** BigInt(aExponent - base) - b * 10n ** BigInt(bExponent - base);
  return Number(`${difference}e${base}`);
}

export function roundTenth(value) {
  const [digits, exponent = "0"] = Math.abs(value).toString().split("e");
  return Math.sign(value) * Math.round(Number(`${digits}e${Number(exponent) + 1}`)) / 10;
}

export function result(db, input) {
  const trace = [];
  const issues = [];
  const checks = [];
  const refs = (ids) => ids.map((id) => db.reference(id));

  return {
    lookup(id, ...key) {
      const row = db.lookup(id, ...key);
      trace.push({ type: "lookup", source: db.reference(id), key, row: row ?? null });
      return row;
    },
    formula(id, inputs, value) {
      if (!Number.isFinite(value)) throw new RangeError(`${id} 計算超出數值範圍`);
      const { expression, output } = db.record(id);
      trace.push({ type: "formula", source: db.reference(id), expression, unit: output.unit, inputs, value });
      return value;
    },
    geometry(expression, unit, inputs, value) {
      if (!Number.isFinite(value)) throw new RangeError("幾何計算超出數值範圍");
      trace.push({ type: "geometry", expression, unit, inputs, value });
      return value;
    },
    issue(code, message, ...ids) {
      issues.push({ code, status: REVIEW, message, sources: refs(ids) });
    },
    noncompliance(code, message, ...ids) {
      issues.push({ code, status: "不符合", message, sources: refs(ids) });
    },
    check(id, actual, operator, limit, unit, level = "required", ...ids) {
      const compare = { ">=": () => actual >= limit, "<=": () => actual <= limit,
        ">": () => actual > limit, "<": () => actual < limit, "=": () => actual === limit };
      const passed = Number.isFinite(actual) && Number.isFinite(limit) ? compare[operator]() : null;
      const status = passed === null ? REVIEW : passed ? "符合" : level === "recommended" ? "未達建議" : "不符合";
      checks.push({ id, actual, operator, limit, unit, level, status, sources: refs(ids) });
    },
    decision(id, inputs, value) {
      trace.push({ type: "decision", source: db.reference(id), inputs, value });
      return value;
    },
    hasIssues() {
      return issues.length > 0;
    },
    finish(values) {
      const status = [...checks, ...issues].some((item) => item.status === "不符合") ? "不符合"
        : issues.length || checks.some((item) => item.status === REVIEW) ? REVIEW
          : checks.some((item) => item.status === "未達建議") ? "未達建議"
            : checks.length ? "符合" : "已計算";
      return { edition: db.edition, input: { ...input }, status, values, checks, issues, trace };
    },
  };
}

export function ruleValue(db, id) {
  return db.record(id).values[0].value;
}
