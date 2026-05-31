---
name: rule-documentation
description: 文件撰寫規範，適用於本專案的 Markdown 文件（README、AGENTS、CONTRIBUTING、DESIGN、其他 .md）。當撰寫或修改 `.md` 文件時套用，即使使用者未明確提及文件規範。
---

# 文件撰寫規範

## 用途

確保本專案所有 Markdown 文件在結構、用語、完整性與路徑引用上維持一致。不一致的文件會讓後續 agent 或協作者浪費時間重新確認哪份是正確版本。

| 上下文 | 必要性 | 說明 | 預設值 |
|------|------|------|--------|
| `files` | 自動 | 正在撰寫或修改的 `.md` 文件 | 從 git diff 偵測 |

## 參考文件

開始前先確認下表；下列檔案路徑須存在並讀取。

| 參考 | 讀取條件 | 說明 |
|------|---------|------|
| [README.md](../../../README.md) | 每次必讀 | 專案介紹、架構分層、資料模型 |
| [AGENTS.md](../../../AGENTS.md) | 每次必讀 | 文件權威順序、主題權威來源、鐵律 |
| [CONTRIBUTING.md](../../../CONTRIBUTING.md) | 每次必讀 | 開發流程、commit 格式、發版 |
| [DESIGN.md](../../../DESIGN.md) | 涉及視覺 / 元件時必讀 | 視覺設計系統 |

## 指示

### 對齊既有結構

撰寫或修改內容時，優先對齊同目錄既有文件的結構、術語與排版，不要自行發明另一套風格。目的是讓讀者憑目錄脈絡就能快速理解文件位置，而不是每篇都像不同作者寫的。

### 標題結構與分隔

- 標題層級使用 `H1 -> H2 -> H3`，不跳層
- 避免 `H4`；若需要四級標題，改用 `**粗體標題**` 搭配表格或清單
- 每個檔案只有一個 H1
- H1 下接一句話描述，說明此檔案的用途
- 相鄰 `H2` 之間統一用「空行 + `<br>` + 空行」分隔：

```markdown
## 區塊 A

內容

<br>

## 區塊 B
```

- 不要為了看起來像模板而到處堆疊無意義空白，但也不要把多個大章節壓得過於緊密

`.claude/skills/` 下的 SKILL.md 與 reference 檔豁免 `<br>` 規則，因為它們是 agent 指令檔，不在閱讀模式中呈現。

### 格式慣例

- 表格用於比較、欄位列表與結構化資料，且必須有表頭
- 表格儲存格空白填 `-`，不留空
- 表格儲存格內換行使用 `<br>`
- 程式碼區塊要指定語言，例如 `ts`、`vue`、`json`、`bash`、`markdown`
- 連結使用 Markdown 格式 `[text](path)`，不使用裸 URL
- 不使用 em dash `—`、en dash `–` 或雙連字號 `--`，用逗號、分號、括號或 ` - ` 取代
- 不在一般文字中使用 box-drawing 字元（U+2500 `─`），用 `-` 取代；但 code block 內的製表符（樹狀圖、wireframe）可以使用
- 不使用 AI 偏好的花哨符號當作結構裝飾（如 `✨`、`🎯`、`📌`）

### 最終文件寫法

所有文件都必須讀起來像可交付的最終文件，而不是聊天補丁。

禁止：

- 「原本」「之前」「這次修改」「改成」「調整為」「AI 調整」
- before / after 描述
- 對話痕跡
- `[TODO]`、`[TBD]`、`[placeholder]`

例外只有明確屬於版本記錄、變更紀錄或 changelog 的欄位。

### 完整性

- 不用 `...`、`…`、`等等`、`etc.` 省略應列出的內容
- 表格、列表、欄位定義都應完整列出
- 若被要求列出受影響檔案，要逐一列出完整路徑，不用目錄層摘要代替
- 重寫或搬移文件時，不可默默丟失原文資訊
- 若刻意移除內容，應明確寫出理由
- 搜尋無結果時，至少嘗試一種替代方式（擴大搜尋範圍、部分名稱、上層目錄、換用不同工具）再結論不存在

