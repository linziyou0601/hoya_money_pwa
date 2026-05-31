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

# DESIGN.md

本檔依 Google Labs DESIGN.md 規範撰寫（YAML front matter + Markdown body），定義 hoya_money_pwa 的視覺語言、互動模式與元件樣式。權威來源為 [app/assets/css/main.css](app/assets/css/main.css) 的 `@theme static` 與 `@utility` 宣告；本檔人類可讀章節描述設計意圖，YAML 提供 token 機讀格式。

<br>

## Overview

Hoya Money 是 Nuxt 4 + PGlite + Firebase 打造的個人記帳 PWA。視覺語言走「晨曦霧面玻璃 × 動態漸層光暈」，為財務工具量身打造，講求安心、可信、可長時間注視；不走 neon 霓虹、不走純黑高對比、不走擬物 Material You。

情緒目標：

- 安心（不刺激、不告警感）
- 清晰（金額閱讀無歧義，正負一眼可辨）
- 沉穩（深藍主軸傳達信任）
- 輕盈（玻璃 + mesh 背景，避免會計軟體的厚重感）

辨識元素：

- 主色 deep navy `{colors.primary}` 與深色模式 `{colors.primary-dark}`，PWA `theme_color` 即此
- 動態 mesh 漸層背景，由可漂浮 orb 與靜態光暈組合
- 三階 `glass` 玻璃面板取代實心卡片
- 頂部 dynamic island 顯示同步進度，仿 iPhone 14 Pro 互動

<br>

## Colors

所有顏色 token 走語義角色，分品牌、表面、金額三組；淺 / 深色模式由 `:root` 與 `.dark` 兩套變數切換。禁直接使用 `bg-blue-500` 等 generic Tailwind 色票代表品牌；禁用 `text-green-500` 表示金額。

### 品牌色

| Role | Light | Dark | 用途 |
|------|-------|------|------|
| `primary` | `#143E5A` | `#2DA8CF` | 主動作、品牌標誌、PWA theme color |
| `highlight` | `#c81e4e` | `#e1406d` | 次要強調、刪除動作、警示色塊 |

兩主色各有完整 50–950 階梯，見 [main.css](app/assets/css/main.css)。

### 表面色（語義變數）

| Token | Light | Dark | 用途 |
|-------|-------|------|------|
| `--ui-bg` | mix(primary-50, gray-200) | `primary-950` | 頁面基底（已疊在 `bg-mesh` 漸層上） |
| `--ui-bg-muted` | `primary-50` | `primary-900` | 次層背景 |
| `--ui-bg-elevated` | `primary-100` | `primary-900` | 卡片背景 |
| `--ui-bg-accented` | `primary-200` | `primary-800` | 強調區塊 |
| `--ui-primary` | `primary-600` | `primary-500` | 主動作色 |
| `--ui-secondary` | `highlight-600` | `highlight-500` | 次動作色 |

### 金額語義色

獨立於 primary，確保正綠負紅的語意不被深色模式反轉。Tailwind utility：`text-amount-success` / `bg-amount-negative` 等，定義於 main.css `@utility` 區塊。

| Token | Light | Dark | 用途 |
|-------|-------|------|------|
| `amount-success` | `#088286` | `#09ab77` | 收入、預算內 |
| `amount-negative` | `#de123e` | `#d32e52` | 支出、超支、刪除 |
| `amount-primary` | `#0b758d` | `#0aaec0` | 餘額、中性金額 |
| `amount-neutral` | `#8d6e63` | `#8d6e63` | 轉移、灰色金額 |
| `amount-warning` | `#d58a07` | `#f6ad1a` | 即將超支、警示金額 |

### Accessibility

- 正文 ≥ WCAG AA 4.5:1 對比（金額數字、卡片標題、按鈕文字）
- 大字（≥ 18pt 或 14pt bold）≥ 3:1
- 金額語義色在淺 / 深兩模式下對 `--ui-bg-elevated` 皆已達標
- 新增顏色用 `npx @google/design.md lint`、axe 或 Stark 驗證 contrast

