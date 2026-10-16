# 註解規範

供 `rule-coding` 主檔 `CODE-CMT-*`、`CODE-SFC-*`、`CODE-DOC-*` 消費。適用於 `app/**/*.ts`、`app/**/*.vue` 與 `app/**/*.css`，收錄區塊分隔註解的格式、Vue SFC 結構註解與 JSDoc 的合格範例。

## 區塊分隔註解

區塊分隔註解前空 1 行，後不空行，依區塊大小選用下列三種格式。

大型區塊：

```ts
/* ==================================================
 * 區塊標題
 * ================================================== */
```

中型區塊：

```ts
/* ================================================== 區塊標題 ================================================== */
```

小型區塊：

```ts
/* ------------------------------ 區塊標題 ------------------------------ */
```

## Vue SFC 結構註解

`<template>` 每個主要語義區塊前加 html 分隔註解，第二行可補一句區塊說明：

```html
<!-- ========================= 頂部 Header ========================= -->
<!-- 左 actions | 標題 | 右 actions，固定定位 -->
<div class="...">
```

**`<script setup>` 分隔**：各段落（Props / Composable / ref / computed / methods）前加小型區塊分隔，格式與 ts 一致。

## Interface 與 Type 的欄位 JSDoc

所有 exported interface 或 type 的每個欄位都有行內 JSDoc，看起來顯而易見的欄位也寫：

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

## JSDoc 寫出原因與邊界

JSDoc 說明「為什麼」與「邊界條件」。只重複函式名稱或型別資訊的 JSDoc 沒有提供資訊：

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
