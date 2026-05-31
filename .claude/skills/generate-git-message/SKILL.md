---
name: generate-git-message
description: 依目前 git 狀態產出符合 CONTRIBUTING 的 commit message 與（或）PR 說明：有暫存變更則對齊 staged diff，分支超前 main 則彙整可合併敘述。當使用者要提交、撰寫 commit、開 PR、整理變更摘要時使用，即使未明講 Conventional Commits。
disable-model-invocation: true
---

# 產生 Git 提交與 PR 說明

## 用途

讓提交訊息與 PR 描述**可從 repo 規範與實際變更追溯**，避免憑空撰寫或與審查流程脫節。產出應讓 reviewer 能快速對照變更檔案、commit 範圍與本地驗證指令。

| 上下文 | 必要性 | 說明 | 預設值 |
|---------|----------|-------------|---------|
| `issue-ref` | 選填 | 對應的 GitHub issue 編號或描述，用於 PR 內關聯 | 從變更路徑與對話推定；無則標示待補 |
| `analysis-mode` | 選填 | PR 彙整時偏重 `commits`（依 `git log`）或 `diff`（依與 base 的 diff） | 兩者並用：`log` 定調，`diff` 補細節 |

## 參考文件

產出前須確認 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 存在；若不存在則停止，並請使用者還原或補齊該檔。不從記憶推測格式。格式與語言以該檔為唯一依據。

| 參考 | 讀取條件 | 說明 |
|------|---------|------|
| [CONTRIBUTING.md](../../../CONTRIBUTING.md)（章節：Commit 格式） | 每次必讀 | 模板、`type` 表、`scope` 範例、subject / body 規則、語言慣例 |
| [CONTRIBUTING.md](../../../CONTRIBUTING.md)（章節：Pull Request 流程） | 每次必讀 | 流程與描述應包含：做了什麼、為什麼、如何測試 |
| [CONTRIBUTING.md](../../../CONTRIBUTING.md)（章節：發版流程 / 版本號規則） | 變更涉及使用者可見行為或 schema 相容性時 | 於 PR 對齊 semver 說明 |
| [AGENTS.md](../../../AGENTS.md) | 選填 | 鐵律與權威順序 |

本 skill **不**依賴外部 wiki、他專案路徑或私有模板檔；若 repo 日後新增 `.github/pull_request_template.md`，產出 PR 時應對齊其章節標題與順序。

## 指示

### 解析合併基準

預設 base 為 `main`。

1. 執行 `git rev-parse --verify main 2>/dev/null` 或 `git rev-parse --verify origin/main 2>/dev/null`，取得存在的 base ref
2. 若兩者皆不存在，詢問使用者合併目標分支名稱後再繼續

以下稱有效 base 為 `{base}`。

### 偵測 git 狀態

執行並解讀：

- `git status --short`（暫存與未追蹤檔案總覽）
- `git diff --cached --stat`（是否有暫存變更）
- `git diff --cached`（撰寫 commit message 時必讀內容來源）
- `git log {base}..HEAD --oneline`（分支上相對於 base 的 commits）
- 產出 PR 時視需要執行 `git diff {base}...HEAD` 或 `git log {base}..HEAD`（較完整訊息）

判定：

| 暫存區 | `{base}..HEAD` 有 commits | 產出 |
|--------|---------------------------|------|
| 有 | 無 | 僅 commit message |
| 無 | 有 | 僅 PR 標題與描述 |
| 有 | 有 | 先 commit message，再 PR（兩段中間用分隔線） |
| 無 | 無 | 告知目前無可描述之變更，並建議 `git status` |

若使用者**明確指定**只要其中一種（例如「只寫 commit」），依指示執行，但仍需讀取 CONTRIBUTING。

### 撰寫 commit message

1. 從 `git diff --cached` 歸納實際變更，選擇 CONTRIBUTING「Commit 格式」一節 `type` 表中合法的 `type`（`feat` / `fix` / `refactor` / `chore` / `docs` / `style` / `test` / `perf` / `build` / `ci`）
2. `scope` 從變更模組挑選；優先使用該節 `scope` 範例（如 `account` / `transaction` / `report` / `backup` / `i18n` / `pwa`），否則用簡短英文模組名（單一詞或連字）
3. Subject 用祈使語氣、現在式、首字小寫、結尾不加句號
4. 空一行後為 `body`（可選但建議）：補充動機或影響範圍，可列重點檔案路徑；body 為正體中文。**不**貼整份 diff
5. Footer：關聯 Issue 用 `Closes #N`；**禁加 `Co-Authored-By`**