<br>

## Typography

主字型 SweiGothicCJKtc（馬克斯哥德體 CJK 繁體），由 jsDelivr CDN 載入 weight 100–900，定義於 [app/assets/css/fonts.css](app/assets/css/fonts.css)。

### Font Family

```
{typography.font-family}
→ SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont,
  "Segoe UI", Roboto, sans-serif
```

CJK 字體優先，西文 fallback 為系統字。不引入第二款主字型；數字、英文皆共用此堆疊。

### 階層

| Tailwind | rem | px @16 | weight 建議 | 用途 |
|---------|-----|--------|-----------|------|
| `text-3xs` | 0.5 | 8 | `font-medium` | 底部導航 label |
| `text-2xs` | 0.625 | 10 | `font-normal` | 標籤、小注解 |
| `text-xs` | 0.75 | 12 | `font-normal` | 動態島、卡片副資訊 |
| `text-sm` | 0.875 | 14 | `font-normal` | 卡片內文、表單欄位 |
| `text-base` | 1 | 16 | `font-normal` | 內文預設 |
| `text-lg` | 1.125 | 18 | `font-bold` | Modal 標題、區塊標題 |
| `text-xl` | 1.25 | 20 | `font-bold` | 頁面副標 |

禁使用 `text-2xl` 以上（除少數歡迎頁 hero）；本 app 走精緻小字風，標題改靠 `font-bold` / `font-black` 強調。

### Weight 慣例

| Tailwind | weight | 用途 |
|---------|--------|------|
| `font-light` | 300 | 數字金額（細長感） |
| `font-normal` | 400 | 內文 |
| `font-medium` | 500 | 卡片標題、選中項 |
| `font-bold` | 700 | Modal 標題、強調 |
| `font-black` | 900 | 儀表板大金額、品牌字 |

### 排版原則

- 金額、餘額、百分比用 `font-light` 配合 `tabular-nums`（如需）讓欄位對齊
- CJK 行高用 Tailwind 預設 `leading-normal`，不調 `leading-none`（會切到 CJK 字框）
- 所有數字、英文亦走 SweiGothicCJKtc，不混排第二字型
- 日期顯示走 [utils.ts](app/utils/utils.ts) 的 `formatYYYYMMDDEEEEHHmmText(locale, date)` 等函式

<br>

## Layout

### 全頁尺寸

```css
html, body, #__nuxt, #__layout {
  height: 100dvh !important;
  width:  100dvw !important;
}
```

使用 `dvh` / `dvw` 解決 iOS Safari 工具列高度變化問題。`overscroll-behavior-y: contain` 防止 pull-to-refresh；`touch-action: manipulation` 避免雙擊放大。

### Breakpoints

採用 Tailwind 預設 + 自訂 `3xl`：`sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536 / 3xl 1920`。

`lg`（1024px）是最重要的斷點，手機底部導航 ↔ 桌面側邊欄、Master-Detail 顯示模式都在此切換。

### Master-Detail 雙佈局

| 裝置 | 行為 |
|------|------|
| 手機（< lg） | 底部固定導航；中央「+」浮起；Master-Detail 折疊單欄，detail 覆蓋全螢幕 |
| 桌面（≥ lg） | 左側固定 sidebar；Master-Detail 並列；hover 狀態完整 |

### Spacing 慣例

| 場景 | 推薦 |
|------|------|
| 卡片內 padding | `{spacing.md}`（`p-3` ~ `p-4`） |
| 卡片間距 | `{spacing.sm}` ~ `{spacing.md}`（`gap-2` / `gap-3`） |
| 區塊間距 | `{spacing.lg}` ~ `{spacing.xl}`（`gap-4` / `gap-6`） |
| 頁面 padding | `px-4 lg:px-6` |
| Modal 內距 | `p-4` |

### Background — Mesh Gradient

`body.bg-mesh` 用多層 radial-gradient 疊出朦朧光暈，深 / 淺色模式各一組。動態 orb（`--orb1-x` ~ `--orb6-y`）可由 JS 變動位置，產生緩慢漂浮感。

