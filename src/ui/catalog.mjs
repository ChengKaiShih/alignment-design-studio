import { toCsv } from "../batch.mjs?v=1.1.0";
import { pageDiagram } from "./diagrams.mjs";
import { action, details, download, el, format, heading, sourceLinks, table } from "./dom.mjs";

const topicLabels = { horizontal: "平曲線", superelevation: "超高", vertical: "縱面線形", ramp: "匝道", "cross-section": "橫斷面" };
const kinds = { tables: "表格", rules: "條文", formulas: "公式" };
const pageSize = 60;

function label(column) {
  return column.unit === "1" || !column.unit ? column.label : `${column.label} (${column.unit})`;
}

function browseTable(record) {
  const keys = record.columns.map((column, index) => ({ column, index })).filter(({ column }) => column.role === "key");
  const inputs = keys.map(({ column, index }) => {
    const distinct = [...new Set(record.rows.map((row) => row[index]))];
    const options = el("select", {}, el("option", { value: "" }, "全部"),
      distinct.map((value, number) => el("option", { value: String(number) }, format(value))));
    return { title: label(column), options, index, distinct };
  });
  const headers = record.columns.map(label);
  const tableTarget = el("div", {});
  const rowsCount = el("p", { class: "muted", "aria-live": "polite" });
  let page = 0;
  const back = action("上一頁", () => { page--; redraw(); }, true);
  const next = action("下一頁", () => { page++; redraw(); }, true);
  function filtered() {
    return record.rows.filter((row) => inputs.every(({ options, index, distinct }) =>
      options.value === "" || row[index] === distinct[Number(options.value)]));
  }
  function redraw() {
    const rows = filtered();
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    rowsCount.textContent = `${rows.length} 列 · 第 ${page + 1}／${pageCount} 頁`;
    back.disabled = page === 0;
    next.disabled = page + 1 >= pageCount;
    tableTarget.replaceChildren(rows.length ? table(headers, rows.slice(page * pageSize, (page + 1) * pageSize).map((row) => row.map(format)))
      : el("p", { class: "muted" }, "找不到對應表列組合。"));
  }
  for (const control of inputs) control.options.addEventListener("change", () => { page = 0; redraw(); });
  redraw();
  return el("div", { class: "deck" },
    el("div", { class: "form-fields filters" }, inputs.map(({ title, options }) => el("label", {}, title, options))),
    rowsCount, tableTarget,
    el("div", { class: "tools" }, back, next,
      action("下載篩選表格", () => download(`${record.id}.csv`, toCsv([headers, ...filtered()]), "text/csv;charset=utf-8"), true)));
}

export function catalogPage(main, db, datasets) {
  const records = datasets.flatMap((dataset) => Object.keys(kinds).flatMap((kind) =>
    dataset[kind].map((record) => ({ kind, topic: dataset.topic, record }))));
  const selectTopic = el("select", { "aria-label": "主題" }, el("option", { value: "" }, "全部主題"),
    Object.entries(topicLabels).map(([key, name]) => el("option", { value: key }, name)));
  const query = el("input", { type: "search", placeholder: "例如 最小半徑、3.13、h.rmin", "aria-label": "搜尋規範" });
  const recordSelect = el("select", { "aria-label": "規範記錄" });
  const target = el("section", { class: "card" });
  function renderRecord() {
    const entry = records.find(({ record }) => record.id === recordSelect.value);
    if (!entry) {
      target.replaceChildren(el("p", {}, "查無符合的規範記錄。"));
      return;
    }
    const { record, kind } = entry;
    const source = db.reference(record.id);
    const links = sourceLinks(source).flatMap((link, i) => i === 0 ? [link] : ["、", link]);
    target.replaceChildren(
      el("h2", {}, record.title),
      el("p", { class: "record-meta" }, `${source.reference} · ${record.id} · `, links),
      el("p", { class: "muted" }, record.condition),
      record.statement ? el("p", {}, record.statement) : null,
      record.expression ? el("pre", {}, record.expression) : null,
      record.values?.length ? table(["項目", "運算子", "數值", "單位"], record.values.map(({ symbol, operator, value, unit }) =>
        [format(symbol), format(operator), format(value), format(unit)])) : null,
      kind === "tables" ? browseTable(record) : null,
      record.notes?.length ? details("原表註記", el("ul", {}, record.notes.map((note) => el("li", {}, note)))) : null);
  }

  function filter() {
    const term = query.value.trim().toLowerCase();
    const matches = records.filter(({ topic, record }) => (!selectTopic.value || topic === selectTopic.value) &&
      `${record.id} ${record.title} ${record.source.reference} ${record.source.clause}`.toLowerCase().includes(term));
    const previous = recordSelect.value;
    recordSelect.replaceChildren(...matches.map(({ record, kind }) =>
      el("option", { value: record.id }, `${kinds[kind]} · ${record.title} · ${record.source.reference}`)));
    if (matches.some(({ record }) => record.id === previous)) recordSelect.value = previous;
    recordSelect.disabled = !matches.length;
    renderRecord();
  }
  query.addEventListener("input", filter);
  selectTopic.addEventListener("change", filter);
  recordSelect.addEventListener("change", renderRecord);
  main.replaceChildren(heading("規範速查", "公路路線設計規範", "查閱規範表列值、條文與公式，並定位公報原頁。"),
    pageDiagram("catalog"), el("div", { class: "deck" }, el("section", { class: "card form-fields search-grid" },
      el("label", {}, "主題", selectTopic), el("label", {}, "表號、條號或關鍵字", query),
      el("label", { class: "wide" }, "規範記錄", recordSelect)), target));
  filter();
  if (records.some(({ record }) => record.id === "h.rmin")) {
    recordSelect.value = "h.rmin";
    renderRecord();
  }
}
