# 線形設計引擎 API

v0.5.0 實作 Step 2 至 Step 5 的主要計算與檢核。規範來源仍為交通部 11507 版。引擎可在 Node.js 或瀏覽器本機執行。

```js
import {
  loadHighwayStandards,
  calculateHorizontal,
  calculateVertical,
} from "./src/engine/index.mjs";

const db = await loadHighwayStandards();
const horizontal = calculateHorizontal(db, {
  speed: 80, radius: 250, maximumPct: 8, zone: "rural-no-ice",
  angleDeg: 35, entrySpiralM: 100, exitSpiralM: 80,
  runoff: { edgeOffsetM: 3.5, laneWidthM: 3.5, startCrossfallPct: -2, endCrossfallPct: 8 },
});

const vertical = calculateVertical(db, {
  speed: 80, incomingPct: -0.75, outgoingPct: 0.75,
  lengthM: 45, pviStationM: 1000, pviElevationM: 100,
});

console.log(horizontal.values, vertical.values, horizontal.issues);
```

瀏覽器呼叫端可透過 HTTP 靜態伺服器載入 ES modules 與 JSON。例如在專案根目錄執行 `python -m http.server 8000`，以 `http://localhost:8000/` 為基址載入模組。網頁介面進度另見 [開發路線圖](../ROADMAP.md)。

在 Node.js 執行時，從專案根目錄執行 `node --input-type=module` 並傳入下列程式，使用自訂讀檔方式載入本機資料。

```js
import { readFile } from "node:fs/promises";
import { loadHighwayStandards, calculateHorizontal } from "./src/engine/index.mjs";

const db = await loadHighwayStandards({
  fetcher: async (url) => ({
    ok: true,
    json: async () => JSON.parse(await readFile(url, "utf8")),
  }),
});
const result = calculateHorizontal(db, {
  speed: 80, radius: 250, maximumPct: 8, zone: "rural-no-ice",
  runoff: { edgeOffsetM: 3.5, laneWidthM: 3.5, startCrossfallPct: -2, endCrossfallPct: 8 },
});
console.log(result.values.minimumRadiusM); // 230
```

引擎測試執行 `npm test`。

## 輸入與輸出

一般坡度、超高、路拱幅度皆以百分數輸入，8 代表 8%。漸變起終點橫坡應使用**同一個方向基準的帶符號值**。距離、長度、樁號與高程使用 m。速率使用 km/h，切線交角使用度，幾何中間量清楚標記為 rad。

每筆回傳物件包含 `edition`、`input`、`status`、`values`、`checks`、`issues` 與 `trace`。`edition` 為來源 ID，例如 `motc-highway-11507`。矩陣函式回傳相同結構的陣列，排序為先速率、再半徑。狀態依序顯示已確定的不符合、待確認、未達建議、符合、已計算。即使總狀態是不符合，其他待確認項目仍保存在 `issues` 或 `checks`。「符合」表示本次輸入觸發的檢核均通過，範圍以 `checks` 為準。輸入格式錯誤或規範檔案載入失敗會拋出例外。

原表查詢使用精確格位。區間鍵由各功能依已實作的規則處理。表中空格及破折號由 trace 原樣保留，匝道 V′=0 可以正常查詢。

匝道表 4.3.8.1、4.3.8.4 的速率組合如為原表空白（入口 AL、BL 同時空白），引擎回報「不符合」。原表破折號或無對應格位依現有流程列為「待確認」。工具另檢核 V′ 不超過主線設計速率減 20 km/h 與 80 km/h 兩者的較小值，保留原表長度，例如表 4.3.8.4 的主線 120、V′ 90 km/h。第 4.3.6 節匝道設計速率仍獨立檢核。

## 功能入口

