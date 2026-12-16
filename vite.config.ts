/** Vite 的設定：Vue、Tailwind CSS、可以安裝與離線使用的 PWA、靜態託管要的每一頁的 HTML 與內容安全政策，與 `@/` 指到 src 的別名；網站的根、流量分析的評估 ID 與 WebMCP 試用的權杖由部署設定交進來，版本號與 commit 的短 hash 在建置時交給程式 */

import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { execSync } from 'node:child_process'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { type ManifestOptions, VitePWA } from 'vite-plugin-pwa'

import manifest from './package.json' with { type: 'json' }

/** 靜態託管的每一頁各一份 HTML：主頁以外的每一條路徑照 src/constants/site.ts 的 SITE_PATHS，直接打開或重新整理都回到同一個應用程式；404.html 接住其餘的路徑 */
const PAGES = ['privacy.html', 'terms.html', 'app.html', '404.html']

/** 內容安全政策：指令 → 放行的來源，每一個來源上方寫誰要的；沒有列的資源照 default-src */
const POLICY: Record<string, string[]> = {
  'default-src': [
    // 本站
    "'self'",
  ],
  'script-src': [
    // 本站：應用程式的程式與 vite-plugin-pwa 註冊 service worker 的 registerSW.js
    "'self'",
    // Google 雲端硬碟的儲存空間：登入用的 Google Identity Services，src/services/spaces/drive.ts 載入，登入在彈出的視窗裡做
    'https://accounts.google.com/gsi/client',
  ],
  'style-src': [
    // 本站：建置出來的樣式表
    "'self'",
  ],
  'img-src': [
    // 本站：圖示與網站的圖
    "'self'",
    // 3D 場景拍的縮圖：src/scene/render/stage.ts 以 toDataURL 交出
    'data:',
  ],
  'font-src': [
    // 本站
    "'self'",
    // 獅尾圓體：裝置上沒有時由 jsDelivr 載入，src/assets/main.css 的 @font-face
    'https://cdn.jsdelivr.net',
  ],
  'connect-src': [
    // 本站：圖示的資料、服務的規格與 service worker 的快取
    "'self'",
    // 每一個 https 的網址：自訂的資料源與儲存空間是使用者填的任何 https 網址，src/services/plugs/ 的內建資料源、GitHub、Google 雲端硬碟、Google Identity Services 與 GA4 送出的請求都在裡面
    'https:',
  ],
  'worker-src': [
    // 本站：vite-plugin-pwa 產生的 service worker
    "'self'",
  ],
  'manifest-src': [
    // 本站：vite-plugin-pwa 產生的 manifest.webmanifest
    "'self'",
  ],
  'object-src': [
    // 不載入 object 與 embed 的內容
    "'none'",
  ],
  'base-uri': [
    // 網址的基準只能是本站
    "'self'",
  ],
  'form-action': [
    // 應用程式沒有送出的表單
    "'none'",
  ],
}

/** 流量分析的來源：部署設定有評估 ID 時加進內容安全政策 */
const ANALYTICS_POLICY: Record<string, string[]> = {
  'script-src': [
    // GA4 的 gtag，src/services/analytics.ts 載入
    'https://www.googletagmanager.com',
  ],
  'img-src': [
    // gtag 以圖片送出的頁面瀏覽
    'https://*.google-analytics.com',
    'https://*.googletagmanager.com',
  ],
}

/** 離線用的快取：建置出來的每一個檔，場景與圖示的大檔也放得進去；manifest 的圖示在這裡面，PWA 的 plugin 不另外加；OAuth2 登入的回呼那一個空白的檔帶著授權碼，不回到應用程式的那一頁 */
const WORKBOX = {
  globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  navigateFallbackDenylist: [/\/oauth\.html/],
}

/**
 * 這一次建置的 commit 的短 hash。
 * @returns 短 hash，不在 git 的工作目錄裡或沒有 git 時是空字串
 */
function commitOf(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return ''
  }
}

/**
 * 可以安裝的應用程式的資訊：名稱、說明、顏色與每一種尺寸的圖示，範圍是網站的根，安裝之後由應用程式那一頁開始。
 * @param base 網站的根，以 / 開頭與結尾
 * @returns manifest 的內容
 */
