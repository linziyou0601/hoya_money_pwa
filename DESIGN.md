---
version: alpha
name: Hoya Money
description: 晨曦霧面玻璃 + 動態漸層光暈，為個人記帳 PWA 量身打造，講求安心、清晰、可長時間注視
colors:
  primary: "#143E5A"
  primary-dark: "#2DA8CF"
  highlight: "#c81e4e"
  highlight-dark: "#e1406d"
  surface-base: "#f0f8ff"
  surface-base-dark: "#041218"
  surface-muted: "#f0f8ff"
  surface-muted-dark: "#091f28"
  surface-elevated: "#e0f1fe"
  surface-elevated-dark: "#091f28"
  surface-accented: "#bae2fd"
  surface-accented-dark: "#0c2938"
  amount-success: "#088286"
  amount-success-dark: "#09ab77"
  amount-negative: "#de123e"
  amount-negative-dark: "#d32e52"
  amount-primary: "#0b758d"
  amount-primary-dark: "#0aaec0"
  amount-neutral: "#8d6e63"
  amount-warning: "#d58a07"
  amount-warning-dark: "#f6ad1a"
typography:
  font-family: SweiGothicCJKtc, system-ui, -apple-system, sans-serif
  text-3xs: 0.5rem
  text-2xs: 0.625rem
  text-xs: 0.75rem
  text-sm: 0.875rem
  text-base: 1rem
  text-lg: 1.125rem
  text-xl: 1.25rem
rounded:
  xs: 0.375rem
  sm: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.25rem
  modal: 2rem
spacing:
  xs: 0.25rem
  sm: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
breakpoints:
  sm: 640px
  md: 768px
  lg: 1024px
  xl: 1280px
  2xl: 1536px
  3xl: 1920px
components:
  card:
    backgroundColor: "{surface.glass}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  card-active:
    backgroundColor: "{surface.glass-active}"
  panel:
    backgroundColor: "{surface.glass}"
    rounded: "{rounded.xl}"
  modal:
    backgroundColor: "{surface.glass-lg}"
    rounded: "{rounded.modal}"
    overlay: bg-black/30 dark:bg-black/40 backdrop-blur-sm
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
  button-error:
    backgroundColor: "{colors.amount-negative}"
    textColor: "#ffffff"
  button-neutral:
    backgroundColor: neutral-600/60
    textColor: "#ffffff"
  input:
    backgroundColor: neutral-200/20
    ring: ring-1 ring-primary/10 focus-visible:ring-primary/20
  amount-positive:
    textColor: "{colors.amount-success}"
  amount-negative:
    textColor: "{colors.amount-negative}"
  amount-balance:
    textColor: "{colors.amount-primary}"
  amount-warning:
    textColor: "{colors.amount-warning}"
  bottom-nav-item:
    textColor: var(--ui-text-muted)
    active-textColor: var(--ui-primary)
    active-backgroundColor: neutral-500/20
  sidebar-item:
    textColor: var(--ui-text-muted)
    active-textColor: var(--ui-primary)
    active-backgroundColor: "{surface.glass-sm-active}"
---

# 前端設計系統

Hoya Money 前端視覺的權威參照，AI agent 與維護者修改畫面時引用本文件。token 的權威來源是 [main.css](app/assets/css/main.css) 的 `@theme static` 與 `@utility`，YAML front matter 提供 token 的機讀格式，各章描述設計意圖與用法。

<br>
<br>
<br>


---
# 視覺主題與氛圍

Hoya Money 是以 Nuxt 4、PGlite 與 Firebase 打造的個人記帳 PWA。視覺語言是「晨曦霧面玻璃與動態漸層光暈」，為財務工具量身打造，讓人安心、信任，可以長時間注視。霓虹、純黑高對比與擬物的 Material You 都不屬於這套語言。

## 設計原則

### 安心

畫面不刺激、沒有告警感。金額與重要文字靠顏色與字重強調，焦點態才使用 `ring-primary/20`，其餘不加 glow 或外框光暈，保持霧面安靜的氛圍。

### 清晰

金額的閱讀沒有歧義，正負一眼可辨。金額使用獨立於主色的語意色，深色模式下語意不反轉。

### 沉穩

