# Hoya 記帳的本地 MCP 伺服器

讓 Claude Code、Claude Desktop 與其他接 MCP 的工具讀寫放在本機的資料夾或 GitHub 私有 repo 裡的 Hoya 記帳的帳本，手機上的應用程式同步之後看得到 AI 記的帳。

<br>

## 工具

工具的定義與做的事和瀏覽器的 WebMCP 共用同一份，定義在 `src/constants/webmcp.ts`，做的事在 `src/services/webmcp.ts`。寫入和在畫面上動手走同一個頁面的狀態機與寫入的檢查，檢查不通過時交回帶位置的問題，帳本不動。清空記帳資料、刪除所有資料、還原備份、轉移到另一台裝置與金鑰、權杖留給人在應用程式裡做，工具的說明也寫著這一句：

| 工具 | 做什麼 |
|---|---|
| `read_ledger_summary` | 今天、歸帳的單位、每一個科目、單位與鏡頭，交易與規則的數量 |
| `describe_formats` | 每一種東西存下來的欄位、鏡頭的寫法與每一個參數的種類、算式的函式與讀得到的名稱 |
| `read_item` | 一筆交易、科目、單位、資料源、規則、鏡頭或帳本的設定的全部內容 |
| `search_entries` | 照備註的字、科目、標籤與期間找交易，新的在前，一次一頁 |
| `list_rules` | 每一條規則與它到期、預計的每一期，入帳時記下的明細 |
| `read_lens_result` | 一個鏡頭的結果 |
| `evaluate_lens` | 不存檔的鏡頭的結果，寫法不合時交回檢查的問題 |
| `read_prices` | 一個單位在一段期間每一天的價格與換成另一個單位的值 |
| `record_entry` | 記一筆交易 |
| `write_item` | 新增、修改、刪除一樣東西，併入科目、標籤改名、刪除標籤 |
| `realize_period` | 規則到期的一期入帳 |
| `sync_now` | 現在同步 |
| `make_backup` | 現在存一份備份 |

<br>

## 讀寫的地方

讀寫的地方由環境變數決定，用應用程式既有的儲存空間：最新的一份是 `hoya-money.json`，記號不符時寫不進去，每一份備份是 `backups/` 底下的一個檔，和應用程式選同一個地方時兩邊同步的是同一份。有 `HOYA_FOLDER` 時用本機的資料夾，沒有時用 GitHub 的 repo 與權杖，權杖由環境變數給，伺服器不把它寫進任何檔：

| 環境變數 | 值 |
|---|---|
| `HOYA_FOLDER` | 本機的資料夾的路徑，和應用程式的「本機的檔案」選同一個資料夾 |
| `HOYA_GITHUB_REPO` | GitHub 的私有 repo，寫成 `owner/name` |
| `HOYA_GITHUB_TOKEN` | fine-grained 權杖，要能讀寫那一個 repo 的內容 |

伺服器是一台自己的裝置，寫進檔案的裝置名稱是「AI 代理」：

- **打開**：同步一次，由最新的一份開始；地方是空的時上傳一本新的帳，和應用程式第一次打開的那一本相同；連不上或讀不出來時起不來，原因寫在標準錯誤
- **叫工具之前**：同步一次，讀到手機剛同步的修改
- **寫入之後**：同步一次，交回的結果帶著應用程式說的話與同步的狀態
- **兩邊都修改了**：採用其他裝置的版本，伺服器自己的那一份先存成備份，人的修改留在最新的一份

<br>

## 安裝

伺服器是打包好的一個檔 `hoya-money-mcp.mjs`，執行時只要 Node `^22.18.0` 或 `>=24.12.0`。由這個 repo 的 [Releases](https://github.com/linziyou0601/hoya_money_pwa/releases) 下載最新版本附的那一個檔，放在固定的位置，下面的設定用它的絕對路徑。要用自己改過的程式時在 repo 的根目錄建置，產物是 `mcp/dist/hoya-money-mcp.mjs`：

```bash
npm install
npm run build:mcp
```

<br>

## 在 Claude Code 設定

本機的資料夾用 `claude mcp add` 加進來，`--scope user` 讓每一個專案都用得到，設定好之後在 Claude Code 裡用 `/mcp` 看伺服器連上了沒有：

```bash
claude mcp add hoya-money --scope user \
  --env HOYA_FOLDER=/path/to/ledger-folder \
  -- node /path/to/hoya-money-mcp.mjs
```

GitHub 的權杖放在 shell 的環境變數，在專案的 `.mcp.json` 用 `${HOYA_GITHUB_TOKEN}` 讀，權杖不進設定檔：

```json
{
  "mcpServers": {
    "hoya-money": {
      "command": "node",
      "args": ["/path/to/hoya-money-mcp.mjs"],
      "env": {
        "HOYA_GITHUB_REPO": "owner/name",
        "HOYA_GITHUB_TOKEN": "${HOYA_GITHUB_TOKEN}"
      }
    }
  }
}
```

<br>

## 在 Claude Desktop 設定

設定檔在 macOS 是 `~/Library/Application Support/Claude/claude_desktop_config.json`，Windows 是 `%APPDATA%\Claude\claude_desktop_config.json`，加上一個伺服器之後重新打開 Claude Desktop，找不到 `node` 時 `command` 寫成 `which node` 印出的絕對路徑：

```json
{
  "mcpServers": {
    "hoya-money": {
      "command": "node",
      "args": ["/path/to/hoya-money-mcp.mjs"],
      "env": { "HOYA_FOLDER": "/path/to/ledger-folder" }
    }
  }
}
```

Claude Desktop 的設定檔不讀 shell 的環境變數，GitHub 的權杖在 macOS 放進鑰匙圈，由啟動的指令讀出來，權杖不進設定檔：

```bash
security add-generic-password -s hoya-money -a github -w
```

```json
{
  "mcpServers": {
    "hoya-money": {
      "command": "/bin/sh",
      "args": [
        "-c",
        "HOYA_GITHUB_TOKEN=\"$(security find-generic-password -s hoya-money -a github -w)\" exec node /path/to/hoya-money-mcp.mjs"
      ],
      "env": { "HOYA_GITHUB_REPO": "owner/name" }
    }
  }
}
```

<br>

## 測試

伺服器的測試在 `mcp/src/__tests__/`，和應用程式的單元測試一起跑：

```bash
npx vitest run mcp/src
```
