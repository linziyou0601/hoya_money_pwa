---
version: 1
name: Hoya Money
description: 浮在 3D 島嶼上的面板，玻璃與海圖紙兩種表面的記帳介面的視覺、版面、互動與可存取性規範
colors:
  primary: oklch(0.745 0.103 231)
  primary-ink: oklch(0.3 0.053 229)
  text: oklch(0.975 0.001 237)
  secondary-text: oklch(0.975 0.001 237 / 0.74)
  faint-text: oklch(0.975 0.001 237 / 0.56)
  critical: oklch(0.745 0.13 26)
  up: oklch(0.745 0.13 26)
  down: oklch(0.745 0.118 184)
  inflow: oklch(0.745 0.118 184)
  outflow: oklch(0.745 0.13 26)
  transfer: oklch(0.745 0.121 252)
surfaces:
  glass: oklch(0.21 0.006 237 / 0.69)，後面模糊 14px，深色
  paper: oklch(0.975 0.02 90 / 0.96)，不模糊，淺色
  scrim: oklch(0.21 0.006 237 / 0.6)
  shadow: 0 0.5rem 1.5rem oklch(0.21 0 0 / 0.28)
typography:
  family: SweiGothicCJKtc, system-ui, sans-serif
  display: clamp(2rem, 4vw + 1rem, 3rem)
  figure: 1.875rem
  title: 1.25rem
  body: 1rem
  note: 0.875rem
  micro: 0.75rem
  tiny: 0.625rem
rounded:
  panel: 1rem
  control: 0.5rem
  key: 0.25rem
  swatch: 0.1875rem
  bar: 0.125rem
  pill: 62.5rem
spacing:
  unit: 0.25rem
  hair: 0.125rem
  line: 0.25rem
  item: 0.5rem
  section: 0.75rem
  panel: 1rem
  gutter: 2rem
  band: 3rem
layout:
  tablet-min: 48rem
  desk-min: 80rem
  pane: 30rem
  tip: 16rem
  doc: 42rem
  split: 50rem
  site: 64rem
components:
  control-height: 2.25rem
  icon: 1.25rem
  key-height: 1.25rem
  keypad-key-height: 3.25rem
  thumb: 6rem
  portrait: 4rem
  ring: 0.125rem
motion:
  quick: 0.18s
  ease-out: cubic-bezier(0.2, 0.8, 0.2, 1)
  ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1)
---

# 介面設計系統

Hoya Money 介面的權威參照，AI agent 與維護者修改畫面時引用本文件。YAML front matter 記錄設計變數的名稱與值，完整的定義在 [main.css](src/assets/main.css)，場景的色在 [scene.css](src/assets/scene.css)，色票由 [palette.ts](src/constants/palette.ts) 算出。

<br>
<br>
<br>


---
# 視覺主題與氛圍

應用程式是一座 3D 的島嶼，頁面是浮在海上的面板。島嶼撐滿螢幕，頂列、導覽、任務追蹤與目前的頁面浮在它上面，打開的一頁疊在最上層。網站的主頁、隱私權政策與服務條款用同一套零件、材質、框線、圓角與字級，整個網站浮在同一片海上。

## 設計原則

### 島嶼在後，面板在前

島嶼是背景與成果，面板是工作的地方。玻璃的面板讓後面的島嶼模糊透出來，HUD 空白的地方點得到後面的島。

### 同一組名稱換一種表面

顏色都是語意的名稱，每一種表面各有自己的值。零件只寫 `bg-surface`、`text-dim` 這類名稱，換表面、換漲跌的顏色或換色系時整片一起換。

### 相同語意共用零件

同一種東西在每一頁用同一個零件：一筆是 `BaseRow`，一個數字是 `BaseAmount`，一個徽章是 `BaseBadge`。零件只收資料、畫出來，判斷與計算在下層的純函式。

### 數字是主角

金額與數量用等寬的數字、千分位與固定的小數位數，小數縮小一級，單位小一級、弱化。隱藏金額時每一個數字與字裡的個人金額換成點。

### 狀態可以辨識

選取、按下去、停用、等待、錯誤與燈號的等級都有文字、圖示或形狀的語意，顏色之外還有另一種分辨的方式。燈號的色點每一個等級一個形狀。

<br>
<br>
<br>


