# 正式原表與資料庫對照

資料來源為交通部民國 115 年 7 月版《公路路線設計規範》。公報 PDF 第 1 頁為封面。下表頁碼連結依公報附件順序定位。公式及規則原文位置可由 JSON 的 `source` 欄查回。

資料列數包含矩陣中為保留原表版面的空格或破折號。查表鍵以表內 `role: key` 欄位的排列順序組成。

## 平曲線

[資料集 JSON](../data/tw/highway/11507/horizontal.json)

| 原表或附錄 | 條號 | 印刷頁碼／PDF 頁次 | 資料表 ID | 查表鍵 | 列數 |
| --- | --- | --- | --- | --- | --- |
| 表 1.4.1（速率欄） | 1.4 | [1-4／8](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=8) | `h.speed-min` | `grade`、`zone` | 23 |
| 表 3.4 | 3.4 | [3-5／32](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=32) | `h.rmin` | `Vd` | 12 |
| 表 3.6.2 | 3.6.2 | [3-15／42](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=42) | `h.rs` | `Vd` | 12 |
| 附錄二 Ls 欄及註 4 | 3.6.1 | [附錄二之1／81](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=81) | `h.ls-appendix` | `Vd` | 12 |
| 表 3.8.1.1 | 3.8.1 | [3-16／43](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=43) | `h.same-direction` | `Vd` | 12 |
| 表 3.8.1.2 | 3.8.1 | [3-17／44](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=44) | `h.compound-arc` | `Vd` | 12 |

## 超高

[資料集 JSON](../data/tw/highway/11507/superelevation.json)

| 原表或附錄 | 條號 | 印刷頁碼／PDF 頁次 | 資料表 ID | 查表鍵 | 列數 |
| --- | --- | --- | --- | --- | --- |
| 表 3.1 | 3.1 | [3-1／28](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=28) | `s.average-speed` | `Vd` | 12 |
| 表 3.2 | 3.2 | [3-2／29](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=29) | `s.friction` | `Vd` | 12 |
| 表 3.5.1 | 3.5.1 | [3-6／33](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=33) | `s.emax` | `zone` | 3 |
| 表 3.5.4 | 3.5.4 | [3-12／39](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=39) | `s.gr` | `Vd` | 12 |
| 表 3.5.6 | 3.5.6 | [3-13／40](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=40) | `s.rn` | `Vd` | 12 |
| 表 3.5.3.1 [原表圖](source-tables/table-3.5.3.1.jpg) | 3.5.3 | [3-8／35](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=35) | `s.e-table-1` | `Vd`、`emax`、`R` | 586 |
| 表 3.5.3.2 [原表圖](source-tables/table-3.5.3.2.jpg) | 3.5.3 | [3-9／36](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=36) | `s.e-table-2` | `Vd`、`emax`、`R` | 586 |
| 表 3.5.3.3 [原表圖](source-tables/table-3.5.3.3.jpg) | 3.5.3 | [3-10／37](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=37) | `s.e-table-3` | `Vd`、`emax`、`R` | 168 |
| 表 3.5.3.4 [原表圖](source-tables/table-3.5.3.4.jpg) | 3.5.3 | [3-11／38](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=38) | `s.e-table-4` | `Vd`、`emax`、`R` | 168 |

## 豎曲線

[資料集 JSON](../data/tw/highway/11507/vertical.json)

| 原表或附錄 | 條號 | 印刷頁碼／PDF 頁次 | 資料表 ID | 查表鍵 | 列數 |
| --- | --- | --- | --- | --- | --- |
| 表 3.10.2 | 3.10.2 | [3-23／50](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=50) | `v.grade` | `Vd` | 12 |
| 表 3.10.3.3 | 3.10.3 | [3-27／54](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=54) | `v.grade-length` | `VdGroup`、`G` | 29 |
| 表 3.13 | 3.13 | [3-29／56](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=56) | `v.curve` | `Vd` | 12 |
| 表 3.12 | 3.12 | [3-28／55](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=55) | `v.combined-grade` | `VdGroup` | 8 |
| 表 3.3.1.1 | 3.3.1 | [3-3／30](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=30) | `v.stop-sight` | `Vd` | 12 |
| 表 3.3.1.2 | 3.3.1 | [3-4／31](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=31) | `v.passing-sight` | `Vd` | 12 |
| 表 3.3.1.3 | 3.3.1 | [3-4／31](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=31) | `v.decision-sight` | `Vd` | 8 |
| 表 3.3.2 | 3.3.2 | [3-5／32](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=32) | `v.eye-target` | `sight` | 3 |

## 匝道

[資料集 JSON](../data/tw/highway/11507/ramp.json)