```html
<body class="bg-mesh">   <!-- 由 app.vue 的 useHead 注入 -->
```

新背景不要蓋實心色，疊在 mesh 上即可。

### 導航留白 Utility

| Utility | 等同 |
|---------|------|
| `top-nav-spacing` | `pt-20 lg:pt-16` |
| `top-inner-nav-spacing` | `pt-16 md:pt-0` |
| `bottom-nav-spacing` | `pb-20 lg:pb-0` |
| `bottom-inner-nav-spacing` | `pb-20 md:pb-0` |

頁面內容必須加適當的 nav-spacing，避免被導航蓋住。

<br>

## Elevation and Depth

不使用 Material-style drop-shadow，改以 glass + inset shadow + backdrop-blur 製造層次。

### 三階 Glass

定義於 main.css 的 `@utility glass-sm / glass / glass-lg`。所有面板與模態都使用其中一種，不要用實心 `bg-white` / `bg-gray-800`。

| Utility | backdrop-blur | bg 透明度 | inset shadow | 用途 |
|---------|--------------|-----------|-------------|------|
| `glass-sm` | `backdrop-blur-xs` | `white/30` / `gray-800/30` | 細 inset | 側邊欄選中項、小型強調區塊 |
| `glass` | 同上 | `white/30` / `gray-800/30` | 中 inset | 一般卡片、面板 |
| `glass-lg` | 同上 | `white/60` / `gray-800/60` | 厚 inset | 大型模態（TemplateModal）、Hero |

每階都有 `.active` 與 `.glass-hoverable` 變體：

```html
<div class="glass glass-hoverable" :class="{ active: isSelected }">…</div>
```

### Elevation 層級

| Level | 表現方式 | 用途 |
|-------|---------|------|
| 0 — Surface | `bg-mesh` 漸層 | 頁面底層 |
| 1 — Card | `glass` + `{rounded.md}` | 列表項目 |
| 2 — Panel | `glass` + `{rounded.xl}` | 詳情 / 編輯區 |
| 3 — Modal | `glass-lg` + `{rounded.modal}` + overlay `bg-black/30 backdrop-blur-sm` | TemplateModal |
| 4 — Toast / Island | `bg-black/80 backdrop-blur-md border border-white/10 shadow-lg` | Dynamic Island |
| 5 — Lock | 全螢幕 `z-9999` | LockScreen |

### z-index

| z | 角色 |
|---|------|
| 0 | 一般內容 |
| 10 | 卡片 hover、輕量浮層 |
| 50 | Nuxt UI 預設 dropdown / popover |
| 100 | Dynamic Island |
| 1000+ | TemplateModal（由 `zIndex` prop 控制） |
| 9999 | LockScreen（必須蓋住所有內容） |

新增浮層不要任意挑數字，用最低能蓋過目標的值。

### Glow 哲學

不主動加 glow / outline-ring，只有焦點態用 `ring-primary/20`。金額、重要文字靠顏色 + 字重強調，不用陰影；保持「霧面安靜」的氛圍。

<br>

## Shapes

### Radius Scale

| Token | 值 | 用途 |
|-------|-----|------|
| `{rounded.xs}` | `6px` | 小元件、tag |
| `{rounded.sm}` | `8px` | 按鈕 |
| `{rounded.md}` | `12px` | 卡片 |
| `{rounded.lg}` | `16px` | 大卡片、Modal header icon |
| `{rounded.xl}` | `20px` | 面板 |
| `{rounded.modal}` | `2rem`（Tailwind `rounded-4xl`） | TemplateModal 主框架 |

### 形狀慣例

- 卡片走 `{rounded.md}` 或 `{rounded.lg}`，禁 `rounded-none`
- 模態走 `{rounded.modal}`（柔和的 2rem），與卡片刻意拉開差距，強化浮層感
- 圓形元素（avatar、icon container）用 `rounded-full`
- 標籤 / chip 用 `rounded-full` 或 `{rounded.xs}`
- 輸入框走 `{rounded.sm}`
- 不混用「正方 hard edge + 玻璃霧面」，造型語言要一致

