# 線形設計引擎 API

v0.5.0 實作 Step 2 至 Step 5 的主要計算與檢核。規範來源仍為交通部 11507 版。所有輸入及計算均可在瀏覽器本機處理。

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

範例透過 HTTP 靜態伺服器或 GitHub Pages 載入 ES modules 與 JSON。Node 的本機驗證可使用 `node --test` 或 `npm test`。

## 輸入與輸出

一般坡度、超高、路拱幅度皆以百分數輸入，8 代表 8%。漸變起終點橫坡應使用**同一個方向基準的帶符號值**。距離、長度、樁號與高程使用 m。速率使用 km/h，切線交角使用度，幾何中間量清楚標記為 rad。

每個回傳物件包含 `edition`、`input`、`values`、`checks`、`issues` 與 `trace`。狀態依序顯示已確定的不符合、待確認、未達建議、符合、已計算。即使總狀態是不符合，其他待確認項目仍保存在 `issues` 或 `checks`。結果的「符合」僅涵蓋有提供實設值且已計算的檢查。輸入格式錯誤或規範檔案載入失敗會拋出例外。

原表查詢使用精確格位。只有規範明訂的區間才會套用到區間內輸入。表中空格及破折號由 trace 原樣保留，匝道 V′=0 可以正常查詢。

## 功能入口

| 函式 | 主要輸入及範圍 |
| --- | --- |
| `calculateHorizontal` | `speed, radius, maximumPct, zone` 為基本條件。提供 `runoff` 才能將 Le 納入 Ls，適用無漸變時明確填 `noRunoff: true`。選填 `angleDeg, entrySpiralM, exitSpiralM` 可求簡單曲線弧長。複曲線用 `curveKind: "compound", roadGrade, adjacentRadiusM, circularSegmentsM`。反向曲線依每組同向曲線分別輸入。 |
| `buildRadiusSpiralMatrix` | `speeds, radiiM` 陣列，其他條件與平曲線相同。各格保有獨立計算溯源。 |
| `calculateSuperelevation` | `speed, radius, maximumPct, crownPct, zone`，`road` 為 `mainline` 或 `ramp`，`exemptionBasis` 為 `minimum` 或 `recommended`。公式候選值及原表格位各自輸出。 |
| `calculateRunoff` | `speed, edgeOffsetM, laneWidthM, startCrossfallPct, endCrossfallPct`。正常與反向路拱間的**特定漸變區段**設 `crownReversal: true`。無緩和曲線時可輸入 `curveSharePct`。 |
| `calculateVertical` | `speed, incomingPct, outgoingPct`。選填 `lengthM, pviStationM, pviElevationM` 求對稱拋物線的 PVC／PVT 與內部高低點。支援冰雪、排水與隧道通風檢核，合成坡度另提供 `crossfallPct, inHorizontalCurve: true`。 |
| `calculateRamp` | `direction` 為 `entry` 或 `exit`，`layout` 為 `parallel` 或 `direct`，另輸入 `mainSpeed, rampPointSpeed, gradePct`。可選填 `rampDesignSpeed, rampGradePct, form, laneCount`、分匯流區及鼻端條件。用 `actual: { DL: 130 }` 之類的實設長度檢核。雙車道 SD 需明確提供 `decisionSightCase` 與 `decisionSightSpeed`。 |
| `calculateRampSpacing` | `speed, sequence`。排列為 `same, exit-entry, entry-exit`，可選填 `actualM`。入口接出口另有交織檢核。 |
| `calculateRampWidth` | `innerRadiusM, lanes, vehicle`。設計車種為 `P, SU, WB12`，可選填絕對寬度 `widthM, leftShoulderM, rightShoulderM`。 |
| `calculateCrossSection` | `speed, roadGrade`，選填車道寬、路肩、分隔帶、單車道及例外條件。路肩與車道橫坡須使用相同符號基準。 |
| `calculateWidening` | `speed, radius, vehicle, lanes, tangentWidthM`。輸出原表、公式、免設與每車道分配。 |
| `calculateClearance` | `context, clearanceM`。場景為 `tunnel, bridge, crossing, slow-crossing`。限車種通行另給 `restrictedVehicleHeightM`。 |
| `calculateTaper` | `context, speed, widthChangeM`，選填 `lengthM`。場景為 `overpass, underpass, lane-drop, climb-in, climb-out`。 |
| `checkLaneBalance` | `context, before, after`。匯流 `before` 為支線車道數陣列，分流 `after` 為陣列，逐次縮減兩側皆為整數。 |

區位 `zone` 可選 `urban, rural-no-ice, rural-ice`。匝道 `form` 為 `loop, semi-directional, directional`，這是 §4.3.6 的匝道線形分類。

## 待確認時的處理

- 超高原表與四捨五入公式結果有差異、沒有精確格位、遇到 NC／RC 或市區 R=Rn 時，輸出待確認及對應原表、公式或條文。四捨五入只影響顯示值。
- 匝道列出原表基準長度。正坡大於 2% 且表列係數明確時修正 DL。加速 AL／BL、±2%、下坡與未列組合保留可算的候選值，待確認後才採用。
- 車道加寬在原表與公式跨越 0.5 m 免設門檻時提示待確認。與市區道路共線的外側車道及路肩依其他規範確認。
- 個案交織長度、外部軌道與市區道路標準、非對稱豎曲線、縱坡性能圖及 Civil 3D 樁號斷鏈保留待補。 [待查證及待補充項目](OPEN-ITEMS.md)