| 原表或附錄 | 條號 | 印刷頁碼／PDF 頁次 | 資料表 ID | 查表鍵 | 列數 |
| --- | --- | --- | --- | --- | --- |
| 表 4.3.2.1 | 4.3.2 | [4-9／65](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=65) | `r.mainline-grade` | `mainVd` | 8 |
| 表 4.3.2.2 | 4.3.2 | [4-9／65](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=65) | `r.mainline-curve` | `mainVd` | 8 |
| 表 4.3.6.1 | 4.3.6 | [4-11／67](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=67) | `r.grade` | `rampVd` | 7 |
| 表 4.3.6.2 | 4.3.6 | [4-11／67](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=67)、[4-12／68](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=68) | `r.width` | `innerRadius` | 16 |
| 表 4.3.8.1 | 4.3.8 | [4-12／68](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=68)、[4-13／69](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=69)、[4-15／71](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=71) | `r.dl` | `mainVd`、`rampPointSpeed` | 64 |
| 表 4.3.8.2 | 4.3.8 | [4-15／71](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=71) | `r.dt-dp` | `mainVd` | 8 |
| 表 4.3.8.3 | 4.3.8 | [4-15／71](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=71) | `r.ds` | `mainVd` | 8 |
| 表 4.3.8.4（AL／BL 欄） | 4.3.8 | [4-16／72](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=72)、[4-18／74](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=74) | `r.al-bl` | `mainVd`、`rampPointSpeed` | 72 |
| 表 4.3.8.4（AT／ML 欄） | 4.3.8 | [4-16／72](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=72)、[4-17／73](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=73)、[4-18／74](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=74) | `r.at-ml` | `mainVd` | 8 |
| 表 4.3.8.5 | 4.3.8 | [4-18／74](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=74)、[4-19／75](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=75) | `r.grade-factors` | `G` | 10 |
| 表 4.3.9 | 4.3.9 | [4-19／75](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=75) | `r.nose` | `runningVd` | 8 |
| 表 4.2.9.3 | 4.2.9 | [4-4／60](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=60) | `r.turn-crossfall` | `VdGroup` | 4 |
| 表 4.2.9.2 | 4.2.9 | [4-4／60](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=60) | `r.turn-curve-length` | `RGroup` | 9 |
| 表 4.2.9.1 | 4.2.9 | [4-3／59](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=59) | `r.turn-emin` | `innerRadius`、`Vd` | 90 |
| 表 4.2.9.1（Rmin 標示） | 4.2.9 | [4-3／59](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=59) | `r.turn-rmin` | `Vd` | 6 |

## 橫斷面

[資料集 JSON](../data/tw/highway/11507/cross-section.json)

| 原表或附錄 | 條號 | 印刷頁碼／PDF 頁次 | 資料表 ID | 查表鍵 | 列數 |
| --- | --- | --- | --- | --- | --- |
| 表 2.2.1 | 2.2 | [2-1／16](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=16) | `x.lane` | `VdGroup` | 3 |
| 表 2.3.1 | 2.3 | [2-7／22](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=22) | `x.shoulder` | `grade` | 6 |
| 表 2.6.2 | 2.6.2 | [2-8／23](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=23) | `x.crown` | `pavement` | 2 |
| 表 4.2.10.1 | 4.2.10 | [4-6／62](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=62) | `x.turn-taper` | `Vd` | 8 |
| 表 3.9.1 | 3.9 | [3-18／45](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=45) | `x.widening-vehicle` | `vehicle` | 4 |
| 表 3.9.2 | 3.9 | [3-19／46](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=46) | `x.widening-2` | `vehicle`、`R`、`Vd` | 696 |
| 表 3.9.3 | 3.9 | [3-20／47](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=47) | `x.widening-3` | `vehicle`、`R`、`Vd` | 696 |
| 表 3.9.4 | 3.9 | [3-21／48](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=48) | `x.widening-4` | `vehicle`、`R`、`Vd` | 696 |
| 表 3.9.5 | 3.9 | [3-22／49](https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032137/ch06/type1/gov50/num16/images/Eg01.pdf#page=49) | `x.widening-5` | `vehicle`、`R`、`Vd` | 696 |

## 轉錄重點

- 表 3.4 的 4%、6%、8%、10% 依原表欄次映射至 `RminE4` 至 `RminE10`。附錄二最短緩和長度另成一表，保留其 emax 與 R 假設。
- 表 3.5.3.1～3.5.3.4 的橫軸為 R，縱軸為 Vd 與 emax。主線及匝環道各有 586 個列值格，市區各有 168 個列值格。另保留四張原圖供核對。Rmin 邊界註記由原圖及表 3.4 查閱。
- 表 3.9.2～3.9.5 將原表左右的 BUS、WB15 轉為車種維度，原表速度對應欄維持同一半徑列，末端未列值留空。
- 表 3.10.3.3 的 120、110 km/h 共用坡度與坡長欄，分別保留兩個速度鍵及各自 Vr。
- 表 3.13 的 K 案型以凸型／凹型及容許最小／建議分欄，原表最右的絕對最短長度獨立保存。
- 表 4.3.6.2 的九欄按原表分成單車道、單車道含路肩、雙車道，再按 P、SU、WB12 分欄。查表半徑為行車道內緣。
- 表 4.3.8.4 的 AT 與 ML 依主線速率查表。原表每個 V′ 格上方為 AL，下方為 BL，保留各自的破折號。鼻端符號與平行車道 SD 應與應變視距 Sd 區分。
