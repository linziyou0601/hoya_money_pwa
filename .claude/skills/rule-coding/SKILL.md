---
name: rule-coding
description: 程式碼撰寫規則，涵蓋 TypeScript、Vue、Tailwind、i18n、註解、檔案結構與測試敘事。修改 `.vue`、`.ts`、`.css` 時套用，即使使用者未明確提及。視覺與元件設計準則由 DESIGN.md 承載；本規則只處理可機械驗證的撰寫風格。
---

# 程式碼撰寫規則

## 用途

約束本專案所有 `ts` / `vue` / `css` 程式碼的風格、結構、可維護性。目標是讓最終交付的程式碼讀起來像同一個人寫的。

視覺準則（色彩、字級、元件樣式、間距、深度）由 [DESIGN.md](../../../DESIGN.md) 承載；資料層、命名規則、鐵律由 [AGENTS.md](../../../AGENTS.md) 承載；開發流程由 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 承載。本規則只規範撰寫面。

| 上下文 | 必要性 | 說明 | 預設值 |
|------|------|------|--------|
| `files` | 自動 | 正在修改的檔案 | 從 git diff 偵測 |

## 參考文件

開始前先確認下表。

| 參考 | 讀取條件 | 說明 |
|------|---------|------|
| [AGENTS.md](../../../AGENTS.md) | 每次必讀 | 文件入口與鐵律摘要 |
| [DESIGN.md](../../../DESIGN.md) | 修改 UI 時必讀 | 視覺設計系統（color / typography / component / layout / depth） |
| [README.md](../../../README.md) | 涉及架構或資料模型時 | 專案介紹、架構分層、資料模型 |
| [CONTRIBUTING.md](../../../CONTRIBUTING.md) | 涉及新增功能流程時 | 新增 page / component / composable / schema 的步驟 |

## 指示

### 縮排與格式

- 一律使用 2 空格縮排，包含 template、script 與 css
- 禁止 tab
- 禁止 em dash `—`、en dash `–` 與雙連字號 `--`，用逗號、分號、括號或 ` - ` 取代
- 禁止 box-drawing 字元用於一般文字（code block 內允許）
- 除 SVG 屬性外，不使用 px 單位

### 樣式系統

色彩、字級、元件樣式、間距、深度的完整規格見 [DESIGN.md](../../../DESIGN.md)。程式碼層面的禁止事項：

- 不寫 `<style>` 區塊
- 不寫 `style=""`
- `:style` 僅用於動態 css 變數或必要的動態值
- 顏色與效果使用 `@theme` token 與 `@utility`（`glass-sm` / `glass` / `glass-lg` / `ring-input` / `text-amount-*` 等），不寫死 hex / rgba
- 字型統一 `font-sans`（SweiGothicCJKtc）；不引入第二款主字型
- 字級依語意層級選用（`text-3xs` ~ `text-xl`），不使用 `text-2xl` 以上
- 圖示統一使用 `<UIcon name="mdi:xxx">` 或 `<ColorableIcon>`；禁止 emoji、禁止自訂 svg icon
- 全域 `@utility` 定義於 [app/assets/css/main.css](../../../app/assets/css/main.css)，不寫在 SFC 內
- 模態一律以 [TemplateModal.vue](../../../app/components/TemplateModal.vue) 為基底，禁自製 `UModal` 包裝

### 註解格式

- 註解使用正體中文，技術術語保留英文
- 使用終態寫法，不寫補丁式語言（禁「原本」「之前」「此次修改」「改為」）
- 不引用文件章節代號、task 編號、milestone 代號等易變性資料

大型區塊，前空 1 行，後不空行：

```ts
/* ==================================================
 * 區塊標題
 * ================================================== */
```

中型區塊，前空 1 行，後不空行：

```ts
/* ================================================== 區塊標題 ================================================== */
```

小型區塊，前空 1 行，後不空行：

