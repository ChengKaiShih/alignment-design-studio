import { action, el } from "./dom.mjs";

export function figureDialog(label, title, content) {
  const close = action("關閉", () => dialog.close(), true);
  const dialog = el("dialog", { class: "figure-dialog", "aria-label": title },
    el("div", { class: "card-heading" }, el("h2", {}, title), close),
    content);
  return el("span", { class: "figure-control" },
    action(label, () => dialog.showModal(), true), dialog);
}