### 不寫可從 codebase 推導的計數

文件中**禁止**寫出可從程式碼直接讀出的計數，因為這類資訊會隨 codebase 演進而過時：

- 禁：「N 張 Drizzle 表」「M 個 composable」「P 個 page」「Q 個 orb」之類的具體數字
- 可：「所有 Drizzle 表」「所有 composable」「多個 orb」之類的限定詞
- 例外：設定值（如 Node 版本、重試次數、輪詢間隔、PWA `start_url`）可寫，因為是 spec，不是統計

判斷原則：這個數字若加一個檔案就會變嗎？若是，就是統計，不寫；若不會（是預設設定或合約），可寫。

### 專案特定規則

- 主文使用正體中文，用語採台灣用語（i18n 內容除外，那是給 app 用的）
- 技術識別子、檔名、路徑、程式碼、指令保留英文
- README / AGENTS / CONTRIBUTING / DESIGN 四份檔的內容分工明確：

| 文件 | 承擔 |
|------|------|
| README | 專案介紹、技術棧、架構分層、資料模型、啟動流程、雲端備份、CI / CD |
| AGENTS | 文件權威順序、主題權威來源、鐵律、工作流入口 |
| CONTRIBUTING | 分支規範、PR 流程、新增功能模式、commit 格式、發版流程 |
| DESIGN | 視覺設計系統（color / typography / component / layout / depth） |

新增主題時對應到正確的檔，不混寫。

### 易漏細節

- 新增或改寫文件時，確認引用路徑與專案現況一致
- 若文件提到 i18n / database / composable / component / nuxt config，應與真實程式結構一致
- 不引用已不存在的 skill、目錄或文件
- 文件權威順序衝突時，依 AGENTS.md 「文件權威順序」表判斷

## 防幻覺

- 引用檔案路徑前，先確認該檔案實際存在
- 引用 skill 名稱前，先確認 `.claude/skills/` 中有對應 skill
- 若不確定某路徑或名稱是否仍有效，先搜尋確認再寫入文件
- 寫計數前停一下：這個數字是 spec 還是統計？若是統計（會過時）不寫

## Reviewability Hooks

### 適用檔案 glob

- `README.md`、`AGENTS.md`、`CONTRIBUTING.md`、`DESIGN.md`
- `docs/**/*.md`（若有）
- 排除 `.claude/skills/**`（skill 自身 SKILL.md，不受本規則約束）
- 排除 `node_modules/**`、`.nuxt/**`、`.output/**`

### 條目編號對照