---
# 色盤與角色

## 品牌色

主要的強調色是 `--color-accent`，選取的按鈕、目前的那一頁與焦點都用它，上面的字是 `--color-accent-ink`。顏色以 oklch 寫成，三個數字是明度、彩度與色相。PWA 的主題色與背景色寫在 [vite.config.ts](vite.config.ts) 的 manifest：

| 角色 | 玻璃 `glass` | 海圖紙 `paper` |
|---|---|---|
| 強調色 `accent` | `oklch(0.745 0.103 231)`，sky-400 混入四分之一的 ink-400 | `oklch(0.525 0.093 229)`，sky-600 與 sky-700 各半 |
| 強調色上的字 `accent-ink` | `oklch(0.3 0.053 229)`，sky-900 | `oklch(0.975 0.001 237)`，ink-50 |
| PWA 的主題色 | `#143E5A` | `#143E5A` |
| PWA 的背景色 | `#151B23` | `#151B23` |

色票是十一個色系、每一個十一階，定義在 [main.css](src/assets/main.css) 的 `--color-{色系}-{階}`，由 `node scripts/buildPalette.ts` 算出。同一階的明度相同，數字愈大愈深；彩度是那一階的目標值，那個色相在 sRGB 放不下時取放得下的九成。色相是`red` 26、`orange` 62、`yellow` 90、`lime` 128、`green` 160、`teal` 184、`sky` 229、`blue` 252、`violet` 296、`pink` 350，`ink` 是色相 237、彩度是目標值 0.16 倍的中性色。下表是每一階的值：

