import { onUnmounted } from 'vue'

type Base64Url = string

/**
 * 儲存的憑證
 */
interface StoredCredentials {
  pinSalt?: Base64Url
  pinHash?: Base64Url
  enabled?: boolean
  biometricEnabled?: boolean
  autoLockTimeoutMs?: number
  credentialId?: Base64Url
}

/**
 * 儲存的鍵
 */
const STORAGE_KEY = 'app.lock.v1'

/**
 * 取得命名空間的鍵
 */
function _getNamespacedKey(): string {
  try {
    const { authUser } = useAuth()
    const uid = authUser.value?.uid || 'anon'
    return `${STORAGE_KEY}:${uid}`
  } catch {
    return `${STORAGE_KEY}:anon`
  }
}

/**
 * 讀取儲存的憑證
 */
function _readStored(): StoredCredentials {
  try {
    const raw = localStorage.getItem(_getNamespacedKey())
    return raw ? JSON.parse(raw) as StoredCredentials : {}
  } catch {
    return {}
  }
}

/**
 * 寫入儲存的憑證
 * @param update - 要寫入的憑證
 */
function _writeStored(update: Partial<StoredCredentials>): void {
  const current = _readStored()
  localStorage.setItem(_getNamespacedKey(), JSON.stringify({ ...current, ...update }))
}

/**
 * 將位元組轉換為 Base64 URL
 * @param bytes - 要轉換的位元組
 * @returns Base64 URL
 */
function _toBase64Url(bytes: ArrayBufferLike): Base64Url {
  const binary = String.fromCharCode(...new Uint8Array(bytes))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

/**
 * 將 Base64 URL 轉換為位元組
 * @param b64url - 要轉換的 Base64 URL
 * @returns 位元組
 */
function _fromBase64Url(b64url: Base64Url): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4)
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/')
  const str = atob(b64)
  const bytes = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i)
  return bytes
}

/**
 * 計算 SHA-256 雜湊值
 * @param data - 要計算的資料
 * @returns SHA-256 雜湊值
 */
async function _sha256(data: ArrayBuffer): Promise<ArrayBuffer> {
  return await crypto.subtle.digest('SHA-256', data)
}

/**
 * 生成隨機位元組
 * @param length - 要生成的位元組長度
 * @returns 隨機位元組
 */
function _randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(length)
  crypto.getRandomValues(buf)
  return buf as Uint8Array<ArrayBuffer>
}

// 確保初始化上鎖只處理一次
let hasInitialized = false

/**
 * 應用程式鎖定（PIN + 生物辨識）
 * - 狀態與設定存在 localStorage（裝置層級）
 * - 僅作 UI 軟鎖與本地驗證
 */
