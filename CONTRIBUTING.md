# 貢獻指南

修改這個 repo 時要改哪個檔案、照什麼步驟、怎麼驗證與提交，都寫在這裡。技術堆疊、架構與資料模型見 [README.md](README.md)，鐵律與各主題的權威來源見 [AGENTS.md](AGENTS.md)，外觀見 [DESIGN.md](DESIGN.md)。

<br>

## 目錄

- [貢獻指南](#貢獻指南)
  - [目錄](#目錄)
  - [內容分類](#內容分類)
  - [開發環境](#開發環境)
  - [新增頁面](#新增頁面)
  - [新增元件](#新增元件)
  - [新增 composable](#新增-composable)
  - [新增或修改 schema](#新增或修改-schema)
  - [新增翻譯字串](#新增翻譯字串)
  - [新增視覺 token](#新增視覺-token)
  - [程式寫法](#程式寫法)
  - [本機驗證](#本機驗證)
  - [分支規範](#分支規範)
  - [Commit 與 PR](#commit-與-pr)
  - [版本與發行](#版本與發行)
  - [疑難排解](#疑難排解)

<br>

## 內容分類

repo 的每個檔案只有一種維護方式，類別決定要修改的是檔案本身還是它的來源：

| 類別 | 路徑 | 維護方式 |
|---|---|---|
| 程式 | `app/`、`server/` | 手寫，依 [程式寫法](#程式寫法)，修改後執行 [本機驗證](#本機驗證) |
| Schema | `app/database/schemas/` | 手寫，依 [新增或修改 schema](#新增或修改-schema) |
| Migration | `app/database/migrations/` | 由 `npx drizzle-kit generate` 從 schema 產生，再登錄到 `migrate.ts` |
| 翻譯字串 | `i18n/locales/` | 手寫，三個 locale 同步，依 [新增翻譯字串](#新增翻譯字串) |
| 業務常數 | `app/assets/*.json` | 手寫，每筆含 `en`、`zh_TW`、`zh_CN` 欄位 |
| 視覺 token | `app/assets/css/main.css` | 手寫，依 [新增視覺 token](#新增視覺-token)，同步更新 DESIGN.md |
| 建置產物 | `.nuxt/`、`.output/` | 由 `npm run build` 或 `npm run generate` 產生，列入 `.gitignore` |
| 文件 | 根目錄的 `.md` | 手寫，修改時沿用同一份文件既有的層級與句型 |

<br>

## 開發環境

使用 Node 24，與 CI 一致，本機可以用 `nvm use` 切換。常用指令如下：

```bash
npm install                       # 安裝
npm run dev                       # http://localhost:3000
npm run build                     # production build
npm run generate                  # 完整靜態生成
npm run preview                   # 預覽 build
```

開發之前在 `.env` 設定下列 Firebase 變數。新增環境變數時，同步更新 [nuxt.config.ts](nuxt.config.ts) 的 `runtimeConfig.public` 與下表：

| 變數 | 用途 |
|---|---|
| `FIREBASE_API_KEY` | Firebase Web API key |
| `FIREBASE_AUTH_DOMAIN` | Auth domain |
| `FIREBASE_PROJECT_ID` | Project ID |
| `FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `FIREBASE_MESSAGING_SENDER_ID` | Messaging sender ID |
| `FIREBASE_APP_ID` | App ID |
| `FIREBASE_MEASUREMENT_ID` | GA measurement ID |
| `CLOUD_ENV` | `prod`、`uat`，本機不設定 |

<br>

## 新增頁面

步驟如下：

1. 在 [app/pages/](app/pages/) 建立 `.vue`，需要時建子資料夾。
2. 功能頁套用 `MainContentLayout`，靜態頁套用 `IntroLayout`。
3. 在 [i18n/locales/](i18n/locales/) 的三個 locale 同步加入 `pages.<name>` key。
4. 需要放進導航時，更新 [AppLayout.vue](app/components/AppLayout.vue) 的底部導航與側邊欄。
5. 依下列清單自審：
   - [ ] 套用對應的 layout
   - [ ] 看得到的文字都經由 `t('key')`
   - [ ] 三個 locale 都已加入 key
   - [ ] 手機與桌面都能操作，以 `lg` 為主要切換點

<br>

## 新增元件

步驟如下：

1. 依角色決定子目錄與命名，對照表見 [README 的 Component 命名規則](README.md#component-命名規則)。
2. 模態以 [TemplateModal.vue](app/components/TemplateModal.vue) 為基底。
3. 顏色、字級、圓角與 glass 依 [DESIGN.md](DESIGN.md) 的 token。
4. 看得到的文字都經由 `t('key')`。
5. 依 [DESIGN 的新頁面的檢查清單](DESIGN.md#新頁面的檢查清單) 自審。

<br>

## 新增 composable

步驟如下：

1. 命名 `useXxx.ts`，放在 [app/composables/](app/composables/)。
2. 共享狀態經由 [useStates.ts](app/composables/useStates.ts) 註冊。
3. 跨 composable 的通訊經由 [events.ts](app/utils/events.ts) 的 `eventBus`。
4. db 實例經由 [useDatabase.ts](app/composables/useDatabase.ts) 取得。
5. 依 [程式寫法](#程式寫法) 排列成員並寫 JSDoc。

<br>

## 新增或修改 schema

步驟如下：

1. 在 [app/database/schemas/](app/database/schemas/) 修改或新增 schema 檔。
2. 新增表時，在 [schemas/index.ts](app/database/schemas/index.ts) 宣告 `relations`。
3. 產生 migration：

   ```bash
   npx drizzle-kit generate
   ```

4. 在 [migrate.ts](app/database/migrate.ts) 加入 import 並登錄到 `MIGRATIONS` 陣列。沒有登錄的 migration 不會套用：

   ```ts
   import MIG_NNNN from './migrations/NNNN_xxx.sql?raw'
   export const MIGRATIONS: MigrationItem[] = [
     // ... 既有
     { id: 'NNNN_xxx', sql: MIG_NNNN as string },
   ]
   ```

5. 更新 [useBackup.ts](app/composables/useBackup.ts) 的 `schemaVersion` 與 `BackupSnapshot` 型別。
6. 確認反序列化保留向後相容。
7. 依下列清單自審：
   - [ ] schema 檔有完整的 JSDoc
   - [ ] `relations` 已宣告
   - [ ] `migrate.ts` 的 `MIGRATIONS` 已更新
   - [ ] `useBackup` 的 `schemaVersion` 已遞增
   - [ ] 備份的反序列化向後相容
   - [ ] 刪除策略明確：`cascade`、`restrict` 或 `set null`

<br>

## 新增翻譯字串

步驟如下：

1. 在 [en.json](i18n/locales/en.json)、[zh-TW.json](i18n/locales/zh-TW.json)、[zh-CN.json](i18n/locales/zh-CN.json) 同步加入 key。
2. key 使用 dot path，namespace 對應頁面或功能，例如 `transaction.amount`、`select.account`。
3. 業務常數，例如貨幣名與分類名，放在 [app/assets/](app/assets/) 的 JSON 多語系欄位。
4. 元件內經由 `t('namespace.key')` 取用。正體中文使用台灣用語。

<br>

## 新增視覺 token

步驟如下：

1. 修改 [main.css](app/assets/css/main.css) 的 `@theme static`：
   - 顏色：新增 `--color-xxx-*` 階梯
   - 字級：新增 `--text-xxx`
   - 圓角：新增 `--radius-xxx`
2. 有深淺色分支時，補上 `:root` 與 `.dark` 的語義變數。
3. 補上對應的 `@utility`，例如 `text-xxx`、`bg-xxx`。
4. 更新 [DESIGN.md](DESIGN.md) 的 YAML front matter 與對應章節。

<br>

## 程式寫法

同一種檔案用同一副骨架，讀者換一個檔案時在同樣的位置找到同樣的資訊：

| 檔案 | 寫法 |
|---|---|
| Vue SFC | `<script setup lang="ts">` 與 composition API。Props 使用 `interface Props` 加 `withDefaults`，emits 使用泛型語法 |
| `<script setup>` 的順序 | type imports、Props 與 Emits、composable 注入、常數、ref、computed、watch、methods、lifecycle。同一個語意變數的 ref、computed 與 watch 連續擺放，新增的方法回到所屬的功能區段，`onMounted` 只呼叫具名的初始化方法 |
| Composable | type imports、外部相依、`useStates()` 提供的全域狀態、模組層常數、私有 helper、computed、業務操作、事件訂閱，最後以 `return { ... }` 集中匯出公開 API。純記憶體快取可以是 module-level 變數，並註明用途 |
| 樣式 | 使用 `@theme` token、Tailwind class 與 main.css 的 `@utility`。需要 CSS 變數、`v-bind` 動態尺寸、複雜的 grid 或以 `@apply` 組成元件範圍的 class 時，使用 `<style scoped>` |
| 圖示 | `<UIcon name="mdi:xxx">` 或 `<ColorableIcon>` |
| 型別 | TypeScript strict。資料形狀優先使用 `interface`，union 與工具型別使用 `type`。`useStates` 的 map 是 `{ [id: string]: Entity }` 物件，以 `[id]` 存取 |
| 相容性 | 修改型別或模組 API 時直接遷移所有呼叫端，不留改名用的 type alias、re-export 或 `@deprecated` 欄位。schema 與 `BackupSnapshot` 例外，保留向後相容的反序列化 |
| 縮排 | 2 個空格，行尾沒有空白 |
| 註解 | 正體中文，寫現在的行為。函式的 JSDoc 寫原因與邊界條件，`@param` 寫參數的語意，非 `void` 的 `@returns` 寫回傳內容的意義 |

<br>

## 本機驗證

repo 沒有自動化測試，提交之前依變更的範圍執行下表的驗證：

| 變更範圍 | 最低驗證 |
|---|---|
| `app/`、`nuxt.config.ts` | `npm run build` 通過，以 `npm run dev` 走過受影響的頁面 |
| 畫面 | 上列驗證，加上手機與桌面寬度、深淺色模式與三個語系 |
| Schema 與備份 | 上列驗證，加上清空 IndexedDB 重跑 migration，以及以舊備份還原 |
| 文件 | 相對連結的檔案與錨點存在 |

<br>

## 分支規範

| 分支 | 用途 |
|---|---|
| `main` | 穩定版本，所有發版從這個分支進行 |
| `uat` | UAT 環境的部署來源，以 `workflow_dispatch` 觸發 uat workflow |
| `feature/*` | 新功能，例如 `feature/budget-rollover` |
| `fix/*` | 錯誤修正，例如 `fix/dashboard-balance` |

<br>

## Commit 與 PR

commit 採用 Conventional Commits，格式如下：

```text
<type>(<scope>): <subject>

<body>

<footer>
```

各部分的規則：

| 部分 | 規則 |
|---|---|
| `type` | `feat`、`fix`、`optimize`、`refactor`、`chore`、`docs`、`style`、`test`、`perf`、`build`、`ci`。`optimize` 用於改善既有功能的體驗或穩定性，例如重試機制、同步流程 |
| `scope` | 模組或頁面：`account`、`category`、`transaction`、`periodic`、`project`、`report`、`statistic`、`guide`、`backup`、`auth`、`i18n`、`pwa`、`schema`、`ui` |
| `subject` | 祈使語氣、現在式、首字小寫、結尾不加句號，專案內維持同一種語言 |
| `body` | 正體中文，說明原因，做法由 diff 呈現 |
| `footer` | 關聯的 Issue，例如 `Closes #123`，不加 `Co-Authored-By` |

變更涉及 `app/database/schemas/`、`migrate.ts` 或 `useBackup.ts` 時，subject 標明 schema 變更，例如 `feat(schema): add budget_history table`，body 寫出新增、修改或刪除的欄位、migration 是否已登錄、`schemaVersion` 是否已遞增，以及備份反序列化是否向後相容。範例如下：

```text
feat(periodic): add weekly recurrence preview in editor

編輯週期規則時，在表單內顯示接下來三次的發生日期，讓使用者在儲存前確認規則。

Closes #87
```

PR 的流程如下：

1. 從 `main` 建立功能分支。
2. 完成開發後發起 PR 到 `main`，標題使用 commit subject 的格式。
3. 描述寫出做了什麼、為什麼、如何測試。如何測試包含驗證步驟與測試帳號，涉及 schema 時包含 [本機驗證](#本機驗證) 的 migration 與舊備份還原。
4. 依對應工作的自審清單確認。
5. 合併到 `main` 後，需要時打 tag 觸發 prod 部署。

<br>

## 版本與發行

版本號由 git tag 推導，形式見 [README 的版本號](README.md#版本號)。

### UAT

1. 把 `main` 上需要測試的內容合併到 `uat` 分支。
2. 執行 `git push origin uat`。
3. 到 GitHub Actions 的 firebase-hosting-merge 選擇 Run workflow，分支選 `uat`。
4. 部署到 [uat-hoyamoney.web.app](https://uat-hoyamoney.web.app)。
5. 驗證登入、同步與主要功能。

### Production

1. 確認 UAT 驗證通過、`main` 是最新的。
2. 打 tag：

   ```bash
   git tag v2.0.6
   git push origin v2.0.6
   ```

3. GitHub Actions 偵測到 `v*` tag，自動觸發 firebase-hosting-pull-request。
4. 部署到 [hoyamoney.web.app](https://hoyamoney.web.app)。
5. 驗證 production 環境。

### 版本號規則

採用 Semantic Versioning。Schema 變更一定伴隨 `schemaVersion` 遞增與向後相容的反序列化，步驟見 [新增或修改 schema](#新增或修改-schema)：

| 變更類型 | 版本號 | 範例 |
|---|---|---|
| 錯誤修正、微調 | Patch `x.y.Z` | `v2.0.6` → `v2.0.7` |
| 新功能，不影響既有的資料模型 | Minor `x.Y.0` | `v2.0.7` → `v2.1.0` |
| Schema 不相容、需要遷移 | Major `X.0.0` | `v2.9.0` → `v3.0.0` |

### GitHub Secrets

維護者在 Repository 的 Settings → Secrets and variables → Actions 設定：

| Secret | 用途 |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT_HOYA_MONEY_APP` | Firebase Hosting 部署的服務帳號 JSON |
| `FIREBASE_API_KEY`、`FIREBASE_AUTH_DOMAIN`、`FIREBASE_PROJECT_ID`、`FIREBASE_STORAGE_BUCKET`、`FIREBASE_MESSAGING_SENDER_ID`、`FIREBASE_APP_ID`、`FIREBASE_MEASUREMENT_ID` | build 時注入的 Firebase 用戶端設定 |

<br>

## 疑難排解

| 症狀 | 原因與解法 |
|---|---|
| 版本號顯示 `dev` | 取不到 git tag。本機執行 `git fetch --tags`，CI 確認 `fetch-depth: 0` 與 `fetch-tags: true` |
| PGlite 初始化卡住 | 清除瀏覽器 IndexedDB 中的 `hoya-money-db:*`，或執行 `useBackup.deleteFromDrive()` 後重新整理 |
| 雲端備份失敗 | 確認 Firebase Storage rules 允許 `env/{CLOUD_ENV}/users/{uid}/`，確認 `ifGenerationMatch` 樂觀鎖沒有衝突 |
| i18n 字串顯示 key | 三個 locale 都要有對應的 key，確認 namespace 路徑正確 |
| Migration 沒有套用 | 確認已登錄到 [migrate.ts](app/database/migrate.ts) 的 `MIGRATIONS` 陣列，清掉瀏覽器的 `migrations` 表後重新整理 |
| Modal 樣式跑掉 | 改用 [TemplateModal.vue](app/components/TemplateModal.vue) 為基底 |
