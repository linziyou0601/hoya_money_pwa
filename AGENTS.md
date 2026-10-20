# AGENTS.md

本檔是 hoya_money_pwa 跨 agent 與維護者的入口頁，定義文件權威順序、主題權威來源、鐵律與工作流導航。

架構細節、安裝指令、部署流程位於 [README.md](README.md) 與 [CONTRIBUTING.md](CONTRIBUTING.md)；視覺規範位於 [DESIGN.md](DESIGN.md)。

<br>

## 文件權威順序

依任務讀取下表中負責該主題的文件，文件衝突時依下表順序判定權威來源。

| 優先順序 | 文件 | 職責 |
|----------|------|------|
| 1 | [AGENTS.md](AGENTS.md) | 協作入口、權威順序、鐵律 |
| 2 | [DESIGN.md](DESIGN.md) | 前端視覺與設計系統 |
| 3 | [README.md](README.md) | 專案介紹、架構分層、資料模型 |
| 4 | [CONTRIBUTING.md](CONTRIBUTING.md) | 開發流程、commit 格式、發版 |
| 5 | [nuxt.config.ts](nuxt.config.ts) | runtime 行為、modules、PWA、i18n |
| 6 | [app/database/schemas/](app/database/schemas/) | 資料模型權威 |
| 7 | [package.json](package.json) | 依賴與腳本 |

<br>

## 主題權威來源

| 主題 | 權威來源 |
|------|----------|
| 視覺色票 / token | [app/assets/css/main.css](app/assets/css/main.css) 的 `@theme static` 與 `@utility` |
| 視覺元件規範 | [DESIGN.md](DESIGN.md) |
| Modal 框架 | [app/components/TemplateModal.vue](app/components/TemplateModal.vue) |
| 全域共享狀態 | [app/composables/useStates.ts](app/composables/useStates.ts) |
| 啟動流程 | [app/composables/useAppInitializer.ts](app/composables/useAppInitializer.ts) |
| 雲端備份 | [app/composables/useBackup.ts](app/composables/useBackup.ts) |
| 跨 composable 事件 | [app/utils/events.ts](app/utils/events.ts) 的 `eventBus` 與 `APP_EVENTS` |
| 資料模型 | [app/database/schemas/](app/database/schemas/) 與 [schemas/index.ts](app/database/schemas/index.ts) `relations` |
| Migration runner | [app/database/migrate.ts](app/database/migrate.ts) |
| i18n 字串 | [i18n/locales/](i18n/locales/) |
| 業務常數 | [app/assets/*.json](app/assets/) + [app/utils/options.ts](app/utils/options.ts) |
| 環境變數 | [nuxt.config.ts](nuxt.config.ts) 的 `runtimeConfig.public` |
| CI / 部署 | [.github/workflows/](.github/workflows/) |
| 程式撰寫風格 | Skill `/rule-coding` |
| 文件撰寫規範 | Skill `/rule-writing` |
| 精簡與反過度設計 | Skill `/rule-minimalism` |

<br>

## 鐵律

| 領域 | 規則 |
|------|------|
| Local-first | 所有操作先寫 PGlite，雲端為次要備援 |
| 分層邊界 | Component 不直接讀寫 DB 或 Firebase，一律經 composable |
| 跨層通訊 | Composable 之間優先走 `eventBus`，禁直接相依 |
| 共享狀態 | 走 `useStates()`，禁在元件內定義 module-level reactive |
| Modal | 一律以 [TemplateModal.vue](app/components/TemplateModal.vue) 為基底，禁自製 UModal 包裝 |
| i18n | 所有可見文字走 `t('key')`，三 locale 同步維護 |
| Schema 變更 | 新增 migration 必更新 [migrate.ts](app/database/migrate.ts) 的 `MIGRATIONS` 陣列；備份 `version` / `schemaVersion` 同步遞增 |
| 視覺 token | 顏色、字級、圓角、間距變更先改 [main.css](app/assets/css/main.css) 的 `@theme static`，禁在元件內 hard-code |
| 環境變數 | 走 `runtimeConfig.public`，禁直接讀 `process.env` |
| Commit | 不自動 commit；使用者下令才執行；commit message 不加 `Co-Authored-By` |
| Hook | 不用 `--no-verify` 繞 hook |
| 新增實體 | AI 裁量新增函式、欄位、型別、檔案、元件或相依前，先爬 Skill `/rule-minimalism` 的精簡階梯 |
| 註解 | 禁出現 task 編號、milestone 代號、proposal 編號、章節代號等易變性資訊 |

<br>

## 工作流入口

| 任務 | 入口 |
|------|------|
| 新增頁面 / component | 依 [DESIGN.md](DESIGN.md) 的命名規則（card / panel / choice / dialog）與 [CONTRIBUTING.md](CONTRIBUTING.md) 的元件流程 |
| 新增 composable | 命名 `useXxx.ts`；放 [app/composables/](app/composables/)；參考 [CONTRIBUTING.md](CONTRIBUTING.md) |
| 新增 / 修改 schema | 依 [CONTRIBUTING.md](CONTRIBUTING.md) 的 migration 流程，並同步更新 [useBackup.ts](app/composables/useBackup.ts) 的版本號 |
| 新增 i18n 字串 | 三個 locale 檔同步加；參考 [i18n/locales/zh-TW.json](i18n/locales/zh-TW.json) 的 namespace 結構 |
| 視覺調整 | 先改 [main.css](app/assets/css/main.css) 的 token；元件層只負責組合 token |
| Commit / PR | Skill `/git-message`；格式依 [CONTRIBUTING.md](CONTRIBUTING.md) |
| 發版 | 依 [CONTRIBUTING.md](CONTRIBUTING.md) 的 uat / prod 流程 |

<br>

## 跨 agent 協作

共享上下文寫進 repository，下一個 session 與其他協作者都讀得到。

| 路徑 | 用途 |
|------|------|
| `AGENTS.md` / `README.md` / `CONTRIBUTING.md` / `DESIGN.md` | 跨 agent 共享文件 |
| `nuxt.config.ts` | runtime 與 modules 設定 |
| `app/database/schemas/` | 資料模型 |
| `i18n/locales/` | 多語系字串 |
| `app/assets/` | 業務常數與視覺資源 |
| `.claude/skills/` | 可重複使用的 AI Skill 與規則 |

**交接方式**：session 間需要交接時，直接更新對應文件（AGENTS / README / CONTRIBUTING / DESIGN）。單回合即可完成的小改動不需要寫額外 handoff 檔。

<br>

## 其他

- 使用者可見文字以正體中文為主
- 技術識別子、檔名、API、套件名、Tailwind class 保留英文
- 現況寫法：禁「原本」「之前」「此次修改」「改為」等過程語
- 不使用 em dash（`—`）作為條列分隔
- 一般文字不使用 box-drawing characters

<br>

## 寫作檢查

專案的版面、翻譯與文件分工見 `.claude/rule-writing/project-policy.md` 與 `.claude/rule-writing/docs-entry-policy.md`，執行時使用本 repo 的 skill 與設定。

`rule-writing` 的 lint 使用 Node.js 20 以上，從儲存庫根目錄執行，路徑設定放在 `.claude/rule-writing/layout-profiles.tsv`。設定採一般 Markdown 版面，標題與分隔依專案寫作慣例檢查，警告與提示依參照及上下文判讀。檢查指定文件與交付文字的指令如下：

```bash
node .claude/skills/rule-writing/scripts/lint.mjs AGENTS.md --root . --project .claude/rule-writing
node .claude/skills/rule-writing/scripts/lint.mjs --text "待檢查的交付文字"
```