```ts
/* ------------------------------ 區塊標題 ------------------------------ */
```

### Vue SFC 結構註解

`<template>` 每個主要語義區塊前加 html 分隔：

```html
<!-- ========================= 頂部 Header ========================= -->
<!-- 左 actions | 標題 | 右 actions，固定定位 -->
<div class="...">
```

`<script setup>` 各段落（Props / Composable / ref / computed / methods）前加小型區塊分隔，格式與 ts 一致。

### 模組成員順序

跨分類核心原則，所有 `.vue` 與 `.ts` 模組共用：

| 原則 | 說明 |
|------|------|
| 穩定骨架優先 | 讀者應先看見常數、依賴、對外 API 與狀態，再進入業務流程 |
| 鄰近性優先於可見順序 | 入口方法與其輔助方法靠近，禁全 public 排完再排全 private |
| 新增成員回到既有分區 | 不可習慣性附加到檔尾，造成依加入時間漂移 |
| 生命週期獨立成區 | 框架生命週期先於業務生命週期，且只做協調呼叫 |
| 同語意家族鄰近 | 同一語意變數的 `ref` / `computed` / `watch` 必須連續，禁分散 |
| 對稱性優先於排序 | `encode` / `decode`、`serialize` / `deserialize` / `reset` 必須相鄰 |

各分類預設骨架詳見：

| 適用範圍 | 參考文件 |
|---------|---------|
| 跨分類原則總覽 | [module-layout-principles.md](references/module-layout-principles.md) |
| `*.vue`（component） | [module-layout-vue.md](references/module-layout-vue.md) |
| `app/composables/*.ts` | [module-layout-composable.md](references/module-layout-composable.md) |

### Interface / Type 欄位 JSDoc

所有 exported interface 或 type 的每個欄位都必須有行內 JSDoc，不論是否「顯而易見」：

```typescript
// 不接受（無欄位說明）：
interface Account {
  id: string
  currency: string
}

// 要求（每個欄位有 JSDoc）：
interface Account {
  /** 帳戶唯一識別碼 (UUID) */
  id: string
  /** 帳戶貨幣代碼 (ISO 4217)，預設 'TWD' */
  currency: string
}
```

### Method Body 行內說明密度

超過 15 行的函式，以下位置必須有行內說明：

| 位置 | 要求 |
|------|------|
| `if` / `else` 分支前 | 說明判斷條件的業務語義，不只重複程式碼 |
| `for` / `while` / `forEach` 前 | 說明迭代目的 |
| 複雜資料處理（聚合、轉換、序列化）前 | 一句話說明這個階段在做什麼 |
| 與外部系統互動（Firebase、PGlite、API）前 | 標出邊界與錯誤情境 |

### 空泛 JSDoc 辨識（禁止）

JSDoc 內容不可只重複函式名稱或型別資訊，必須說明「為什麼」與「邊界條件」：

```typescript
// 不接受（空泛）：
/** 計算餘額 */
const getAtMomentBalance = (account: Account, date: Date = new Date()): ComputedRef<number> => { ... }

// 不接受（只重複型別）：
/**
 * @param account Account
 * @param date Date
 * @returns ComputedRef<number>
 */

// 要求：
/**
 * 計算指定帳戶在指定日期結束時的餘額（reactive）。
 * 從 `account.initialBalance` 出發，掃描 `allTxnDetailMap` 中所有
 * `accountInId === account.id`（轉入加）與 `accountOutId === account.id`（轉出減）的明細，
 * 過濾 `datetime <= endOfDay`，並以 `getRate` 將 detail 幣別轉換成 `account.currency` 後加總。
 * 回傳 ComputedRef，會隨交易資料變動自動重算；用於帳戶卡片、儀表板餘額顯示。
 *
 * @param account 帳戶物件；必須有 id 與 currency
 * @param date 觀察日期；預設今日；以該日結束（隔日 00:00）為界
 * @returns ComputedRef<number>，該時刻餘額；以帳戶幣別計
 */
const getAtMomentBalance = (account: Account, date: Date = new Date()): ComputedRef<number>
```

