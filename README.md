# Hoya Money

本地優先（local-first）的個人記帳 PWA。所有資料先寫入瀏覽器內 PostgreSQL（PGlite），登入後雙向同步到 Firebase Storage。支援多帳本、多貨幣匯率、週期性交易、預算專案、分層報表與統計，含 PWA 安裝、深淺色模式與多語系。

<br>

## 目錄

- [Hoya Money](#hoya-money)
  - [目錄](#目錄)
  - [技術堆疊](#技術堆疊)
  - [快速開始](#快速開始)
  - [架構分層](#架構分層)
  - [Component 命名規則](#component-命名規則)
  - [Composable 功能分群](#composable-功能分群)
  - [資料模型](#資料模型)
  - [啟動流程](#啟動流程)
  - [雲端備份模型](#雲端備份模型)
  - [i18n](#i18n)
  - [CI / CD](#ci--cd)
  - [版本號](#版本號)
  - [文件入口](#文件入口)

<br>

## 技術堆疊

| 類別 | 選用 |
|------|------|
| Framework | Nuxt 4（`ssr: false` SPA 模式） |
| UI | @nuxt/ui 4 + Tailwind CSS 4 |
| State | Nuxt `useState`，集中宣告於 [app/composables/useStates.ts](app/composables/useStates.ts) |
| Database | PGlite（瀏覽器內 PostgreSQL） + Drizzle ORM，IndexedDB 持久化 |
| Auth | Firebase Auth（Google 登入） |
| Cloud Storage | Firebase Storage（gzip + SHA-256 contentHash + 樂觀鎖） |
| i18n | @nuxtjs/i18n，預設 `zh-TW`、策略 `no_prefix` |
| Color Mode | @nuxtjs/color-mode（light / dark / system） |
| PWA | @vite-pwa/nuxt（autoUpdate + Workbox） |
| Charts | chart.js + vue-chartjs + chartjs-plugin-datalabels |
| Recurrence | rrule（RFC 5545） |
| Compression | pako（gzip / gunzip） |
| Drag & Drop | vuedraggable |
| Analytics | nuxt-gtag |

<br>

## 快速開始

```bash
npm install           # 安裝依賴
npm run dev           # 開發伺服器 (http://localhost:3000，含 /rate proxy)
npm run build         # production build（輸出到 .output/）
npm run generate      # 完整靜態生成（CI 部署用）
npm run preview       # 預覽 build
```

開發前在 `.env` 填入 Firebase 設定，變數見 [CONTRIBUTING 的開發環境](CONTRIBUTING.md#開發環境)。本地未設 `CLOUD_ENV` 時，版本號顯示為 `vX.Y.Z-next.local`。

<br>

## 架構分層

UI → 業務邏輯 → 資料模型 → 儲存。新增功能時遵守此方向，禁讓 component 直接讀寫 PGlite 或 Firebase。

| Layer | 位置 | 角色 |
|-------|------|------|
| Pages | [app/pages/](app/pages/) | Nuxt 檔案路由；功能頁掛 `MainContentLayout`，靜態頁掛 `IntroLayout` |
| Components | [app/components/](app/components/) | UI 元件，按角色分子目錄 |
| Composables | [app/composables/](app/composables/) | 業務邏輯，命名 `useXxx.ts`；CRUD、初始化、雲端同步 |
| Plugins | [app/plugins/](app/plugins/) | client 端 `app:mounted` hook（備份排程、返回鍵攔截） |
| Database | [app/database/](app/database/) | PGlite + Drizzle schemas / migrations |
| Types | [app/types/](app/types/) | 共享介面定義 |
| Utils | [app/utils/](app/utils/) | 純函式：格式化、日期、事件匯流排、選項映射 |
| Assets | [app/assets/](app/assets/) | JSON 業務常數、CSS、品牌圖示 |
| i18n | [i18n/locales/](i18n/locales/) | en / zh-TW / zh-CN |
| Server | [server/routes/](server/routes/) | Nitro 路由（目前無，純前端 SPA） |
| Public | [public/](public/) | PWA 圖示、使用者指南截圖、`robots.txt` |

<br>

## Component 命名規則

| 子目錄 | 後綴 | 角色 |
|-------|------|------|
| `card/` | 單數實體名（`Account.vue`） | 列表中的資料卡 |
| `panel/` | `XxxInfo.vue` / `XxxEdit.vue` | 右側詳情面板與編輯表單（成對） |
| `choice/` | `XxxModal.vue` | 選擇器模態 |
| `dialog/` | `XxxModal.vue` | 確認 / 通知 / 載入 / 鎖屏 |
| `transaction/` | `EditXxxArea.vue` / `EditModal.vue` / `InfoModal.vue` | 交易編輯主流程與子區塊 |
| `report/` | 直接命名 | 報表 Table / HierarchyEditor / TableTitleTree |
| `text-tree/` | `TextBlock.vue` / `TextList.vue` | 遞迴文本內容渲染 |
| 直屬 `components/` | 描述性命名 | 通用工具（TemplateModal、KeyboardModal、ChartComponent、ColorableIcon、SwipeCarousel、AppLayout、MainContentLayout） |

`AppLayout` 是全應用根容器，管理底部導航、邊欄、全域交易編輯狀態、鎖屏。
`MainContentLayout` 是 Master-Detail 二級容器，左 master 列表、右 detail Info / Edit 面板，斷點以 `lg` 為主。

詳細視覺規範見 [DESIGN.md](DESIGN.md)。

<br>

## Composable 功能分群

| 群組 | Composable | 核心職責 |
|------|-----------|---------|
| 認證 | `useAuth`, `useAppLock`, `useFirebase` | Firebase Google 登入、本地 PIN + 生物辨識軟鎖 |
| 初始化 / 同步 | `useAppInitializer`, `useBrowserSync`, `useDatabase` | 啟動流程編排、跨分頁 BroadcastChannel、PGlite 生命週期與使用者切換 |
| 帳本資料 | `useLedgers`, `useAccounts`, `useCategories`, `useProjects`, `usePeriodics` | CRUD、排序、刪除前引用檢查、結帳日期、現金流 |
| 交易 | `useTransactions`, `useTransactionStatistics` | 標頭 + 明細事務性保存、批次匯入、標籤搜尋、多條件篩選 |
| 報表 / 統計 | `useReports`, `useReportData`, `useRateUtils` | 兩層設定分離、遞迴層級聚合、匯率轉換 |
| 備份 / 雲端 | `useBackup`, `useFirebaseStorageApi` | gzip + SHA-256 contentHash、樂觀鎖、匿名遷移、衝突偵測 |
| UI 狀態 | `useDialog`, `useStates`, `useProfile` | 全域 Loading / Notify / YesNo / Syncing 對話方塊、共享狀態、使用者偏好 |
| 雜項 | `useBackHandler`, `useAnnouncements` | 返回鍵 LIFO 堆疊攔截、公告 |

依賴主軸：`useAppInitializer` 編排所有資料層，跨層通訊透過 [app/utils/events.ts](app/utils/events.ts) 的 `eventBus` 與 `APP_EVENTS`：

| Event | 用途 |
|-------|------|
| `APP_EVENTS.SWITCH_DATABASE_USER` | 使用者登入 / 登出切 DB |
| `APP_EVENTS.RELOAD_LEDGER_DATA` | 切換帳本後重載所有資料 |
| `APP_EVENTS.RELOAD_TRANSACTION_DATA` | 還原備份後重載交易 |

<br>

## 資料模型

定義於 [app/database/schemas/](app/database/schemas/)，由 [schemas/index.ts](app/database/schemas/index.ts) 集中匯出並宣告 `relations`：

| 表 | 說明 | 主要外鍵 |
|----|------|---------|
| `ledgers` | 帳本（一個資料庫即一個使用者，可多帳本） | - |
| `profile` | 個人設定（單列），含 `UserPreferences` JSON | `id` = uid |
| `accounts` | 帳戶（現金 / 銀行 / 信用卡 …） | `ledgerId` |
| `categories` / `subcategories` | 兩層分類（支出 / 收入 / 轉移） | `ledgerId` / `categoryId` |
| `projects` | 專案（預算、週期、現金流） | `ledgerId` |
| `periodics` | 週期性交易樣板（RRULE + savedTxnHeader JSON） | `ledgerId` |
| `txn_headers` | 交易標頭（多類別結算貨幣與匯率表） | `ledgerId`, `periodicId` |
| `txn_details` | 交易明細（金額 / 分類 / 帳戶進出） | `txnHeaderId`, `categoryId`, `subcategoryId`, `projectId`, `accountInId`, `accountOutId` |
| `report_criteria` | 報表配置（層級 hierarchy、週期、分組） | `ledgerId` |
| `statistic_settings` | 統計設定（篩選條件、搜尋字串） | `ledgerId` |
| `announcements` | 全域公告（多語系 JSON） | - |

刪除策略：

| 關聯 | 策略 |
|------|------|
| `accounts / categories / projects` 對 `ledgerId` | `cascade` |
| `txn_details.categoryId / accountInId / accountOutId` | `restrict`（避免遺孤） |
| `txn_details.subcategoryId / projectId`、`txn_headers.periodicId` | `set null` |

資料庫實例隔離：`getDatabase()` 依 `currentUserKey` 計算 `idb://hoya-money-db:${userKey}`，匿名為 `:anon`。登入後執行 `migrateAnonToCurrentUser()` 將匿名資料複製到目前的 uid。

<br>

## 啟動流程

[useAppInitializer.ts](app/composables/useAppInitializer.ts) 的 `initializeApp()` 依下列順序執行，由 `initAppPromise` 排隊確保重入安全：

1. **認證** - `useAuth().initAuth()`，掛 `onAuthStateChanged`
2. **資料庫** - `useDatabase().initDatabasePromise`，含 migration；含指數退避重試
3. **匯率（非阻塞）** - 背景呼叫 `open.er-api.com`，localStorage 快取
4. **帳本資料（阻塞）** - 確保 profile + 預設 ledger，並行載入 accounts / categories / projects / transactions / periodics / reports / announcements
5. **匿名遷移與雲端檢查（背景）** - `migrateAnonToCurrentUser()` → `syncToLocalNow()` → 未備份 snooze 提示
6. **同步服務** - 啟動 BroadcastChannel + 雲端定時輪詢（僅登入的使用者）

`reinitializeApp()` 用於切換帳本，跳過認證 / DB / 匯率階段，只重做帳本資料載入。

<br>

## 雲端備份模型

備份快照格式（[useBackup.ts](app/composables/useBackup.ts)）：

```ts
BackupSnapshot {
  meta: {
    version, schemaVersion, exportedAt, userId, email,
    kind: 'sync' | 'snapshot',
    reason: 'manual' | 'auto'
  },
  tables: { profile, ledgers, accounts, categories, subcategories,
            projects, reportCriteria, statisticSettings,
            periodics, txnHeaders, txnDetails }
}
```

流程：序列化 → gzip → SHA-256 contentHash → 上傳到 `env/{CLOUD_ENV}/users/{uid}/appDataFiles/{timestamp}.json`，採 `ifGenerationMatch` 樂觀鎖。

遠端狀態三態：

| 狀態 | 含義 | 處理 |
|------|------|------|
| `local` | 本地領先或無遠端 | 無動作 |
| `identical` | 遠端較新但 contentHash 相同 | 直接認領，免重載 |
| `remote` | 遠端較新且不同 | 提示使用者或自動下載 |

[backup-manager.client.ts](app/plugins/backup-manager.client.ts) 監聽所有 reactive map 的 `watch(..., { deep: true })`，去抖動排程備份；含定時雲端輪詢；`beforeunload` 前檢查未完成同步。

<br>

## i18n

| 設定 | 值 |
|------|-----|
| 語系 | `en` / `zh-TW` / `zh-CN` |
| 預設 | `zh-TW` |
| URL 策略 | `no_prefix`（不在 URL 加語言前綴） |
| 字串檔 | [i18n/locales/](i18n/locales/) |
| 業務常數多語系 | [app/assets/*.json](app/assets/) 內含 `en` / `zh_TW` / `zh_CN` 欄位，由 [app/utils/options.ts](app/utils/options.ts) 載入 |

新增字串時三個 locale 同步維護。詳細流程見 [CONTRIBUTING.md](CONTRIBUTING.md)。

<br>

## CI / CD

| Workflow | 觸發 | 環境 | 部署目標 |
|----------|------|------|---------|
| [firebase-hosting-merge.yml](.github/workflows/firebase-hosting-merge.yml) | `workflow_dispatch`（限 `uat` 分支） | `CLOUD_ENV=uat` | site `uat-hoyamoney` |
| [firebase-hosting-pull-request.yml](.github/workflows/firebase-hosting-pull-request.yml) | `push` 帶 tag `v*` | `CLOUD_ENV=prod` | site `hoyamoney` |

兩者皆 Node 24、`fetch-depth: 0` + `fetch-tags: true`（讓 `git describe` 拿得到 tag）、動態 patch `firebase.json` 的 `hosting.site` 後執行 `npm ci && npm run generate`，再透過 `FirebaseExtended/action-hosting-deploy@v0` 部署。

完整發版流程見 [CONTRIBUTING.md](CONTRIBUTING.md)。

<br>

## 版本號

[nuxt.config.ts](nuxt.config.ts) 從 git tag 推導：

| `CLOUD_ENV` | 版本號形式 | 範例 |
|------------|----------|------|
| `prod` | 純 tag | `v2.0.6` |
| `uat` | tag + `-next.rc` | `v2.0.6-next.rc` |
| 本地 / 其他 | tag + `-next.local` | `v2.0.6-next.local` |

CI 需 `fetch-depth: 0` + `fetch-tags: true` 才能讀到 tag。

<br>

## 文件入口

| 文件 | 用途 |
|------|------|
| [README.md](README.md) | 產品、技術堆疊、架構分層、資料模型、啟動流程與部署 |
| [DESIGN.md](DESIGN.md) | 視覺設計系統 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 每種工作的步驟、程式寫法、驗證、分支、commit 與發版 |
| [AGENTS.md](AGENTS.md) | 文件權威順序、主題權威來源、鐵律與工作流入口 |