| 編號 | 段落 | 檢查主題 |
|---|---|---|
| DOC-ALIGN-01 | 對齊既有結構 | 新文件 / 修改優先對齊同目錄既有結構、術語、排版 |
| DOC-HEAD-01 | 標題結構與分隔 | H1 → H2 → H3 不跳層 |
| DOC-HEAD-02 | 標題結構與分隔 | 避免 H4；改用 `**粗體標題**` |
| DOC-HEAD-03 | 標題結構與分隔 | 每個檔案只有一個 H1，H1 下接一句話描述 |
| DOC-HEAD-04 | 標題結構與分隔 | 相鄰 H2 用「空行 + `<br>` + 空行」分隔 |
| DOC-FMT-01 | 格式慣例 | 結構化資料用 table，含表頭 |
| DOC-FMT-02 | 格式慣例 | 表格儲存格空白填 `-` |
| DOC-FMT-03 | 格式慣例 | 表格儲存格內換行用 `<br>` |
| DOC-FMT-04 | 格式慣例 | code block 指定語言（`ts` / `vue` / `json` / `bash` 等） |
| DOC-FMT-05 | 格式慣例 | 連結用 `[text](path)`；禁裸 URL |
| DOC-FMT-06 | 格式慣例 | 禁 em dash `—` / en dash `–` / 雙連字號 `--` |
| DOC-FMT-07 | 格式慣例 | 一般文字禁 box-drawing；code block 內可用 |
| DOC-FMT-08 | 格式慣例 | 禁 AI 花哨符號（emoji 裝飾） |
| DOC-FINAL-01 | 最終文件寫法 | 禁修補式語言（「原本」「之前」「這次修改」「改成」「調整為」） |
| DOC-FINAL-02 | 最終文件寫法 | 禁 before / after 描述、對話痕跡 |
| DOC-FINAL-03 | 最終文件寫法 | 禁 `[TODO]` / `[TBD]` / `[placeholder]`（版本 / 變更紀錄欄位例外） |
| DOC-COMP-01 | 完整性 | 禁用 `...` / `…` / `等等` / `etc.` 省略 |
| DOC-COMP-02 | 完整性 | 受影響檔案須以專案 root 完整路徑逐一列出 |
| DOC-COMP-03 | 完整性 | 搜尋無結果時至少嘗試一種替代方式才結論 |
| DOC-COUNT-01 | 不寫可從 codebase 推導的計數 | 禁寫檔案數量、條目數量；可寫設定值（時間、重試次數） |
| DOC-PROJ-01 | 專案特定規則 | 主文正體中文，台灣用語 |
| DOC-PROJ-02 | 專案特定規則 | 技術識別子、檔名、路徑、程式碼、指令保留英文 |
| DOC-PROJ-03 | 專案特定規則 | README / AGENTS / CONTRIBUTING / DESIGN 內容分工明確，不混寫 |
| DOC-PIT-01 | 易漏細節 | 引用 i18n / database / composable / component 時與真實程式結構一致 |
| DOC-PIT-02 | 易漏細節 | 不引用已不存在的 skill、目錄或文件 |
| DOC-PIT-03 | 易漏細節 | 衝突時依 AGENTS.md 「文件權威順序」判斷 |

### Anti-pattern 列舉

- 標題從 H1 跳到 H3（略過 H2）
- 使用 `#### Level 4` 而非 `**粗體標題**`
- 一個檔案有多個 H1
- H1 下無一句話描述
- 相鄰 H2 之間無 `<br>` 分隔（或用其他方式如 `---`）
- 正文含 em dash (`—`) 或 en dash (`–`) 或雙連字號 (`--`)
- 一般文字含 box-drawing 字元（`─`、`│` 等；code block 內允許）
- 連結用裸 URL（`https://example.com`）而非 `[name](url)`
- code block 開頭未標語言
- 正文含「原本」「之前」「此次修改」「更新為」「改成」「AI 調整」等修補式語言
- 正文含 `[TODO]`、`[TBD]`、`[placeholder]`（version 或 changelog 欄位除外）
- 受影響檔案以目錄級摘要取代逐檔列出
- 列舉用「等」、「etc.」、「and more」、`...`、`…` 跳過項目
- table / code block 用 `...` 省略
- 中文主文夾雜簡體字或非台灣用語（i18n 內容除外）
- 技術識別子被翻譯（例：應保留 `composable`、`schema`、`migration`）
- 文件中寫「N 張 Drizzle 表」「M 個 composable」這類可從 codebase 推導的具體計數
- README 寫了視覺 token / 元件規範（應在 DESIGN.md）
- AGENTS.md 寫了詳細的資料模型 / 啟動流程（應在 README.md）
- CONTRIBUTING.md 寫了視覺規範或架構介紹（應在 DESIGN.md / README.md）
- 引用 `.claude/skills/` 下已不存在之 skill
- 表格儲存格空白未填 `-`，直接留空

## 完成契約

- [ ] 無 patch-style 語言
- [ ] 無 `TODO`、`TBD`、placeholder
- [ ] 需要完整列舉的內容已完整列出
- [ ] 無可從 codebase 推導的計數
- [ ] 用語為正體中文與台灣用語
- [ ] 路徑、檔名、專案術語與目前 repo 一致
- [ ] 內容放在正確的檔（README / AGENTS / CONTRIBUTING / DESIGN 分工明確）
- [ ] 相鄰 H2 用「空行 + `<br>` + 空行」分隔
- [ ] 表格儲存格空白填 `-`
