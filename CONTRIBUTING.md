# 貢獻指南

修改這個 repo 時要改哪個檔案、照什麼步驟、怎麼驗證與提交，都寫在這裡。

<br>

## 目錄

- [貢獻指南](#貢獻指南)
  - [目錄](#目錄)
  - [內容分類](#內容分類)
  - [開發環境](#開發環境)
  - [建置與打包](#建置與打包)
  - [新增零件與元件](#新增零件與元件)
  - [修改頁面與狀態機](#修改頁面與狀態機)
  - [修改帳本的格式](#修改帳本的格式)
  - [修改鏡頭](#修改鏡頭)
  - [新增資料源](#新增資料源)
  - [新增儲存的地方](#新增儲存的地方)
  - [修改開放介面](#修改開放介面)
  - [修改給 AI 的工具](#修改給-ai-的工具)
  - [修改場景](#修改場景)
  - [修改翻譯](#修改翻譯)
  - [修改設計變數](#修改設計變數)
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
| 程式 | `src/`、`mcp/src/`、`scripts/`、`e2e/`、根目錄的設定檔 | 手寫，依 [程式寫法](#程式寫法)，修改後執行 [本機驗證](#本機驗證) |
| 語系 | `src/locales/` | 手寫，三份同一組鍵，依 [修改翻譯](#修改翻譯) |
| 色票 | `src/assets/main.css` 的色票那一段 | 由 `node scripts/buildPalette.ts` 照 `src/constants/palette.ts` 寫入，不手改，`npm run check:palette` 比對 |
| Phosphor 的圖示 | `src/assets/icons/phosphor.json` | 由 `node scripts/buildIcons.ts` 產生，寫成一行，不經過 Prettier |
| 銀行與支付品牌的圖示 | `src/assets/icons/hoya.json` | 手寫，名稱是 `hoya:` 開頭，來源與商標的條件記在 [THIRD_PARTY.md](THIRD_PARTY.md) |
| 測試的資料 | `src/__fixtures__/` | 手寫，資料不比骨架 |
| PWA 的圖示 | `public/` | 手寫，名稱與顏色照 [vite.config.ts](vite.config.ts) 的 manifest |
| 建置產物 | `dist/`、`mcp/dist/` | 由 `npm run build` 與 `npm run build:mcp` 產生，列入 `.gitignore` |
| 測試的產物 | `test-results/`、`playwright-report/` | 由 Playwright 產生，列入 `.gitignore` |
| 本機的設定 | `.env.local` | 照 `.env.example` 寫，列入 `.gitignore` |
| 文件 | 根目錄的 `.md`、`docs/`、`mcp/README.md` | 手寫，依 [文件](#文件) |

<br>

## 開發環境

使用 Node `^22.18.0` 或 `>=24.12.0`，`scripts/` 的檢查用 Node 內建的型別剝除直接執行，不用另外裝執行器。編輯器照 `.editorconfig`：兩個空白縮排、LF、一行 100 字，Prettier 不加分號、用單引號。第一次開發時安裝相依與 Playwright 的 Chromium，再開開發伺服器，`http://localhost:5173/app` 是應用程式：

```bash
npm install
npx playwright install chromium
npm run dev
```

### 指令

`package.json` 的每一個指令與兩支產生資料的腳本如下。單元測試分成兩個 project：`node` 跑 `utils`、`constants`、`services`、`locales` 與 `mcp/src` 的測試，`dom` 用 jsdom 跑 `components`、`composables`、`stores`、`views`、`router` 與 `scene` 的測試，每一個測試的逾時是 30 秒；端對端測試由 Playwright 自己開一個開發伺服器：

| 指令 | 做什麼 |
|---|---|
| `npm run dev` | 開發伺服器 |
| `npm run build` | 型別檢查與建置同時跑，產物在 `dist/` |
| `npm run build-only` | 只建置 |
| `npm run preview` | 在本機開建置好的 `dist/` |
| `npm run build:mcp` | 打包本地的 MCP 伺服器，產物是 `mcp/dist/hoya-money-mcp.mjs` |
| `npm run type-check` | vue-tsc 的型別檢查 |
| `npm run test:unit` | Vitest 的單元測試，監看模式 |
| `npm run test:e2e` | Playwright 的端對端測試 |
| `npm run lint` | oxlint 與 ESLint，自動修正 |
| `npm run lint:oxlint` | 只跑 oxlint，自動修正 |
| `npm run lint:eslint` | 只跑 ESLint，自動修正 |
| `npm run format` | Prettier 格式化 |
| `npm run check` | 提交前的整套檢查：型別、lint、用字、註解、測試存在、骨架、色票、單元測試與端對端 |
| `npm run check:quick` | 整套檢查去掉單元測試與端對端 |
| `npm run check:lint` | oxlint 與 ESLint，不修正 |
| `npm run check:words` | 用字的檢查 |
| `npm run check:comments` | 註解的檢查 |
| `npm run check:tests` | 測試存在的檢查 |
| `npm run check:skeleton` | 同一個資料夾的骨架比對 |
| `npm run check:palette` | 色票和 `src/constants/palette.ts` 算出來的相同 |
| `npm run check:unit` | 單元測試跑一次 |
| `npm run check:e2e` | 端對端測試跑一次 |
| `node scripts/buildPalette.ts` | 照 `src/constants/palette.ts` 算出色票，寫進 `src/assets/main.css` |
| `node scripts/buildIcons.ts` | 把 Phosphor 的圖示寫成 `src/assets/icons/phosphor.json` |

<br>

## 建置與打包

`npm run build` 同時跑型別檢查與 Vite 的建置，產物是 `dist/` 的靜態檔。vite-plugin-pwa 以 `generateSW` 產生 service worker，離線快取建置出來的每一個檔，每一條路徑回到 `index.html`；manifest 的名稱、顏色與圖示寫在 [vite.config.ts](vite.config.ts)。本地的 MCP 伺服器由 `npm run build:mcp` 照 [mcp/vite.config.ts](mcp/vite.config.ts) 把用到的 `src` 與套件打包成 `mcp/dist/hoya-money-mcp.mjs` 一個檔，以 `node` 直接執行：

```bash
npm run build
npm run preview
npm run build:mcp
```

<br>

## 新增零件與元件

零件是 `src/components/base/` 底下的 `Base` 開頭的檔，只收資料、畫出來；元件是 `src/components/` 其他資料夾的檔，收純函式交出的屬性物件，按了只送出 `send`。步驟如下：

1. 先查 `src/components/base/` 與同一個資料夾有沒有相同職責的零件或元件，有時沿用。
2. 零件的屬性型別寫在 `src/types/parts.ts`，元件的屬性型別寫在 `src/types/widgets.ts`，一段的型別寫在 `src/types/sections.ts`。
3. 元件的屬性由 `src/utils/widgets/` 的純函式照環境與資料算出來，帶著按了要送的 `AppEvent`，元件不判斷、不計算。
4. 零件的根元素帶 `data-ui="<零件的鍵>"`，樣式寫成 template 裡的 Tailwind utility，元件沒有 `<style>`。
5. 同一個屬性在每一種狀態只有一個 utility，規則管好幾個零件時寫成 `src/assets/main.css` 的 `@utility`。
6. 給人看的字走語系，零件自己的字放 `src/locales/zh-TW/parts.ts`，各處共用的字放 `src/locales/zh-TW/common.ts`，另外兩份語系的同名檔一起寫。
7. 在旁邊的 `__tests__/` 寫同名的 `.spec.ts`，照同一個資料夾的範本寫骨架。
8. 依 [DESIGN 的新頁面的檢查清單](DESIGN.md#新頁面的檢查清單) 逐項確認。

<br>

## 修改頁面與狀態機

應用程式只有 `/app` 一條路由，裡面的每一頁、疊起來的頁面與返回都是應用程式的狀態，換頁不改網址。一頁的內容由 `src/utils/pages/` 的純函式交出 `PageProps` 與每一段 `Section`，`src/components/pages/PageFrame.vue` 照它畫：

| 檔 | 負責 |
|---|---|
| `src/utils/pages/app.ts` | 狀態機：`run` 收狀態與事件交出下一個狀態，`screenOf` 由狀態算出整個畫面 |
| `src/utils/pages/panels.ts` | 主要的每一頁 |
| `src/utils/pages/forms.ts` | 每一張表單的畫面與事件 |
| `src/utils/pages/dialogs.ts` | 每一個視窗 |
| `src/utils/pages/sheet.ts` | 記帳單 |
| `src/stores/app.ts` | 事件排隊交給 `run`，存進本裝置、接上儲存空間、問資料源這些副作用 |

修改時依下列規則：

- 狀態只由狀態機改。網路、IndexedDB、剪貼簿與下載這些瀏覽器的 API 由設定 `AppConfig` 交進來，狀態機的測試換成假的設定。
- 表單的畫面與事件叫 `<表單>FormBlock`、`<表單>FormEvent`，草稿那一層的事件叫 `<表單>DraftEvent`，草稿是 `add`、`edit`、`copy`、`template`、`realize` 加 `<表單>Draft`。
- 改東西的函式由那樣東西開始、環境在最後，事件的函式是狀態或草稿、事件、環境，其餘的函式環境在第一個。
- 打開的一層的焦點、背景的 `inert` 與 Esc 由 `TheScreen` 與 `AppScreen` 負責，一頁不自己處理。
- 四條路由的頁面在 `src/views/`，每一個在 `e2e/` 有端對端測試。

<br>

## 修改帳本的格式

帳本的型別在 `src/types/ledger.ts`，欄位的名稱是檔案裡的鍵，檔案的格式版本是 `src/utils/file/saveFile.ts` 的 `FORMAT`。repo 不放其他應用程式的格式與轉換，維護者自己的舊資料在 repo 外轉成這一版的檔，用一般的匯入讀進來。修改一種東西的欄位時同時修改下列幾處：

1. `src/types/ledger.ts` 的型別。
2. `src/constants/write.ts` 的 `ITEM_KINDS` 與欄位清單。
3. `src/utils/write/check.ts` 的檢查：檢查通過之後由型別守衛當成帳本的型別，所以每一個欄位都要檢查。
4. `src/utils/write/write.ts` 的寫入：整本合格才交出新的帳本，原來的帳本不動。
5. 三份語系的 `src/locales/zh-TW/items.ts` 與同名檔：每一種東西的名稱與量詞，代進去的值有 `n` 時照單複數寫。
6. `src/constants/webmcp.ts` 的 `describe_formats` 交給 AI 的寫法。
7. 同名的測試與 `src/__fixtures__/` 的帳本。

<br>

## 修改鏡頭

鏡頭的寫法在 `src/utils/lens/lensSpec.ts` 與 `src/constants/lens.ts` 的 `SPEC`，參數的種類是 `ParamKind`，算式在 `src/utils/lens/formula.ts`，求值在 `src/utils/lens/evaluator.ts`。修改時依下列規則：

- 事實上的欄位 `FactName` 與一段裡的量 `CellName` 的名單只在 `src/utils/lens/formula.ts`，求值的 `switch` 由編譯器檢查每一個都有。
- 算式的名稱由字母或底線開頭，字母包含中文，詞法是 `[\p{L}_][\p{L}\p{N}_]*`。
- 值的種類照 `src/utils/lens/valueKind.ts`：金額只和金額相加、相減、比大小，金額乘或除以數是金額，金額除以金額是數。
- 內建的鏡頭在 `src/constants/builtinLenses.ts`，名稱是語系的鍵；K 線的指標與技術分析的燈號帶 `$unit` 參數，怎麼畫寫在 `src/constants/kline.ts`。
- 內建的燈號只放每一本帳都算得出來、不用指名科目的；要指名自己的科目、標籤或目標的寫成百科「鏡頭的情境」那一章的例子。

<br>

## 新增資料源

內建的資料源只收瀏覽器呼叫得到、回應有 CORS、不用這個網站預先提供設定的來源，使用者自己的金鑰可以。步驟如下：

1. 在 `src/services/plugs/` 新增一個檔，匯出一個交出 `Plug` 的函式，宣告鍵、回答的市場、要不要網址與金鑰。
2. 期間、時間的寫法與回答的組法用 `src/utils/ledger/market.ts` 的 `reachOf`、`barTimeOf`、`pricesOf`、`closesOf`、`priceAnswerOf`、`barsAnswerOf` 與 `isIndexSymbol`，篩完是空的一律交回沒有。
3. 指數的代號以 `^` 開頭，實作裡換成來源的寫法。
4. 在 `src/services/builtinPlugs.ts` 登記，位置照同一個市場的詢問順序，名稱與說明寫進三份語系的 `markets.plugs`。
5. 測試模擬 `fetch`，涵蓋回答、答不出來與形狀不對。

<br>

## 新增儲存的地方

內建的儲存的地方只收使用者自己的憑證就能用的。步驟如下：

1. 在 `src/services/spaces/` 新增一個檔，交出 `StorageSpace` 的五個動作：`read`、`write`、`keep`、`list`、`drop`。
2. 最新的一份帶一個記號，寫入時比對讀到的記號，不符時交回沒有；每一個請求帶 `cache: 'no-store'`。
3. 備份的識別用 `src/services/spaces/shared.ts` 的 `backupId`，超過 `BACKUP_LIMIT` 時用 `overflowOf` 刪掉最舊的，請求送不出去時在 `fetch` 後面接 `offline`、回應不成功時用 `ok`，兩種都拋出連不上。
4. 在 `src/services/builtinStores.ts` 的清單登記驗證的方式、要填的一欄與登入的按鈕的字，在 `spaceOf` 接上，名稱與說明寫進三份語系的 `file.stores`。
5. 憑證只存在本裝置那一筆，不寫進檔案。
6. 測試用 `src/__fixtures__/space.ts` 的模擬或模擬 `fetch`，涵蓋記號不符、沒有檔與連不上。

<br>

## 修改開放介面

hoya 開放介面的規格以程式為準，修改時同一個 commit 改這幾處；已經在用的服務要跟著改的變更，把 `src/utils/pages/openApi.ts` 的 `VERSION` 加一，文件的例子照新的版本寫：

| 檔 | 負責 |
|---|---|
| `src/utils/pages/openApi.ts` | 規格的版本、能力、驗證的方式與檢查 |
| `src/services/discover.ts` | 讀網址根的 `/.well-known/hoya` |
| `src/services/plugs/hoya.ts` | 自訂的資料源 |
| `src/services/spaces/hoya.ts` | 自訂的儲存的地方 |
| `docs/open-api.md` | 給自己架服務的人看的規格與例子 |

<br>

## 修改給 AI 的工具

工具的名稱、說明與參數的 JSON Schema 在 `src/constants/webmcp.ts`，給 AI 看的說明寫英文；做的事在 `src/services/webmcp.ts` 的 `toolsOf`，型別在 `src/types/tool.ts`。瀏覽器的 WebMCP 與 `mcp/` 的本地伺服器共用這兩份，修改時依下列規則：

- 寫入先經寫入的那一層算好，有問題時交回帶位置的字，通過時以 AI 代理的身分送出和畫面上相同的事件。
- 清空、刪除所有資料、還原備份、轉移與金鑰、權杖不做成工具，工具的說明寫著這一句。
- 改了工具的清單時同步 [mcp/README.md](mcp/README.md) 的工具表。
- 本地伺服器的設定不合時的說明寫英文、印在標準錯誤。

<br>

## 修改場景

3D 的場景在 `src/scene/`，`import * as THREE from 'three'` 只出現在 `src/scene/`、`src/composables/useStage.ts`、`src/composables/useThumb.ts` 與 `src/components/scene/`，引擎的 WebGL 資源集中在這幾個入口收乾淨。修改時依下列規則：

- 場景的型別在 `src/types/scene.ts`，場景的色在 `src/assets/scene.css`，變數名稱和設計變數不重複。
- 場景只 import 型別、常數與 three，元件要畫場景的東西時用 `src/components/scene/` 的元件。
- 建築風格接在 `STYLES` 的末尾，`StyleKey`、`PACK_KEYS` 與三份語系同一個順序，現有的順序不動。
- GLSL 的字串裡不寫中文，說明寫在字串上方的 `/** */`。
- 測試用 `src/__fixtures__/scenePalette.ts` 的假畫布，讀物件的顏色用 `src/__fixtures__/sceneObjects.ts` 的 `colorsIn`。
- 瀏覽器給不出 WebGL 時應用程式一樣打得開，島嶼與縮圖自己寫畫不出來。

<br>

## 修改翻譯

語系在 `src/locales/zh-TW/`、`src/locales/zh-CN/`、`src/locales/en/`，三份照同一組檔名與鍵。`zh-TW` 是型別的來源，另外兩份以 `satisfies MessageSchema` 宣告，少一個鍵就編譯不過。修改時依下列規則：

- 新增看得到的字時三份一起寫，各處共用的字放 `src/locales/zh-TW/common.ts`，零件自己的字放 `src/locales/zh-TW/parts.ts`，另外兩份語系用同名檔。
- 中文的字照中文文案排版：中文與英文、數字之間留一個空格，全形標點的兩邊不留空格，數字用半形。
- 品牌名稱寫「Hoya 記帳」「Hoya 记账」與 Hoya Money。
- English 的單複數用 vue-i18n 的寫法，不寫 `(s)`。
- 隱私權政策與服務條款 `src/locales/zh-TW/legal.ts` 與另外兩份語系的同名檔是審過的條文，還成立的一字不改，新加的照原文的體例。
- 百科一章一個檔，放在 `src/locales/zh-TW/handbook/`、`src/locales/zh-CN/handbook/` 與 `src/locales/en/handbook/`，插圖用照語系命名的例子帳本與既有的純函式畫。
- `npm run check:words` 檢查中文語系的介面用字，規則與清單在 `scripts/checkWords.ts` 的 `LOCALE_WORDS`。

<br>

## 修改設計變數

設計變數在 `src/assets/main.css`，先清掉 Tailwind 預設的再定義，只留這一組，用到範圍以外的字級、顏色、間距時編譯不出 utility。每一個設計變數的值與用途見 [DESIGN.md](DESIGN.md)，修改時依下列規則：

- 名稱照 Tailwind 的命名空間，`--spacing-*`、`--text-*`、`--radius-*`、`--container-*` 產生 `p-item`、`text-body` 這些 utility。
- 根元素上的值寫在 `@theme static`，根元素的表面是玻璃；每一種表面的值寫在 `@layer base` 的 `[data-surface]`，表面上的顏色在每一種表面重算一次。
- 隨表面、色系、漲跌與隱藏金額改變的值寫在 `[data-surface]`、`[data-hue]`、`[data-rise]`、`[data-trade]`、`[data-flow]` 選擇器，零件用 `in-data-[masked]:` 這一類 variant 讀上層的狀態。
- 色系與階改在 `src/constants/palette.ts`，再執行 `node scripts/buildPalette.ts`。
- 同一條規則管好幾個零件的樣式寫成 `@utility`，用到的零件各用一個 class。
- 值或用途改了時同步 DESIGN.md 的 front matter 與那一章。

<br>

## 程式寫法

同一種檔案用同一副骨架，讀者換一個檔案時在同樣的位置找到同樣的資訊。

### 目錄與分層

下層不 import 上層，表上由上到下是由下到上。`src/utils/` 只匯出函式，只在一個檔裡用的常數不匯出，幾個地方共用的常數放 `src/constants/`；同一層裡匯出的名稱只有一個意思，不同層的匯出不同名：

| 位置 | 是什麼 | 可以 import |
|---|---|---|
| `src/types/` | 每一個匯出的型別，一個概念一個檔，語系的代號 `Locale` 在 `src/types/message.ts` | `src/types/`；場景的型別可以 `import type` three |
| `src/constants/` | 固定的清單與數值：市場、內建的鏡頭、成就卡、種子帳本、梯子、科技樹、畫面的選擇、網站、色票、給 AI 的工具 | `types` |
| `src/locales/` | 語系：`src/locales/index.ts` 建 i18n、列出支援的語系、照偏好挑語系，三份語系照同一組檔名 | `types`、`constants` |
| `src/utils/ledger/` | 十進位、日期、最小單位、明細的操作、帳本的書、過帳、市場與資料源的回答 | `types`、`constants` |
| `src/utils/lens/` | 算式、鏡頭的寫法、值的種類、篩選、求值、成本 | 上面幾層 |
| `src/utils/write/` | 規則的每一期、檢查、寫入 | 上面幾層 |
| `src/utils/file/` | 檔案、雜湊、裝置上存的、備份與還原、同步 | 上面幾層 |
| `src/utils/world/` | 島嶼與進展：梯子、元件、世界、科技樹、解鎖 | 上面幾層 |
| `src/assets/` | `src/assets/main.css` 的 Tailwind 入口與設計變數、`src/assets/scene.css` 的場景的色、`src/assets/icons/` 的圖示資料 | - |
| `src/scene/` | 3D 的引擎：`src/scene/settings.ts`、`src/scene/render/`、`src/scene/assets/`、`src/scene/world/` 與排出要畫的一批的 `src/scene/batch.ts` | `types`、`constants`、three |
| `src/composables/` | 和 Vue 綁在一起的共用邏輯 | 上面每一層 |
| `src/utils/parts/` | 零件的純函式：字與數的寫法、刻度、月曆、搜尋、提示的寫法、圖 | `types`、`constants` |
| `src/components/base/` | 零件，檔名 `Base<名稱>.vue` | `types`、`constants`、`utils/parts`、`composables`、`components/base` |
| `src/utils/widgets/` | 元件的純函式：環境與資料交出元件的屬性 | `types`、`constants`、`utils` |
| `src/components/` 的其他資料夾 | 元件：屬性交給零件 | 上面每一層 |
| `src/utils/blocks/` | 區塊的純函式：一段、頂列、導覽、任務追蹤、百科的翻頁 | `types`、`constants`、`utils` |
| `src/components/blocks/`、`src/components/sections/` | 區塊與一頁裡的每一種段，段裡可以再放一整段內容，兩個目錄同一層 | 上面每一層、彼此 |
| `src/utils/pages/` | 頁面的純函式：每一頁的屬性、表單、視窗、應用程式的狀態機 | `types`、`constants`、`utils` |
| `src/services/` | 和外面的往來：裝置上的儲存、儲存的地方、資料源、轉移、WebMCP、語系的選擇、流量分析 | `types`、`constants`、`locales`、`utils` |
| `src/stores/` | Pinia 的應用程式狀態 | 上面每一層 |
| `src/components/pages/` | 一頁放進框裡、應用程式的整個畫面、網站的框 | 上面每一層 |
| `src/views/` | 四條路由的頁面 | 上面每一層 |
| `src/router/` | 四條路由，路徑照 `src/constants/site.ts` | `constants`、`views` |
| `mcp/src/` | 本地的 MCP 伺服器 | `src/` 的每一層與 Node 的內建模組 |
| `e2e/` | Playwright 的端對端測試 | - |
| `scripts/` | `npm run check` 用的檢查與資料的產生 | Node 的內建模組與 TypeScript |

### 命名與用字

一個概念一個名稱，同一個概念在型別、函式、註解與語系用同一個名稱。寫程式時依下列規則，別名的清單在 `scripts/checkWords.ts` 的 `ALIASES`，中文語系的介面用字在同一支的 `LOCALE_WORDS`：

- 程式的名稱寫英文，註解與語系的字寫中文。新的概念先查 `src/types/` 有沒有既有的名稱，有時沿用。
- 不用 `ALIASES` 列出的別名，宣告的名稱分成單字之後也不能出現。
- 同一個名稱在同一層只有一個意思，不同層的匯出不同名。
- 狀態的名稱分開：按下去不彈起的是 `pressed`，一組裡被選取的是 `selected`，選到的那一個的鍵是 `picked`。
- 提示有兩種名稱：浮在畫面下方、會收起的是 `toast`，放在頁面內容裡、沒有關閉的是 `callout`。
- 語系的字寫「島嶼」、「本裝置」、「其他裝置」與「目前讀取不到」，介面的欄寫「一欄」。

### 框架的慣例

每一個領域照下表的慣例寫：

| 領域 | 慣例 |
|---|---|
| 元件 | `<script setup lang="ts">`，區塊的順序是 script、template；巨集的順序是 `defineOptions`、`defineProps`、`defineEmits`、`defineModel`、`defineSlots`；props 用型別宣告與 `withDefaults` |
| 元件的名稱 | 零件 `Base` 開頭，整個應用程式只有一個的區塊 `The` 開頭，緊密相關的子元件以父元件的名稱開頭；檔名與元件名相同，PascalCase |
| `.ts` 的檔名 | camelCase；composable 是 `use` 開頭；store 的檔名是名詞、函式是 `use<名詞>Store` |
| store | Pinia 的 setup store，狀態是一個 `shallowRef`，畫面是 `computed` |
| 樣式 | template 裡的 Tailwind utility；`v-bind` 一個屬性物件之後，不再另外綁同名的屬性；JS 寫進樣式的值一律沒有單位，樣式表乘 `1px` |
| composable | 收 template ref，在自己裡面接上與收掉監聽，在 setup 裡呼叫；聽整頁的鍵盤在 `onMounted` 接上、`onBeforeUnmount` 收掉 |
| 沒有值 | 一律是 `undefined`；`null` 只留在存下來的格式裡的 `up` 與寫入時沒有讀到記號的 `expected` |
| 識別 | `crypto.randomUUID()` |
| 週期 | npm 的 `rrule` |
| import | 別名只有 `@/` 指到 `src/`，同一層的檔用相對路徑 `./` |
| 格式 | Prettier：不加分號、單引號、一行 100 字 |
| lint 的例外 | 只有 `src/services/analytics.ts` 把 `arguments` 交給 gtag 的那一行關掉一條規則 |

### 寫法規則

每一條規則旁邊是哪一支檢查會擋：

| 編號 | 規則 | 檢查 |
|---:|---|---|
| W1 | 全部 TypeScript；不用 `any`、非空斷言 `!`、`as`，`as const` 與 `satisfies` 可以 | `vue-tsc --build`；ESLint 的 `no-explicit-any`、`no-non-null-assertion`、`consistent-type-assertions` |
| W2 | 元件用 `<script setup lang="ts">`，沒有 `<style>`，區塊與巨集照 [框架的慣例](#框架的慣例) | ESLint 的 `vue/component-api-style`、`vue/block-lang`、`vue/block-order`、`vue/define-macros-order`；`scripts/checkComments.ts` |
| W3 | import 的順序與分組、named import 的順序 | ESLint 的 `perfectionist/sort-imports`、`perfectionist/sort-named-imports` |
| W4 | 型別 PascalCase，變數與函式 camelCase，模組層的常數 UPPER_CASE 或 camelCase，元件與檔名照框架的慣例 | ESLint 的 `@typescript-eslint/naming-convention`、`vue/multi-word-component-names`；`scripts/checkWords.ts` |
| W5 | 每一個檔第一段是 `/** */`，說這個檔是什麼；`.vue` 寫在 `<script setup>` 的第一行 | `scripts/checkComments.ts` |
| W6 | 頂層的每一個宣告上方是寫了字的文件註解 `/** */`：函式、常數、型別、介面，與型別和介面的每一個欄位 | ESLint 的 `jsdoc/require-jsdoc`；`scripts/checkComments.ts` |
| W7 | 頂層的函式寫做什麼、每一個 `@param`、`@returns`，會拋出錯誤時寫 `@throws`，回傳的型別含 `undefined` 或 `null` 時 `@returns` 寫出沒有值的情況；多載由第一個簽名上方的註解說明整組 | ESLint 的 `jsdoc/require-param`、`require-returns`、`require-throws`、`check-param-names`；`scripts/checkComments.ts` |
| W8 | 行註解 `//` 只用在函式裡由空行分開的每一段的第一行，與頂層的一般敘述；函式裡不寫文件註解 | `scripts/checkComments.ts` |
| W9 | template 根元素的每一個直接的子元素上方一行 `<!-- -->`，說那一塊是什麼；根元素只有一個子元素時不寫 | `scripts/checkComments.ts` |
| W10 | 註解、測試標題、檔名、變數名與語系的字不寫開發過程的代稱與版本的稱呼 | `scripts/checkWords.ts` 的不用的詞 |
| W11 | 註解與測試標題不寫數得出來的個數 | `scripts/checkWords.ts` |
| W12 | 句子寫完就停：不用全形括號夾說明，不用舉例補述 | `scripts/checkWords.ts` |
| W13 | 只陳述有的東西，不寫否定的陳述與轉折的補述 | `scripts/checkWords.ts` 的否定的陳述 |
| W14 | 不用口語的動詞，「族」「類」不當單字詞，連字用半形 `-` | `scripts/checkWords.ts` |
| W15 | `ALIASES` 列出的別名不用 | `scripts/checkWords.ts` |
| W16 | 給人看的字都走語系；`types`、`constants`、`utils` 的程式沒有中日韓的字，註解除外 | `scripts/checkWords.ts` |
| W17 | 沒有過渡態：沒有 `TODO`、`FIXME`、`XXX`，名稱不以 `temp`、`tmp`、`old`、`new` 開頭，沒有註解掉的程式 | `scripts/checkWords.ts`；ESLint 的 `no-warning-comments` |
| W18 | `utils`、`constants`、`services`、`stores`、`composables`、`components` 的每一個檔在旁邊的 `__tests__/` 有同名的 `.spec.ts`；`views` 的每一個檔在 `e2e/` 有端對端測試 | `scripts/checkTests.ts` |
| W19 | 同一個資料夾的每一個檔和範本的骨架相同：宣告的種類與順序、註解的位置 | `scripts/checkSkeleton.ts` |
| W20 | 測試標題寫「什麼情況 → 結果」的一句中文；一支測試檔一個 `describe`，名稱是被測的檔名 | `scripts/checkComments.ts` |
| W21 | 中文的註解與語系的字沒有翻譯腔的補述：主句說完之後用「；」或否定、限定的分句接一段說明的，寫成正面的一句或併進主句；「；」只用在結構對稱、分句裡已有逗號的並列 | 審查時逐檔讀 |

### 宣告的順序

`scripts/checkSkeleton.ts` 以下列順序比對每一個檔，`useTemplateRef` 算 use 開頭的呼叫，Pinia 的 `defineStore` 交出的 hook 算函式，`watchPostEffect` 算生命週期：

```text
.ts：檔頭的註解 → import → 匯出的型別 → 模組裡的型別 → 匯出的常數 → 模組裡的常數 → 模組裡的狀態 → 模組裡的函式 → 匯出的函式 → 一般的敘述
.vue：<script setup> 檔頭的註解 → import → 型別 → defineOptions、defineProps、defineEmits、defineModel、defineSlots → 常數 → use 開頭的呼叫 → ref 與 reactive → computed → 函式 → watch 與生命週期 → </script> → <template>
.spec.ts：檔頭的註解 → import → 共用的資料 → describe 被測的檔名 → 每一個匯出的函式一個 describe → it
```

### 範本

一個資料夾的檔照同一組範本的骨架寫，每一個資料夾的範本列在 `scripts/checkSkeleton.ts` 的 `EXEMPLARS`，檢查拿每一個檔和範本比，能用的宣告種類是範本的聯集。零件的 `.vue` 與場景的 `.ts` 可以用宣告順序裡的每一種，只比順序；`src/router/`、`src/assets/` 與 `src/__fixtures__/` 不比骨架。測試檔每一個匯出的函式一個 `describe`，順序和被測的檔相同。新增一個資料夾時在 `EXEMPLARS` 加上它的範本。

<br>

### 註解

註解以正體中文寫現在的行為，讓維護者從目前的檔案理解責任、資料來源、狀態變化、副作用、邊界條件與產出的去向。宣告上方的說明是一句寫了字的 `/** */`，先說成員是什麼，理由會影響呼叫方式時補上原因。

### 測試

寫測試時依下列規則：

- 測試名稱寫「什麼情況 → 結果」，一支測試檔一個 `describe`，名稱是被測的檔名，每一個匯出的函式一個 `describe`，順序和被測的檔相同。
- 單元測試模擬 `fetch` 或換掉服務，端對端測試中止每一個連到外部的請求，測試的結果不看外面的服務。
- 共用的測試資料與準備放 `src/__fixtures__/`：元件的環境用 `src/__fixtures__/widgetEnv.ts`，元件測試的語系與 DOM 由 `src/__fixtures__/setupDom.ts` 裝好。
- 非平凡的邏輯保留一個在行為壞掉時會失敗的最小測試。只驗替身自己、沒有斷言行為、同一件事一補再補的測試合併或刪掉。

### 文件

根目錄的文件依 [README 的文件入口](README.md#文件入口) 分工，同一件事只寫在一處，其他文件以連結指過去。新增章節時先讀同一份文件的其他章節，沿用它的層級、表頭與句型。版面依下列規則：

- README、CONTRIBUTING、THIRD_PARTY 與 `docs/open-api.md` 各有一個 H1，H1 之下接一句用途說明，H2 之間放空行、一行 `<br>` 與空行。
- AGENTS 與 DESIGN 每章一個 H1，章之間放三行 `<br>`、兩個空行與 `---`。DESIGN 以 YAML front matter 開頭。
- 標題依 H1、H2、H3 逐層往下，最深到 H3。
- 架構、時序與判定流程使用 Mermaid，畫圖前先說明讀圖的目的。
- 表格、程式碼區塊、清單與圖是前一段說明的產物，產物之後直接進下一個主題。
- 文件寫到的每一個路徑與指令，寫進文件前確認存在。

<br>

## 本機驗證

提交前依變更的範圍執行下表的驗證，全部通過才提交：

| 變更範圍 | 最低驗證 |
|---|---|
| `src/`、`mcp/src/`、`scripts/` | `npm run check` |
| 只動幾個檔時的中途檢查 | `npm run type-check`、`npm run check:lint`，與接上路徑的 `node scripts/checkWords.ts`、`node scripts/checkComments.ts`、`node scripts/checkSkeleton.ts` |
| 畫面 | 上列驗證，再依 [畫面的驗收](#畫面的驗收) 實際操作 |
| 色系與階 | `node scripts/buildPalette.ts`、`npm run check:palette` |
| 本地的 MCP 伺服器 | `npx vitest run mcp/src`、`npm run build:mcp` |
| 文件 | 每一個路徑與指令都存在，連結指到的章節都在 |

### 整套檢查

`npm run check` 依序執行型別、lint、用字、註解、測試存在、骨架、色票、單元測試與端對端，前面一支失敗就停。`npm run check:quick` 是同一套去掉單元測試與端對端。三支寫法的檢查後面可以接路徑，只查那幾個檔或資料夾：

```bash
npm run check
node scripts/checkWords.ts src/utils/ledger
node scripts/checkComments.ts src/utils/ledger
node scripts/checkSkeleton.ts src/utils/ledger
npx vitest run --project node
npx vitest run src/utils/ledger
```

### 畫面的驗收

純排版以實際的畫面驗收，`npm run dev` 打開之後同時檢查玻璃與海圖紙兩種表面、手機、平板與桌機的寬、三種語系的長文字、漲跌顏色的對調、減少動態與鍵盤操作，編譯成功要搭配實際的操作。

<br>

## 分支規範

Git 操作依維護者明確的指示執行，分支用途如下：

| 分支 | 用途 |
|---|---|
| `main` | 可建置、檢查全部通過的基準 |
| `agent/{主題}` | AI agent 協作的功能或修正 |
| `feature/{主題}` | 新增的功能 |
| `fix/{主題}` | 錯誤修正 |
| `refactor/{主題}` | 結構調整 |
| `docs/{主題}` | 文件 |

<br>

## Commit 與 PR

commit 採用 Conventional Commits，標題描述具體的行為，內文說明原因、影響與驗證：

| 欄位 | 規則 |
|---|---|
| type | feat、fix、refactor、docs、test、style、perf、build、ci、chore |
| scope | ledger、lens、rule、file、sync、world、scene、market、storage、ui、i18n、handbook、site、webmcp、mcp、pwa、scripts、docs |
| subject | 現在式、祈使語氣、結尾不加句號 |
| body | 正體中文，原因、使用者影響與必要的技術依據 |
| footer | Issue 與 BREAKING CHANGE |

PR 交付行為、文件與驗證的證據，審查者可以依描述重現實際操作。提出 PR 前依序確認：

1. 分層、命名與寫法規則都符合。
2. 依 DESIGN 使用既有的零件與元件。
3. 三份語系已同步。
4. `npm run check` 通過。
5. 兩種表面、三種寬、長文字與減少動態已實際操作。
6. 動到帳本的格式、開放介面或給 AI 的工具時，文件已同步。
7. 描述寫出問題、行為、動機、測試與相容性。

<br>

## 版本與發行

版本照語意化版本，以 `vX.Y.Z` 的 tag 標記 `main` 上的 commit，第一版是 `v3.0.0`。版本、tag 與部署由維護者明確要求後執行：

| 變更 | 版本號 |
|---|---|
| 錯誤修正與微調 | Patch `x.y.Z` |
| 新功能，既有的檔案與自架的服務照常可用 | Minor `x.Y.0` |
| 檔案的格式 `FORMAT` 或開放介面的 `VERSION` 改變 | Major `X.0.0` |

### GitHub Actions

[.github/workflows/](.github/workflows/) 有三支 workflow，fork 送來的 PR 只跑檢查：

| workflow | 什麼時候跑 | 做什麼 |
|---|---|---|
| [ci.yml](.github/workflows/ci.yml) | PR，與被部署的那一支呼叫時 | `npm ci` 與 `npm run check` |
| [deploy.yml](.github/workflows/deploy.yml) | 推到 `main`，或手動執行 | 檢查通過之後建置，部署到 GitHub Pages |
| [release.yml](.github/workflows/release.yml) | 推 `v*` 的 tag | 核對 tag 和 `package.json` 的版本相同，建立 GitHub release，附上打包好的本地的 MCP 伺服器 `mcp/dist/hoya-money-mcp.mjs` |

部署的設定由 repo 的 variables 交進來，fork 之後在 Settings → Secrets and variables → Actions 設定自己的值，Settings → Pages 的來源選 GitHub Actions。Google 的 OAuth 用戶端是網頁應用程式，授權的 JavaScript 來源列出網站的網址，同意畫面的範圍有 `drive.file`，專案啟用 Google Drive API；本機建置時把同樣的值寫進 `.env.local`，格式照 `.env.example`。網站的根 `VITE_BASE_PATH` 由部署的那一支照 GitHub Pages 的設定交進來，自訂網域是 `/`，專案網站是 repo 的名稱那一段，其餘的設定如下：

| 變數 | 用途 |
|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth 用戶端 ID，公開的值；有設定時 Google 雲端硬碟直接出現登入的按鈕，沒有設定時使用者在表單裡填自己的 |
| `VITE_ANALYTICS_ID` | GA4 的評估 ID，公開的值；沒有設定時不載入流量分析 |
| `VITE_WEBMCP_TRIAL_TOKEN` | WebMCP 的 origin trial 權杖，照網站的來源申請；沒有設定時頁面不寫那一行 |

發行前確認下列事項：

1. `npm run check` 在 `main` 上通過。
2. `npm run build` 的產物用 `npm run preview` 打開，四條路由、安裝與離線都正常。
3. 部署之後在正式站驗證打開、記一筆、同步、備份與轉移。

<br>

## 疑難排解

常見的現象與檢查方向如下：

| 現象 | 檢查方向 |
|---|---|
| 新寫的 utility 在開發伺服器沒有效果 | 重新啟動 `npm run dev`，常駐的開發伺服器在新增檔之後可能少了新的 utility |
| 型別檢查說語系缺少鍵 | `zh-CN` 與 `en` 要有 `zh-TW` 的每一個鍵 |
| `npm run check:palette` 失敗 | 改了 `src/constants/palette.ts` 之後執行 `node scripts/buildPalette.ts` |
| 端對端測試起不來 | 執行 `npx playwright install chromium`，確認 Playwright 開的開發伺服器的 port 沒有被占用 |
| 單元測試逾時 | 每一個測試的上限是 30 秒，先只跑一個 project 或一個資料夾找出慢的那一個 |
| 場景寫「本裝置畫不出場景」 | 瀏覽器沒有給出 WebGL，檢查硬體加速 |
| Google 雲端硬碟沒有登入的按鈕 | 部署設定或 `.env.local` 沒有 `VITE_GOOGLE_CLIENT_ID` |
| 自訂的服務檢查不過 | 對照 [docs/open-api.md 的錯誤](docs/open-api.md#錯誤) 與 CORS 的設定 |