| 階 | `red` | `orange` | `yellow` | `lime` | `green` | `teal` | `sky` | `blue` | `violet` | `pink` | `ink` |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 50 | `oklch(0.975 0.01 26)` | `oklch(0.975 0.014 62)` | `oklch(0.975 0.02 90)` | `oklch(0.975 0.02 128)` | `oklch(0.975 0.02 160)` | `oklch(0.975 0.02 184)` | `oklch(0.975 0.013 229)` | `oklch(0.975 0.01 252)` | `oklch(0.975 0.011 296)` | `oklch(0.975 0.012 350)` | `oklch(0.975 0.001 237)` |
| 100 | `oklch(0.945 0.024 26)` | `oklch(0.945 0.031 62)` | `oklch(0.945 0.04 90)` | `oklch(0.945 0.04 128)` | `oklch(0.945 0.04 160)` | `oklch(0.945 0.04 184)` | `oklch(0.945 0.029 229)` | `oklch(0.945 0.024 252)` | `oklch(0.945 0.026 296)` | `oklch(0.945 0.029 350)` | `oklch(0.945 0.004 237)` |
| 200 | `oklch(0.9 0.046 26)` | `oklch(0.9 0.059 62)` | `oklch(0.9 0.065 90)` | `oklch(0.9 0.065 128)` | `oklch(0.9 0.065 160)` | `oklch(0.9 0.065 184)` | `oklch(0.9 0.055 229)` | `oklch(0.9 0.044 252)` | `oklch(0.9 0.049 296)` | `oklch(0.9 0.055 350)` | `oklch(0.9 0.008 237)` |
| 300 | `oklch(0.83 0.084 26)` | `oklch(0.83 0.1 62)` | `oklch(0.83 0.1 90)` | `oklch(0.83 0.1 128)` | `oklch(0.83 0.1 160)` | `oklch(0.83 0.1 184)` | `oklch(0.83 0.096 229)` | `oklch(0.83 0.078 252)` | `oklch(0.83 0.086 296)` | `oklch(0.83 0.1 350)` | `oklch(0.83 0.014 237)` |
| 400 | `oklch(0.745 0.13 26)` | `oklch(0.745 0.13 62)` | `oklch(0.745 0.13 90)` | `oklch(0.745 0.13 128)` | `oklch(0.745 0.13 160)` | `oklch(0.745 0.118 184)` | `oklch(0.745 0.13 229)` | `oklch(0.745 0.121 252)` | `oklch(0.745 0.13 296)` | `oklch(0.745 0.13 350)` | `oklch(0.745 0.02 237)` |
| 500 | `oklch(0.66 0.14 26)` | `oklch(0.66 0.136 62)` | `oklch(0.66 0.121 90)` | `oklch(0.66 0.14 128)` | `oklch(0.66 0.134 160)` | `oklch(0.66 0.105 184)` | `oklch(0.66 0.117 229)` | `oklch(0.66 0.14 252)` | `oklch(0.66 0.14 296)` | `oklch(0.66 0.14 350)` | `oklch(0.66 0.02 237)` |
| 600 | `oklch(0.57 0.15 26)` | `oklch(0.57 0.118 62)` | `oklch(0.57 0.104 90)` | `oklch(0.57 0.134 128)` | `oklch(0.57 0.116 160)` | `oklch(0.57 0.09 184)` | `oklch(0.57 0.101 229)` | `oklch(0.57 0.15 252)` | `oklch(0.57 0.15 296)` | `oklch(0.57 0.15 350)` | `oklch(0.57 0.017 237)` |
| 700 | `oklch(0.48 0.14 26)` | `oklch(0.48 0.099 62)` | `oklch(0.48 0.088 90)` | `oklch(0.48 0.112 128)` | `oklch(0.48 0.097 160)` | `oklch(0.48 0.076 184)` | `oklch(0.48 0.085 229)` | `oklch(0.48 0.129 252)` | `oklch(0.48 0.14 296)` | `oklch(0.48 0.14 350)` | `oklch(0.48 0.015 237)` |
| 800 | `oklch(0.39 0.12 26)` | `oklch(0.39 0.08 62)` | `oklch(0.39 0.071 90)` | `oklch(0.39 0.091 128)` | `oklch(0.39 0.079 160)` | `oklch(0.39 0.062 184)` | `oklch(0.39 0.069 229)` | `oklch(0.39 0.105 252)` | `oklch(0.39 0.12 296)` | `oklch(0.39 0.12 350)` | `oklch(0.39 0.012 237)` |
| 900 | `oklch(0.3 0.09 26)` | `oklch(0.3 0.062 62)` | `oklch(0.3 0.055 90)` | `oklch(0.3 0.07 128)` | `oklch(0.3 0.061 160)` | `oklch(0.3 0.047 184)` | `oklch(0.3 0.053 229)` | `oklch(0.3 0.08 252)` | `oklch(0.3 0.09 296)` | `oklch(0.3 0.09 350)` | `oklch(0.3 0.009 237)` |
| 950 | `oklch(0.21 0.06 26)` | `oklch(0.21 0.043 62)` | `oklch(0.21 0.038 90)` | `oklch(0.21 0.049 128)` | `oklch(0.21 0.042 160)` | `oklch(0.21 0.033 184)` | `oklch(0.21 0.037 229)` | `oklch(0.21 0.056 252)` | `oklch(0.21 0.06 296)` | `oklch(0.21 0.06 350)` | `oklch(0.21 0.006 237)` |

<br>

## 表面色

同一組顏色的名稱在每一種表面各有自己的值，設定裡選一種，根元素預設是玻璃。色系畫在玻璃上取 400 階，畫在海圖紙上取 600 階：

| 角色 | 玻璃 `glass` | 海圖紙 `paper` |
|---|---|---|
| 面板的底 `surface` | ink-950 `oklch(0.21 0.006 237)` 的 69% 不透明，後面的場景模糊 14px | yellow-50 `oklch(0.975 0.02 90)` 的 96% 不透明，不模糊 |
| 字 `text` | ink-50 `oklch(0.975 0.001 237)` | ink-900 `oklch(0.3 0.009 237)` |
| 弱化與最弱的字 `dim`、`faint` | 字的 74% 與 56% | 字的 74% 與 56% |
| 框線 `line`、`line-soft` | 字的 12% 與 7% | 字的 12% 與 7% |
| 按鈕與輸入框的底 `fill` | 字的 6%，滑過 10%、按下 14% | 字的 6%，滑過 10%、按下 14% |
| 選取的列 `picked` | 強調色的 30% | 強調色的 30% |
| 標籤的底 `chip` | 色系的 30% 半透明底，字是 `text` | 色系的實心底，字是紙色 yellow-50 |
| 暗幕 `scrim` | ink-950 的 60% | ink-950 的 60% |
| 陰影 `shadow-panel` | `0 0.5rem 1.5rem oklch(0.21 0 0 / 0.28)` | `0 0.5rem 1.5rem oklch(0.21 0 0 / 0.28)` |
| 系統的明暗 | `color-scheme: dark` | `color-scheme: light` |

