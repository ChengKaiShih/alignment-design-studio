const maximumPctOperations = new Set(["horizontal", "spiral-matrix", "superelevation"]);

export function maximumPctOptions(db, zone) {
  const range = db.lookup("s.emax", zone);
  if (!range) return [];
  return db.record("h.rmin").columns
    .flatMap(({ key }) => {
      const match = /^RminE(\d+(?:\.\d+)?)$/.exec(key);
      return match ? [Number(match[1])] : [];
    })
    .filter((pct) => pct / 100 >= range.emaxLower && pct / 100 <= range.emaxUpper)
    .sort((left, right) => left - right);
}

export function validateMaximumPct(db, operation, input) {
  if (!maximumPctOperations.has(operation)) return;
  const options = maximumPctOptions(db, input?.zone);
  if (options.length === 0) throw new RangeError("請先選擇區位及氣候條件");
  if (!options.includes(input?.maximumPct)) {
    throw new RangeError(`請為該區位選用最大超高率 ${options.map((pct) => `${pct}%`).join("、")}`);
  }
}
