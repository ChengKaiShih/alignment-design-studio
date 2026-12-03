const manifestUrl = new URL("../../data/manifest.json", import.meta.url);

export async function loadHighwayStandards({
  fetcher = globalThis.fetch,
  edition = "motc-highway-11507",
} = {}) {
  async function read(url) {
    const response = await fetcher(url);
    if (!response.ok) throw new Error(`規範資料讀取失敗 ${response.status} ${url}`);
    return response.json();
  }

  const manifest = await read(manifestUrl);
  const source = manifest.sources.find((item) => item.id === edition);
  if (source?.network !== "highway") throw new Error(`未收錄公路規範 ${edition}`);
  const datasets = await Promise.all(manifest.datasets
    .filter((item) => item.edition === edition)
    .map((item) => read(new URL(`../../${item.path}`, import.meta.url))));

  return createStandards(source, datasets);
}

export function createStandards(source, datasets) {
  const records = new Map();
  const indexes = new Map();
  for (const dataset of datasets) {
    if (dataset.edition !== source.id || dataset.network !== source.network) {
      throw new Error(`資料集與規範來源不符 ${dataset.topic}`);
    }
    for (const record of [...dataset.tables, ...dataset.formulas, ...dataset.rules]) {
      if (records.has(record.id)) throw new Error(`重複的規範記錄 ${record.id}`);
      records.set(record.id, record);
      if (!record.rows) continue;
      const index = new Map();
      for (const row of record.rows) {
        const key = JSON.stringify(row.filter((_, i) => record.columns[i].role === "key"));
        if (index.has(key)) throw new Error(`重複的查表鍵 ${record.id} ${key}`);
        index.set(key, Object.fromEntries(record.columns.map(({ key }, i) => [key, row[i]])));
      }
      indexes.set(record.id, index);
    }
  }

  function record(id) {
    const found = records.get(id);
    if (!found) throw new Error(`規範資料缺少記錄 ${id}`);
    return found;
  }

  return {
    edition: source.id,
    lookup(id, ...key) {
      record(id);
      return indexes.get(id).get(JSON.stringify(key));
    },
    record,
    reference(id) {
      const { source: location } = record(id);
      return { recordId: id, ...location, pdfUrl: source.pdfUrl };
    },
  };
}