<br>

## 語意色

科目、標籤與圖例各自選一個色系，零件以 `data-hue` 讀那一個色系在這一種表面上的那一階。漲跌、買賣與收支的顏色由同一組名稱畫，設定裡可以各自對調，頁面的根標上 `data-rise`、`data-trade`、`data-flow`，K 線、收支的圖、標籤與交叉的記號一起換，對調之後兩個名稱的色系互換：

| 名稱 | 色系 | 玻璃 | 海圖紙 | 用途 |
|---|---|---|---|---|
| `up`、`buy`、`outflow`、`negative` | `red` | `oklch(0.745 0.13 26)` | `oklch(0.57 0.15 26)` | 增加與 K 棒的漲、買進、支出、負的餘額 |
| `down`、`sell`、`inflow` | `teal` | `oklch(0.745 0.118 184)` | `oklch(0.57 0.09 184)` | 減少與 K 棒的跌、賣出、收入 |
| `transfer` | `blue` | `oklch(0.745 0.121 252)` | `oklch(0.57 0.15 252)` | 轉帳 |
| `good` | `green` | `oklch(0.745 0.13 160)` | `oklch(0.57 0.116 160)` | 燈號：良好 |
| `warning`、`glow` | `yellow` | `oklch(0.745 0.13 90)` | `oklch(0.57 0.104 90)` | 燈號：注意，與達成的卡外面的柔光 |
| `serious` | `orange` | `oklch(0.745 0.13 62)` | `oklch(0.57 0.118 62)` | 燈號：嚴重 |
| `critical` | `red` | `oklch(0.745 0.13 26)` | `oklch(0.57 0.15 26)` | 燈號：危急 |
| `neutral` | - | 弱化的字 | 弱化的字 | 沒有等級的燈號 |
| `critical-fill` | `red` | `oklch(0.745 0.13 26)` | `oklch(0.525 0.145 26)`，red-600 與 red-700 各半 | 危險的按鈕的底 |
| `critical-ink` | - | red-900 `oklch(0.3 0.09 26)` | ink-50 `oklch(0.975 0.001 237)` | 危險的按鈕上的字 |

<br>
<br>
<br>


---
# 字體規則

## 字型堆疊

字型是獅尾圓體 Swei Gothic 的 CJK TC，`font-family` 寫成 `SweiGothicCJKtc, system-ui, sans-serif`。裝置上有就用裝置上的，沒有時由 jsDelivr 載入 Medium 與 Bold 兩種字重，載入前與載入不了時是系統的字型。

<br>

## 字級階層

字級由大到小如下，每一級寫大小、行高與用在哪裡：

| 名稱 | 大小與行高 | 內容 |
|---|---|---|
| `text-display` | 2rem 到 3rem 照視窗的寬，行高 1.25 | 網站的大標題 |
| `text-figure` | 1.875rem / 2.25rem | 總數與大數字 |
| `text-title` | 1.25rem / 1.75rem | 標題 |
| `text-body` | 1rem / 1.5rem | 名稱與數值 |
| `text-note` | 0.875rem / 1.25rem | 說明 |
| `text-micro` | 0.75rem / 1rem | 最小的字、小標 |
| `text-tiny` | 0.625rem / 0.875rem | 圖上的刻度 |

<br>

## 字重

`display`、`figure`、`title` 是 700，`body`、`note`、`micro`、`tiny` 是 500；`body`、`note`、`micro` 另有 700 的 `-strong`。小標用 `micro` 加上 `tracking-caption` 的 0.08em 字距。

<br>

## 排版

數字靠右、等寬、不換行，小數由 `BaseFractions` 縮小，SVG 圖裡的字與提示裡的字照原樣。名稱太長時省略，完整的寫在提示；列的名稱可以換行時，左邊那一格對著第一行。給人看的字都來自語系，中文與英文、數字之間留一個空格。

<br>
<br>
<br>


---
# 元件樣式

## 明暗外觀

玻璃是深色、海圖紙是淺色，明暗跟著表面，不讀系統的深淺色偏好。設定裡的表面、漲跌的顏色與晝夜各自選，場景的天空照晝夜換。

<br>

## 元件對照

