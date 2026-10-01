---
name: git-message
description: 依 git 狀態自動產生 commit message、PR 描述或兩者，遵循 Conventional Commits 與 CONTRIBUTING.md 的 commit 格式與 PR 流程。適用於使用者提及 commit message、PR 描述或要提交、發 PR 時使用。
disable-model-invocation: true
---

# 產生 Git 訊息

## 用途

依目前的 git 狀態產生對應的訊息：有已暫存的變更時產生 commit message，branch 上有相對 base branch 的 commit 時產生 PR 描述，兩者都有時依序產生。模式由 `git status` 與 `git log` 判定，使用者只需說明要提交或發 PR。

## 輸入

| 輸入 | 必要性 | 說明 | 預設 |
|---|---|---|---|
| `issue` | 選填 | 對應的 GitHub issue 編號或描述 | 從變更與對話推定，沒有對應 issue 時省略 |
| `analysis-mode` | 選填 | PR 用：`based-on-commits` 或 `based-on-diff` | 依目前變更分析 |
| `target` | 選填 | PR 的目標 branch | `main` |

## 執行指引

### 讀取團隊指南

團隊的格式慣例寫在 [CONTRIBUTING.md](../../../CONTRIBUTING.md)。產出前讀下列章節，遵循文件中的規格與範例。文件不存在時，回報「⚠️ 參照文件不存在：{file-path}」並停止產出，產出依據只來自團隊指南。章節如下：

- **Commit 格式**：定義 commit 格式、`type` 表、`scope` 範例、subject / body 規則與語言慣例。
- **Pull Request 流程**：定義 PR 描述要包含的做了什麼、為什麼、如何測試。
- **發版流程 / 版本號規則**：變更涉及使用者可見行為或 schema 相容性時，用來在 PR 對齊 semver 說明。

### 判定輸出模式

1. 執行 `git diff --cached --stat` 檢查已暫存的變更。
2. 依 CONTRIBUTING.md 的分支規範，base branch 為 `main`（`git rev-parse --verify main` 與 `origin/main` 都不存在時，詢問使用者合併目標），執行 `git log {base-branch}..HEAD --oneline` 檢查 branch commits。
3. 依結果決定輸出：

| 已暫存的變更 | branch commits | 輸出 |
|---|---|---|
| 有 | 無 | commit message |
| 無 | 有 | PR 描述 |
| 有 | 有 | 先 commit message，再 PR 描述 |
| 無 | 無 | 告知使用者目前沒有可描述的變更 |

### 產生 commit message

1. 讀 `git diff --cached`，依 CONTRIBUTING.md 判斷變更類型（`feat`、`fix`、`optimize` 等）與 scope（受影響的模組或頁面）。
2. 評估是否為 breaking change（例如 schema 不相容變更），依 CONTRIBUTING.md 的格式標記。
3. 使用者沒有提供 `issue` 時，從變更與對話推定；有對應 issue 時，footer 寫 `Closes #N`。
4. 依 CONTRIBUTING.md 的格式寫出主旨與內文：subject 用祈使語氣、現在式、首字小寫、結尾不加句號，body 用正體中文。footer 不加 `Co-Authored-By`（依 [AGENTS.md](../../../AGENTS.md) 鐵律）。
5. 以 `git log -20 --pretty=format:'%s'` 對齊既有 commit 的 type 與 scope 命名習慣，新撰 commit 與既有風格落差大時提醒使用者。

### 產生 PR 描述

1. 判定目標 branch：預設 `main`。repo 有 `.github/pull_request_template.md` 時，以該範本的章節為準。
2. 依 `analysis-mode` 分析變更：`based-on-commits` 讀 branch 上的 commit message，`based-on-diff` 讀相對 base branch 的 diff，未指定時兩者並用。
3. 找出所有變更類型，PR 標題取最高優先順序：BREAKING CHANGE > feat > fix > optimize > perf > refactor > docs > chore > test。
4. 填入 CONTRIBUTING.md「Pull Request 流程」要求的全部內容：做了什麼、為什麼、如何測試（含 `npm run build`；涉及 UI 時列瀏覽器與裝置）。

### Schema 變更的額外要求

staged diff 涉及 `app/database/schemas/`、`app/database/migrate.ts` 或 `app/composables/useBackup.ts` 時：

- Subject 明確標示 schema 變更（如 `feat(schema): add budget_history table`）
- Body 說明新增、修改或刪除的欄位，migration 是否已加入 `MIGRATIONS` 陣列，`schemaVersion` 是否已遞增，備份反序列化是否保留向後相容
- PR 描述的「如何測試」包含清空 IndexedDB 重跑 migration 與舊備份還原驗證

## 輸出格式

commit message 與 PR 描述依 CONTRIBUTING.md 的格式。兩者都要產出時，依序呈現：

```markdown
## 📝 Commit Message
{commit message}

---

## 📝 PR Description
{PR description}
```

## 防幻覺

- commit message 以 `git diff --cached` 的實際內容為依據。
- PR 描述以實際的 branch commits 或 diff 為依據。
- 團隊指南不存在時停止產出。
- diff 以刪除為主（刪除行數佔比 > 70%），且 `git log` 近期有與被刪程式碼對應的 `feat` 或 `fix` 時，類型依 CONTRIBUTING.md 的 type 表選擇，內文寫明移除了什麼。
- 宣稱通過 `npm run build` 或測試時，附上使用者或工作區提供的該次執行結果。
- 只產出文字供使用者複製貼上，commit 與 push 由使用者執行。

## 完整性檢查

- [ ] 已讀取 CONTRIBUTING.md 的 Commit 格式與 Pull Request 流程
- [ ] 輸出模式與 git 狀態相符
- [ ] commit message 的類型、scope 與 footer 符合 CONTRIBUTING.md，沒有 `Co-Authored-By`
- [ ] PR 描述包含做了什麼、為什麼、如何測試，標題取最高優先順序的變更類型
- [ ] 涉及 schema 變更時已標示 migration 與備份相容性
- [ ] 內容只描述實際存在於 diff 或 commits 中的變更