<br>

## Components

權威來源為 [app/components/](app/components/) 與 [main.css](app/assets/css/main.css) 的 `@utility`。元件按角色分子目錄，命名後綴對應角色，禁混用：

| 子目錄 | 命名 | 角色 |
|-------|------|------|
| `card/` | 單數實體名 | 列表中的資料卡 |
| `panel/` | `<Entity>Info.vue` / `<Entity>Edit.vue` | 右側詳情面板與編輯表單（成對） |
| `choice/` | `<Entity>Modal.vue` | 選擇器模態 |
| `dialog/` | `<Verb>Modal.vue` | 確認 / 通知 / 載入 / 鎖 |
| `transaction/` | `EditXxxArea.vue` / `EditModal.vue` / `InfoModal.vue` | 交易編輯主流程與子區塊 |
| `report/` | 直接命名 | 報表 Table / HierarchyEditor / TableTitleTree |
| `text-tree/` | `TextBlock.vue` / `TextList.vue` | 遞迴文本內容渲染 |
| 直屬 `components/` | 描述性命名 | 通用工具（TemplateModal、KeyboardModal、ChartComponent、ColorableIcon、SwipeCarousel、AppLayout、MainContentLayout） |

### TemplateModal — 所有 Modal 的基底

[TemplateModal.vue](app/components/TemplateModal.vue) 是全應用唯一的模態框架；choice / dialog / transaction/EditModal / InfoModal 全部以此為基底。禁自製 UModal 包裝。

結構（自頂而下）：

```
overlay: {modal.overlay}
└── content: {modal.backgroundColor} {modal.rounded} py-4 px-4 gap-4
    ├── Icon         (12×12 rounded-lg bg-neutral-500/20)
    ├── Header       (左 actions | 標題 text-lg font-bold | 右 actions)
    ├── Content slot (flex-1 overflow-y-auto no-scrollbar)
    └── Footer       (UButton 群，rounded-xl py-2)
```

Props：`icon`、`title`、`headerLeftActions`、`headerRightActions`、`actions`、`zIndex`。actions 採 `ActionItems[]` 型別（label / icon / color / onClick）。

按鈕色由 `action.color: 'blue' | 'red' | 'gray'` 映射：

| action.color | 對應 component | 實際 class |
|-------------|---------------|-----------|
| `blue` | `{components.button-primary}` | `bg-sky-600/60 dark:bg-sky-500/60 text-white` |
| `red` | `{components.button-error}` | `bg-error-600/60 dark:bg-error-500/60 text-white` |
| `gray` | `{components.button-neutral}` | `bg-neutral-600/60 dark:bg-neutral-500/60 text-white` |

### Card — 資料卡

容器：`{components.card}`，hover 加 `glass-hoverable`，選中加 `active`。

排版規律：

- 左側：`ColorableIcon`（圓形或圓角矩形圖示，可上色）
- 中間：標題（`font-medium text-sm`）+ 副資訊（`text-xs text-muted`）
- 右側：金額（`font-light` + `text-amount-*` 對應正負）

### Panel — 詳情 / 編輯（成對）

容器：`{components.panel}`，在 `MainContentLayout` 的 detail slot 顯示。

| 元件 | 用途 |
|------|------|
| `XxxInfo.vue` | 只讀詳情，含 `ChartComponent` 趨勢圖 + 相關交易列表 |
| `XxxEdit.vue` | 編輯表單，欄位用 `<InputFieldGroup>` 統一 label + 輸入容器 |

### Button — `<UButton>` 為基底

| 用途 | Props |
|------|-------|
| 主動作 | `color="primary"` |
| 次動作 | `color="neutral" variant="soft"` |
| 危險動作 | `color="error" variant="soft"` |

禁自製 `<button>` 加自訂樣式；一律走 `<UButton>` 或 `<TemplateModal>` action。

### Input — `ring-input` utility