新增畫面前先確認相同職責是否已有共用的零件，零件依職責分資料夾：

| 資料夾 | 零件 |
|---|---|
| `src/components/base/container/` | 面板 `BasePanel`、整頁 `BasePage`、視窗 `BaseDialog`、彈出的一層 `BasePop`、卡 `BaseCard`、票券 `BaseTicket`、暗幕 `BaseScrim`、捲動的容器 `BaseScroller`、浮著的導覽後面的底 `BaseShade`、把手 `BaseGrab` |
| `src/components/base/control/` | 按鈕 `BaseButton`、一排按鈕 `BaseActions`、輸入框 `BaseInput`、一欄 `BaseField`、搜尋框 `BaseSearch`、標籤的輸入 `BaseTagInput`、開關 `BaseToggle`、勾選框 `BaseCheckbox` 與 `BaseChecks`、切換鈕 `BaseSwitches`、一排籤 `BaseStrip`、滑桿 `BaseSlider`、加減 `BaseStepper`、滾輪 `BaseWheel` 與 `BaseWheels`、月曆 `BaseCalendar`、期間的切換 `BasePeriodSwitch`、月份的回放 `BaseMonths`、拖曳的把手 `BaseHandle` |
| `src/components/base/list/` | 清單 `BaseList`、分開的清單 `BaseCards`、列 `BaseRow`、一段 `BaseGroup`、小標 `BaseHeading`、收合列 `BaseFold`、設定的卡 `BaseSettings` 與一列 `BaseSetting`、格子 `BaseTile` 與 `BaseTiles`、搜尋清單 `BasePicker`、空的狀態 `BaseEmpty` |
| `src/components/base/label/` | 字 `BaseText`、數字 `BaseAmount`、字裡的小數 `BaseFractions`、總數 `BaseTotal`、標籤 `BaseChip`、色點 `BaseDot`、長條 `BaseMeter`、鍵帽 `BaseKey` |
| `src/components/base/chart/` | 長條、折線、面積、瀑布、圓餅、分段條、期間條、橫條排行、熱度月曆、進度環、小走勢、K 線、推導圖、錢的流向、時間軸、一串箭頭、偏離尺，共用外框 `BaseChartFrame`、刻度欄 `BaseChartColumn` 與圖例 `BaseLegend` |
| `src/components/base/menu/` | 提示訊息 `BaseToast`、提醒框 `BaseCallout`、提示 `BaseTip`、選單 `BaseMenu`、下拉的選單 `BaseSelect` |
| `src/components/base/navigation/` | 導覽 `BaseNav` 與項目 `BaseNavItem`、標題列 `BaseTitlebar`、翻頁的一排 `BasePager` |
| `src/components/base/formula/` | 數字鍵盤 `BaseKeypad`、算式的一格 `BaseFormulaCell`、函式 `BaseFormulaCall`、游標 `BaseCaret` |
| `src/components/base/badge/` | 徽章 `BaseBadge` 與它的一塊 `BaseBadgePiece` |
| `src/components/base/icon/` | 圖示 `BaseIcon`、等級的圖示 `BaseLevelIcon` |
| `src/components/base/table/` | 表格 `BaseTable` |

<br>

## 面板與視窗

面板、整頁、視窗與提示共用 `panel-material`：這一種表面的底、面板的陰影與字，後面的場景模糊畫在墊在內容後面的一層。面板有名稱時最上面是標題列，圖示與名稱、最右邊是動作；捲動的面板標題列固定，內容在面板裡捲動。視窗由上到下是標題列、釘住的幾段、內容與最下面一排等寬的動作，最寬是 `--container-pane`。

<br>

## 清單與設定

一筆是一列 `BaseRow`：左邊一格是徽章、圖示或色點，第一行是名稱與靠右的數字，下面一行是說明與小字，整列是一顆按鈕。設定放在設定的卡 `BaseSettings`，按鈕的底、面板的圓角，列和列之間一條框線；一列 `BaseSetting` 左邊是加粗的名稱與一行弱化的說明，右邊是控制。

<br>

## 按鈕

按鈕高 `--spacing-control`、圓角 `--radius-control`，名稱太長時省略，圖示平常空心、選取時實心。種類是一般、主要 `primary`、外框 `outline`、透明 `ghost` 與危險 `danger`，透明的平常沒有底、滑過與按下各換一種底。切換鈕按下去不彈起時畫成 `aria-pressed`，一組裡選一個的選取是強調色。只有圖示的按鈕把名稱與快捷鍵寫在提示。

