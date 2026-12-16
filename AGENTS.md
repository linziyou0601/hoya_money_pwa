# AGENTS.md

本檔是 Hoya Money 給 AI 與維護者的入口頁，定義文件的權威順序、各主題的權威來源、鐵律與每種任務的入口。

<br>
<br>
<br>


---
# 文件權威順序

文件互相衝突時，依下表取順序在前者，每一份的職責見 [README 的文件入口](README.md#文件入口)。文件與程式不一致時，外觀與互動以 [DESIGN.md](DESIGN.md) 為準修正程式，其餘行為以原始碼與測試為準更新文件：

| 優先順序 | 文件 |
|---:|---|
| 1 | [AGENTS.md](AGENTS.md) |
| 2 | [DESIGN.md](DESIGN.md) |
| 3 | [README.md](README.md) |
| 4 | [CONTRIBUTING.md](CONTRIBUTING.md) |
| 5 | [docs/open-api.md](docs/open-api.md) |
| 6 | [mcp/README.md](mcp/README.md) |
| 7 | [package.json](package.json) |
| 8 | [THIRD_PARTY.md](THIRD_PARTY.md) |

<br>
<br>
<br>


---
# 主題權威來源

行為的權威是原始碼，下表是每一個主題的原始檔：

| 主題 | 權威來源 |
|---|---|
| 設計變數 | [main.css](src/assets/main.css) |
| 型別 | `src/types/` |
| 帳本的格式 | [ledger.ts](src/types/ledger.ts)、[saveFile.ts](src/utils/file/saveFile.ts) |
| 帳本的書、換算與過帳 | [book.ts](src/utils/ledger/book.ts)、[posting.ts](src/utils/ledger/posting.ts) |
| 寫入與檢查 | [write.ts](src/utils/write/write.ts)、[check.ts](src/utils/write/check.ts) |
| 規則的每一期 | [rule.ts](src/utils/write/rule.ts) |
| 鏡頭的寫法、算式與求值 | [lensSpec.ts](src/utils/lens/lensSpec.ts)、[formula.ts](src/utils/lens/formula.ts)、[evaluator.ts](src/utils/lens/evaluator.ts)、[valueKind.ts](src/utils/lens/valueKind.ts) |
| 內建的鏡頭、燈號與 K 線的指標 | [builtinLenses.ts](src/constants/builtinLenses.ts)、[kline.ts](src/constants/kline.ts) |
| 島嶼與進展 | [world.ts](src/utils/world/world.ts)、[ladder.ts](src/utils/world/ladder.ts)、[tech.ts](src/utils/world/tech.ts)、[unlock.ts](src/utils/world/unlock.ts) |
| 市場、資料源與記下來的價格 | [market.ts](src/utils/ledger/market.ts)、[keptMarket.ts](src/services/keptMarket.ts)、[builtinPlugs.ts](src/services/builtinPlugs.ts) |
| 同步與備份 | [sync.ts](src/utils/file/sync.ts)、[device.ts](src/utils/file/device.ts) |
| 儲存的地方 | [builtinStores.ts](src/services/builtinStores.ts)、`src/services/spaces/` |
| 本裝置那一筆 | [deviceStore.ts](src/services/deviceStore.ts) |
| 跨裝置的轉移 | [transfer.ts](src/services/transfer.ts) |
| 應用程式的狀態與事件 | [app.ts](src/utils/pages/app.ts)、[app.ts](src/stores/app.ts) |
| 每一頁、表單與視窗 | [panels.ts](src/utils/pages/panels.ts)、[forms.ts](src/utils/pages/forms.ts)、[dialogs.ts](src/utils/pages/dialogs.ts)、[sheet.ts](src/utils/pages/sheet.ts) |
| 給 AI 的工具 | [webmcp.ts](src/constants/webmcp.ts)、[webmcp.ts](src/services/webmcp.ts)、[mcp/README.md](mcp/README.md) |
| hoya 開放介面 | [docs/open-api.md](docs/open-api.md)，檢查在 [openApi.ts](src/utils/pages/openApi.ts) |
| 語系 | [index.ts](src/locales/index.ts)，型別的來源是 `src/locales/zh-TW/` |
| 百科的內容與插圖 | `src/locales/zh-TW/handbook/`、[handbook.ts](src/utils/pages/handbook.ts) |
| 網站的路徑、主頁與條款 | [site.ts](src/constants/site.ts)、[landing.ts](src/constants/landing.ts)、[index.ts](src/router/index.ts) |
| 3D 的場景 | `src/scene/` |
| 用字、註解、測試與骨架的檢查 | [checkWords.ts](scripts/checkWords.ts)、[checkComments.ts](scripts/checkComments.ts)、[checkTests.ts](scripts/checkTests.ts)、[checkSkeleton.ts](scripts/checkSkeleton.ts) |
| PWA 與建置 | [vite.config.ts](vite.config.ts) |

<br>
<br>
<br>


---
# 鐵律

修改這個 repo 時每一條都要遵守：

| 領域 | 規則 |
|---|---|
| 分層 | 下層不 import 上層，判斷與計算放在 `src/utils/`，元件只收屬性、發事件 |
| 型別 | 每一個匯出的型別在 `src/types/`，核心的型別只有一份 |
| 狀態 | 應用程式的狀態只由 `src/utils/pages/app.ts` 的狀態機改，瀏覽器的 API 由設定交進來 |
| 給人看的字 | 核心交出語系的鍵與值，畫面照語系換成字，三份語系同一組鍵 |
| 資料的歸屬 | 帳本只放在使用者的裝置與他自己選的儲存的地方，這個網站不提供預先設定的服務、金鑰與 OAuth 設定 |
| 留在本裝置 | 金鑰、權杖、選的儲存的地方與同步自己的記錄留在本裝置，其餘的設定存在檔案裡隨著同步 |
| AI 的界線 | 給 AI 的工具不做清空、刪除所有資料、還原備份與轉移，也不碰金鑰與權杖 |
| 綠地 | repo 只放這個應用程式自己的東西，沒有其他應用程式的格式與轉換、相容的分支、做一半的功能與描述經過的註解 |
| 測試 | 該有測試的檔都有測試，測試不連外面的網路 |
| 來源與授權 | 新加的第三方程式、字型、圖示與商標記錄在 [THIRD_PARTY.md](THIRD_PARTY.md) |
| 現況 | 文件與註解寫現在的行為，變更的經過寫在 commit message 與 PR 描述 |
| 提交 | 維護者明確要求時才 stage、commit、push、merge、stash 或 reset，使用者的資料不刪除 |
| 發行 | 版本、標籤、部署設定與對外發佈由維護者明確要求後執行 |

<br>
<br>
<br>


---
# 工作流入口

每一種工作的步驟、驗證與提交在 [CONTRIBUTING.md](CONTRIBUTING.md)，一種工作一節，由它的目錄進去；動到外觀時另外照 [DESIGN 的新頁面的檢查清單](DESIGN.md#新頁面的檢查清單)。
