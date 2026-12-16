/** 網站的資料：每一頁的路徑與網頁標題、開始使用的按鈕、部署設定給的流量分析的評估 ID、建置的版本號與 commit、條款最近一次修改的日期、條款裡聯絡的地方、版權的年份、隱私權政策與服務條款的圖示與段落 */

import type { ButtonProps, IconId } from '@/types/parts'

/** 網站的每一頁的路徑：主頁、主頁的展示那一段、OAuth2 登入的回呼那一個空白的檔、隱私權政策、服務條款與應用程式；路由與每一個連結都照這一份 */
export const SITE_PATHS = {
  app: '/app',
  features: '/#showcase',
  home: '/',
  oauth: '/oauth.html',
  privacy: '/privacy',
  terms: '/terms',
} as const

/** 有名稱的頁的網頁標題：路徑 → 語系 site 底下那一頁的名稱的鍵；沒有列的頁，標題只寫產品的名稱 */
export const PAGE_TITLES = {
  [SITE_PATHS.privacy]: 'privacy',
  [SITE_PATHS.terms]: 'terms',
} as const satisfies Record<string, 'privacy' | 'terms'>

/** 流量分析的 GA4 評估 ID：部署設定的 VITE_ANALYTICS_ID，去掉頭尾的空白，網站與應用程式共用；沒有設定時是空字串，不載入 gtag */
export const ANALYTICS_ID: string = import.meta.env.VITE_ANALYTICS_ID?.trim() ?? ''

/** 應用程式的版本號：建置時由 package.json 的 version 交進來 */
export const APP_VERSION: string = import.meta.env.APP_VERSION

/** 這一次建置的 commit 的短 hash：建置時由 git 交進來，取不到時是空字串 */
export const APP_COMMIT: string = import.meta.env.APP_COMMIT

/** 開始使用的按鈕：主要的按鈕、火箭的圖示，連到應用程式；名稱是語系的 site.start */
export const SITE_START = {
  href: SITE_PATHS.app,
  icon: 'ph:rocket-launch',
  kind: 'primary',
} as const satisfies Omit<ButtonProps, 'name'>

/** 隱私權政策與服務條款最近一次修改的日期 */
export const LEGAL_UPDATED = '2026-12-16'

/** 條款裡聯絡的地方：這個專案在 GitHub 上回報問題的那一頁 */
export const ISSUES_URL = 'https://github.com/linziyou0601/hoya_money_pwa/issues'

/** 版權的年份：這個產品第一次發佈的那一年 */
export const COPYRIGHT_YEAR = 2023

/** 隱私權政策與服務條款：每一份的圖示與每一段，段照閱讀的順序 */
export const LEGAL_DOCS = {
  privacy: {
    icon: 'ph:shield-check',
    sections: [
      'scope',
      'purposes',
      'categories',
      'collection',
      'rights',
      'protection',
      'thirdParty',
      'transfer',
      'changes',
      'contact',
    ],
  },
  terms: {
    icon: 'ph:scales',
    sections: ['license', 'disclaimer', 'market', 'services', 'changes', 'contact'],
  },
} as const satisfies Record<string, { icon: IconId; sections: readonly string[] }>