| 函式 | 主要輸入及範圍 |
| --- | --- |
| `calculateHorizontal` | `speed, radius, maximumPct, zone` 為基本條件。提供 `runoff` 才能將 Le 納入 Ls，適用無漸變時明確填 `noRunoff: true`。選填 `angleDeg, entrySpiralM, exitSpiralM` 可求簡單曲線弧長。複曲線用 `curveKind: "compound", roadGrade, adjacentRadiusM, circularSegmentsM`。反向曲線依每組同向曲線分別輸入。 |
| `buildRadiusSpiralMatrix` | `speeds, radiiM` 陣列，其他條件與平曲線相同。各格保有獨立計算溯源。 |
| `calculateSuperelevation` | `speed, radius, maximumPct, crownPct, zone`，`road` 為 `mainline` 或 `ramp`，`exemptionBasis` 為 `minimum` 或 `recommended`。公式候選值及原表格位各自輸出。 |
| `calculateRunoff` | `speed, edgeOffsetM, laneWidthM, startCrossfallPct, endCrossfallPct`。正常與反向路拱間的**特定漸變區段**設 `crownReversal: true`。無緩和曲線時可輸入 `curveSharePct`。 |
| `calculateVertical` | `speed, incomingPct, outgoingPct`。選填 `lengthM, pviStationM, pviElevationM` 求對稱拋物線的 PVC／PVT 與內部高低點。支援冰雪、排水與隧道通風檢核，合成坡度另提供 `crossfallPct, inHorizontalCurve: true`。 |
| `calculateRamp` | `direction` 為 `entry` 或 `exit`，`layout` 為 `parallel` 或 `direct`，另輸入 `mainSpeed, rampPointSpeed, gradePct`。可選填 `rampDesignSpeed, rampGradePct, form, laneCount`、分匯流區及鼻端條件。用 `actual: { DL: 130 }` 之類的實設長度檢核。目前 `laneCount: 2` 時會查詢 SD，需提供 `decisionSightCase`（1～4）與 `decisionSightSpeed`。SD 的工程適用條件見 [待查證及待補充項目](OPEN-ITEMS.md)。 |
| `calculateRampSpacing` | `speed, sequence`。排列為 `same, exit-entry, entry-exit`，可選填 `actualM`。入口接出口另有交織檢核。 |
| `calculateRampWidth` | `innerRadiusM, lanes, vehicle`。設計車種為 `P, SU, WB12`，可選填實設寬度 `widthM, leftShoulderM, rightShoulderM`。 |
| `calculateCrossSection` | `speed, roadGrade`，選填車道寬、路肩、分隔帶、單車道及例外條件。路肩與車道橫坡須使用相同符號基準。 |
| `calculateWidening` | `speed, radius, vehicle, lanes, tangentWidthM`。輸出原表、公式、免設與每車道分配。 |
| `calculateClearance` | `context, clearanceM`。場景為 `tunnel, bridge, crossing, slow-crossing`。限車種通行另給 `restrictedVehicleHeightM`。 |
| `calculateTaper` | `context, speed, widthChangeM`，選填 `lengthM`。場景為 `overpass, underpass, lane-drop, climb-in, climb-out`。 |
| `checkLaneBalance` | `context, before, after`。匯流 `before` 為支線車道數陣列，分流 `after` 為陣列，逐次縮減兩側皆為整數。 |

區位 `zone` 可選 `urban, rural-no-ice, rural-ice`。匝道 `form` 為 `loop, semi-directional, directional`，這是 §4.3.6 的匝道線形分類。

## 待確認時的處理

- 超高原表與四捨五入公式結果有差異、沒有精確格位、遇到 NC／RC 或市區 R=Rn 時，輸出待確認及對應原表、公式或條文。四捨五入只影響顯示值。
- 匝道縱坡絕對值超過 2% 時，依表 4.3.8.5 的帶符號縱坡修正出口 DL 或入口 AL、BL、ML，AT 等配置長度維持原表。±2% 及其內採原表長度。坡度未填或表中無適用係數時，修正後下限待確認。AL、BL、ML 同乘係數的適用解讀經專案與規範修訂者確認。
- 一般簡單曲線的緩和段以 0% 至全超高計算 Le。輸入起終點同號、明確標記正常至反向路拱區段，或透過 `curveSharePct` 指定無緩和曲線配置時，使用所輸入的起終點。以 `values.tangentRunoutSeparate` 表示正常路拱至 0% 的部分另在直線佈設。複曲線、反向曲線與矩陣沿用原輸入區間。平曲線提供入口、出口實設長度時各自比對容許與建議門檻。
- 車道加寬在原表與公式跨越 0.5 m 免設門檻時提示待確認。與市區道路共線的外側車道及路肩依其他規範確認。
- 個案交織長度、外部軌道與市區道路標準、非對稱豎曲線、縱坡性能圖及 Civil 3D 樁號斷鏈保留待補。 [待查證及待補充項目](OPEN-ITEMS.md)