<br>

## 輸入

輸入框由上到下是名稱、框、一句最弱的說明或危急的顏色的問題，數字靠右、等寬。布林值用開關，幾個裡選一個用切換鈕或下拉的選單，數字用數字鍵盤或滑桿，日期用月曆，時間用滾輪。打完才送的一格在打字當中只記在自己裡面，按 Enter 或離開時送一次，按 Esc 收回打的字。

<br>

## 視窗與彈出

彈出的一層 `BasePop` 疊在所在的那一塊上面：手機上由下面升起來、後面一層暗幕，桌機上浮在錨點的那一格下面、放不下時翻到上面，幕是透明的。數字鍵盤是五欄的一片鍵，四則是天藍色，清除是危險的、等於是主要的、佔兩列高。

<br>

## 圖表

有橫軸的圖共用外框：上面是選填的圖例，下面是固定的刻度欄、橫向捲動的繪圖區與末端的字，第一次排好時捲到今天或錨點。滑過一段時那一段有底，提示寫出每一個數列的值。漲跌、收支與增減照語意色，數列照色系，面積與區間是 `--opacity-wash` 的淡填。K 線最後一根的收盤是一條虛線，接到刻度欄裡的現價標籤，記號和相鄰的標籤疊到時往外推開。

<br>

## 導覽與頂列

導覽是浮起來的一條膠囊，目前的那一頁是強調色的膠囊、圖示實心，有要處理的事時圖示右上角是紅色的筆數。手機上是前面幾頁、更多與旁邊浮起來的圓按鈕記一筆；平板與桌機上在下面中間，每一頁一顆只有圖示的按鈕，最後是寫名稱的記一筆。頂列左上是島主的頭像、時代與四格資源，右上是搜尋、同步的狀態、隱藏金額與任務追蹤的開關。

<br>

## 提示訊息與提醒框

兩種提示用同一組等級，等級的圖示與顏色都由 `BaseLevelIcon` 決定：

| 元件 | 位置 | 樣子與行為 |
|---|---|---|
| 提示訊息 `BaseToast` | 浮在畫面下方 | 做完一件事時出現一下，等級的圖示、一句名稱、選填的說明、動作與關閉，過一段時間自己收起 |
| 提醒框 `BaseCallout` | 頁面的內容裡 | 貼平在頁面上的固定說明，等級的圖示、選填的名稱與說明，沒有關閉 |
| 提示 `BaseTip` | 滑過、長按或聚焦的元素旁邊 | 第一行是名稱，其餘是弱化的字，最寬是 `--container-tip` |

<br>

## 捲軸

捲動在面板與整頁自己裡面，頁面不整頁捲動。橫向捲動的一排與圖的捲動框用細的捲軸，還有東西的那一頭由 `fade-x`、`fade-y` 淡出。

<br>

## 圖示系統

圖示是 Phosphor 的線條與實心兩種，加上 `hoya:` 開頭的銀行與支付品牌的圖示，名稱寫成「圖示集:名稱」，線條或實心由零件決定，顏色是所在的地方的字的顏色。徽章由底形、主體、主色、輔色與裝飾疊成，主體是實心的圖示，沒有圖示時是名稱的第一個字。PWA 與 favicon 的圖示在 `public/`。

<br>
<br>
<br>


---
# 版面原則

## 螢幕尺寸

螢幕的種類照視窗的寬，由 `useScreenSize` 交出：

| 種類 | 寬 | 目前的頁面 | 打開的一頁 |
|---|---|---|---|
| 手機 | 48rem 以下 | 由下面升起的底部面板，停在滿、一般、總覽與最低其中一段 | 整頁，HUD 藏起來留在畫面上 |
| 平板 | 48rem 以上 | 浮在島上的面板，按住標題列拖、右緣的把手換寬度 | 視窗，後面一層暗幕 |
| 桌機 | 80rem 以上 | 同平板 | 同平板 |

<br>

## 島嶼與 HUD

