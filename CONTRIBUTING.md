# Contributing

Hoya Money PWA 的開發工作流、commit 格式、新增功能模式與發版流程。

撰寫程式碼前先讀 [AGENTS.md](AGENTS.md) 的鐵律與 [DESIGN.md](DESIGN.md) 的視覺規範。

<br>

## 開發環境

```bash
npm install                       # 安裝
npm run dev                       # http://localhost:3000
npm run build                     # production build
npm run generate                  # 完整靜態生成
npm run preview                   # 預覽 build
```

需 Node 24 對齊 CI；本機可用 `nvm use` 切換。

開發前在 `.env` 設定 Firebase 變數：

| 變數 | 用途 |
|------|------|
| `FIREBASE_API_KEY` | Firebase Web API key |
| `FIREBASE_AUTH_DOMAIN` | Auth domain |
| `FIREBASE_PROJECT_ID` | Project ID |
| `FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `FIREBASE_MESSAGING_SENDER_ID` | Messaging sender ID |
| `FIREBASE_APP_ID` | App ID |
| `FIREBASE_MEASUREMENT_ID` | GA measurement ID |
| `CLOUD_ENV` | `prod` / `uat` / 不設定（local） |

<br>

## 分支規範

| 分支 | 用途 |
|------|------|
| `main` | 穩定版本，所有發版從此分支進行 |
| `uat` | UAT 環境部署來源；`workflow_dispatch` 觸發 uat workflow |
| `feature/*` | 新功能（例：`feature/budget-rollover`） |
| `fix/*` | Bug 修復（例：`fix/dashboard-balance`） |

<br>

## Pull Request 流程

1. 從 `main` 建立功能分支
2. 完成開發後發起 PR 到 `main`
3. PR 標題簡潔描述變更內容（用 commit subject 格式）
4. PR 描述包含：
   - **做了什麼**：變更摘要
   - **為什麼**：動機或對應的 Issue
   - **如何測試**：驗證步驟與測試帳號
5. 自審：依「新增功能模式」對應 checklist 確認
6. 合併到 `main` 後，視需要打 tag 觸發 prod 部署

<br>

## Commit 格式

採用 Conventional Commits：

```
<type>(<scope>): <subject>

<body>

<footer>
```

| 部分 | 規則 |
|------|------|
| `type` | `feat` / `fix` / `optimize` / `refactor` / `chore` / `docs` / `style` / `test` / `perf` / `build` / `ci`；`optimize` 用於優化既有功能的體驗或穩定性，例如重試機制、同步流程 |
| `scope` | 模組或頁面（如 `account` / `category` / `transaction` / `periodic` / `project` / `report` / `statistic` / `guide` / `backup` / `auth` / `i18n` / `pwa` / `schema` / `ui`） |
| `subject` | 祈使語氣、現在式、首字小寫、結尾不加句號 |
| `body` | 解釋為什麼，不解釋怎麼做（diff 已說明 how） |
| `footer` | 關聯 Issue（如 `Closes #123`）；不加 `Co-Authored-By` |

範例：

```
feat(periodic): add weekly recurrence preview in editor

When the user edits a periodic rrule, show the next three occurrences
inline so they can verify the rule before saving.

Closes #87
```

語言：subject 可中可英但專案內保持一致風格；body 中文。

<br>

## 新增功能模式

### 新增 Page

1. 在 [app/pages/](app/pages/) 建立 `.vue`，按需要建子資料夾
2. 套 `MainContentLayout`（功能頁）或 `IntroLayout`（靜態頁）
3. 在 [i18n/locales/](i18n/locales/) 三個 locale 同步加 `pages.<name>` key
4. 如需放進導航，更新 [app/components/AppLayout.vue](app/components/AppLayout.vue) 的底部導航與側邊欄
5. 自審 checklist：
   - [ ] 套對應 layout
   - [ ] 所有文字走 `t('key')`
   - [ ] 三個 locale 都已加 key
   - [ ] 響應式（`lg` 為主切換點）
   - [ ] 字級不超過 `text-xl`
   - [ ] 不寫 inline `style=""`

### 新增 Component

1. 依角色決定子目錄：

| 你要做的 | 子目錄 | 命名 |
|---------|-------|------|
| 列表中的資料卡 | `card/` | `<Entity>.vue`（單數） |
| 詳情 + 編輯成對面板 | `panel/` | `<Entity>Info.vue` + `<Entity>Edit.vue` |
| 選擇器模態 | `choice/` | `<Entity>Modal.vue` |
| 確認 / 通知模態 | `dialog/` | `<Verb>Modal.vue` |
| 報表特有元件 | `report/` | 直接命名 |
| 通用工具元件 | 直屬 `components/` | 描述性命名 |

2. 模態一律以 [TemplateModal.vue](app/components/TemplateModal.vue) 為基底
3. 按 [DESIGN.md](DESIGN.md) 的 token 走（顏色、字級、圓角、glass）
4. 所有文字走 `t('key')`
5. 自審 checklist 見 [DESIGN.md](DESIGN.md) Agent Prompt Guide

### 新增 Composable

1. 命名 `useXxx.ts`，放 [app/composables/](app/composables/)
2. 共享狀態走 [useStates.ts](app/composables/useStates.ts) 註冊
3. 跨 composable 通訊走 `eventBus`（[app/utils/events.ts](app/utils/events.ts)），禁直接 import 其他 composable 的 module-level state
4. 寫 JSDoc 註解（含 `@param` / `@returns`）
5. 不直接讀寫 DB；走 [useDatabase.ts](app/composables/useDatabase.ts) 取得 db 實例

### 新增 / 修改 Schema

1. 在 [app/database/schemas/](app/database/schemas/) 改或新增 schema 檔
2. 若新增表，在 [schemas/index.ts](app/database/schemas/index.ts) 註冊 `relations`
3. 產 migration：
   ```bash
   npx drizzle-kit generate
   ```
4. **必須**在 [app/database/migrate.ts](app/database/migrate.ts) 加 import + 加入 `MIGRATIONS` 陣列：
   ```ts
   import MIG_NNNN from './migrations/NNNN_xxx.sql?raw'
   export const MIGRATIONS: MigrationItem[] = [
     // ... 既有
     { id: 'NNNN_xxx', sql: MIG_NNNN as string },
   ]
   ```
5. 更新 [useBackup.ts](app/composables/useBackup.ts) 的 `schemaVersion` 與 `BackupSnapshot` 型別
6. 確認反序列化保留向後相容
7. 自審 checklist：
   - [ ] schema 檔有完整 JSDoc
   - [ ] `relations` 已宣告
   - [ ] `migrate.ts` 的 `MIGRATIONS` 已更新
   - [ ] `useBackup` 的 `schemaVersion` 已遞增
   - [ ] 備份反序列化向後相容
   - [ ] 刪除策略明確（`cascade` / `restrict` / `set null`）

### 新增 i18n 字串

1. 在 [i18n/locales/en.json](i18n/locales/en.json)、[zh-TW.json](i18n/locales/zh-TW.json)、[zh-CN.json](i18n/locales/zh-CN.json) **同步**加 key
2. Key 用 dot path，namespace 對應頁面或功能
3. 業務常數（貨幣名、分類名）放 [app/assets/*.json](app/assets/) 的多語系欄位
4. 元件內走 `t('namespace.key')`，禁硬編字串

### 新增視覺 token

1. 改 [app/assets/css/main.css](app/assets/css/main.css) 的 `@theme static`：
   - 顏色：新增 `--color-xxx-*` 階梯
   - 字級：新增 `--text-xxx`
   - 圓角：新增 `--radius-xxx`
2. 補語義變數（如有深淺色分支，加到 `:root` 與 `.dark`）
3. 補對應 `@utility`（如 `text-xxx` / `bg-xxx`）
4. 更新 [DESIGN.md](DESIGN.md) 的 YAML frontmatter 與對應章節

<br>

## 程式碼風格

| 領域 | 規則 |
|------|------|
| 縮排 | 2 空格 |
| 行尾 | 無 trailing whitespace |
| TypeScript | 啟用 strict；禁 `any`；Props 用 `interface` |
| Vue | `<script setup lang="ts">`；composition API |
| Tailwind | 走 `@theme` token 與 `@utility`；禁 `<style>` 區塊與 inline style |
| 註解 | 正體中文、終態寫法；JSDoc 含 `@param` / `@returns` |
| Icon | 走 `<UIcon name="mdi:xxx">` 或 `<ColorableIcon>` |
| 字面量 | 使用者可見文字走 `t('key')`，禁硬編 |
| Em dash | 禁 `—`、`–`；用 `-` 或 `|` |
| Box-drawing | 一般文字禁；code block 內形成真實 ASCII 圖可用 |

<br>

## 發版流程

### UAT

1. 將 `main` 上需要測試的內容合併到 `uat` 分支
2. `git push origin uat`
3. 到 GitHub Actions → **firebase-hosting-merge** → **Run workflow**（選 `uat` 分支）
4. 部署到 `https://uat-hoyamoney.web.app`
5. 驗證：登入 / 同步 / 主要功能 smoke test

### Production

1. 確認 UAT 驗證通過、`main` 為最新
2. 打 tag：
   ```bash
   git tag v2.0.6
   git push origin v2.0.6
   ```
3. GitHub Actions 偵測 `v*` tag 自動觸發 **firebase-hosting-pull-request**
4. 部署到 `https://hoyamoney.web.app`
5. 驗證 production 環境

### 版本號規則（Semantic Versioning）

| 變更類型 | 版本號 | 範例 |
|---------|--------|------|
| Bug 修復、微調 | Patch `x.y.Z` | `v2.0.6` → `v2.0.7` |
| 新功能、不影響既有資料模型 | Minor `x.Y.0` | `v2.0.7` → `v2.1.0` |
| Schema 不相容變更、需要遷移 | Major `X.0.0` | `v2.9.0` → `v3.0.0` |

Schema 變更必伴隨 `schemaVersion` 遞增與向後相容反序列化（見「新增 / 修改 Schema」）。

<br>

## GitHub Secrets

維護者在 Repository → Settings → **Secrets and variables** → **Actions** 設定：

| Secret | 用途 |
|--------|------|
| `FIREBASE_SERVICE_ACCOUNT_HOYA_MONEY_APP` | Firebase Hosting deploy 服務帳號 JSON |
| `FIREBASE_API_KEY` / `FIREBASE_AUTH_DOMAIN` / `FIREBASE_PROJECT_ID` / `FIREBASE_STORAGE_BUCKET` / `FIREBASE_MESSAGING_SENDER_ID` / `FIREBASE_APP_ID` / `FIREBASE_MEASUREMENT_ID` | Build time 注入的 Firebase 客戶端設定 |

<br>

## 疑難排解

| 症狀 | 原因 / 解法 |
|------|------------|
| 版本號顯示 `dev` | git tag 取不到；本機補 `git fetch --tags`；CI 確認 `fetch-depth: 0` + `fetch-tags: true` |
| PGlite 初始化卡住 | 清除瀏覽器 IndexedDB 中 `hoya-money-db:*`；或執行 `useBackup.deleteFromDrive()` 後重整 |
| 雲端備份失敗 | 確認 Firebase Storage rules 允許 `env/{CLOUD_ENV}/users/{uid}/`；確認 `ifGenerationMatch` 樂觀鎖未衝突 |
| i18n 字串顯示 key | 三個 locale 都需有對應 key；確認 namespace 路徑正確 |
| Migration 沒套用 | 確認在 [migrate.ts](app/database/migrate.ts) 的 `MIGRATIONS` 陣列已加入；清掉瀏覽器 `migrations` 表後重整 |
| Modal 樣式跑掉 | 走 [TemplateModal.vue](app/components/TemplateModal.vue)，禁自製 `UModal` 包裝 |
