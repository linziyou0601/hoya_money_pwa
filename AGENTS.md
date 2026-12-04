# AGENTS.md

本檔是 Hoya Money 給 AI 與維護者的入口頁，定義文件的權威順序、各主題的權威來源、鐵律與每種任務的入口。

<br>

產品、技術堆疊、架構、資料模型與部署見 [README.md](README.md)，開發的步驟、程式寫法、驗證與發版見 [CONTRIBUTING.md](CONTRIBUTING.md)，外觀見 [DESIGN.md](DESIGN.md)。

<br>
<br>
<br>


---
# 文件權威順序

文件互相衝突時，依下表取順序在前者。文件與程式不一致時，外觀以 [DESIGN.md](DESIGN.md) 與 [main.css](app/assets/css/main.css) 為準，其餘行為以設定與程式為準更新文件：

| 優先順序 | 文件 | 職責 |
|---:|---|---|
| 1 | [AGENTS.md](AGENTS.md) | 鐵律、各主題的權威來源、任務的入口 |
| 2 | [DESIGN.md](DESIGN.md) | 前端視覺與設計系統 |
| 3 | [README.md](README.md) | 產品、技術堆疊、架構分層、資料模型、啟動流程與部署 |
| 4 | [CONTRIBUTING.md](CONTRIBUTING.md) | 每種工作的步驟、程式寫法、驗證、分支、commit 與發版 |
| 5 | [nuxt.config.ts](nuxt.config.ts) | runtime 行為、modules、PWA、i18n |
| 6 | [app/database/schemas/](app/database/schemas/) | 資料模型 |
| 7 | [package.json](package.json) | 相依與腳本 |

<br>
<br>
<br>


---
# 主題權威來源

| 主題 | 權威來源 |
|---|---|
| 技術堆疊、架構分層、元件命名、composable 分群 | [README 的技術堆疊](README.md#技術堆疊)、[架構分層](README.md#架構分層)、[Component 命名規則](README.md#component-命名規則)、[Composable 功能分群](README.md#composable-功能分群) |
| 每類檔案的維護方式 | [CONTRIBUTING 的內容分類](CONTRIBUTING.md#內容分類) |
| 程式的骨架、成員順序與註解 | [CONTRIBUTING 的程式寫法](CONTRIBUTING.md#程式寫法) |
| 驗證、分支、commit、發版 | [CONTRIBUTING.md](CONTRIBUTING.md) |
| 視覺元件的規範 | [DESIGN.md](DESIGN.md) |
| 色票與 token | [main.css](app/assets/css/main.css) 的 `@theme static` 與 `@utility` |
| Modal 框架 | [TemplateModal.vue](app/components/TemplateModal.vue) |
| 全域共享狀態 | [useStates.ts](app/composables/useStates.ts) |
| 啟動流程 | [useAppInitializer.ts](app/composables/useAppInitializer.ts) |
| 雲端備份 | [useBackup.ts](app/composables/useBackup.ts) |
| 跨 composable 事件 | [events.ts](app/utils/events.ts) 的 `eventBus` 與 `APP_EVENTS` |
| 資料模型 | [app/database/schemas/](app/database/schemas/) 與 [schemas/index.ts](app/database/schemas/index.ts) 的 `relations` |
| Migration runner | [migrate.ts](app/database/migrate.ts) |
| i18n 字串 | [i18n/locales/](i18n/locales/) |
| 業務常數 | [app/assets/](app/assets/) 的 JSON 與 [options.ts](app/utils/options.ts) |
| 環境變數 | [nuxt.config.ts](nuxt.config.ts) 的 `runtimeConfig.public` |
| CI 與部署 | [.github/workflows/](.github/workflows/) |

<br>
<br>
<br>


---
# 鐵律

| 領域 | 規則 |
|---|---|
| Local-first | 所有操作先寫 PGlite，雲端是次要的備援 |
| 分層 | Component 經由 composable 讀寫 DB 與 Firebase，composable 經由 [useDatabase.ts](app/composables/useDatabase.ts) 取得 db 實例 |
| 跨層通訊 | Composable 之間經由 `eventBus` 通訊，不 import 其他 composable 的 module-level state |
| 共享狀態 | 經由 `useStates()` 註冊，元件與 composable 不定義 module-level reactive 作為共享狀態 |
| Modal | 以 [TemplateModal.vue](app/components/TemplateModal.vue) 為基底，不另外包裝 `UModal` |
| i18n | 使用者看得到的文字經由 `t('key')`，`en`、`zh-TW`、`zh-CN` 三個 locale 同步維護 |
| Schema 變更 | 新增 migration 時更新 [migrate.ts](app/database/migrate.ts) 的 `MIGRATIONS` 陣列，備份的 `version` 與 `schemaVersion` 同步遞增，反序列化保留向後相容 |
| 視覺 token | 顏色、字級、圓角、間距的變更先改 [main.css](app/assets/css/main.css) 的 `@theme static`，元件只組合 token |
| 環境變數 | 經由 `runtimeConfig.public` 讀取，程式不直接讀 `process.env` |
| 現況 | 文件與註解寫現在的行為，task 編號、milestone、proposal 與章節代號這類會失效的資訊寫在 commit message 與 PR 描述 |
| 交接 | 跨 session 的交接直接更新對應的 AGENTS、README、CONTRIBUTING 或 DESIGN |
| 提交 | 維護者明確要求時才 commit，commit message 不加 `Co-Authored-By` |
| Hook | 不以 `--no-verify` 略過 hook |

<br>
<br>
<br>


---
# 工作流入口

每種任務從下表的入口開始，指令見 [CONTRIBUTING 的開發環境](CONTRIBUTING.md#開發環境)：

| 任務 | 入口 |
|---|---|
| 新增頁面 | [CONTRIBUTING 的新增頁面](CONTRIBUTING.md#新增頁面) |
| 新增元件 | [CONTRIBUTING 的新增元件](CONTRIBUTING.md#新增元件)、[DESIGN.md](DESIGN.md) |
| 新增 composable | [CONTRIBUTING 的新增 composable](CONTRIBUTING.md#新增-composable) |
| 新增或修改 schema | [CONTRIBUTING 的新增或修改 schema](CONTRIBUTING.md#新增或修改-schema) |
| 新增 i18n 字串 | [CONTRIBUTING 的新增翻譯字串](CONTRIBUTING.md#新增翻譯字串) |
| 視覺調整或新增 token | [CONTRIBUTING 的新增視覺 token](CONTRIBUTING.md#新增視覺-token)、[DESIGN.md](DESIGN.md) |
| 寫文件、程式註解、commit message 或 PR 描述 | [CONTRIBUTING 的程式寫法](CONTRIBUTING.md#程式寫法)、[Commit 與 PR](CONTRIBUTING.md#commit-與-pr) |
| 提交之前的驗證 | [CONTRIBUTING 的本機驗證](CONTRIBUTING.md#本機驗證) |
| 發版 | [CONTRIBUTING 的版本與發行](CONTRIBUTING.md#版本與發行) |
