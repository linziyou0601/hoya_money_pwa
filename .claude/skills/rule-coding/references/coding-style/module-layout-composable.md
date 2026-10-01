# 模組成員順序：Composable

供 `rule-coding` 主檔 `CODE-ORDER-03` 消費。適用於 `app/composables/**/*.ts`。

## 適用範圍

- `useXxx.ts` 之檔內結構、響應式狀態註冊位置、生命週期處理
- 不適用於純函式 helper（屬於 `app/utils/*.ts`）

## 預設骨架

`useXxx.ts` 內依下列順序建立穩定前段。沒有的區塊直接跳過。

| 順序 | 區塊 | 內容 |
|------|------|------|
| 1 | type imports | `import type { ... }` 與一般 `import` 分開 |
| 2 | 外部相依 | `useDatabase()` / `useAuth()` / `useStates()` / `useDialog()` 等其他 composable |
| 3 | 全域狀態 | 由 `useStates()` 提供的共享 reactive map / state |
| 4 | 模組層常數 | 預設值、enum、固定 URL、時間參數 |
| 5 | 模組層 helper（私有） | 純函式 helper，僅服務本檔；放在使用前 |
| 6 | 響應式衍生（computed） | 依賴全域狀態的 computed |
| 7 | 業務操作（CRUD / 流程入口） | 對外公開的 async / 同步函式 |
| 8 | 事件訂閱 / 排程 | `eventBus.on(...)` 註冊、定時器啟動 |
| 9 | return 物件 | 將公開 API 集中匯出（`return { ... }`） |

## 全域狀態必走 useStates

共享 reactive 一律經 [useStates.ts](../../../../../app/composables/useStates.ts) 註冊；禁在 composable 檔內定義 module-level `ref` / `reactive` 作為共享狀態。

```ts
// 不接受（module-level reactive 作為共享狀態）：
const _accountMap = ref<{ [key: string]: Account }>({})
export function useAccounts() {
  return { accountMap: _accountMap, ... }
}

// 要求（走 useStates）：
export function useAccounts() {
  const { useAccountMapState } = useStates()
  const allAccountMap = useAccountMapState()
  return { allAccountMap, ... }
}
```

**Map 型別**：`useAccountMapState()` 等回傳的型別為 `{ [key: string]: Entity }`（object，非 Map），存取用 `allAccountMap.value[id]` 而非 `.get(id)`。

**例外**：純記憶體快取（如匯率轉換 cache）可在 composable 檔內定義 module-level 變數，但必須明確標註用途。

## 跨 composable 通訊走 eventBus

禁直接 import 其他 composable 的內部狀態；跨層通訊一律走 [eventBus](../../../../../app/utils/events.ts) 與 `APP_EVENTS`。

```ts
// 不接受：
import { _internalState } from './useOtherComposable'

// 要求：
import { eventBus, APP_EVENTS } from '~/utils/events'

eventBus.emit(APP_EVENTS.RELOAD_LEDGER_DATA)
eventBus.on(APP_EVENTS.SWITCH_DATABASE_USER, handleUserSwitch)
```

## 不直接讀寫 DB

走 [useDatabase.ts](../../../../../app/composables/useDatabase.ts) 取得 db 實例；禁在 composable 檔內直接呼叫 `getDatabase()` 或 PGlite API。

```ts
// 要求：
const { db, drizzleSchema } = useDatabase()
const accounts = await db.value!.select().from(drizzleSchema.accounts).where(...)
```

**匯出內容**：`useDatabase()` 匯出 `db`（computed ref）與 `drizzleSchema`，schema 一律從 `useDatabase()` 取得。

## 公開 API 集中於 return

整檔結尾以單一 `return { ... }` 集中匯出對外 API，依語意分組：

```ts
return {
  // ---------- 狀態 ----------
  allAccountMap,

  // ---------- 查詢 ----------
  fetchAll,
  getAtMomentBalance,
  getPeriod,
  getGroup,

  // ---------- 變更 ----------
  add,
  update,
  remove,
  updateOrders,
}
```

**跨域狀態**：跨域狀態（如「目前帳本」）只由其擁有者 composable 匯出（如 `useLedgers` 之 `currentLedger`）。

## 反模式

- 在 composable 檔內定義 module-level reactive 作為共享狀態（應走 `useStates`）
- 直接 import 其他 composable 的 module-level state
- 直接呼叫 `getDatabase()` 而非經 `useDatabase()`
- 跨 composable 直接互相 import 並呼叫，造成循環依賴（應走 `eventBus`）
- public / private 散落，未集中 return
- 同語意變數的 state / computed / handler 被功能分區拆散
- 事件訂閱（`eventBus.on(...)`）寫在業務操作之前，破壞「先狀態再操作再訂閱」順序
- 定時器或 watcher 註冊後未提供對應的清理路徑