function manifestOf(base: string): Partial<ManifestOptions> {
  return {
    background_color: '#151B23',
    description: '記錄每一分，規劃每一步',
    dir: 'ltr',
    display: 'standalone',
    icons: [
      { purpose: 'any', sizes: '192x192', src: `${base}icons/icon-192.png`, type: 'image/png' },
      { purpose: 'any', sizes: '512x512', src: `${base}icons/icon-512.png`, type: 'image/png' },
      {
        purpose: 'maskable',
        sizes: '192x192',
        src: `${base}icons/icon-maskable-192.png`,
        type: 'image/png',
      },
      {
        purpose: 'maskable',
        sizes: '512x512',
        src: `${base}icons/icon-maskable-512.png`,
        type: 'image/png',
      },
      { purpose: 'any', sizes: 'any', src: `${base}icons/icon.svg`, type: 'image/svg+xml' },
    ],
    id: 'com.hoyamoney.app',
    lang: 'zh-TW',
    name: 'Hoya Money',
    scope: base,
    short_name: 'Hoya Money',
    start_url: `${base}app`,
    theme_color: '#143E5A',
  }
}

/**
 * 內容安全政策寫成 <meta> 的 content：每一個指令接它放行的來源。
 * @param analytics 有流量分析時是 true，放行 gtag 的來源
 * @returns 政策的字
 */
function policyOf(analytics: boolean): string {
  return Object.entries(POLICY)
    .map(([directive, sources]) =>
      [directive, ...sources, ...(analytics ? (ANALYTICS_POLICY[directive] ?? []) : [])].join(' '),
    )
    .join('; ')
}

/**
 * 靜態託管：建置出來的 index.html 在字元集的 <meta> 後面寫進內容安全政策與 WebMCP 試用的權杖，再為每一頁複製一份。
 * @param policy 內容安全政策
 * @param trial WebMCP 試用的權杖，沒有設定時是空字串，不寫那一行
 * @returns Vite 的 plugin
 */
function staticHosting(policy: string, trial: string): Plugin {
  const metas = [
    `<meta http-equiv="Content-Security-Policy" content="${policy}">`,
    ...(trial ? [`<meta http-equiv="origin-trial" content="${trial}">`] : []),
  ]
  return {
    apply: 'build',
    generateBundle: {
      handler(_options, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') return
        for (const fileName of PAGES)
          this.emitFile({ fileName, source: index.source, type: 'asset' })
      },
      order: 'post',
    },
    name: 'hoya:static-hosting',
    transformIndexHtml: {
      handler(html) {
        const charset = /<meta charset="[^"]*">/i.exec(html)
        if (!charset) throw new Error('index.html needs a <meta charset> before the policy')
        const at = charset.index + charset[0].length
        return `${html.slice(0, at)}\n    ${metas.join('\n    ')}${html.slice(at)}`
      },
      order: 'post',
    },
  }
}

/** 建置時交給程式的值：版本號與 commit 的短 hash，程式讀 import.meta.env.APP_VERSION 與 APP_COMMIT；本地的 MCP 伺服器的建置共用 */
export const BUILD_DEFINE = {
  'import.meta.env.APP_COMMIT': JSON.stringify(commitOf()),
  'import.meta.env.APP_VERSION': JSON.stringify(manifest.version),
}

/** 設定的說明：https://vite.dev/config/ */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('./', import.meta.url)), 'VITE_')
  const base = env.VITE_BASE_PATH || '/'
  const policy = policyOf(Boolean(env.VITE_ANALYTICS_ID?.trim()))
  return {
    base,
    define: BUILD_DEFINE,
    plugins: [
      vue(),
      tailwindcss(),
      VitePWA({
        includeManifestIcons: false,
        manifest: manifestOf(base),
        registerType: 'autoUpdate',
        workbox: { ...WORKBOX, navigateFallback: `${base}index.html` },
      }),
      staticHosting(policy, env.VITE_WEBMCP_TRIAL_TOKEN?.trim() ?? ''),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
