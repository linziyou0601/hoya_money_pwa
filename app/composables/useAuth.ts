import { getAnalytics } from "firebase/analytics";
import { initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getAuth, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { useBrowserSync } from './useBrowserSync'
import { eventBus, APP_EVENTS } from '~/utils/events'

/**
 * 使用者資訊介面
 */
interface AuthUserLite {
  /** 使用者唯一識別碼 */
  uid: string
  /** 電子信箱 */
  email: string
  /** 顯示名稱 */
  displayName?: string
  /** 個人照片網址 */
  photoURL?: string
}

// -------------------- Firebase --------------------
const firebaseAppRef = shallowRef<ReturnType<typeof initializeApp> | null>(null)
const authRef = shallowRef<ReturnType<typeof getAuth> | null>(null)
const analyticsRef = shallowRef<ReturnType<typeof getAnalytics> | null>(null)

// -------------------- States --------------------
const authUser = useState<AuthUserLite | null>('auth.user', () => ref<AuthUserLite | null>(null))
const accessToken = useState<string | null>('auth.accessToken', () => ref<string | null>(null))
const isAuthReady = useState<boolean>('auth.ready', () => ref(false))

/**
 * 確保 Firebase 應用程式已初始化
 * 
 * @description 檢查並初始化 Firebase App、Auth 和 Analytics 實例，使用執行環境配置，確保單例模式
 * @returns 無回傳值，會更新 firebaseAppRef、authRef 和 analyticsRef
 */
function ensureFirebaseApp(): void {
  // 如果已經初始化則直接返回
  if (firebaseAppRef.value && authRef.value) return
  
  // 從執行環境取得 Firebase 配置
  const config = useRuntimeConfig()
  const firebaseConfig = {
    apiKey: config.public.FIREBASE_API_KEY,
    authDomain: config.public.FIREBASE_AUTH_DOMAIN,
    projectId: config.public.FIREBASE_PROJECT_ID,
    storageBucket: config.public.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: config.public.FIREBASE_MESSAGING_SENDER_ID,
    appId: config.public.FIREBASE_APP_ID,
    measurementId: config.public.FIREBASE_MEASUREMENT_ID,
  }
  
  // 初始化 Firebase 服務
  firebaseAppRef.value = initializeApp(firebaseConfig)
  authRef.value = getAuth(firebaseAppRef.value)
  analyticsRef.value = getAnalytics(firebaseAppRef.value)
}

/**
 * Firebase 認證管理 Composable
 * 
 * @description 提供完整的 Firebase 認證功能，包括 Google 登入/登出、狀態管理和資料庫切換
 * @returns 包含認證狀態和方法的物件
 */
export function useAuth() {

  /**
   * 初始化 Firebase 認證並監聽登入狀態變化
   * 
   * @description 設定 onAuthStateChanged 監聽器，當使用者登入/登出時自動更新狀態並切換資料庫，確保認證系統正常運作
   * @returns Promise，初始化完成後 resolve
   * @throws 當認證初始化過程發生嚴重錯誤時可能拋出錯誤
   */
  const initAuth = async (): Promise<void> => {
    // 防止重複初始化
    if (isAuthReady.value) return

    ensureFirebaseApp()

    // 檢查是否有 redirect 回來的登入結果（備用方案，目前主要使用 popup）
    try {
      const result = await getRedirectResult(authRef.value!)
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result)
        accessToken.value = credential?.accessToken ?? null
      }
    } catch (error) {
      // 忽略非致命錯誤，避免阻塞初始化流程
      console.warn('getRedirectResult failed:', error)
    }

    // 監聽登入狀態變化並處理相關業務邏輯
    await new Promise<void>((resolve) => {
      onAuthStateChanged(authRef.value as Auth, async (user) => {
        // 更新使用者狀態
        if (user) {
          authUser.value = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || undefined,
            photoURL: user.photoURL || undefined,
          }
        } else {
          authUser.value = null
          accessToken.value = null
        }

        // 同步目前使用者狀態到系統各處
        try {
          // 切換到對應使用者的資料庫（實體隔離）
          await eventBus.emitAsync(APP_EVENTS.SWITCH_DATABASE_USER, {
            userKey: user?.uid ?? 'anon',
          })

          // 通知其他分頁使用者狀態已變更
          try {
            const { broadcastDataChange } = useBrowserSync() // 延遲載入避免循環依賴
            broadcastDataChange()
          } catch (e) {
            console.warn('廣播使用者變更失敗:', e)
          }
        } catch (error) {
          console.warn('同步使用者狀態失敗:', error)
        }

        // 標記認證系統已就緒
        isAuthReady.value = true
        resolve()
      })
    })
  }

  /**
   * 使用 Google 帳戶登入
   * 
   * @description 開啟 Google 登入彈窗，取得使用者授權並儲存 access token（包含 Google Drive 權限），用於備份功能
   * @returns Promise，登入完成後 resolve
   * @throws 當登入過程發生錯誤時拋出錯誤（如使用者取消登入、網路錯誤等）
   */
  const signInWithGoogle = async ({ forceConsent = false }: { forceConsent?: boolean } = {}): Promise<void> => {
    ensureFirebaseApp()

    // 設定 Google 認證提供者並加入 Google Drive 權限範圍
    const provider = new GoogleAuthProvider()
    provider.addScope('https://www.googleapis.com/auth/drive.appdata')
    provider.setCustomParameters({
      include_granted_scopes: 'true',
      ...(forceConsent ? { prompt: 'consent' } : {}),
    })

    // 開啟登入彈窗並取得認證結果
    const result = await signInWithPopup(authRef.value!, provider)
    const credential = GoogleAuthProvider.credentialFromResult(result)

    // 儲存 access token 用於 Google Drive API 調用
    accessToken.value = credential?.accessToken ?? null
  }

  /**
   * 登出 Google 帳戶
   * 
   * @description 執行登出並清除 access token，系統會自動觸發 onAuthStateChanged 並切換回匿名資料庫
   * @returns Promise，登出完成後 resolve
   */
  const signOutFromGoogle = async (): Promise<void> => {
    ensureFirebaseApp()

    // 執行 Firebase 登出
    await signOut(authRef.value!)
      .catch(error => {
        const errorCode = error.code
        const errorMessage = error.message
        console.error('Google 登出失敗:', errorCode, errorMessage)
      })

    // 清除儲存的 access token
    accessToken.value = null
  }

  return {
    // states
    authUser: computed(() => authUser.value),
    accessToken: computed(() => accessToken.value),
    isAuthReady: computed(() => isAuthReady.value),
    // actions
    initAuth,
    signInWithGoogle,
    signOutFromGoogle,
  }

}