深藍主軸傳達信任，品牌只用 primary 與 highlight 兩個主色。

### 輕盈

玻璃面板與 mesh 背景取代實心卡片，避免會計軟體的厚重感。

<br>

## 辨識元素

- 主色 deep navy `{colors.primary}`，深色模式為 `{colors.primary-dark}`，也是 PWA 的 `theme_color`
- 動態 mesh 漸層背景，由可以漂浮的 orb 與靜態光暈組成
- 三階 `glass` 玻璃面板取代實心卡片
- 頂部 Dynamic Island 顯示同步進度，互動參考 iPhone 14 Pro

<br>
<br>
<br>


---
# 色盤與角色

所有顏色 token 使用語義角色，分成品牌、表面與金額三組。品牌色使用 `primary` 與 `highlight`，金額使用 `text-amount-*`，Tailwind 的通用色票，例如 `bg-blue-500`、`text-green-500`，不代表品牌或金額。

## 品牌色

兩個主色各有完整的 50 到 950 色階，定義在 [main.css](app/assets/css/main.css)：

| Role | Light | Dark | 用途 |
|---|---|---|---|
| `primary` | `#143E5A` | `#2DA8CF` | 主動作、品牌標誌、PWA theme color |
| `highlight` | `#c81e4e` | `#e1406d` | 次要強調、刪除動作、警示色塊 |

<br>

## 表面色

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `--ui-bg` | mix(primary-50, gray-200) | `primary-950` | 頁面基底，疊在 `bg-mesh` 漸層上 |
| `--ui-bg-muted` | `primary-50` | `primary-900` | 次層背景 |
| `--ui-bg-elevated` | `primary-100` | `primary-900` | 卡片背景 |
| `--ui-bg-accented` | `primary-200` | `primary-800` | 強調區塊 |
| `--ui-primary` | `primary-600` | `primary-500` | 主動作色 |
| `--ui-secondary` | `highlight-600` | `highlight-500` | 次動作色 |

<br>

## 金額語意色

金額語意色獨立於 primary，正綠負紅的語意在深色模式下不會反轉。Tailwind utility 是 `text-amount-success`、`bg-amount-negative` 這一組，定義在 main.css 的 `@utility` 區塊：

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `amount-success` | `#088286` | `#09ab77` | 收入、預算內 |
| `amount-negative` | `#de123e` | `#d32e52` | 支出、超支、刪除 |
| `amount-primary` | `#0b758d` | `#0aaec0` | 餘額、中性金額 |
| `amount-neutral` | `#8d6e63` | `#8d6e63` | 轉移、灰色金額 |
| `amount-warning` | `#d58a07` | `#f6ad1a` | 即將超支、警示金額 |

<br>

## 文字對比

- 正文的對比至少達到 WCAG AA 4.5:1，涵蓋金額數字、卡片標題與按鈕文字
- 大字（18pt 以上，或 14pt 以上的粗體）至少 3:1
- 金額語意色在淺色與深色模式下，對 `--ui-bg-elevated` 都已達標
- 新增顏色時以 `npx @google/design.md lint`、axe 或 Stark 驗證對比

<br>
<br>
<br>


---
# 字體規則

## 字型堆疊

主字型是 SweiGothicCJKtc（獅尾圓體 CJK 繁體），由 jsDelivr CDN 載入 100 到 900 的字重，定義在 [fonts.css](app/assets/css/fonts.css)。CJK 字型優先，西文以系統字型 fallback，數字與英文共用同一個堆疊，不引入第二款主字型：

```text
{typography.font-family}
→ SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont,
  "Segoe UI", Roboto, sans-serif
```

<br>

## 根字級

根字級維持瀏覽器預設的 16 px，`1rem` 等於 16 px。

<br>

## 字級階層

字級以小字為主，標題以 `font-bold`、`font-black` 加重。各字級的用途如下：

