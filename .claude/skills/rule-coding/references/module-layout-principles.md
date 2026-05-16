# 模組成員順序：跨分類核心原則

供 `rule-coding` 主檔 `CODE-ORDER-01` 消費。所有 `.vue` 與 `.ts` 模組共用此處原則；分類細節見對應 `module-layout-{category}.md`。

## 核心原則

| 原則 | 說明 |
|------|------|
| 穩定骨架優先 | 讀者應先看見常數、依賴、對外 API、狀態與響應式連動，再進入業務流程；前段是「看懂這個檔案在做什麼」的骨架 |
| 鄰近性優先於可見順序 | 入口方法與其輔助方法靠近，禁全 public 排完再排全 private；輔助方法只服務一組流程時，留在該流程附近 |
| 新增成員回到既有分區 | 不可習慣性附加到檔尾，造成依加入時間漂移；新欄位、新方法、新型別都要回到對應骨架區塊 |
| 生命週期獨立成區 | 框架生命週期（`onMounted`、`onScopeDispose` 等）先於業務生命週期（`initialize`、`dispose`）；生命週期方法只做協調呼叫，實作細節留給具名方法 |
| 同語意家族鄰近 | 同一語意變數的 `ref` / `computed` / `watch` 必須連續擺放，不為了「state 區排完再到 computed 區」拆散 |
| 對稱性優先於排序 | `encode` / `decode`、`serialize` / `deserialize` / `reset`、版本遷移函式必須相鄰，不為了字母序或可見順序拆開 |

## 分類對照

| 適用範圍 | 細則 reference |
|---------|---------------|
| `*.vue`（component） | [module-layout-vue.md](module-layout-vue.md) |
| `app/composables/*.ts` | [module-layout-composable.md](module-layout-composable.md) |
| `app/utils/*.ts`、純函式 helper | 沿用本檔原則，未獨立 reference |
| `app/types/*.ts`、barrel | 沿用本檔原則，未獨立 reference |
| 測試檔（`*.spec.ts` / `*.test.ts`） | 沿用主檔「測試命名與敘事」一節（`CODE-TEST-*`），不另開 layout |

## 與其他規則的關係

| 規則 | 關係 |
|------|------|
| `CODE-VUE-02`（script setup 段落順序） | 模組成員順序為其上位原則；[module-layout-vue.md](module-layout-vue.md) 將其展開為含「同語意家族」與「方法分組」的完整規則 |
| `CODE-COMP-*`（Composable 設計） | 平行規則；本 reference 不重複，只指向 [module-layout-composable.md](module-layout-composable.md) |
| `CODE-CMT-03`（禁文件章節代號） | 平行規則；本 reference 不引用 typed ID 或章節代號，只以結構原則描述 |
| `CODE-COMPAT-*`（相容性與遷移） | 平行鐵律，避免「為了不動既有順序而留 alias 殼」與本 reference 衝突 |

## 反模式

- 新方法直接附加到檔尾，不回到既有關注點區段
- 整個類別先排完所有 public 方法，再把 private 輔助方法丟到最下方
- `initialize` / `dispose` 類生命週期方法散落在功能區之間
- 同一語意變數的 `ref` / `computed` / `watch` 被拆散到不同遠距區塊
- `encode` / `decode`、`serialize` / `deserialize` / `reset` 被拆開或不相鄰
- 為了字母序、可見順序而打斷對稱成員或同語意家族
- 為了排序保留空段（沒有的區塊應跳過，不留空殼）
