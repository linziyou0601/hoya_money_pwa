/**
 * Google Drive API 封裝
 *
 * - 統一管理 Drive access token 的取得/快取/過期處理/重試
 * - 提供 driveFetch 作為已授權的 fetch 介面
 */
export function useDriveApi() {
  const { accessToken, authUser, signInWithGoogle } = useAuth()

  let tokenPromise: Promise<string> | null = null

  /**
   * 確保可用的 Drive Access Token
   *
   * @param options.interactive 是否可互動（允許彈窗授權）
   * @param options.force 是否強制重新取得 token
   * @returns 可用的 Drive Access Token
   */
  const ensureDriveAccessToken = async (options?: { interactive?: boolean; force?: boolean }): Promise<string> => {
    const interactive = options?.interactive ?? false
    const force = options?.force ?? false

    if (!force && accessToken.value) return accessToken.value

    if (!tokenPromise) {
      tokenPromise = (async () => {
        if (!accessToken.value) {
          if (!authUser.value) throw new Error('auth.not_signed_in')
          // TODO: if (!interactive) throw new Error('auth.no_drive_token_non_interactive')
          await signInWithGoogle({ forceConsent: interactive || force })
        }
        if (!accessToken.value) throw new Error('auth.no_drive_token')
        return accessToken.value
      })().finally(() => { tokenPromise = null })
    }

    return await tokenPromise
  }

  /**
   * 已帶授權頭的 fetch
   *
   * @param options.interactive 無 token 或授權過期時是否互動取 token
   * @param options.retryOnAuthError 收到 401/403 時是否重試一次
   * @returns 已帶授權頭的 fetch，若重試一次仍失敗則拋出錯誤
   */
  const driveFetch = async (
    url: string,
    init?: RequestInit,
    options?: { interactive?: boolean; retryOnAuthError?: boolean }
  ): Promise<Response> => {
    const interactive = options?.interactive ?? false
    const retryOnAuthError = options?.retryOnAuthError ?? true

    let token = await ensureDriveAccessToken({ interactive })
    const headers = new Headers(init?.headers || {})
    headers.set('Authorization', `Bearer ${token}`)

    let res = await fetch(url, { ...init, headers })
    if (!token && (res.status === 401 || res.status === 403) && retryOnAuthError) {
      token = await ensureDriveAccessToken({ interactive: true, force: true })
      headers.set('Authorization', `Bearer ${token}`)
      res = await fetch(url, { ...init, headers })
    }
    return res
  }

  return { ensureDriveAccessToken, driveFetch }
}


