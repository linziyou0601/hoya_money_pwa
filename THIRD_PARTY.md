# 第三方程式與素材

本文件記錄 Hoya Money 使用的第三方程式、字型、圖示與商標的來源和授權。

<br>

## 程式

應用程式與本地的 MCP 伺服器建置時打包下列 npm 套件，版本與授權讀自安裝的 `node_modules/<套件>/package.json`，授權全文隨各套件發佈：

| 套件 | 版本 | 用途 | 授權 |
|---|---|---|---|
| [vue](https://github.com/vuejs/core) | 3.5.47 | 畫面 | MIT |
| [vue-router](https://github.com/vuejs/router) | 5.7.1 | 路由 | MIT |
| [pinia](https://github.com/vuejs/pinia) | 4.1.0 | 應用程式的狀態 | MIT |
| [vue-i18n](https://github.com/intlify/vue-i18n) | 11.5.0 | 語系 | MIT |
| [three](https://github.com/mrdoob/three.js) | 0.187.0 | 3D 的島嶼 | MIT |
| [decimal.js](https://github.com/MikeMcl/decimal.js) | 10.6.0 | 十進位的計算 | MIT |
| [rrule](https://github.com/jakubroztocil/rrule) | 2.8.1 | 規則的週期 | BSD-3-Clause |
| [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk) | 1.32.2 | 本地的 MCP 伺服器 | MIT |
| [zod](https://github.com/colinhacks/zod) | 4.6.7 | 本地的 MCP 伺服器的參數 | MIT |

開發、建置與測試用的套件不進入建置產物，授權如下：

| 套件 | 授權 |
|---|---|
| `@phosphor-icons/core`、`@tailwindcss/vite`、`tailwindcss`、`vite`、`@vitejs/plugin-vue`、`vite-plugin-pwa`、`vue-tsc`、`@vue/tsconfig`、`@tsconfig/node26`、`vitest`、`@vue/test-utils`、`jsdom`、`eslint`、`@vue/eslint-config-typescript`、`eslint-plugin-vue`、`vue-eslint-parser`、`eslint-config-prettier`、`eslint-plugin-oxlint`、`eslint-plugin-perfectionist`、`eslint-plugin-playwright`、`@vitest/eslint-plugin`、`oxlint`、`prettier`、`npm-run-all2`、`jiti`、`@types/node`、`@types/jsdom`、`@types/three` | MIT |
| `eslint-plugin-jsdoc` | BSD-3-Clause |
| `@playwright/test`、`typescript`、`fake-indexeddb` | Apache-2.0 |

應用程式執行時另外由第三方的網址載入下列程式，只在用到那一項功能時載入：

| 程式 | 網址 | 用途 |
|---|---|---|
| Google tag | `https://www.googletagmanager.com/gtag/js` | 正式建置的流量分析，只送頁面瀏覽 |
| Google Identity Services | `https://accounts.google.com/gsi/client` | 登入 Google 雲端硬碟 |

<br>

## 字型

介面的字型是 [獅尾圓體 Swei Gothic](https://github.com/max32002/swei-gothic) 的 CJK TC，由思源黑體改作，以 SIL Open Font License 1.1 授權發佈。repo 不放字型檔，[main.css](src/assets/main.css) 的 `@font-face` 先找裝置上的字型，沒有時由 jsDelivr 載入 2.129 版的 Medium 與 Bold：

| 字重 | 來源 | 授權 |
|---|---|---|
| Medium | [SweiGothicCJKtc-Medium.woff2](https://cdn.jsdelivr.net/gh/max32002/swei-gothic@2.129/WebFont/CJK%20TC/SweiGothicCJKtc-Medium.woff2) | SIL OFL 1.1 |
| Bold | [SweiGothicCJKtc-Bold.woff2](https://cdn.jsdelivr.net/gh/max32002/swei-gothic@2.129/WebFont/CJK%20TC/SweiGothicCJKtc-Bold.woff2) | SIL OFL 1.1 |

<br>

## 圖示

介面的圖示是 [Phosphor Icons](https://github.com/phosphor-icons/core) 2.1.1 的全部圖示，以 MIT 授權發佈。[buildIcons.ts](scripts/buildIcons.ts) 由 `@phosphor-icons/core` 讀出 bold 與 fill 兩種粗細，寫成 [phosphor.json](src/assets/icons/phosphor.json) 的線條與實心兩種變體。

<br>

## 銀行與支付品牌的商標

[hoya.json](src/assets/icons/hoya.json) 是 `hoya:` 開頭的圖示，內容是銀行與支付品牌的標誌，畫成單色的 SVG 路徑，讓使用者替自己的帳戶挑一個認得出的徽章。這些商標屬於各自的公司，只用來辨識使用者的帳戶，不代表本專案和那些公司有合作或背書，程式的 MIT 授權不涵蓋這些商標：

| 類別 | 圖示的名稱 |
|---|---|
| 銀行，名稱是金融機構代號 | `bank-004`、`bank-005`、`bank-006`、`bank-007`、`bank-008`、`bank-009`、`bank-011`、`bank-012`、`bank-013`、`bank-015`、`bank-016`、`bank-017`、`bank-018`、`bank-021`、`bank-048`、`bank-050`、`bank-052`、`bank-053`、`bank-081`、`bank-101`、`bank-102`、`bank-103`、`bank-108`、`bank-118`、`bank-147`、`bank-803`、`bank-805`、`bank-806`、`bank-807`、`bank-808`、`bank-809`、`bank-810`、`bank-812`、`bank-815`、`bank-816`、`bank-822`、`bank-824`、`bank-826`、`bankee`、`post-700` |
| 信用卡組織 | `american-express`、`china-union`、`discover`、`jcb`、`mastercard`、`visa` |
| 電子票證 | `easycard`、`icash`、`icoca`、`ipass`、`pasmo`、`suica` |
| 電子支付與數位帳戶 | `alipay`、`dawho`、`easy-wallet`、`ecaibao`、`ezpay`、`gamapay`、`happy-go-pay`、`icash-pay`、`ileo`、`ipass-money`、`jkopay`、`linepay`、`newnew-bank`、`next-bank`、`omniu`、`opay`、`pchome-pay`、`pi-pay`、`pxpay-plus`、`richart`、`sny`、`wanpay`、`wechat-pay` |

<br>

## 應用程式圖示

[public/](public/) 的 favicon 與 PWA 圖示是 Hoya Money 自己的圖示，名稱與顏色照 [vite.config.ts](vite.config.ts) 的 manifest：

| 檔案 | 內容 |
|---|---|
| `public/favicon.ico` | 瀏覽器分頁的圖示 |
| `public/icons/icon.svg` | 任意大小的 PWA 圖示 |
| `public/icons/icon-192.png` | 192 × 192 的 PWA 圖示 |
| `public/icons/icon-512.png` | 512 × 512 的 PWA 圖示 |
| `public/icons/icon-maskable-192.png` | 192 × 192、四周留邊的 PWA 圖示 |
| `public/icons/icon-maskable-512.png` | 512 × 512、四周留邊的 PWA 圖示 |
| `public/icons/apple-touch-icon.png` | 180 × 180，加到 iOS 主畫面的圖示 |