### 元件結構

- 檔名使用 PascalCase
- 元件按既有目錄分群（命名規則見 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 「新增 Component」表）
- `<script setup>` 內容順序：
  1. type imports
  2. Props + Emits
  3. Composable（含 `useStates`）
  4. 常數
  5. ref / reactive
  6. computed
  7. watch / watchEffect
  8. methods
  9. lifecycle

### TypeScript 與 JSDoc

- 禁止 `any`
- 資料形狀優先使用 `interface`
- `type` 用於 union 或工具型別
- Props 使用 `interface Props` + `withDefaults`
- Emits 使用泛型語法
- 函式 / 方法 JSDoc 必須為多行，內容不可空泛
- 有參數時 `@param` 必須逐項描述語意
- 非 `void` 回傳時 `@returns` 必須描述回傳內容與判斷意義

### 相容性與遷移

修改既有 type / interface / 模組 API 時，禁止透過下列方式留向後相容殼，必須直接遷移所有 callsite：

| 鐵律 | 說明 |
|------|------|
| 禁 type alias 純為改名 | `type OldName = NewName` 僅為相容舊名是反模式；要直接遷 callsite 後刪除舊名 |
| 禁 re-export 改名 | `export { Foo as OldFoo }` 同樣禁止 |
| Deprecated 欄位直接刪 | 不留 `/** @deprecated */` 欄位等遷移期 |

例外：修改 `app/database/schemas/` 或 `useBackup` 之 `BackupSnapshot` 型別時，必須保留向後相容反序列化邏輯（見 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 「新增 / 修改 Schema」）。

### Composable 設計

- 命名 `useXxx.ts`，放 [app/composables/](../../../app/composables/)
- 共享狀態走 [useStates.ts](../../../app/composables/useStates.ts) 註冊；禁在元件內定義 module-level reactive
- 跨 composable 通訊走 `eventBus`（[app/utils/events.ts](../../../app/utils/events.ts) 的 `APP_EVENTS`），禁直接 import 其他 composable 的 module-level state
- 不直接讀寫 DB；走 [useDatabase.ts](../../../app/composables/useDatabase.ts) 取得 db 實例
- 公開 API（return 物件）放檔尾，內部 helper 放前段

### Composable 與元件呼叫驗證

在 Vue 元件或 composable 內呼叫其他 composable 的方法前，先確認目標模組實際有匯出。

### i18n