由下往上是島、HUD 與打開的一頁。HUD 是頂列、任務追蹤、目前的頁面、導覽後面的一層底、導覽與提示訊息。島放在 HUD 讓出的範圍裡置中，可以拖曳、旋轉與縮放。

<br>

## 間距

`--spacing` 是一格 0.25rem，間距與尺寸都是一格的幾倍：

| 名稱 | 格數 | 用途 |
|---|---:|---|
| `hair` | 0.5 | 緊密的格子之間的細縫、開關的圓鈕離軌道的邊 |
| `line` | 1 | 一段裡的每一行之間 |
| `item` | 2 | 相關的項目之間 |
| `section` | 3 | 面板裡每一段之間 |
| `panel` | 4 | 面板的內距 |
| `gutter` | 8 | 網站上並排的欄之間 |
| `band` | 12 | 網站的一段的上下 |
| `control` | 9 | 按鈕、輸入框與清單的列的高 |
| `icon` | 5 | 圖示的邊長 |
| `key` | 5 | 鍵帽、標籤與開關的高 |
| `keypad` | 13 | 數字鍵盤一顆鍵的高 |
| `thumb` | 24 | 一樣東西的縮圖 |
| `portrait` | 16 | 頂列的島主頭像 |

<br>

## 導覽與內容邊界

島嶼那一頁只有 HUD，其餘每一頁是目前的頁面。往下一層的頁面與表單在手機上是整頁、在平板與桌機上是視窗，要人確認的一律是視窗。百科是一本書，疊在打開的那一頁上；網站的每一段照自己的寬並排或換行，沒有斷點。

<br>

## 圓角與形狀

每一種元件的圓角如下：

| 元件 | 圓角 |
|---|---|
| 面板、視窗、設定的卡、票券的上緣 | `--radius-panel` 1rem |
| 按鈕、列、輸入框 | `--radius-control` 0.5rem |
| 鍵帽、標籤 | `--radius-key` 0.25rem |
| 色塊 | `--radius-swatch` 0.1875rem |
| 長條 | `--radius-bar` 0.125rem |
| 導覽、導覽的項目、開關 | `--radius-pill`，兩端全圓 |

<br>
<br>
<br>


---
# 深度與 elevation

面板的陰影是 `--shadow-panel`，視窗背後是 `--color-scrim` 的暗幕。打開的一層時後面的島與 HUD 帶 `inert`，焦點與點擊都留在打開的那一層。

## Elevation 層級

由下往上共五層，每一層的元件與做法如下：

| 層級 | 元件 | 做法 |
|---|---|---|
| 0 - 島 | `TheIsland` | 撐滿螢幕的場景 |
| 1 - HUD | 頂列、任務追蹤、目前的頁面、導覽、提示訊息 | 空白的地方點得到後面的島 |
| 2 - 打開的一頁 | 整頁或視窗 | 視窗後面一層暗幕，HUD 帶 `inert` |
| 3 - 彈出的一層 | `BasePop` | `<dialog open>` 畫在所在的那一層，疊在那一頁的最上面 |
| 4 - 下拉的選單與提示 | `BaseSelect`、`BaseTip` | 下拉的選單在瀏覽器的頂層，提示由 `useTips` 放在根裡 |

<br>
<br>
<br>


---
# 禁止的模式與替代

以下模式在本專案的介面程式中禁止：

| 禁止的模式 | 正確的替代 | 原因 |
|---|---|---|
| 元件寫 `<style>`、任意值或設計變數以外的顏色 | template 裡的 utility 與設計變數 | 換表面與色系時不會跟著換 |
| 兩個 utility 寫同一個屬性 | 每一種狀態只交出一個 utility | 生效的是產生的 CSS 裡後面的那一個 |
| 同一條樣式規則在幾個零件各寫一份 | `src/assets/main.css` 的 `@utility` | 規則改一處時其他處不會跟著改 |
| 元件裡判斷或計算 | 下層的純函式交出屬性 | 畫面與 AI 工具讀到的結果會不同 |
| 自己做一種提示或警告的樣子 | `BaseToast` 或 `BaseCallout` | 等級的圖示與顏色要一致 |
| 視窗用 `showModal()` 送進瀏覽器的頂層 | `<dialog open>` 畫在所在的那一層 | 彈出要留在所在的框與層 |
| 用顏色當成唯一的分辨 | 加上圖示、形狀或文字 | 色覺不同的人分不出等級 |
| 元件直接 import three | `src/components/scene/` 的元件 | WebGL 資源要集中收乾淨 |
| 漲跌與收支寫成固定的紅綠 | `up`、`down`、`inflow`、`outflow` 這組名稱 | 對調的設定會失效 |