| Tailwind | rem | px @16 | 建議字重 | 用途 |
|---|---:|---:|---|---|
| `text-3xs` | 0.5 | 8 | `font-medium` | 底部導航的 label |
| `text-2xs` | 0.625 | 10 | `font-normal` | 標籤、小注解 |
| `text-xs` | 0.75 | 12 | `font-normal` | Dynamic Island、卡片的副資訊 |
| `text-sm` | 0.875 | 14 | `font-normal` | 卡片內文、表單欄位 |
| `text-base` | 1 | 16 | `font-normal` | 內文預設 |
| `text-lg` | 1.125 | 18 | `font-bold` | Modal 標題、區塊標題 |
| `text-xl` | 1.25 | 20 | `font-bold` | 頁面副標 |
| `text-3xl` | 1.875 | 30 | `font-bold` | 各頁面與詳情、編輯面板的主標題 |
| `text-2xl` 以上的其他字級 | - | - | - | 歡迎頁、時間選擇器的數字與鎖屏這類展示字 |

<br>

## 字重

| Tailwind | 字重 | 用途 |
|---|---:|---|
| `font-light` | 300 | 數字金額，呈現細長感 |
| `font-normal` | 400 | 內文 |
| `font-medium` | 500 | 卡片標題、選中項 |
| `font-bold` | 700 | Modal 標題、強調 |
| `font-black` | 900 | 儀表板的大金額、品牌字 |

<br>

## 排版

- 金額、餘額與百分比使用 `font-light`，欄位需要對齊時加 `tabular-nums`
- CJK 行高使用 Tailwind 預設的 `leading-normal`，`leading-none` 會切到 CJK 字框
- 日期顯示使用 [utils.ts](app/utils/utils.ts) 的 `formatYYYYMMDDEEEEHHmmText(locale, date)` 這一組函式

<br>
<br>
<br>


---
# 元件樣式

