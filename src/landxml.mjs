const children = (node, name) => [...(node?.children ?? [])].filter((element) => !name || element.localName === name);

function numericAttribute(element, name) {
  const raw = element?.getAttribute(name)?.trim();
  return raw ? Number(raw) : NaN;
}

function coordinates(node) {
  const [station, elevation] = node.textContent.trim().split(/\s+/).map(Number);
  return { station, elevation };
}

function spiralMatches(spiral, radius, entering) {
  if (spiral?.localName !== "Spiral" || !/^(clothoid|clothoidal)$/i.test(spiral.getAttribute("spiType") ?? "")) return false;
  const inner = numericAttribute(spiral, entering ? "radiusEnd" : "radiusStart");
  const tangent = spiral.getAttribute(entering ? "radiusStart" : "radiusEnd");
  return Number.isFinite(inner) && Math.abs(inner - radius) <= Math.max(1e-6, radius * 1e-8)
    && /^(INF|INFINITY)$/i.test(tangent?.trim() ?? "") && numericAttribute(spiral, "length") > 0;
}

export function parseLandXml(text, defaults) {
  if (/<!DOCTYPE/i.test(text)) throw new SyntaxError("LandXML 包含不支援的型別宣告");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const root = doc.documentElement;
  if (root.localName !== "LandXML" || doc.getElementsByTagName("parsererror").length) throw new SyntaxError("無法解析 LandXML");
  const metric = children(children(root, "Units")[0], "Metric")[0];
  if (metric?.getAttribute("linearUnit")?.toLowerCase() !== "meter") throw new TypeError("LandXML 須使用公尺");
  const { speed, maximumPct, zone } = defaults;
  if (!(speed > 0) || !Number.isFinite(speed) || !(maximumPct > 0 && maximumPct <= 100) ||
      !["urban", "rural-no-ice", "rural-ice"].includes(zone)) throw new TypeError("請填寫設計速率、最大超高率及區位");
  const rows = [];
  const warnings = [];
  const alignments = [...doc.getElementsByTagNameNS("*", "Alignment")];
  alignments.forEach((alignment, a) => {
    const name = alignment.getAttribute("name") || "定線";
    const prefix = `${a + 1} ${name}`;
    const alignmentHasEquations = alignment.getElementsByTagNameNS("*", "StaEquation").length > 0;
    if (alignmentHasEquations) warnings.push(`${prefix} 含樁號斷鏈，已略過該定線，請用批次表格錄入。`);
    if (alignmentHasEquations) return;

    const geometry = children(children(alignment, "CoordGeom")[0]);
    geometry.forEach((arc, index) => {
      if (arc.localName !== "Curve") return;
      const radius = numericAttribute(arc, "radius");
      const arcLength = numericAttribute(arc, "length");
      const id = `${prefix}／平面元件 ${index + 1}`;
      if (!(radius > 0) || !Number.isFinite(radius) || !(arcLength > 0) || !Number.isFinite(arcLength)) {
        warnings.push(`${id} 缺有效半徑或弧長，已略過。`);
        return;
      }
      const input = { speed, maximumPct, zone, radius };
      const entry = geometry[index - 1];
      const exit = geometry[index + 1];
      const entryLine = entry?.localName === "Line";
      const exitLine = exit?.localName === "Line";
      if (entryLine) input.entrySpiralM = 0;
      if (exitLine) input.exitSpiralM = 0;
      if (spiralMatches(entry, radius, true) && geometry[index - 2]?.localName === "Line") input.entrySpiralM = numericAttribute(entry, "length");
      if (spiralMatches(exit, radius, false) && geometry[index + 2]?.localName === "Line") input.exitSpiralM = numericAttribute(exit, "length");
      if (input.entrySpiralM !== undefined && input.exitSpiralM !== undefined) {
        input.actualLengthM = input.entrySpiralM + arcLength + input.exitSpiralM;
        input.angleDeg = (arcLength + (input.entrySpiralM + input.exitSpiralM) / 2) / radius * 180 / Math.PI;
        if (input.angleDeg > 180) delete input.angleDeg;
      } else {
        warnings.push(`${id} 只匯入可辨識的幾何。請補核對反向／複曲線配置、緩和曲線及長度。`);
      }
      rows.push({ id, operation: "horizontal", input });
    });

    for (const [p, profile] of [...alignment.getElementsByTagNameNS("*", "ProfAlign")].entries()) {
      const line = children(profile);
      const nodes = line.filter((element) => ["PVI", "ParaCurve", "CircCurve", "AsymParaCurve"].includes(element.localName));
      const hasUnknownGeometry = line.some((element) => /curve/i.test(element.localName) && !nodes.includes(element));
      if (hasUnknownGeometry) {
        warnings.push(`${prefix}／縱面 ${p + 1} 含未知曲線型式，已略過該縱面。`);
        continue;
      }
      nodes.forEach((node, index) => {
        const id = `${prefix}／縱面 ${profile.getAttribute("name") || p + 1}／交點 ${index + 1}`;
        if (node.localName === "PVI") return;
        if (node.localName !== "ParaCurve" || !nodes[index - 1] || !nodes[index + 1]) {
          warnings.push(`${id} 為非對稱拋物線、非拋物線或缺相鄰交點，已略過。`);
          return;
        }
        const prior = coordinates(nodes[index - 1]);
        const point = coordinates(node);
        const next = coordinates(nodes[index + 1]);
        const lengthM = numericAttribute(node, "length");
        if (!Object.values({ a: prior.station, b: prior.elevation, c: point.station, d: point.elevation,
          e: next.station, f: next.elevation, lengthM }).every(Number.isFinite) ||
          !(prior.station < point.station && point.station < next.station && lengthM > 0)) {
          warnings.push(`${id} 缺有效的樁號、高程或曲線長，已略過。`);
          return;
        }
        const incomingPct = (point.elevation - prior.elevation) / (point.station - prior.station) * 100;
        const outgoingPct = (next.elevation - point.elevation) / (next.station - point.station) * 100;
        rows.push({ id, operation: "vertical", input: {
          speed, incomingPct, outgoingPct, lengthM, pviStationM: point.station, pviElevationM: point.elevation,
        } });
      });
    }
  });
  if (!rows.length) throw new TypeError(warnings[0] ?? "LandXML 沒有可匯入的圓曲線或對稱豎曲線");
  return { rows, warnings };
}
