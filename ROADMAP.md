# 開發路線圖

| 階段 | 工作內容 |
| --- | --- |
| Step 1 | 建置規範資料與 Schema，確認原表對照，完成資料驗證及人工審閱 |
| Step 2 | 使用者確認 Step 1 後，開發平曲線與超高計算，含 R－A－Ls 矩陣、超高率與漸變段 |
| Step 3 | 豎曲線計算，含坡度、K 值、Lv、PVC／PVI／PVT 與高低點 |
| Step 4 | 匝道計算，含型式、分匯流、變速長度、坡度修正及鼻端間距 |
| Step 5 | 橫斷面檢核，含車道、路肩、加寬、漸縮、淨空與車道平衡 |
| Step 6 | Civil 3D 2021 配合流程、批次檢核與 Excel／CSV／JSON 匯入匯出 |
| Step 7 | 規範查詢、速查表及各模組網頁整合，使用 HTML、CSS、JavaScript ES Modules 與 SVG |
| Step 8 | 工程範例比對、整合測試、GitHub Pages 驗證及 V1.0 封版 |

## 交付狀態

- Step 1 的資料庫與原表對照已建置。Step 2～5 的主要功能已提供計算引擎及測試，待確認的規範適用條件見 [待查證及待補充項目](docs/OPEN-ITEMS.md)。
- Step 6～7 已提供 Excel／CSV／JSON 交換、公尺制 LandXML 部分幾何匯入、規範速查與網頁整合。實際 Civil 3D 2021 專案匯出樣本仍待比對。 [批次操作](docs/BATCH.md)
- Step 8 先進行測試部署與操作驗證。工程案例比對及 V1.0 封版待實際資料確認。

計算書輸出、Civil 3D XML 準則產生器、鐵路與捷運規範模組列為後續擴充。
