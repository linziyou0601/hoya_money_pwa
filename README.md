# Hoya Money

Hoya Money 是可以安裝、離線使用的記帳 PWA，中文名稱是 Hoya 記帳，帳本畫成一座會長大的 3D 島嶼，資料只放在使用者的裝置與他自己選的儲存的地方。

<br>

## 目錄

- [Hoya Money](#hoya-money)
  - [目錄](#目錄)
  - [功能特色](#功能特色)
  - [支援範圍](#支援範圍)
  - [技術堆疊](#技術堆疊)
  - [建置](#建置)
  - [安裝](#安裝)
  - [專案結構](#專案結構)
  - [架構](#架構)
  - [使用方式](#使用方式)
  - [功能限制](#功能限制)
  - [隱私權與安全權限](#隱私權與安全權限)
  - [版本與發行](#版本與發行)
  - [文件入口](#文件入口)
  - [致謝](#致謝)
  - [贊助](#贊助)
  - [授權](#授權)

<br>

## 功能特色

應用程式打開時是帳本畫成的島嶼，帳戶是地，收入與支出是進出港的船，淨值跨過梯子上的一級時島嶼進入下一個時代。下圖是島嶼與面板的畫面：

![Hoya Money 的島嶼與面板](docs/images/app.png)

島嶼之外的每一頁是完整的記帳工具，主要的功能如下：

- 複式記帳：每一筆明細寫從哪一個科目來、到哪一個科目去，種類由兩端是帳戶或分類決定
- 科目樹、多種單位與歸帳的單位，外幣、股票與加密貨幣照每一天的價格換算
- 規則：會重複的交易照週期產生每一期，可以分階段，數字可以寫成算式與入帳時填的參數
- 鏡頭：存下來的問題，篩選、期間、分段、分組、算式與判定，畫成表、圖、燈號與偏離尺，排進面板與任務追蹤
- 市場：價格、K 線與均線、布林通道、RSI、MACD、KD 這幾種技術指標與燈號
- 島嶼與進展：時代、燈塔、旗、迷霧、任務、成就卡與科技樹，32 種建築風格與 10 種島主
- 同步與備份：這個瀏覽器、本機的資料夾、GitHub 的私有 repo、Google 雲端硬碟或自訂的服務
- 轉移到其他裝置：整本帳加密成一段字，另外輸入轉移碼
- 給 AI 的工具：瀏覽器的 WebMCP 與本地的 MCP 伺服器
- 百科：應用程式裡的一本書，每一頁一張用真的元件畫的圖
- 玻璃與海圖紙兩種表面，漲跌與收支的顏色可以對調
- 正體中文、简体中文、English

<br>

## 支援範圍

本專案是開源的個人記帳工具，目前提供下列環境與功能：

| 項目 | 範圍 |
|---|---|
| 裝置 | 手機、平板與桌機，畫面照視窗的寬換成三種排法 |
| 瀏覽器 | 支援 IndexedDB、Web Crypto 與 WebGL 的瀏覽器 |
| 安裝 | PWA，安裝之後由應用程式那一頁開始，離線時讀快取的每一個檔 |
| 語言 | 正體中文、简体中文、English，沒有選過時照瀏覽器的偏好 |
| 網址 | `/` 主頁、`/privacy` 隱私權政策、`/terms` 服務條款、`/app` 應用程式 |

<br>

## 技術堆疊

每一類用到的技術與它的責任如下：

| 類別 | 技術 | 責任 |
|---|---|---|
| 畫面 | Vue 3、Vue Router、Tailwind CSS v4 | 元件、四條路由、設計變數與 utility |
| 狀態 | Pinia | 包住頁面的狀態機，事件依序換成下一個狀態 |
| 語系 | vue-i18n | 正體中文、简体中文、English |
| 3D | three | 島嶼、島主、建築與縮圖 |
| 計算 | decimal.js、rrule | 十進位的四則與次方、規則的週期 |
| 儲存 | IndexedDB、File System Access API、GitHub contents API、Google Drive API | 本裝置那一筆與每一種儲存的地方 |
| PWA | vite-plugin-pwa | 安裝、離線快取與自動更新 |
| AI | WebMCP、MCP TypeScript SDK | 瀏覽器裡的工具與本地的 MCP 伺服器 |
| 建置 | Vite、TypeScript、vue-tsc | 開發伺服器、建置與型別檢查 |
| 驗證 | Vitest、Playwright、ESLint、oxlint、Prettier、`scripts/` | 單元測試、端對端、lint、格式與寫法的檢查 |

<br>

## 建置

自行建置時，取得原始碼後在根目錄執行下列指令，產物是 `dist/` 的靜態檔。建置需要 Node `^22.18.0` 或 `>=24.12.0`，開發伺服器與每一個指令見 [開發環境](CONTRIBUTING.md#開發環境)：

```bash
npm install
npm run build
```

<br>

## 安裝

依取得的方式選擇：

| 管道 | 方式 |
|---|---|
| 網站 | 打開維護者部署的網站，按「開始使用」進入應用程式 |
| 安裝成 PWA | 在瀏覽器的選單選擇安裝或加入主畫面 |
| 自己部署 | fork 之後由 GitHub Actions 部署到自己的 GitHub Pages，設定見 [GitHub Actions](CONTRIBUTING.md#github-actions) |

### 第一次打開

第一次打開時開一本照語系的新帳，最上層是資產、負債、收入與支出，接著打開「開始使用」。帳本先存在這個瀏覽器，到「同步與備份」選一個儲存的地方之後，其他裝置才讀得到同一本帳。

### 更新

PWA 在背景下載新版，下次打開時自動換成新版。帳本存在本裝置與儲存的地方，更新不動帳本。

<br>

## 專案結構

每一個資料夾的責任如下：

| 位置 | 責任 |
|---|---|
| `src/types/` | 每一個匯出的型別 |
| `src/constants/` | 固定的清單與數值：市場、內建的鏡頭、成就卡、梯子、科技樹、色票、網站與給 AI 的工具 |
| `src/locales/` | 三種語言的字與百科每一章的內容 |
| `src/utils/` | 純函式：帳本、鏡頭、規則與寫入、檔案與同步、島嶼與進展，與零件、元件、區塊、頁面的屬性 |
| `src/assets/` | 設計變數、場景的色與圖示的資料 |
| `src/scene/` | three 的島嶼、建築、島主與縮圖 |
| `src/composables/` | 和 Vue 綁在一起的共用邏輯 |
| `src/components/` | 零件、元件、區塊、一頁裡的每一段、場景的元件與頁面框 |
| `src/services/` | 和外面的往來：本裝置的儲存、儲存的地方、資料源、轉移、WebMCP、流量分析 |
| `src/stores/` | Pinia 的應用程式狀態 |
| `src/views/`、`src/router/` | 四條路由與它們的頁面 |
| `src/__fixtures__/` | 測試的資料與共用的準備 |
| `mcp/` | 本地的 MCP 伺服器 |
| `e2e/` | Playwright 的端對端測試 |
| `scripts/` | 寫法的檢查與色票、圖示的產生 |
| `public/` | favicon 與 PWA 的圖示 |
| `docs/` | hoya 開放介面的規格與 README 的圖 |
| `dist/`、`mcp/dist/` | 建置產物，排除於版本控制 |

<br>

## 架構

畫面只畫屬性、送出事件，判斷與計算都在 `src/utils/` 的純函式。`useAppStore` 把事件依序交給狀態機，狀態機交出下一個狀態，store 再負責存進本裝置、接上儲存空間與問資料源這些副作用。給 AI 的工具送出和畫面相同的事件。下圖是依賴的方向：

```mermaid
flowchart LR
    VIEW["views / components"] -->|事件| STORE["stores/app.ts"]
    TOOLS["WebMCP、mcp/"] -->|事件| STORE
    STORE --> MACHINE["utils/pages 狀態機與每一頁"]
    MACHINE --> WIDGETS["utils/widgets、utils/blocks"]
    MACHINE --> WRITE["utils/write 檢查與寫入"]
    MACHINE --> FILE["utils/file 檔案與同步"]
    WIDGETS --> WORLD["utils/world 島嶼與進展"]
    WIDGETS --> LENS["utils/lens 鏡頭"]
    WORLD --> LENS
    WRITE --> LEDGER["utils/ledger 帳本"]
    LENS --> LEDGER
    STORE --> SERVICES["services 儲存、資料源、轉移"]
    STORE -->|屬性| VIEW
```

### 狀態的變化

應用程式的狀態是一個值，換了狀態之後由 `screenOf` 算出整個畫面，過一下子把本機的那一份與憑證存進本裝置的 IndexedDB。下圖是記一筆的時序：

```mermaid
sequenceDiagram
    participant View as AppScreen
    participant Store as useAppStore
    participant Machine as run
    participant Write as 寫入
    participant Device as IndexedDB
    View->>Store: 事件與從哪一塊來
    Store->>Machine: 目前的狀態與事件
    Machine->>Write: 動作
    Write-->>Machine: 新的帳本或帶位置的問題
    Machine-->>Store: 下一個狀態
    Store-->>View: screenOf 算出的畫面
    Store->>Device: 本機的那一份與憑證
```

### 檔案與同步

帳本、島嶼的狀態、畫面的選擇與記下來的價格存在同一個檔案，本裝置、儲存的地方、備份與匯出的都是它。同步比對整份檔案的雜湊：只有一邊修改時整份採用那一邊，兩邊都修改時由人選一邊，被換掉的那一邊先存成備份。

### 市場與價格

每一個指到市場的單位每一天的價格記在檔案裡，帳本的換算只讀它，離線時一樣能換算。打開、回到這一頁與換了一天時，向資料源補問缺的那幾天。K 棒只在市場與單位那一頁打開時向資料源即時問，不存進檔案。

### 給人看的字

核心交出語系的鍵與代進去的值，元件、區塊與頁面的純函式照語系換成字，所以每一層的純函式都能在 Node 測試。

<br>

## 使用方式

### 開始使用

第一次使用照下列步驟：

1. 打開應用程式，照「開始使用」建好帳戶與分類。
2. 按導覽的記一筆，填數字、從與到。
3. 在「單位與資料源」加入外幣或股票，啟用要用的資料源。
4. 在「同步與備份」選一個儲存的地方，其他裝置選同一個地方或用轉移接上。
5. 按導覽的百科或 `?` 看每一個功能的說明。

### 儲存的地方

在「同步與備份」那一頁選帳本放在哪裡。每一種都存最新的一份與每一份備份，寫入時比對讀到的記號，內建的地方備份最多留 20 份：

| 儲存的地方 | 要準備的 | 檔案的位置 |
|---|---|---|
| 這個瀏覽器 | 不用設定，還沒選時用它 | IndexedDB 的另一個資料庫 |
| 本機的檔案 | 選一個資料夾 | 資料夾裡的 `hoya-money.json` 與 `backups/` |
| GitHub | 自己的私有 repo，與能讀寫它的內容的 fine-grained 權杖 | repo 根的 `hoya-money.json` 與 `backups/` |
| Google 雲端硬碟 | 用 Google 帳號登入，範圍是 `drive.file`；網站沒有設定用戶端 ID 時填自己的 | 雲端硬碟最上層的 `Hoya` 資料夾 |
| 自訂 | 照 [hoya 開放介面](docs/open-api.md) 的服務的網址，與服務要的金鑰或登入 | 照服務自己的存法 |

### 資料源

在「單位與資料源」那一頁啟用資料源、調整詢問的順序，同一個市場照順序問，採用第一個合格的回答：

| 市場 | 內建的資料源 | 要準備的 |
|---|---|---|
| 法定貨幣 | Frankfurter | 不用，網址可以換成自己架的同一套服務 |
| 台灣股市 | 證交所、鉅亨、FinMind | FinMind 用自己的金鑰 |
| 美國股市與指數 | 鉅亨、Alpha Vantage | Alpha Vantage 用自己的金鑰 |
| 加密貨幣 | Binance、Coinbase、Kraken、CoinGecko | 不用 |
| 服務自己宣告的市場 | 照 [hoya 開放介面](docs/open-api.md) 的服務 | 服務的網址，與服務要的金鑰或登入 |

### 轉移到其他裝置

在「同步與備份」那一頁按「轉移到其他裝置」，本裝置那一筆連同金鑰與選的儲存的地方加密成一段字，經剪貼簿或檔案帶到另一台裝置。另一台裝置按「從其他裝置接收」，貼上內容或選檔，再另外輸入轉移碼，本裝置那一份先存成備份再整份換成收到的。轉移的內容十分鐘後過期。

### 給 AI 的工具

瀏覽器有 `document.modelContext` 時，打開 `/app` 就登記每一個工具，瀏覽器裡的 AI 代理直接操作開著的應用程式。Claude Code、Claude Desktop 與其他接 MCP 的工具用本地的 MCP 伺服器，讀寫和應用程式同一個本機的資料夾或 GitHub 的私有 repo，建置與設定見 [mcp/README.md](mcp/README.md)。

### 自訂的服務

自己架資料源或儲存的地方時，照 [docs/open-api.md](docs/open-api.md) 的 hoya 開放介面做一個 HTTPS 的服務，填進表單的網址再按「檢查服務」。服務可以宣告自己的市場，驗證的方式是不用驗證、金鑰或 OAuth2 登入。

<br>

## 功能限制

功能受到瀏覽器的 API 與第三方服務限制，下表說明目前的狀態與原因：

| 功能 | 狀態與原因 |
|---|---|
| 本機的檔案 | 要能選資料夾的瀏覽器，不能選時表單不列這一種；重新打開之後要再允許一次資料夾的權限 |
| WebMCP | 瀏覽器有 `document.modelContext` 時才登記工具 |
| Google 雲端硬碟 | 網站要設定 OAuth 用戶端 ID，沒有設定時使用者填自己的 |
| K 線 | 打開市場或單位那一頁時向資料源即時問，離線或資料源答不出來時寫原因 |
| 3D 的島嶼 | 瀏覽器給不出 WebGL 時寫「本裝置畫不出場景」，其餘的功能照常 |

<br>

## 隱私權與安全權限

這個網站沒有伺服器，不保存任何人的帳本。帳本、畫面的選擇與島嶼的進展存在同一個檔案，放在本裝置與使用者自己選的儲存的地方，金鑰與權杖只存在本裝置。設定裡的「刪除所有資料」刪掉這個網站在本裝置的每一個資料庫，回到第一次打開的樣子。下表是每一種資料放在哪裡、什麼時候離開裝置：

| 資料 | 放在哪裡 | 離開裝置的時候 |
|---|---|---|
| 本機的那一份 | 本裝置的 IndexedDB | 同步與備份時寫到選的儲存的地方 |
| 金鑰、權杖與選的儲存的地方 | 本裝置的 IndexedDB | 轉移到其他裝置時，用轉移碼加密 |
| 記下來的價格 | 檔案裡，隨著檔案同步 | 向資料源問價格時送出市場與代號 |
| K 棒 | 記憶體，不保存 | 打開市場或單位那一頁時向資料源問 |
| 流量 | - | 部署設定有 GA4 的評估 ID 時載入 Google Analytics 4，只送頁面瀏覽 |

應用程式用到的瀏覽器權限都由使用者的操作觸發：

| 權限 | 使用時機 | 用途 |
|---|---|---|
| 資料夾的讀寫 | 選本機的檔案當儲存的地方 | 讀寫那一個資料夾的 `hoya-money.json` 與 `backups/` |
| 剪貼簿 | 轉移時按複製 | 把加密的轉移內容放進剪貼簿 |
| Google 帳號 | 連結 Google 雲端硬碟 | 範圍是 `drive.file`，只讀寫這個應用程式建的檔 |
| 彈出的視窗 | 登入 Google 雲端硬碟或自訂的服務 | 在服務自己的頁面登入，權杖只存在本裝置 |

<br>

## 版本與發行

版本照語意化版本，以 `vX.Y.Z` 的 tag 標記，部署由 GitHub Actions 建置到 GitHub Pages，完整流程見 [版本與發行](CONTRIBUTING.md#版本與發行)。

<br>

## 文件入口

每一份文件的職責與閱讀者如下：

| 文件 | 職責 | 閱讀者 |
|---|---|---|
| [README.md](README.md) | 產品、支援範圍、技術堆疊、專案結構、架構、安裝與使用、隱私 | 使用者與開發者 |
| [DESIGN.md](DESIGN.md) | 視覺、版面、元件與互動 | UI 開發者 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 每種工作的步驟、程式寫法、驗證、分支、commit 與發行 | 貢獻者 |
| [AGENTS.md](AGENTS.md) | 文件權威順序、主題權威來源、鐵律與工作流入口 | AI agent 與維護者 |
| [THIRD_PARTY.md](THIRD_PARTY.md) | 第三方程式、字型、圖示與商標的來源及授權 | 維護者與發佈者 |
| [docs/open-api.md](docs/open-api.md) | hoya 開放介面的規格 | 自己架資料源或儲存的地方的人 |
| [mcp/README.md](mcp/README.md) | 本地的 MCP 伺服器的工具、建置與設定 | 使用 AI 工具的人 |

<br>

## 致謝

本專案使用下列開源專案與公開服務的成果，感謝作者與維護者。完整的來源與授權請參閱 [THIRD_PARTY.md](THIRD_PARTY.md)。

- [Vue](https://github.com/vuejs/core)、[Pinia](https://github.com/vuejs/pinia)、[vue-i18n](https://github.com/intlify/vue-i18n)：畫面、狀態與語系。
- [three.js](https://github.com/mrdoob/three.js)：3D 的島嶼。
- [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)：設計變數與 utility。
- [Phosphor Icons](https://github.com/phosphor-icons/core)：介面的圖示。
- [獅尾圓體 Swei Gothic](https://github.com/max32002/swei-gothic)：介面的字型。
- [Frankfurter](https://frankfurter.dev)、證交所、鉅亨、FinMind、Alpha Vantage、Binance、Coinbase、Kraken、CoinGecko：內建的資料源。

<br>

## 贊助

覺得 Hoya Money 好用的話，歡迎到 [Portaly](https://portaly.cc/linziyou/support) 贊助維護者，手機掃描下面的 QR code 也能打開：

<a href="https://portaly.cc/linziyou/support"><img src="docs/images/sponsor.png" alt="Portaly 的 QR code" width="160"></a>

<br>

## 授權

程式以 MIT 授權釋出，全文請參閱 [LICENSE](LICENSE)。第三方程式、字型、圖示與銀行、支付品牌的商標的來源及使用條件請參閱 [THIRD_PARTY.md](THIRD_PARTY.md)。
