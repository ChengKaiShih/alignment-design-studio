# Alignment Design Studio

供台灣定線工程師使用的線形設計工具。目前版本包含 **Step 1 規範資料庫與 Step 2～5 計算引擎**，範圍包括平曲線、超高、豎曲線、匝道及橫斷面。後續將以 GitHub Pages 提供瀏覽器本機計算，並搭配 Civil 3D 2021。

資料以交通部民國 115 年 7 月 28 日發布、同日生效的《公路路線設計規範》為準，文號交綜（一）字第11586004125號。頁碼以生效公報的規範附件為基準。 [交通部發布頁](https://www.motc.gov.tw/ch/app/data/view?id=740&module=divpubreg&serno=440) · [行政院公報](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/Eg.htm)

## 目錄

| 路徑 | 內容 |
| --- | --- |
| `data/manifest.json` | 規範來源、版本、適用範圍、正式 PDF 雜湊及各資料集路徑 |
| `data/tw/highway/11507/` | 五個主題 JSON，含資料表、條件及規範公式 |
| `schema/` | JSON Schema Draft 2020-12，分為索引及資料集 |
| `scripts/` | 離線驗證程式與獨立抽查控制值 |
| `docs/` | 原表對照、資料契約、工程幾何附記與待辦 |
| `src/engine/` | 瀏覽器可使用的 ES Modules 計算與檢核引擎 |
| `test/` | 來源溯查、邊界及公式回歸案例 |
| `src/ui/` | 網頁介面預留目錄 |

## 查閱與維護

- 正式規範表號、條號、印刷頁碼及公報 PDF 頁次可透過資料表 ID 反查。 [原表對照](docs/SOURCE-MAP.md)
- 讀取 JSON 時，依表格 `columns` 的順序綁定 `rows`，以 `role: key` 的欄位組成查詢鍵。先套用 `condition`，再判斷值的適用性。 [資料契約](docs/DATA-CONTRACT.md)
- 例如查 80 km/h、採最大超高率 8% 的平曲線容許最小半徑，在 `h.rmin` 找到 `Vd=80` 列與 `RminE8` 欄，得 230 m。最大超高率的區位與氣候限制另查 `s.emax`，超高及其漸變另用各自條件檢核。 [原表對照](docs/SOURCE-MAP.md)
- 新增版次時在 `data/<地區>/<系統>/<版次>/` 建立資料集並登錄來源。計算紀錄應固定查核所用版次和記錄 ID。 [資料契約](docs/DATA-CONTRACT.md)

## 驗證

使用 Python 3.10 或以上版本。有 `jsonschema` 時可直接執行第二行。

```sh
python -m pip install -r scripts/requirements.txt
python scripts/validate_data.py
```

另可驗證正式附件的 SHA-256。請使用公報附件本身，網站轉製或將發令公文併入 PDF 都會改變雜湊。

```sh
python scripts/validate_data.py --source-pdf /path/to/Eg01.pdf
```

驗證會檢查 Schema、檔案與交叉引用、欄位、複合鍵、來源頁次、必要速率覆蓋、矩陣尺寸、大小關係及原表抽查值。結構或控制值不合時，程式回傳非零狀態。

本次結果與工程抽查樣例見 [Step 1 驗證紀錄](docs/VALIDATION.md)。

計算引擎可用 `npm test` 驗證。使用方式與待確認輸出格式見 [線形設計引擎 API](docs/ENGINE.md)。尚待確認的原文切換條件及後續工程幾何定義見 [待查證及待補充項目](docs/OPEN-ITEMS.md)。
