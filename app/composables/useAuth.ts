import { getAnalytics } from "firebase/analytics";
import type { Auth } from "firebase/auth";
import { browserLocalPersistence, getAuth, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, setPersistence, signInWithPopup, signOut } from "firebase/auth";
import { APP_EVENTS, eventBus } from '~/utils/events';
import { useBrowserSync } from './useBrowserSync';
import { ensureFirebaseApp as ensureFirebaseAppSingleton } from './useFirebase';

// -------------------- Firebase --------------------
const firebaseAppRef = shallowRef<ReturnType<typeof ensureFirebaseAppSingleton> | null>(null)
const authRef = shallowRef<ReturnType<typeof getAuth> | null>(null)
const analyticsRef = shallowRef<ReturnType<typeof getAnalytics> | null>(null)

// -------------------- States --------------------
const { useAuthUserState, useAccessTokenState, useIsAuthReadyState } = useStates()
const authUser = useAuthUserState()
const accessToken = useAccessTokenState()
const isAuthReady = useIsAuthReadyState()

/**
 * 確保 Firebase 應用程式已初始化
 * 
 * @description 檢查並初始化 Firebase App、Auth 和 Analytics 實例，使用執行環境配置，確保單例模式
 * @returns 無回傳值，會更新 firebaseAppRef、authRef 和 analyticsRef
 */
function ensureFirebaseApp(): void {
  if (firebaseAppRef.value && authRef.value) return
  const app = ensureFirebaseAppSingleton()
  firebaseAppRef.value = app
  authRef.value = getAuth(app)
  analyticsRef.value = getAnalytics(app)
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

    // 明確設定持久化為 local，避免重開頁面時短暫掉成匿名
    try {
      await setPersistence(authRef.value as Auth, browserLocalPersistence)
    } catch (e) {
      console.warn('using default because setPersistence failed:', e)
    }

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
            // 如果是首次登入，則還不需要重新載入資料，因為資料庫會進行首次初始化
            needToReload: isAuthReady.value,
          })

          // 通知其他分頁使用者狀態已變更
          try {
            const { broadcastDataChange } = useBrowserSync() // 延遲載入避免循環依賴
            broadcastDataChange()
          } catch (e) {
            console.warn('Broadcasting user change failed:', e)
          }
        } catch (error) {
          console.warn('Synchronizing user state failed:', error)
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
        console.error('Google sign out failed:', errorCode, errorMessage)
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