元件的權威來源是 [app/components/](app/components/) 與 main.css 的 `@utility`。元件依角色分子目錄，命名的後綴對應角色，對照表見 [README 的 Component 命名規則](README.md#component-命名規則)。

## 暗色模式

淺色與深色模式由 `:root` 與 `.dark` 兩套變數切換，色彩模式由 @nuxtjs/color-mode 管理，提供 light、dark 與 system。新增的語義變數同時定義兩套值。

<br>

## TemplateModal

[TemplateModal.vue](app/components/TemplateModal.vue) 是全應用唯一的 Modal 框架，choice、dialog、`transaction/EditModal` 與 `InfoModal` 都以它為基底。結構由上而下如下：

```text
overlay: {modal.overlay}
└── content: {modal.backgroundColor} {modal.rounded} py-4 px-4 gap-4
    ├── Icon         (12×12 rounded-lg bg-neutral-500/20)
    ├── Header       (左 actions | 標題 text-lg font-bold | 右 actions)
    ├── Content slot (flex-1 overflow-y-auto no-scrollbar)
    └── Footer       (UButton 群，rounded-xl py-2)
```

Props 是 `icon`、`title`、`headerLeftActions`、`headerRightActions`、`actions` 與 `zIndex`。actions 的型別是 `ActionItems[]`，包含 label、icon、color 與 onClick。按鈕色由 `action.color` 對應：

| action.color | 對應的 component | 實際 class |
|---|---|---|
| `blue` | `{components.button-primary}` | `bg-sky-600/60 dark:bg-sky-500/60 text-white` |
| `red` | `{components.button-error}` | `bg-error-600/60 dark:bg-error-500/60 text-white` |
| `gray` | `{components.button-neutral}` | `bg-neutral-600/60 dark:bg-neutral-500/60 text-white` |

<br>

## 資料卡

容器是 `{components.card}`，hover 時加 `glass-hoverable`，選中時加 `active`。版面左側是 `ColorableIcon`（可以上色的圓形或圓角矩形圖示），中間是標題（`font-medium text-sm`）與副資訊（`text-xs text-muted`），右側是金額（`font-light` 加對應正負的 `text-amount-*`）。

<br>

## 詳情與編輯面板

容器是 `{components.panel}`，顯示在 `MainContentLayout` 的 detail slot，由唯讀詳情與編輯表單成對組成：

| 元件 | 用途 |
|---|---|
| `XxxInfo.vue` | 唯讀詳情，含 `ChartComponent` 趨勢圖與相關的交易列表 |
| `XxxEdit.vue` | 編輯表單，欄位以 `<InputFieldGroup>` 統一 label 與輸入容器 |

<br>

## 按鈕

按鈕以 `<UButton>` 或 `<TemplateModal>` 的 action 為基底：

| 用途 | Props |
|---|---|
| 主動作 | `color="primary"` |
| 次動作 | `color="neutral" variant="soft"` |
| 危險動作 | `color="error" variant="soft"` |

<br>

## 輸入

表單欄位以 `<InputFieldGroup label="...">` 包住 label 與輸入元件，輸入框使用 `ring-input` utility：

```css
ring-1 ring-primary/10 focus-visible:ring-primary/20
bg-neutral-200/20 dark:bg-neutral-800/20
```

<br>

## 圖表

[ChartComponent.vue](app/components/ChartComponent.vue) 包住 Chart.js，支援 `bar`、`line`、`pie` 與 `horizontal-bar`。色彩繼承 primary、highlight、`amount-*` 與 `--ui-text-muted`，字型繼承 `{typography.font-family}`。

<br>

## Dynamic Island

位置是 `fixed top-2 left-1/2 -translate-x-1/2 z-[100]`，由 `globalSyncingState.show` 控制展開與收合。動畫是 0.4s 的 `cubic-bezier(0.34, 1.56, 0.64, 1)` 回彈加上 0.8s 的 opacity，`pointer-events-none` 讓它不擋操作。

<br>

## 底部導航與側邊欄

斷點以 `lg` 切換，各狀態的樣式如下：

| 狀態 | 樣式 |
|---|---|
| 預設 | `text-muted` |
| Hover | `bg-neutral-500/10` |
| Active（側邊欄） | `text-primary` 加 `glass-sm` |
| Active（底部） | `text-primary` 加 `bg-neutral-500/20` |

<br>

## 捲軸

全域自訂 webkit scrollbar，寬度細，thumb 使用 `--ui-text-muted`。長列表加 `no-scrollbar`，隱藏捲軸並保留捲動。

<br>

## 圖示系統

圖示使用 `<UIcon>`（`mdi:`、`heroicons:`）或可以上色的 `<ColorableIcon>`。

<br>
<br>
<br>


---
# 版面原則

## 全頁尺寸

全頁容器使用 `dvh` 與 `dvw`，iOS Safari 工具列的高度變化才不會切到內容。`overscroll-behavior-y: contain` 防止 pull-to-refresh，`touch-action: manipulation` 避免雙擊放大：

```css
html, body, #__nuxt, #__layout {
  height: 100dvh !important;
  width:  100dvw !important;
}
```

<br>

## 間距

| 場景 | 建議值 |
|---|---|
| 卡片內距 | `{spacing.md}`（`p-3` 到 `p-4`） |
| 卡片之間 | `{spacing.sm}` 到 `{spacing.md}`（`gap-2`、`gap-3`） |
| 區塊之間 | `{spacing.lg}` 到 `{spacing.xl}`（`gap-4`、`gap-6`） |
| 頁面內距 | `px-4 lg:px-6` |
| Modal 內距 | `p-4` |

<br>

## 背景

`body.bg-mesh` 以多層 radial-gradient 疊出朦朧光暈，深色與淺色模式各一組，由 `app.vue` 的 `useHead` 注入。動態 orb（`--orb1-x` 到 `--orb6-y`）的位置由 JS 調整，產生緩慢的漂浮感。新的背景疊在 mesh 上，不另外鋪實心色：

```html
<body class="bg-mesh">
```

<br>

## 導航留白

頁面內容加上對應的 nav-spacing，才不會被導航蓋住：

| Utility | 等同 |
|---|---|
| `top-nav-spacing` | `pt-20 lg:pt-16` |
| `top-inner-nav-spacing` | `pt-16 md:pt-0` |
| `bottom-nav-spacing` | `pb-20 lg:pb-0` |
| `bottom-inner-nav-spacing` | `pb-20 md:pb-0` |

<br>

## 圓角的比例尺

模態的 2rem 圓角和卡片刻意拉開差距，強化浮層感。正方硬邊不與玻璃霧面混用，造型語言保持一致：

| Token | 值 | 用途 |
|---|---|---|
| `{rounded.xs}` | `6px` | 小元件、tag、chip |
| `{rounded.sm}` | `8px` | 按鈕、輸入框 |
| `{rounded.md}` | `12px` | 卡片 |
| `{rounded.lg}` | `16px` | 大卡片、Modal header 的 icon |
| `{rounded.xl}` | `20px` | 面板 |
| `{rounded.modal}` | `2rem`（Tailwind `rounded-4xl`） | TemplateModal 的主框架 |
| `rounded-full` | - | avatar、icon container 這類圓形元素，以及標籤與 chip |

<br>
<br>
<br>


---
# 深度與 elevation

層次由 glass、inset shadow 與 backdrop-blur 製造，卡片不使用 Material 式的 drop-shadow。

## 三階 glass

`glass-sm`、`glass` 與 `glass-lg` 定義在 main.css 的 `@utility`，所有面板與模態都使用其中一種：

| Utility | backdrop-blur | 背景透明度 | inset shadow | 用途 |
|---|---|---|---|---|
| `glass-sm` | `backdrop-blur-xs` | `white/30`、`gray-800/30` | 細 | 側邊欄選中項、小型強調區塊 |
| `glass` | `backdrop-blur-xs` | `white/30`、`gray-800/30` | 中 | 一般卡片、面板 |
| `glass-lg` | `backdrop-blur-xs` | `white/60`、`gray-800/60` | 厚 | 大型模態（TemplateModal）、Hero |

每一階都有 `.active` 與 `.glass-hoverable` 變體：

```html
<div class="glass glass-hoverable" :class="{ active: isSelected }">…</div>
```

<br>

## Elevation 層級

| 層級 | 做法 | 用途 |
|---|---|---|
| 0 - Surface | `bg-mesh` 漸層 | 頁面底層 |
| 1 - Card | `glass` 加 `{rounded.md}` | 列表項目 |
| 2 - Panel | `glass` 加 `{rounded.xl}` | 詳情、編輯區 |
| 3 - Modal | `glass-lg` 加 `{rounded.modal}` 與 overlay `bg-black/30 backdrop-blur-sm` | TemplateModal |
| 4 - Toast、Island | `bg-black/80 backdrop-blur-md border border-white/10 shadow-lg` | Dynamic Island |
| 5 - Lock | 全螢幕 `z-9999` | LockScreen |

<br>

## z-index

新增浮層時使用能蓋過目標的最低值：

| z | 角色 |
|---:|---|
| 0 | 一般內容 |
| 10 | 卡片 hover、輕量浮層 |
| 50 | Nuxt UI 預設的 dropdown、popover |
| 100 | Dynamic Island |
| 1000+ | TemplateModal，由 `zIndex` prop 控制 |
| 9999 | LockScreen，蓋住所有內容 |

<br>
<br>
<br>


---
# 禁止的模式與替代

以下模式在本專案的前端程式中禁止：

| 禁止的模式 | 正確的替代 | 原因 |
|---|---|---|
| 在元件內寫死顏色、間距或字級的數值 | `@theme` token、Tailwind class 與 main.css 的 `@utility`。`<style scoped>` 只用於 CSS 變數、`v-bind` 動態尺寸、複雜的 grid 與 `@apply` 組成的 class | 樣式集中在 token 系統，全域調整才會生效 |
| `bg-white`、`bg-gray-800` 實心面板 | `glass`、`glass-lg` | 維持霧面玻璃的語言 |
| `text-green-500`、`text-red-500` 表示金額 | `text-amount-success`、`text-amount-negative` | 金額語意獨立於主色，深色模式才正確 |
| `drop-shadow`、`box-shadow` 讓卡片浮起 | glass 的 inset shadow | 不破壞霧面的氛圍 |
| 寫死的字串 | `t('key')`，三個 locale 同步 | i18n 完整 |
| 另外包裝 `UModal` | `TemplateModal` | 統一的 Modal 框架 |
| 自製 `<button>` 加自訂樣式 | `<UButton>` 或 `<TemplateModal>` 的 action | 按鈕色與狀態統一 |
| 自製 `border` 樣式的輸入框 | `<InputFieldGroup>` 加 `ring-input` | 表單外觀統一 |
| `px` 單位 | Tailwind spacing 或 `rem` | 縮放友善 |
| 第三個主色 | `{colors.primary}`、`{colors.highlight}` 與 `amount-*` | 品牌色只有兩個，畫面的色彩才一致 |
| 第二款主字型 | SweiGothicCJKtc | 字體統一 |
| `leading-none` | 預設的 `leading-normal` | 避免切到 CJK 字框 |
| 任意挑選 `z-index` 數字 | 能蓋過目標的最低值 | 層級可控 |
| 低於 32×32 px 的觸控目標 | 36 px 以上 | 觸控友善 |

<br>
<br>
<br>


---
# 回應式行為

## 斷點

斷點採用 Tailwind 預設加上自訂的 `3xl`：`sm 640`、`md 768`、`lg 1024`、`xl 1280`、`2xl 1536`、`3xl 1920`。`lg`（1024 px）是最重要的斷點，手機的底部導航與桌面的側邊欄、Master-Detail 的顯示模式都在這裡切換。

<br>

## 手機與桌面的差異

| 裝置 | 行為 |
|---|---|
| 手機（< lg） | 底部固定導航，中央的「+」浮起。Master-Detail 折疊成單欄，detail 覆蓋全螢幕 |
| 桌面（≥ lg） | 左側固定 sidebar，Master-Detail 並列，hover 狀態完整 |

<br>

## 觸控

- 觸控目標的高度至少 36 px
- 全頁設定 `touch-action: manipulation` 與 `overscroll-behavior-y: contain`
- 手機與桌面斷點都要能完成每個操作

<br>
<br>
<br>


---
# AI agent 的 prompt 指引

AI agent 產生前端程式時，依下列速查表、元件 prompt 範例與新頁面檢查清單撰寫與確認。

## 色彩速查

| 情境 | 語意角色 |
|---|---|
| 頁面背景 | `bg-mesh` 上的 `--ui-bg` |
| 卡片與面板 | `glass`，選中加 `active` |
| 模態 | `glass-lg` 加 `{rounded.modal}` |
| 主動作 | `primary` |
| 刪除與危險動作 | `error`，或 `highlight` |
| 收入、預算內 | `text-amount-success` |
| 支出、超支 | `text-amount-negative` |
| 餘額 | `text-amount-primary` |
| 轉移 | `text-amount-neutral` |
| 即將超支 | `text-amount-warning` |
| 次要文字 | `text-muted` |

<br>

## 元件的 prompt 範例

以下是要求特定元件時的描述方向，佔位符號替換為實際值。

### 列表資料卡

在 `card/` 新增 `{Entity}.vue`，容器使用 `{components.card}`，hover 加 `glass-hoverable`，選中加 `active`。左側是 `ColorableIcon`，中間是標題 `font-medium text-sm` 與副資訊 `text-xs text-muted`，右側是 `font-light` 的金額並依正負套用 `text-amount-*`。文字經由 `t('key')`，三個 locale 同步。

### 選擇器模態

在 `choice/` 新增 `{Entity}Modal.vue`，以 `TemplateModal` 為基底，傳入 `icon`、`title` 與 `actions`，取消使用 `gray`，確認使用 `blue`。內容區的列表加 `no-scrollbar`，手機與桌面寬度都能操作。

<br>

## 新頁面的檢查清單

交付新的頁面或元件之前逐項確認：

- [ ] 卡片、面板與模態使用 `{components.card}`、`{components.panel}`、`{components.modal}` 對應的 glass utility
- [ ] 金額使用 `text-amount-*` 語意色
- [ ] 按鈕使用 `<UButton>` 加 `color="primary|error|neutral"`
- [ ] 模態以 `<TemplateModal>` 為基底，以 `actions` props 產生 footer
- [ ] 表單欄位使用 `<InputFieldGroup>` 加 `ring-input`
- [ ] 圖示使用 `<ColorableIcon>` 或 `<UIcon>`
- [ ] 響應式以 `lg:` 為主要切換點
- [ ] 主標題使用 `text-3xl`，區塊與 Modal 標題使用 `text-lg font-bold`
- [ ] 卡片左側是圖示與文字，右側是金額或狀態
- [ ] 全螢幕的寬高使用 `dvh`、`dvw`
- [ ] 需要隱藏捲軸的捲動容器加 `no-scrollbar`
- [ ] 觸控目標的高度至少 36 px
- [ ] 文字都經由 `t('key')`，三個 locale 同步
