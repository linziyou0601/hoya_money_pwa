import { execSync } from 'node:child_process'

/**
 * 取得 app 版本號
 * - prod：純 tag，如 `v2.0.6`
 * - uat：tag + `-next.rc`，如 `v2.0.6-next.rc`
 * - local / 其他：tag + `-next.local`，如 `v2.0.6-next.local`
 *
 * tag 取得策略：
 * - 優先 HEAD 可達的最近 tag（git describe --abbrev=0）
 * - 不行則取整個 repo 版本號最高的 tag
 * - 都沒有則整體 fallback 為 'dev'
 *
 * CI 端需 fetch-depth: 0 + fetch-tags: true 才能讀到 tag。
 */
const APP_VERSION = (() => {
  const tryExec = (cmd: string): string => {
    try {
      return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      return ''
    }
  }

  const latestTag = tryExec('git describe --tags --abbrev=0')
                 || tryExec('git tag --sort=-v:refname | head -n 1')

  if (!latestTag) return 'dev'

  const env = process.env.CLOUD_ENV
  if (env === 'prod') return latestTag
  if (env === 'uat') return `${latestTag}-next.rc`
  return `${latestTag}-next.local`
})()

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',

  // SPA 模式設定
  ssr: false,

  // Modules 設定
  modules: [
    '@nuxt/eslint',
    '@nuxt/image',
    '@nuxt/ui',
    '@nuxt/test-utils',
    '@nuxtjs/i18n',
    '@nuxtjs/color-mode',
    'nuxt-color-picker',
    'nuxt-gtag',
    '@vite-pwa/nuxt',
  ],

  // Proxy 設定
  nitro: {
    devProxy: {
      '/rate': {
        target: 'https://tw.rter.info/capi.php', 
        changeOrigin: true, 
      }
    },
    routeRules: {
      '/**': {
        headers: {
          'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
        }
      }
    }
  },

  // Vite 設定
  vite: {
    optimizeDeps: {
      // 排除 PGlite 避免預建構問題
      exclude: ['@electric-sql/pglite'],
    },
    // worker: {
    //   format: 'es',
    // },
  },

  // App 設定
  app: {
    head: {
      title: 'Hoya Money',
      meta: [
        { name: 'description', content: 'Personal finance management app' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, interactive-widget=resizes-content' },
        { name: 'theme-color', content: '#143E5A' },
        { name: 'google-site-verification', content: 'qpDGHdkWVBNjxCX58mLoZikT8VYhC9S4r4RAWcllN6I' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg', sizes: 'any' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ]
    }
  },

  runtimeConfig: {
    public: {
      // App 版本（build 時由 git describe 決定）
      APP_VERSION,
      // API
      API_BASE: process.env.API_BASE,
      // Cloud Env (uat|prod)
      CLOUD_ENV: process.env.CLOUD_ENV,
      // Firebase
      FIREBASE_API_KEY: process.env.FIREBASE_API_KEY,
      FIREBASE_AUTH_DOMAIN: process.env.FIREBASE_AUTH_DOMAIN,
      FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
      FIREBASE_STORAGE_BUCKET: process.env.FIREBASE_STORAGE_BUCKET,
      FIREBASE_MESSAGING_SENDER_ID: process.env.FIREBASE_MESSAGING_SENDER_ID,
      FIREBASE_APP_ID: process.env.FIREBASE_APP_ID,
      FIREBASE_MEASUREMENT_ID: process.env.FIREBASE_MEASUREMENT_ID,
    }
  },

  // CSS 設定
  css: [
    '~/assets/css/fonts.css',
    '~/assets/css/main.css'
  ],

  // Nuxt UI 設定
  ui: {
    theme: {
      colors: [
        'primary',
        'secondary',
        'success',
        'info',
        'warning',
        'error',
        'neutral'
      ],
    },
  },

  // 顏色模式設定
  colorMode: {
    preference: 'system',
    fallback: 'light',
    globalName: '__NUXT_COLOR_MODE__',
    classPrefix: '',
    storageKey: 'nuxt-color-mode'
  },

  // i18n 設定
  i18n: {
    locales: [
      { code: 'en', name: 'English', file: 'en.json' },
      { code: 'zh-TW', name: '繁體中文', file: 'zh-TW.json' },
      { code: 'zh-CN', name: '简体中文', file: 'zh-CN.json' }
    ],
    defaultLocale: 'zh-TW',
    langDir: 'locales/',
    strategy: 'no_prefix'
  },

  // TypeScript 設定
  typescript: {
    typeCheck: true,  // 啟用類型檢查
    strict: true      // 啟用嚴格模式
  },

  // 開發體驗優化
  devtools: { 
    enabled: true,
    timeline: {
      enabled: true
    }
  },

  // Gtag 設定
  gtag: {
    id: 'G-0E07V45J8F'
  },

  // PWA 設定（使用 @vite-pwa/nuxt）
  pwa: {
    registerType: 'autoUpdate',
    strategies: 'generateSW',
    manifest: {
      id: 'com.hoyamoney.app',
      name: 'Hoya Money',
      short_name: 'Hoya Money',
      description: 'Hoya Money',
      lang: 'zh-Hant',
      theme_color: '#143E5A',
      background_color: '#151B23',
      display: 'standalone',
      // orientation: 'portrait',
      scope: '/',
      start_url: '/dashboard',
      icons: [
        {
          "src": "/icons/icon-192.png",
          "sizes": "192x192",
          "type": "image/png",
          "purpose": "any"
        },
        {
          "src": "/icons/icon-512.png",
          "sizes": "512x512",
          "type": "image/png",
          "purpose": "any"
        },
        {
          "src": "/icons/icon.svg",
          "sizes": "any",
          "type": "image/svg+xml",
          "purpose": "any"
        }
      ]
    },
    client: {
      installPrompt: true,
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,ico,png,svg,json}']
    },
    devOptions: {
      enabled: false
    }
  },

})