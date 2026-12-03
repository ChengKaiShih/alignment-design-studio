import { maximumPctOptions } from "../maximum-superelevation.mjs";
import { el } from "./dom.mjs";

export const maximumPctLabel = "最大超高率 emax (%) · 設計上限";

export function maximumPctSelect() {
  return el("select", { name: "maximumPct", required: true });
}

export function updateMaximumPctSelect(select, db, zone, wanted = select.value) {
  const options = maximumPctOptions(db, zone);
  select.replaceChildren(
    el("option", { value: "" }, options.length ? "請選擇最大超高率" : "請先選擇區位"),
    ...options.map((pct) => el("option", { value: pct }, `${pct}%`)),
  );
  select.value = options.includes(Number(wanted)) ? String(wanted) : "";
  select.disabled = options.length === 0;
}