export function useAppLock() {
  // 使用 states 管理狀態
  const {
    useAppLockLockedState,
    useAppLockEnabledState,
    useAppLockBiometricEnabledState,
    useAppLockTimeoutMsState,
    useAppLockLastActiveAtState,
  } = useStates()

  const isLocked = useAppLockLockedState()
  const enabled = useAppLockEnabledState()
  const biometricEnabled = useAppLockBiometricEnabledState()
  const autoLockTimeoutMs = useAppLockTimeoutMsState()
  const lastActiveAt = useAppLockLastActiveAtState()

  // 檢查是否已設定 PIN
  const hasPin = computed(() => {
    const s = _readStored()
    return !!(s.pinSalt && s.pinHash)
  })

  // 計時器
  let inactivityTimer: number | undefined

  /**
   * 清除計時器
   */
  const _clearTimer = () => {
    if (inactivityTimer) {
      window.clearInterval(inactivityTimer)
      inactivityTimer = undefined
    }
  }

  /**
   * 啟動計時器
   */
  const _startTimer = () => {
    _clearTimer()
    inactivityTimer = window.setInterval(() => {
      if (!enabled.value) return
      const now = Date.now()
      if (now - lastActiveAt.value >= (autoLockTimeoutMs.value || 0)) {
        _lock()
      }
    }, 1000)
  }

  /**
   * 觸發活動
   */
  const _touchActivity = () => {
    lastActiveAt.value = Date.now()
  }

  /**
   * 驗證 PIN
   * @param pin - 要驗證的 PIN
   * @returns 是否驗證成功
   */
  const _verifyPin = async (pin: string): Promise<boolean> => {
    const s = _readStored()
    if (!s.pinSalt || !s.pinHash) return false
    const salt = _fromBase64Url(s.pinSalt)
    const data = new Uint8Array(salt.length + pin.length)
    data.set(salt)
    data.set(new TextEncoder().encode(pin), salt.length)
    const hash = await _sha256(data.buffer)
    const hashB64 = _toBase64Url(hash)
    return hashB64 === s.pinHash
  }

  /**
   * 鎖定
   */
  const _lock = () => {
    if (!enabled.value) return
    isLocked.value = true
  }

  /**
   * 解鎖
   */
  const _unlock = () => {
    isLocked.value = false
    _touchActivity()
  }

  /**
   * 初始化
   */
  const initialize = () => {
    if (hasInitialized) return
    hasInitialized = true

    // 初始值從本機帶入（一次性）
    if (enabled.value === false && _readStored().enabled) enabled.value = true
    if (biometricEnabled.value === false && _readStored().biometricEnabled) biometricEnabled.value = true
    if (!autoLockTimeoutMs.value && _readStored().autoLockTimeoutMs) autoLockTimeoutMs.value = _readStored().autoLockTimeoutMs!

    // 啟動時若有啟用鎖定，直接上鎖
    if (enabled.value) {
      _lock()
    }
    // 可見性切換：進背景時立即上鎖
    const onVis = () => {
      if (document.visibilityState === 'hidden' && enabled.value) _lock()
    }
    document.addEventListener('visibilitychange', onVis)
    document.addEventListener('pointerdown', _touchActivity, { passive: true })
    document.addEventListener('keydown', _touchActivity)
    _startTimer()

    // 清理
    onUnmounted(() => {
      document.removeEventListener('visibilitychange', onVis)
      document.removeEventListener('pointerdown', _touchActivity)
      document.removeEventListener('keydown', _touchActivity)
      _clearTimer()
    })
  }

  /**
   * 設定是否啟用鎖定
   */
  const setEnabled = (v: boolean) => {
    enabled.value = v
    _writeStored({ enabled: v })
    if (v) _lock()
    else _unlock()
  }

  /**
   * 設定自動鎖定超時時間
   */
  const setAutoLockTimeout = (ms: number) => {
    autoLockTimeoutMs.value = ms
    _writeStored({ autoLockTimeoutMs: ms })
    _startTimer()
  }

  /**
   * 註冊或更改 PIN
   * @param pin - 要註冊或更改的 PIN
   */
  const registerOrChangePin = async (pin: string) => {
    if (!/^\d{4,8}$/.test(pin)) throw new Error('PIN must be 4-8 digits')
    const salt = _randomBytes(16)
    const data = new Uint8Array(salt.length + pin.length)
    data.set(salt)
    data.set(new TextEncoder().encode(pin), salt.length)
    const hash = await _sha256(data.buffer)
    _writeStored({ pinSalt: _toBase64Url(salt.buffer), pinHash: _toBase64Url(hash) })
  }

  /**
   * 嘗試解鎖
   * @param pin - 要解鎖的 PIN
   * @returns 是否解鎖成功
   */
  const tryUnlock = async (pin: string): Promise<boolean> => {
    const ok = await _verifyPin(pin)
    if (ok) {
      _unlock()
      return true
    }
    return false
  }

  /**
   * 設定生物辨識是否啟用
   * @param v - 是否啟用
   */
  const setBiometricEnabled = async (v: boolean) => {
    if (v) {
      // 註冊平台憑證（最佳努力，僅做本地門檻，不做伺服器簽章驗證）
      const { authUser } = useAuth()
      const cred = await navigator.credentials.create({
        publicKey: {
          rp: { name: 'Hoya Money' },
          user: {
            id: _randomBytes(16),
            name: authUser.value?.email || 'anonymous@local',
            displayName: authUser.value?.displayName || 'Anonymous'
          },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          challenge: _randomBytes(32),
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
          timeout: 30_000
        }
      }) as PublicKeyCredential | null
      if (!cred) throw new Error('biometric_not_available')
      const rawId = (cred as PublicKeyCredential).rawId
      _writeStored({ credentialId: _toBase64Url(rawId), biometricEnabled: true })
      biometricEnabled.value = true
    } else {
      _writeStored({ credentialId: undefined, biometricEnabled: false })
      biometricEnabled.value = false
    }
  }

  /**
   * 嘗試生物辨識解鎖
   * @returns 是否解鎖成功
   */
  const tryBiometricUnlock = async (): Promise<boolean> => {
    const s = _readStored()
    if (!s.biometricEnabled || !s.credentialId) return false
    try {
      const cred = await navigator.credentials.get({
        publicKey: {
          challenge: _randomBytes(32),
          allowCredentials: [
            { id: _fromBase64Url(s.credentialId), type: 'public-key' }
          ],
          userVerification: 'required',
          timeout: 30_000
        }
      })
      if (cred) {
        _unlock()
        return true
      }
      return false
    } catch {
      return false
    }
  }

  return {
    // states
    isLocked,
    enabled,
    biometricEnabled,
    autoLockTimeoutMs,
    hasPin,
    
    // actions
    initialize,
    setEnabled,
    setAutoLockTimeout,
    registerOrChangePin,
    tryUnlock,
    setBiometricEnabled,
    tryBiometricUnlock,
  }
}


