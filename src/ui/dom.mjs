export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

export const action = (text, click, secondary = false) => el("button", {
  type: "button", class: secondary ? "action secondary" : "action", onclick: click,
}, text);

export function format(value) {
  if (value == null) return "—";
  if (typeof value === "number") return new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 4, useGrouping: false }).format(value);
  if (typeof value === "boolean") return value ? "是" : "否";
  return String(value);
}

export function table(headers, rows) {
  const body = el("tbody", {}, rows.map((row) => el("tr", {}, row.map((cell) => el("td", {}, cell)))));
  const head = el("thead", {}, el("tr", {}, headers.map((heading) => el("th", { scope: "col" }, heading))));
  return el("div", { class: "table-wrap", tabindex: 0 }, el("table", {}, head, body));
}

export function details(label, child) {
  return el("details", {}, el("summary", {}, label), child);
}

export function download(name, data, type = "application/json") {
  const link = el("a", { download: name, href: URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })) });
  document.body.append(link);
  link.click();
  const url = link.href;
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function pill(status) {
  return el("span", { class: "status", "data-state": status }, status ?? "—");
}

export function heading(title, group, text) {
  return el("header", { class: "hero" }, el("div", {},
    el("p", { class: "eyebrow" }, group),
    el("h1", {}, title),
    text && el("p", { class: "subtitle" }, text)));
}

export function sourceLinks(source) {
  return (source.pdfPages ?? []).map((page, index) => el("a", {
    href: `${source.pdfUrl}#page=${page}`, target: "_blank", rel: "noopener noreferrer",
  }, `${source.printedPages?.[index] ?? page} 頁`));
}