<br>
<br>
<br>


---
# 回應式行為

回應的對象是視窗的寬、手機鍵盤、語系的文字長度與輔助設定。

## 可用空間

螢幕的種類換了時，底部面板與視窗的監聽整批收掉、照現在的螢幕重接。底部面板停的那一段、拖過的位置與寬照頁面記住，回到那一頁時放回去。手機鍵盤遮住的高由 `useKeyboard` 讀 `visualViewport` 寫進根的 `--keyboard`，viewport 帶 `interactive-widget=resizes-content`。

<br>

## 文字長度

三種語系的長度不同。名稱太長時省略、完整的寫在提示，提示訊息與提醒框的字換行，網站的頁首在手機上每一樣只畫圖示。

<br>

## 鍵盤、焦點與可存取性

鍵盤焦點的外框是 `focus-ring` 或貼著邊的 `focus-ring-inset`，粗 0.125rem。打開的一層時焦點移進第一個可以聚焦的元素，關掉時回到打開它的那一顆。Esc 一次關掉最上面的一層，下拉的選單開著時只收起選單，組字當中的 Esc 交給輸入法。頁首的動作、導覽與頂列有各自的快捷鍵，`⌘K` 打開搜尋，`?` 打開百科，鍵帽在觸控的裝置不畫。

打開用淡入 `fade-in` 與升上來 `rise-in`，收合與展開的變形用 View Transitions，滑過與切換是 0.18 秒。系統要求減少動態時，滑過與切換直接到位，游標不閃，網站的淡入、飄動與海面的光不播，場景照減少動態畫。

<br>
<br>
<br>


---
# AI agent 的 prompt 指引

AI agent 產生介面程式時，依下列速查表、元件 prompt 範例與新頁面檢查清單撰寫與確認。

## 色彩速查

每一種情境用下表的 utility：

| 情境 | utility |
|---|---|
| 面板的底 | `panel-material` 或 `bg-surface` |
| 一般、弱化與最弱的字 | `text-text`、`text-dim`、`text-faint` |
| 框線 | `border-line`、`border-line-soft` |
| 按鈕與輸入框的底 | `bg-fill`，滑過 `bg-fill-hover` |
| 選取的按鈕 | `bg-accent`、`text-accent-ink` |
| 選取的列 | `bg-picked` |
| 收入、支出、轉帳 | `text-inflow`、`text-outflow`、`text-transfer` |
| 燈號的等級 | `text-good`、`text-warning`、`text-serious`、`text-critical` |
| 視窗背後 | `bg-scrim` |

<br>

## 元件的 prompt 範例

以下是要求特定元件時的描述方向，佔位符號替換為實際值。

### 新的一段

在 `src/types/sections.ts` 加一種段「{段的名稱}」，`src/utils/pages/` 的純函式交出它的屬性與按了要送的 `AppEvent`，`src/components/sections/` 照 `src/components/sections/SectionPress.vue` 的骨架畫，只用既有的零件，給人看的字放進三份語系。

### 新的資訊卡

在 `src/utils/widgets/` 加一個純函式，由環境與鏡頭的結果交出卡的屬性，換算不了的值不畫，色系照科目的徽章；`BaseCard` 不寫內距與排法，由放它的地方以 class 給。

<br>

## 新頁面的檢查清單

交付新的畫面或元件前逐項確認：

- [ ] 判斷與計算在 `src/utils/`，元件只收屬性、發事件
- [ ] 只用設計變數與既有的零件，同一個屬性每一種狀態只有一個 utility
- [ ] 玻璃與海圖紙兩種表面都看過，漲跌與收支的顏色對調之後跟著換
- [ ] 手機、平板與桌機的寬都看過，底部面板的每一段都排得下
- [ ] 打開的一層留住焦點，Esc 關掉最上面的一層
- [ ] 三種語系的長文字完整顯示或省略之後有提示
- [ ] 系統要求減少動態時沒有多餘的動畫
- [ ] 鍵盤可以操作，只有圖示的按鈕有提示