```css
ring-1 ring-primary/10 focus-visible:ring-primary/20
bg-neutral-200/20 dark:bg-neutral-800/20
```

表單欄位用 `<InputFieldGroup label="...">` 包覆 label + 輸入元件，禁自製 `border` 樣式。

### Chart

[ChartComponent.vue](app/components/ChartComponent.vue) 包覆 Chart.js，支援 `bar / line / pie / horizontal-bar`。色彩繼承 primary / highlight / amount-* 與 `--ui-text-muted`，不開額外字體；繼承 `{typography.font-family}`。

### Dynamic Island

`fixed top-2 left-1/2 -translate-x-1/2 z-[100]`，由 `globalSyncingState.show` 控展開 / 收合。動畫 `cubic-bezier(0.34, 1.56, 0.64, 1)` 0.4s 回彈 + opacity 0.8s。`pointer-events-none`，不擋操作。

### Bottom Nav / Sidebar

| 狀態 | 樣式 |
|------|------|
| 預設 | `text-muted` |
| Hover | `bg-neutral-500/10` |
| Active（側邊欄） | `text-primary` + `glass-sm` |
| Active（底部） | `text-primary` + `bg-neutral-500/20` |

斷點以 `lg` 切換。

### Scrollbar

全域自訂 webkit scrollbar：細寬、`--ui-text-muted` thumb。長列表加 `no-scrollbar` 隱藏 scrollbar 但保留滾動。

<br>

## Do's and Don'ts

LLM 對負面指示反應良好，下列「禁止項」與「應做項」同等重要。

### Do

- 用 `{components.card}` / `{components.modal}` 對應 utility，不要實心面板
- 金額顯示用 `text-amount-*` 語意色
- 按鈕用 `<UButton>` + `color="primary|error|neutral"`
- 模態以 `<TemplateModal>` 為基底，傳 `actions` props 而非自排 footer
- 表單欄位用 `<InputFieldGroup>` + `ring-input`
- 圖示用 `<ColorableIcon>` 或 `<UIcon>`（mdi: / heroicons:）
- 響應式以 `lg:` 為主切換點
- 字級上限 `{typography.text-xl}`；標題用 `font-bold` 加重
- 卡片左右對齊：左圖示 + 文字、右金額 / 狀態
- 寬高用 `dvh` / `dvw`（全螢幕場景）
- 滾動容器加 `no-scrollbar`（需隱藏 scrollbar 時）
- 觸控目標 ≥ 36px 高
- 文字一律走 `t('key')`，三 locale 同步維護

### Don't

| 禁止 | 替代 | 原因 |
|------|------|------|
| `<style>` 區塊或 `style=""` inline | Tailwind class 與 main.css `@utility` | 樣式集中於 token 系統 |
| `bg-white` / `bg-gray-800` 實心面板 | `glass` / `glass-lg` | 維持霧面玻璃語言 |
| `text-green-500` / `text-red-500` 表示金額 | `text-amount-success` / `text-amount-negative` | 金額語意獨立於主色，深色模式正確 |
| `text-2xl` 以上普通標題 | `font-bold` / `font-black` 加重 | 精緻小字風格 |
| `drop-shadow` / `box-shadow` 做卡片浮起 | glass inset shadow | 不破壞霧面氛圍 |
| 硬編字串 | `t('key')` 並三 locale 同步 | i18n 完整性 |
| 自製 `UModal` 包裝 | `TemplateModal` | 統一 modal 框架 |
| `px` 單位 | Tailwind spacing 或 `rem` | 縮放友善 |
| em-dash（—） | `-` 或 `|` | 風格一致 |
| 第三主色 | `{colors.primary}` + `{colors.highlight}` + `amount-*` | 視覺收斂 |
| 引入第二款主字型 | SweiGothicCJKtc | 統一字體 |
| `leading-none` | 預設 `leading-normal` | 避免切到 CJK 字框 |
| 任意挑 `z-index` 數字 | 最低能蓋過目標的值 | 層級可控 |
| 低於 32×32px 觸控目標 | ≥ 36px | 觸控友善 |
