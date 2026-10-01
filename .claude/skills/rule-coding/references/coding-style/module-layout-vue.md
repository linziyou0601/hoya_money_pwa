# 模組成員順序：Vue SFC

供 `rule-coding` 主檔 `CODE-ORDER-02` 消費。適用於 `app/components/**/*.vue` 與 `app/pages/**/*.vue`。

## 適用範圍

- `*.vue` 檔之 `<script setup>` 段落順序、ref 與 computed 配置、方法分組
- `<template>` 之語義區塊註解沿用 `CODE-SFC-01`，不在本 reference 重複
- `<style>` 區塊本身禁止（`CODE-STYLE-01`），不適用本 reference

## 預設骨架

`<script setup>` 內依下列順序建立穩定前段，再進入方法區。沒有的區塊直接跳過。

| 順序 | 區塊 | 內容 |
|------|------|------|
| 1 | type imports | `import type { ... }` 與一般 `import` 分開 |
| 2 | Props / Emits | `interface Props` + `withDefaults`、泛型 emits |
| 3 | Composable | `useStates()` / `useAuth()` / `useDialog()` 等注入 |
| 4 | 常數 | 模板共用列舉、固定選項、icon name 引用 |
| 5 | ref / reactive | 一般狀態欄位、表單模型、暫時 UI 狀態 |
| 6 | computed | 衍生狀態、模板 getter |
| 7 | watch / watchEffect | 響應式同步連動 |
| 8 | methods | 事件處理、業務操作 |
| 9 | lifecycle | `onMounted` / `onScopeDispose` 等框架生命週期 |

## 同語意家族鄰近

當一個語意變數同時有 ref、computed、watch 時，必須圍著該變數連續擺放，不為了「ref 區排完再到 computed 區」拆散。

```ts
// 同語意家族鄰近
const selectedAccountId = ref<string | null>(null)
const selectedAccount = computed(() =>
  selectedAccountId.value ? allAccountMap.value[selectedAccountId.value] : null
)
watch(selectedAccountId, id => emit('change', id))

const filterCategoryId = ref<string | null>(null)
const filterCategory = computed(() =>
  filterCategoryId.value ? allCategoryMap.value[filterCategoryId.value] : null
)
```

**與骨架衝突時**：當骨架順序與家族鄰近衝突時，家族鄰近優先，並把整個家族放在最貼近該語意的區段。

**Map 型別**：`allAccountMap` / `allCategoryMap` 由 [useStates.ts](../../../../../app/composables/useStates.ts) 提供；型別為 `{ [id: string]: Entity }`（object，不是 Map），存取用 `[id]` 而非 `.get(id)`。

## 方法分組與區內排序

進入 methods 區後，順序主軸是功能分組，每組內先入口後支援：

| 原則 | 說明 |
|------|------|
| 先按功能 / 工作流分區 | 例如依畫面區塊、使用者流程、modal 流程分主要區段 |
| 區內先入口後支援 | 模板會呼叫的事件處理方法在前，私有輔助方法在後 |
| 輔助方法緊貼使用情境 | 只服務某一組流程的私有方法，留在該流程附近 |
| 模板用到的成員不可標 `private` | 雖然 `<script setup>` 不直接有可見性修飾，但模板會用到的 ref / computed / methods 必須是頂層宣告，禁止以 `function _foo()` 等慣例規避 |
| 生命週期方法只做協調呼叫 | `onMounted` 內呼叫具名 `initialize()`，禁塞大段邏輯 |

## 反模式

- ref / computed / watch 散落在方法之間
- 同一語意變數的 ref 與 computed 被「ref 區」與「computed 區」邊界拆散
- 新增事件處理方法直接附加到檔尾，不回到對應的功能區段
- 將整個 SFC 先排完所有公開方法，再把私有輔助方法丟到最下方
- `onMounted` 內塞入大段業務邏輯，未轉呼叫具名方法
- Props / Emits 宣告在 ref 之後，破壞「對外 API 先於內部狀態」的骨架
- 表格、選項常數宣告在方法區內部，未提到常數區
- 在元件內定義 module-level reactive 狀態（應走 `useStates`）
