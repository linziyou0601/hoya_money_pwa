/** 環境變數的型別：Vite 的用戶端型別，與部署設定交進來的、建置時交給程式的值 */

/// <reference types="vite/client" />

/** 部署設定交進來的環境變數與建置時交給程式的值 */
interface ImportMetaEnv {
  /** 網站的根，以 / 開頭與結尾，沒有設定時是網域的根；vite.config.ts 照它設定路由、manifest 與 service worker */
  readonly VITE_BASE_PATH?: string
  /** 正式站的 GA4 評估 ID，沒有設定時不載入 gtag，自架的人填自己的 */
  readonly VITE_ANALYTICS_ID?: string
  /** 正式站的 Google OAuth 用戶端 ID，沒有設定時由自架的人在表單裡填自己的 */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** WebMCP 試用的權杖，vite.config.ts 寫進 index.html 的 <meta>，沒有設定時不寫 */
  readonly VITE_WEBMCP_TRIAL_TOKEN?: string
  /** 應用程式的版本號，建置時由 package.json 的 version 交進來 */
  readonly APP_VERSION: string
  /** 這一次建置的 commit 的短 hash，建置時由 git 交進來，取不到時是空字串 */
  readonly APP_COMMIT: string
}
