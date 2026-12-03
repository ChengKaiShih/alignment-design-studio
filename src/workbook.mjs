const encoder = new TextEncoder();
const decoder = new TextDecoder();
const maxFileBytes = 24 * 1024 * 1024;
const maxPartBytes = 12 * 1024 * 1024;
const maxColumns = 256;
const maxRows = 10001;

function xml(bytes) {
  const text = decoder.decode(bytes);
  if (/<!DOCTYPE/i.test(text)) throw new SyntaxError("活頁簿包含不支援的 XML 型別宣告");
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new SyntaxError("活頁簿 XML 無法解析");
  return document;
}

const tags = (node, name) => [...node.getElementsByTagNameNS("*", name)];

function openZip(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  const limit = Math.max(0, end - 65535);
  while (end >= limit) {
    if (data.getUint32(end, true) === 0x06054b50 && end + 22 + data.getUint16(end + 20, true) === bytes.length) break;
    end--;
  }
  if (end < limit) throw new SyntaxError("找不到 XLSX 目錄");
  if (data.getUint16(end + 4, true) || data.getUint16(end + 6, true)) throw new SyntaxError("不支援分卷活頁簿");
  const count = data.getUint16(end + 10, true);
  const entries = new Map();
  let position = data.getUint32(end + 16, true);
  for (let i = 0; i < count; i++) {
    if (position + 46 > end || data.getUint32(position, true) !== 0x02014b50) throw new SyntaxError("XLSX 目錄損毀");
    const nameSize = data.getUint16(position + 28, true);
    const offset = data.getUint32(position + 42, true);
    const name = decoder.decode(bytes.subarray(position + 46, position + 46 + nameSize));
    entries.set(name, {
      offset,
      method: data.getUint16(position + 10, true),
      flags: data.getUint16(position + 8, true),
      crc: data.getUint32(position + 16, true),
      size: data.getUint32(position + 20, true),
      expanded: data.getUint32(position + 24, true),
    });
    position += 46 + nameSize + data.getUint16(position + 30, true) + data.getUint16(position + 32, true);
  }
  return async (name) => {
    const entry = entries.get(name);
    if (!entry) return null;
    const { offset, size, expanded, method, flags, crc } = entry;
    if (expanded > maxPartBytes || offset + 30 > bytes.length || data.getUint32(offset, true) !== 0x04034b50) {
      throw new SyntaxError("XLSX 內容損毀或超出大小限制");
    }
    if (flags & 1) throw new SyntaxError("請先在 Excel 解除活頁簿密碼");
    const start = offset + 30 + data.getUint16(offset + 26, true) + data.getUint16(offset + 28, true);
    if (start + size > bytes.length) throw new SyntaxError("XLSX 資料超出檔案範圍");
    const compressed = bytes.subarray(start, start + size);
    if (method !== 0 && method !== 8) throw new SyntaxError("不支援此活頁簿壓縮格式");
    let result = compressed;
    if (method === 8) {
      const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
      result = new Uint8Array(expanded);
      let written = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (written + value.length > expanded) {
          await reader.cancel();
          throw new SyntaxError("XLSX 解壓縮大小不符");
        }
        result.set(value, written);
        written += value.length;
      }
      if (written !== expanded) throw new SyntaxError("XLSX 解壓縮大小不符");
    }
    if (result.length !== expanded || crc32(result) !== crc) throw new SyntaxError("XLSX 內容校驗失敗");
    return result;
  };
}