### 撰寫 PR 說明

1. PR 標題：一句話概括整批變更；若只有單一 commit 可與該 commit subject 對齊，多 commits 則取最高層級使用者影響力者為主
2. PR 內文須涵蓋 CONTRIBUTING「Pull Request 流程」要求的三類資訊：
   - **做了什麼**：變更摘要
   - **為什麼**：動機或對應的 Issue
   - **如何測試**：驗證步驟與測試帳號（包含 `npm run build`；若涉及 UI，列瀏覽器與裝置；若涉及 schema，列 migration 與備份還原測試）
3. 可選區塊：風險與回滾、截圖或錄影（僅在使用者可感知 UI 變更時建議）
4. 語氣維持終態描述，避免「這次」「剛改」等補丁式用語

### Schema 變更的額外要求

若 staged diff 涉及 `app/database/schemas/`、`app/database/migrate.ts` 或 `app/composables/useBackup.ts`：

- Subject 應明確標示 schema 變更（如 `feat(schema): add budget_history table`）
- Body 必須說明：
  - 新增 / 修改 / 刪除的欄位
  - migration 是否已產生並加入 `MIGRATIONS` 陣列
  - `schemaVersion` 是否已遞增
  - 備份反序列化是否保留向後相容
- PR 內文「如何測試」要包含：清空 IndexedDB 重跑 migration、舊備份還原驗證

### 與既有 commit 風格對齊

執行 `git log {base}..HEAD --pretty=format:'%s'` 與最近 20 個 commit 範例（`git log -20 --pretty=format:'%s'`），對齊 type / scope 命名習慣。若新撰 commit 與既有風格落差大（如 type 命名規則不同），於產出時提醒使用者。

## 輸出格式

僅 commit 時：

```markdown
## Commit message

（貼上可直接 `git commit -m` 的多行文字區塊，含 body 時保留空行）
```

僅 PR 時：

```markdown
## PR 標題

（一行）

## PR 說明

（依上一節結構撰寫）
```

兩者皆需要時：

```markdown
## Commit message

...

---

## PR 標題

...

## PR 說明

...
```

## 防幻覺

- Commit 內容必須可從 `git diff --cached` 佐證；PR 內容必須可從 `{base}..HEAD` 的 log 或 diff 佐證
- 不得宣稱通過 `npm run build` 或測試，除非使用者或工作區已提供該次執行結果
- 若 staged diff 以刪除為主（刪除行明顯多於新增），且 log 中近期為 `feat` 或 `fix` 與被刪內容相關，類型應使用 `revert` 或以 body 清楚描述移除，不要寫成一般 `refactor` 或新功能
- type、scope 合法集合以當次讀取的 [CONTRIBUTING.md](../../../CONTRIBUTING.md)「Commit 格式」一節為準；若表與範例衝突，以 `type` 表為準
- **禁加 `Co-Authored-By`**（依 [AGENTS.md](../../../AGENTS.md) 鐵律）
- **不自動執行 commit / push**；只產出文字供使用者複製貼上

## 完成契約

- [ ] 已確認 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 存在並已讀取「Commit 格式」、「Pull Request 流程」、「發版流程」相關段落
- [ ] 已執行偵測步驟並依暫存區與 `{base}..HEAD` 決定產出組合
- [ ] Commit message（若有）符合 `type(scope): subject`，type 與 scope 有來自 diff 的依據
- [ ] Subject 祈使語氣、現在式、首字小寫、結尾無句號
- [ ] Body 為正體中文，未貼整份 diff
- [ ] 無 `Co-Authored-By`
- [ ] PR 說明（若有）包含做了什麼、為什麼、如何測試
- [ ] 涉及 schema 變更時已在 commit / PR 標示 migration 與備份相容性
- [ ] 未引用工作區不存在的檔案或外部專案路徑作為格式依據
- [ ] 未自動執行 commit / push