- 所有使用者可見文字必須使用 `t(...)`
- locale 位於 [i18n/locales/](../../../i18n/locales/)
- 新增 key 時必須同步更新 `en.json`、`zh-TW.json`、`zh-CN.json` 三個檔
- 用語以正體中文為主，使用台灣用語
- key 用 dot path，namespace 對應頁面或功能（如 `transaction.amount`、`select.account`）
- 業務常數（貨幣名、分類名、選項標籤）放 [app/assets/*.json](../../../app/assets/) 的多語系欄位

### Tooltip 與互動

- 所有 icon-only 按鈕都要有 tooltip
- tooltip 內容也必須走 i18n
- 手機與桌面斷點都要可操作（`lg:` 為主切換點）

### 環境變數

- 走 `runtimeConfig.public.*`，禁直接讀 `process.env`
- 新增環境變數時同步更新 [nuxt.config.ts](../../../nuxt.config.ts) 的 `runtimeConfig.public` 與 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 的 `.env` 變數表

### 基準值

- 根字體 16px
- 響應式主要斷點 `lg:1024px`
- 全螢幕容器用 `dvh` / `dvw`，禁 `vh` / `vw`
- 觸控目標 ≥ 36px 高

### 測試命名與敘事

| 類型 | 檔名格式 | 說明 |
|------|---------|------|
| 單元測試 | `{module-name}-{behavior}.spec.ts` | 對齊功能語意 |
| 整合測試 | `{module-name}-{behavior}-integration.spec.ts` | 對齊跨模組能力 |
| 回歸測試 | 併入對應整合測試檔，用 `describe("regression")` 區塊 | 避免平行重複檔案 |

BDD 寫法：

- `describe` 使用能力語意
- `it` 用第三人稱現在式描述具體可觀察行為，禁止「成功 / 失敗 / 邊界」抽象標籤
- 測試體內使用 `// Given / // When / // Then` 三段式結構
- 三類覆蓋：正向、反向、邊界
- 複雜行為每個主要分支至少一個 `it`

### 最終程式碼文字規範

- 最終程式碼（含註解、測試敘事）不得包含文件章節代號、task 編號、milestone 代號等易變性資料
- 規格對照可出現在報告或文件，不進入最終程式碼

## 防幻覺

- 使用 Tailwind class 前先確認 token 存在於 [main.css](../../../app/assets/css/main.css)
- 使用 composable 方法前先確認真的有匯出
- 使用 i18n key 前先確認三個 locale 檔已有該 key，或同步補上
- 使用 schema 欄位前先確認 [app/database/schemas/](../../../app/database/schemas/) 對應檔有定義

## Reviewability Hooks

### 適用檔案 glob

- `app/**/*.ts`
- `app/**/*.vue`
- `app/**/*.css`
- 排除 `node_modules/**`、`.output/**`、`.nuxt/**`、`public/**`

### 條目編號對照

| 編號 | 段落 | 檢查主題 |
|---|---|---|
| CODE-FMT-01 | 縮排與格式 | 2 空格縮排；禁 tab |
| CODE-FMT-02 | 縮排與格式 | 禁 em dash / en dash / 雙連字號 |
| CODE-FMT-03 | 縮排與格式 | 一般文字禁 box-drawing（code block 內允許） |
| CODE-FMT-04 | 縮排與格式 | 除 SVG 屬性外不使用 px |
| CODE-STYLE-01 | 樣式系統 | 禁 `<style>` 區塊與 `style=""` |
| CODE-STYLE-02 | 樣式系統 | `:style` 僅用於動態 css 變數或必要動態值 |
| CODE-STYLE-03 | 樣式系統 | 顏色 / 效果使用 `@theme` token 與 `@utility`；禁寫死 hex / rgba |
| CODE-STYLE-04 | 樣式系統 | 字型統一 SweiGothicCJKtc；禁引入第二款主字型 |
| CODE-STYLE-05 | 樣式系統 | 字級 `text-3xs` ~ `text-xl`；禁 `text-2xl` 以上 |
| CODE-STYLE-06 | 樣式系統 | 圖示用 `<UIcon name="mdi:xxx">` 或 `<ColorableIcon>`；禁 emoji、禁自訂 svg |
| CODE-STYLE-07 | 樣式系統 | `@utility` 定義於 main.css；禁寫在 SFC |
| CODE-STYLE-08 | 樣式系統 | 模態以 `<TemplateModal>` 為基底；禁自製 UModal 包裝 |
| CODE-CMT-01 | 註解格式 | 正體中文；技術術語保留英文 |
| CODE-CMT-02 | 註解格式 | 終態寫法；禁補丁式語言 |
| CODE-CMT-03 | 註解格式 | 禁引用文件章節代號、task / milestone 編號等易變性資料 |
| CODE-SFC-01 | Vue SFC 結構註解 | template 主要語義區塊前加 html 分隔註解 |
| CODE-SFC-02 | Vue SFC 結構註解 | script setup 各段落前加小型區塊分隔 |
| CODE-ORDER-01 | 模組成員順序 | 跨分類核心原則；詳見 [module-layout-principles.md](references/module-layout-principles.md) |
| CODE-ORDER-02 | 模組成員順序 | `*.vue` script setup 段落順序、同語意家族鄰近、方法分組；詳見 [module-layout-vue.md](references/module-layout-vue.md) |
| CODE-ORDER-03 | 模組成員順序 | `app/composables/*.ts` 骨架、生命週期分區；詳見 [module-layout-composable.md](references/module-layout-composable.md) |
| CODE-COMPAT-01 | 相容性與遷移 | 禁 `type OldName = NewName` 純為改名 |
| CODE-COMPAT-02 | 相容性與遷移 | 禁 barrel `export { Foo as OldFoo }` 改名做相容 |
| CODE-COMPAT-03 | 相容性與遷移 | Deprecated 欄位直接刪；schema / 備份例外（保留向後相容反序列化） |
| CODE-DOC-01 | Interface / Type 欄位 JSDoc | exported interface / type 每欄位皆須 inline JSDoc |
| CODE-DOC-02 | Method Body 行內說明密度 | > 15 行函式之 if / for / 複雜處理 / 外部互動須附說明 |
| CODE-DOC-03 | 空泛 JSDoc 辨識 | JSDoc 須含 why 與邊界條件；禁只重複名稱 / 型別 |
| CODE-VUE-01 | 元件結構 | 檔名 PascalCase；按既有目錄分群 |
| CODE-VUE-02 | 元件結構 | script setup 段落順序：type imports → Props/Emits → Composable → 常數 → ref/reactive → computed → watch → methods → lifecycle |
| CODE-TS-01 | TypeScript 與 JSDoc | 禁 `any` |
| CODE-TS-02 | TypeScript 與 JSDoc | 資料形狀優先 `interface`；`type` 用於 union 或工具型別 |
| CODE-TS-03 | TypeScript 與 JSDoc | Props 用 `interface Props` + `withDefaults`；Emits 泛型語法 |
| CODE-TS-04 | TypeScript 與 JSDoc | 函式 / 方法 JSDoc 多行；`@param` / `@returns` 描述語意 |
| CODE-COMP-01 | Composable 設計 | 共享狀態走 `useStates`；禁元件內 module-level reactive |
| CODE-COMP-02 | Composable 設計 | 跨 composable 通訊走 `eventBus`；禁直接 import 其他 composable 的 module-level state |
| CODE-COMP-03 | Composable 設計 | 不直接讀寫 DB；走 `useDatabase` 取得 db 實例 |
| CODE-CALL-01 | Composable 呼叫驗證 | 呼叫 composable 方法前先確認匯出 |
| CODE-I18N-01 | i18n | 所有使用者可見文字用 `t(...)` |
| CODE-I18N-02 | i18n | 新增 key 同步更新 `en.json` / `zh-TW.json` / `zh-CN.json` |
| CODE-I18N-03 | i18n | 用語以正體中文為主，台灣用語 |
| CODE-UI-01 | Tooltip 與互動 | icon-only 按鈕皆須 tooltip；tooltip 內容走 i18n |
| CODE-UI-02 | Tooltip 與互動 | 手機與桌面斷點皆須可操作 |
| CODE-ENV-01 | 環境變數 | 走 `runtimeConfig.public.*`；禁直接讀 `process.env` |
| CODE-BASE-01 | 基準值 | 根字體 16px；響應式斷點 `lg:1024px`；全螢幕用 dvh / dvw；觸控 ≥ 36px |
| CODE-TEST-01 | 測試命名與敘事 | 單元測試檔名 `{module}-{behavior}.spec.ts`；整合測試加 `-integration` |
| CODE-TEST-02 | 測試命名與敘事 | 回歸測試併入整合測試檔，用 `describe("regression")` |
| CODE-TEST-03 | 測試命名與敘事 | `describe` 使用能力語意；`it` 第三人稱現在式 |
| CODE-TEST-04 | 測試命名與敘事 | 禁「成功 / 失敗 / 邊界」抽象標籤 |
| CODE-TEST-05 | 測試命名與敘事 | 測試體內使用 `// Given / // When / // Then` 三段式 |
| CODE-TEST-06 | 測試命名與敘事 | 三類覆蓋（正向 / 反向 / 邊界） |
| CODE-FINAL-01 | 最終程式碼文字規範 | 程式碼（含註解、測試敘事）不得含文件章節代號、task / milestone 編號 |

### Anti-pattern 列舉

- 使用 tab 縮排，或 4 空格縮排
- 程式碼或註解含 em dash (`—`)、en dash (`–`)、雙連字號 (`--`)
- 一般文字含 box-drawing 字元（`─`、`│` 等）
- SFC 含 `<style>` 區塊或 `style=""` 屬性
- 寫死 hex / rgba 顏色（應用 `@theme` token）
- 使用 `text-2xl` 以上字級
- emoji 當 icon 或自訂 svg icon
- 模態繞過 `<TemplateModal>` 直接用 `<UModal>`
- SFC 內直接寫 `@utility` 或全域 CSS
- exported interface / type 欄位無 inline JSDoc
- JSDoc 只寫 `/** 計算 X */` 同名重述
- `@param x 字串` / `@returns 數字` 空泛描述
- 註解含「task-001」、「Phase A」、「見 runbook §3」等易變性資料
- 函式參數或回傳型別為 `any`
- Props / Emits 未用 `interface Props` + `withDefaults` / 泛型 emits
- 元件內定義 module-level reactive 狀態（應走 `useStates`）
- 直接 import 其他 composable 的 module-level state
- 元件直接讀寫 PGlite 或 Firebase（應經 composable）
- 呼叫未實際匯出的 composable method
- 使用者可見字串寫死（未走 `t(...)`）
- 新增 i18n key 未同步三個 locale
- icon-only 按鈕缺 tooltip
- 直接讀 `process.env` 而非 `runtimeConfig.public`
- 測試 `describe` / `it` 使用「成功 / 失敗 / 邊界」抽象標籤
- 測試體內無 `// Given / // When / // Then` 三段式結構
- 新增方法直接附加到檔尾，不回到既有關注點區段
- 同語意變數的 `ref` / `computed` / `watch` 被拆散
- 整個類別先排完所有 public 方法，再把 private 輔助方法丟到最下方
- `encode` / `decode`、`serialize` / `deserialize` / `reset` 被拆開或不相鄰
- 為相容舊命名留 `type OldName = NewName` 或 `export { Foo as OldFoo }`

## 完成契約

- [ ] 2 空格縮排，無 tab、em dash、box-drawing
- [ ] 無 `<style>` 區塊與 `style=""`
- [ ] 字級 `text-3xs` ~ `text-xl`，不使用 `text-2xl` 以上
- [ ] 模態走 `<TemplateModal>`，無自製 UModal 包裝
- [ ] 所有使用者可見文字走 `t(...)`
- [ ] 新增 locale key 已同步 `en` / `zh-TW` / `zh-CN`
- [ ] 無 `any`
- [ ] 新增或修改的函式已補齊有意義 JSDoc（含 `@param` 與必要 `@returns`）
- [ ] 共享狀態走 `useStates`；跨 composable 走 `eventBus`
- [ ] 元件無直接讀寫 DB / Firebase
- [ ] 環境變數走 `runtimeConfig.public.*`
- [ ] 最終程式碼不含文件章節代號或 task / milestone 編號
- [ ] 模組成員順序符合對應 reference；新增成員回到既有分區
- [ ] 同語意變數家族連續擺放
- [ ] 對稱成員（`encode` / `decode`、`serialize` / `deserialize` / `reset`）相鄰
- [ ] 無為相容而留的 `type OldName = NewName` 或 `export { Foo as OldFoo }`
- [ ] icon-only 按鈕皆有 tooltip
- [ ] BDD 三類覆蓋完整，命名與敘事符合規範
- [ ] `npm run build` 可通過