function columnNumber(reference) {
  const letters = /^([A-Z]+)/.exec(reference)?.[1];
  if (!letters) throw new SyntaxError("XLSX 儲存格位置無效");
  return [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

export async function readWorkbook(file) {
  if (file.size > maxFileBytes) throw new RangeError("XLSX 檔案須在 24 MiB 以內");
  const read = openZip(new Uint8Array(await file.arrayBuffer()));
  async function part(path) {
    const bytes = await read(path);
    if (!bytes) throw new SyntaxError(`找不到 XLSX 部件 ${path}`);
    return xml(bytes);
  }
  const workbook = await part("xl/workbook.xml");
  const relationships = await part("xl/_rels/workbook.xml.rels");
  const first = tags(workbook, "sheet")[0];
  const id = first && [...first.attributes].find((attribute) => attribute.localName === "id")?.value;
  const relationship = tags(relationships, "Relationship").find((item) => item.getAttribute("Id") === id);
  if (!relationship?.getAttribute("Type")?.endsWith("/worksheet") || relationship.getAttribute("TargetMode") === "External") {
    throw new SyntaxError("XLSX 第一張工作表須為一般工作表");
  }
  const target = relationship.getAttribute("Target");
  const sheet = await part(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  const sharedPath = tags(relationships, "Relationship")
    .find((item) => item.getAttribute("Type")?.endsWith("/sharedStrings"))?.getAttribute("Target");
  const shared = sharedPath ? await part(sharedPath.startsWith("/") ? sharedPath.slice(1) : `xl/${sharedPath}`) : null;
  const textRuns = (element) => tags(element, "t").filter((node) => node.parentElement?.localName !== "rPh").map((node) => node.textContent).join("");
  const strings = shared ? tags(shared, "si").map(textRuns) : [];
  const rows = tags(sheet, "row");
  if (rows.length > maxRows) throw new RangeError("XLSX 第一張工作表最多 10,000 筆資料");
  return rows.map((row) => {
    const cells = [];
    for (const cell of tags(row, "c")) {
      const raw = tags(cell, "v")[0]?.textContent;
      const type = cell.getAttribute("t");
      if (!raw && raw !== "0" && type !== "inlineStr" && !tags(cell, "f").length) continue;
      const index = cell.hasAttribute("r") ? columnNumber(cell.getAttribute("r")) : cells.length;
      if (index >= maxColumns) throw new RangeError("XLSX 匯入欄位須在前 256 欄");
      if (tags(cell, "f").length || type === "e") throw new SyntaxError("請將 Excel 公式或錯誤儲存格轉為值後再匯入");
      if (type === "s") {
        if (!/^\d+$/.test(raw) || Number(raw) >= strings.length) throw new SyntaxError("XLSX 共用字串索引無效");
        cells[index] = strings[Number(raw)];
      } else if (type === "b") {
        cells[index] = raw === "1";
      } else if (type === "inlineStr") {
        cells[index] = textRuns(cell);
      } else if (type === "str" || type === "d") {
        cells[index] = raw;
      } else if (raw !== undefined) {
        const value = Number(raw);
        if (!Number.isFinite(value)) throw new SyntaxError("XLSX 儲存格包含無效數值");
        cells[index] = value;
      }
    }
    return Array.from(cells, (cell) => cell ?? "");
  }).filter((row) => row.some((value) => String(value).trim() !== ""));
}

const crcTable = Array.from({ length: 256 }, (_, seed) => {
  let value = seed;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 255];
  return (value ^ 0xffffffff) >>> 0;
}

function zip(parts) {
  const local = [];
  const central = [];
  let offset = 0;
  let directoryLength = 0;
  for (const [filename, content] of Object.entries(parts)) {
    const name = encoder.encode(filename);
    const bytes = encoder.encode(content);
    const checksum = crc32(bytes);
    const header = new DataView(new ArrayBuffer(30));
    const directory = new DataView(new ArrayBuffer(46));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint32(14, checksum, true);
    header.setUint32(18, bytes.length, true);
    header.setUint32(22, bytes.length, true);
    header.setUint16(26, name.length, true);
    directory.setUint32(0, 0x02014b50, true);
    directory.setUint16(4, 20, true);
    new Uint8Array(directory.buffer).set(new Uint8Array(header.buffer).subarray(4), 6);
    directory.setUint32(42, offset, true);
    directoryLength += 46 + name.length;
    local.push(header.buffer, name, bytes);
    central.push(directory.buffer, name);
    offset += 30 + name.length + bytes.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(parts).length, true);
  end.setUint16(10, Object.keys(parts).length, true);
  end.setUint32(12, directoryLength, true);
  end.setUint32(16, offset, true);
  return new Blob([...local, ...central, end.buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function quoteXml(value) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\r", "&#13;");
}

export function writeWorkbook(matrix) {
  if (matrix.length > maxRows || matrix.some((row) => row.length > maxColumns)) throw new RangeError("XLSX 超出支援的列或欄數");
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const packageRelationship = "http://schemas.openxmlformats.org/package/2006/relationships";
  const rows = matrix.map((row) => `<row>${row.map((cell) => {
    if (typeof cell === "number" && Number.isFinite(cell)) return `<c><v>${cell}</v></c>`;
    if (typeof cell === "boolean") return `<c t="b"><v>${Number(cell)}</v></c>`;
    const value = String(cell ?? "");
    if (value.length > 32767) throw new RangeError("有欄位超過 Excel 單格長度上限，請使用 JSON 匯出");
    return `<c t="inlineStr"><is><t xml:space="preserve">${quoteXml(value)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const sheet = `<worksheet xmlns="${main}"><sheetData>${rows}</sheetData></worksheet>`;
  if (encoder.encode(sheet).length > maxPartBytes) throw new RangeError("Excel 工作表過大，請使用 CSV 或 JSON 匯出");
  return zip({
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": `<Relationships xmlns="${packageRelationship}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${main}" xmlns:r="${office}"><sheets><sheet name="Batch" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${packageRelationship}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": sheet,
  });
}
