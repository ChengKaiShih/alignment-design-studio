import { createStandards } from "../engine/index.mjs";
import { batchPage } from "./batch-page.mjs?v=1.3.0-ramp";
import { calculation } from "./calculation.mjs?v=1.3.0-ramp";
import { catalogPage } from "./catalog.mjs?v=1.2.0";
import { config } from "./config.mjs?v=1.3.0";
import { el } from "./dom.mjs";

const main = document.querySelector("#main");
const nav = document.querySelector("#nav");
const editionText = document.querySelector("#edition");
const buttons = new Map();
const groups = new Map([["工具", [["catalog", "規範速查"], ["batch", "批次檢核"]]]]);

for (const [key, [title, group]] of Object.entries(config)) {
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push([key, title]);
}

async function load(path) {
  const response = await fetch(new URL(path, new URL("../../", import.meta.url)));
  if (!response.ok) throw new Error(`資料載入失敗（${response.status}） ${path}`);
  return response.json();
}

async function start() {
  const manifest = await load("data/manifest.json");
  const sources = manifest.sources.filter((source) => source.network === "highway");
  if (!sources.length) throw new Error("目前未收錄公路路線設計規範");
  let activeEdition;
  let activePage = "";
  const cache = new Map();
  editionText.replaceChildren(...sources.map((source) => el("option", { value: source.id },
    `${source.edition.slice(0, -2)} 年 ${Number(source.edition.slice(-2))} 月版`)));
  async function loadEdition() {
    const current = editionText.value;
    if (!cache.has(current)) {
      const source = sources.find((item) => item.id === current);
      const datasets = await Promise.all(manifest.datasets.filter((item) => item.edition === current).map(({ path }) => load(path)));
      cache.set(current, { db: createStandards(source, datasets), datasets });
    }
    activeEdition = cache.get(current);
  }

  function show() {
    const key = location.hash.slice(1);
    const page = buttons.has(key) ? key : "horizontal";
    if (activePage === page) return;
    activePage = page;
    for (const [id, button] of buttons) button.setAttribute("aria-current", id === page ? "page" : "false");
    if (page === "catalog") catalogPage(main, activeEdition.db, activeEdition.datasets);
    else if (page === "batch") batchPage(main, activeEdition.db);
    else calculation(main, activeEdition.db, page);
    document.title = `${buttons.get(page).textContent}｜定線輔助工具`;
  }

  await loadEdition();
  for (const [group, entries] of groups) {
    const section = el("section", {}, el("div", { class: "nav-title" }, group));
    for (const [key, title] of entries) {
      const link = el("a", { class: "nav-button", href: `#${key}` }, title);
      buttons.set(key, link);
      section.append(link);
    }
    nav.append(section);
  }
  window.addEventListener("hashchange", show);
  editionText.addEventListener("change", async () => {
    editionText.disabled = true;
    const previous = activeEdition.db.edition;
    try {
      await loadEdition();
      activePage = "";
      show();
    } catch (error) {
      editionText.value = previous;
      main.prepend(el("p", { class: "error", role: "alert" }, error.message));
    } finally {
      editionText.disabled = sources.length === 1;
    }
  });
  editionText.disabled = sources.length === 1;
  show();
}

start().catch((error) => {
  main.replaceChildren(el("p", { class: "error", role: "alert" }, error.message));
});
