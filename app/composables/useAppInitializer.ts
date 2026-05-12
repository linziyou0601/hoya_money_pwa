import { eventBus, APP_EVENTS } from '~/utils/events'

// 確保事件監聽只註冊一次
let hasRegisteredSwitchUserListener = false
// 確保定期雲端檢查用的暫存變數
let stopPeriodicCloudCheck: (() => void) | undefined = undefined

/**
 * 應用程式初始化管理 Composable
 * 
 * @description 統一管理應用程式啟動時的初始化流程，包括認證、資料庫、匯率、基礎資料等
 * @returns 包含初始化狀態和方法的物件
 */
export const useAppInitializer = () => {
  const { authUser, initAuth } = useAuth()
  const { useRateMapState, useAppInitializedState } = useStates()

  const rateMap = useRateMapState()
  const isAppInitialized = useAppInitializedState()
  const isInitializing = ref(false)
  const initializationError = ref<Error | null>(null)
  const initializingText = ref<string>('')
  let initAppPromise: Promise<void> | null = null

  const _showLoading = (text: string) => {
    initializingText.value = text
  }

  const _hideLoading = () => {
    initializingText.value = ''
  }

  /**
   * 重試函數
   * 
   * @description 執行異步函數，失敗時重試最多 maxRetries 次
   * @param fn 要執行的異步函數
   * @param maxRetries 最大重試次數，預設為 3
   * @param operationName 操作名稱，用於日誌顯示
   * @returns Promise，成功時 resolve，失敗時拋出最後一次錯誤
   */
  const _retry = async <T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    operationName: string = '操作'
  ): Promise<T> => {
    let lastError: Error | unknown
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        _showLoading(operationName);
        return await fn();
      } catch (error) {
        lastError = error
        if (attempt < maxRetries) {
          console.warn(`${operationName} 失敗 (嘗試 ${attempt}/${maxRetries})，將重試...`, error)
          _showLoading(`${operationName} 重試中... (${attempt}/${maxRetries})`)
          // 等待一小段時間再重試，避免立即重試
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt))
        } else {
          console.error(`${operationName} 失敗 (嘗試 ${attempt}/${maxRetries})，已達最大重試次數`, error)
        }
      }
    }
    throw lastError
  }

  /**
   * 初始化匯率資料
   * 
   * @description 從 API 載入最新匯率資料，失敗時不會阻止應用初始化
   * @returns 無回傳值，匯率載入失敗不會拋出錯誤
   */
  const initializeRateMap = async (): Promise<void> => {
    try {
      // 僅以 USD 為基準存放（USD→他幣），搭配 utils.getRate 動態換算 from→to
      // 並使用 localStorage 快取 4 小時
      const KEY = 'rate_base_USD_v1'
      const TTL_MS = 4 * 60 * 60 * 1000
      const cached = import.meta.client ? localStorage.getItem(KEY) : null
      if (cached) {
        try {
          const { ts, rates } = JSON.parse(cached)
          if (Date.now() - ts < TTL_MS && rates && typeof rates === 'object') {
            rateMap.value = rates
            _showLoading('✓ 匯率資料初始化完成（快取）')
            return
          }
        } catch {
          // 忽略解析錯誤
        }
      }

      // 使用支援 CORS 的公開 API（open.er-api.com）
      // 文件: https://www.er-api.com/ 支援直接跨域
      const base = 'USD'
      const res = await $fetch<{ result: string, base_code: string, rates: Record<string, number> }>(
        'https://open.er-api.com/v6/latest/USD',
        { method: 'GET', timeout: 5000 }
      )

      // 轉成 USD 為基準的匯率，例如 "USDUSD": 1, "USDTWD": 30, "USDEUR": 0.85
      const baseRates: Record<string, number> = Object.fromEntries(
        Object.entries(res.rates).map(([key, value]) => [`${base}${key}`, value])
      )
      rateMap.value = baseRates

      if (import.meta.client) {
        try {
          localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), rates: baseRates }))
        } catch { /* noop */ }
      }
      _showLoading('✓ 匯率資料初始化完成')
    } catch (error) {
      console.warn('匯率載入失敗，將使用預設值:', error)
      // 匯率載入失敗不應該阻止應用初始化
    }
  }

  /**
   * 初始化基礎資料
   * 
   * @description 確保個人檔案存在並建立預設帳本（如果不存在）
   * @returns 無回傳值
   */
  const initializeBasicData = async (): Promise<void> => {
    const { getCurrentProfile } = useProfile()
    const { fetchAll: fetchLedgers, add: addLedger } = useLedgers()

    // 確保個人檔案存在
    await getCurrentProfile()
    _showLoading('✓ 個人檔案確認完成')

    // 檢查並建立預設帳本
    const ledgers = await fetchLedgers()
    if (ledgers.length === 0) {
      await addLedger({
        name: 'Default',
        currency: 'TWD',
        isDefault: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      await fetchLedgers()
      _showLoading('✓ 已建立預設帳本')
    } else {
      _showLoading('✓ 帳本資料已存在')
    }
  }

  /**
   * 初始化交易相關資料
   * 
   * @description 並行載入所有與交易相關的基礎資料，包括「目前帳本」之下的帳戶、分類、專案、交易記錄、週期性交易、報表和公告
   * @returns Promise，所有資料載入完成後 resolve
   */
  const initializeTransactionRelatedData = async (): Promise<void> => {
    const { fetchAll: fetchAccounts } = useAccounts()
    const { fetchAll: fetchCategories } = useCategories()
    const { fetchAll: fetchProjects } = useProjects()
    const { fetchAll: fetchTransactions } = useTransactions()
    const { fetchAll: fetchPeriodics } = usePeriodics()
    const { fetchAll: fetchReports } = useReports()
    const { fetchAll: fetchAnnouncements } = useAnnouncements()
    
    // 並行載入所有資料以提升效能
    await Promise.all([
      fetchAccounts(),
      fetchCategories(),
      fetchProjects(),
      fetchTransactions(),
      fetchPeriodics(),
      fetchReports(),
      fetchAnnouncements()
    ])
    _showLoading('✓ 交易相關資料載入完成')
  }

  /**
   * 處理使用者資料遷移和雲端同步
   * 
   * @description 執行匿名資料遷移和雲端備份還原
   * @returns 無回傳值
   */
  const handleDataMigrationAndCloudSync = async (): Promise<void> => {
    if (!authUser.value) return

    const { migrateAnonToCurrentUser, getBackupMetas, uploadToDrive, syncToLocalNow } = useBackup()
    const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

    // 匿名資料遷移
    try {
      _showLoading('匿名資料遷移檢查開始...')
      await migrateAnonToCurrentUser((completed, total) => {
        _showLoading(`匿名資料遷移檢查中... (${completed}/${total})`)
      })
      _showLoading('✓ 匿名資料遷移檢查完成')
    } catch (e) {
      console.warn('匿名資料遷移跳過或失敗:', e)
    }

    // 雲端備份還原
    await syncToLocalNow()

    // 久未備份提醒，如果超過 7 天未備份，則提醒；使用者選擇「否」後 3 天內不再詢問
    const KEY = `hoya_money_backup_reminder_snooze_v1_${authUser.value.uid}`
    const STALE_MS = 7 * 24 * 60 * 60 * 1000
    const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000
    const snoozeUntilRaw = localStorage.getItem(KEY)
    const snoozeUntil = snoozeUntilRaw ? Number(snoozeUntilRaw) : 0
    const isSnoozed = Number.isFinite(snoozeUntil) && snoozeUntil > Date.now()

    const backupMeta = (await getBackupMetas())?.[0] ?? undefined
    const backupTime = backupMeta ? getDateFromIsoString(backupMeta.modifiedTime) : undefined
    if (!isSnoozed && (!backupTime || backupTime.getTime() < Date.now() - STALE_MS)) {
      showYesNo({
        title: 'common.long_time_no_backup',
        text: 'common.long_time_no_backup_confirm',
        confirmAction: async () => {
          try {
            showLoading()
            await uploadToDrive({ mode: 'snapshot', reason: 'manual' })
            localStorage.removeItem(KEY)
            showNotify({ text: 'other.data.backup_success' })
          } catch (error) {
            console.error('備份資料失敗:', error)
            const msg = String(error instanceof Error ? error.message : error)
            showNotify({ text: msg })
          } finally {
            hideYesNo()
            hideLoading()
          }
        },
        cancelAction: () => {
          localStorage.setItem(KEY, String(Date.now() + SNOOZE_MS))
          hideYesNo()
        }
      })
    }
  }

  /**
   * 初始化同步和週期性服務
   * 
   * @description 啟動瀏覽器間同步和定期雲端檢查服務
   * @returns 無回傳值
   */
  const initializeSyncServices = (): void => {
    // 停止之前的定期雲端檢查
    if (stopPeriodicCloudCheck) {
      stopPeriodicCloudCheck()
      stopPeriodicCloudCheck = undefined
    }

    // 初始化瀏覽器分頁間同步
    const { initSync } = useBrowserSync()
    initSync()
    _showLoading('✓ 瀏覽器分頁同步已啟動')

    // 啟動定期雲端檢查（僅限登入使用者）
    if (authUser.value) {
      const { startPeriodicCloudCheck } = useBackup()
      stopPeriodicCloudCheck = startPeriodicCloudCheck()
      _showLoading('✓ 定期雲端檢查已啟動')
    }
  }

  /**
   * 初始化帳本相關資料
   * 
   * @description 初始化帳本相關資料，包含基礎資料、交易相關資料，用於切換帳本或使用者時使用
   * @returns 無回傳值
   */
  const initializeLedgerRelatedData = async (): Promise<void> => {
    // 初始化基礎資料
    await initializeBasicData();
    // 載入交易相關資料
    await initializeTransactionRelatedData()
  }

  /**
   * 重設初始化狀態
   * 
   * @description 清除所有初始化狀態，允許重新執行初始化流程，通常用於錯誤恢復或使用者切換
   * @returns 無回傳值
   */
  const resetInitialization = (): void => {
    const { change: changeCurrentLedger } = useLedgers()
    isAppInitialized.value = false
    isInitializing.value = false
    initializationError.value = null
    changeCurrentLedger(null)
  }

  /**
   * 初始化應用程式
   * 
   * @description 執行完整的應用程式初始化流程，包括認證、資料庫、基礎資料、資料遷移和雲端同步
   * @returns Promise，初始化完成後 resolve
   * @throws 當初始化過程發生嚴重錯誤時拋出錯誤
   */
  const initializeApp = async (): Promise<void> => {
    // 若已完成初始化，直接返回
    if (isAppInitialized.value) return

    // 如已有初始化進行中，則排隊：等待當前初始化完成
    if (initAppPromise) {
      console.log('initializeApp: waiting for ongoing init to finish')
      await initAppPromise
      return
    }

    // 開始新的初始化流程
    initAppPromise = (async () => {
      // 設定初始化狀態
      resetInitialization()

      try {
        isInitializing.value = true
        _showLoading('應用程式初始化開始...')

        // 1：初始化認證系統（帶重試）
        await _retry(
          () => initAuth(),
          3,
          '認證系統初始化'
        )
        _showLoading('✓ 認證系統初始化完成')

        // 2：初始化資料庫（帶重試）
        await _retry(
          async () => {
            const { initDatabasePromise } = useDatabase()
            await initDatabasePromise
          },
          3,
          '資料庫初始化'
        )
        _showLoading('✓ 資料庫初始化完成')

        // 3：初始化匯率資料（非阻塞）
        // 不阻塞初始化流程，背景載入
        initializeRateMap().catch(console.warn)

        // 4：初始化帳本相關資料，阻塞式資料載入後，UI 可顯示（帶重試）
        await _retry(
          () => initializeLedgerRelatedData(),
          3,
          '帳本相關資料初始化'
        )
        isAppInitialized.value = true
        _showLoading('✓ 應用程式初始化完成')

        // 5：UI 顯示後啟動遷移/雲端檢查與同步服務
        ;(async () => {
          try {
            await handleDataMigrationAndCloudSync()
          } finally {
            initializeSyncServices()
          }
        })()
      } catch (error) {
        console.error('應用程式初始化失敗:', error)
        initializationError.value = error as Error
        throw error
      } finally {
        isInitializing.value = false
        _hideLoading()
      }
    })()

    // 執行初始化流程
    try {
      await initAppPromise
    } finally {
      initAppPromise = null
    }
  }

  /**
   * 重新初始化應用程式
   * 
   * @description 為 {@link initializeApp} 的簡易版，用於切換帳本或使用者時使用，不會初始化認證系統、資料庫、匯率資料
   * @returns 無回傳值
   */
  const reinitializeApp = async (): Promise<void> => {
    // 若有主初始化進行中
    if (initAppPromise) {
      // 等待完成後再執行重新初始化
      const current = initAppPromise
      console.log('reinitializeApp: waiting for ongoing init to finish')
      await current

      // 若期間已有其他重新初始化開始，直接等待該流程結束即可
      if (initAppPromise && initAppPromise !== current) {
        console.log('reinitializeApp: another reinit already started, awaiting it')
        await initAppPromise
        return
      }
    }

    // 將重新初始化流程也序列化到共用的 initAppPromise
    initAppPromise = (async () => {
      // 重設初始化狀態
      resetInitialization()
      try {
        isInitializing.value = true
        _showLoading('應用程式重新初始化開始...')

        // 初始化帳本相關資料，阻塞式資料載入後，UI 可顯示（帶重試）
        await _retry(
          () => initializeLedgerRelatedData(),
          3,
          '帳本相關資料重新初始化'
        )
        isAppInitialized.value = true
        _showLoading('✓ 應用程式重新初始化完成')

        // UI 顯示後再啟動遷移/雲端檢查與同步服務
        ;(async () => {
          try {
            await handleDataMigrationAndCloudSync()
          } finally {
            initializeSyncServices()
          }
        })()
      } catch (error) {
        console.error('應用程式重新初始化失敗:', error)
        initializationError.value = error as Error
      } finally {
        isInitializing.value = false
        _hideLoading()
      }
    })()

    // 執行重新初始化流程
    try {
      await initAppPromise
    } finally {
      initAppPromise = null
    }
  }

  if (!hasRegisteredSwitchUserListener) {
    // 監聽資料庫切換事件，執行初始化流程
    eventBus.on(APP_EVENTS.RELOAD_LEDGER_DATA, async () => {
      await reinitializeApp()
    })

    // 監聽資料重載請求，執行交易相關資料初始化
    eventBus.on(APP_EVENTS.RELOAD_TRANSACTION_DATA, initializeTransactionRelatedData)

    hasRegisteredSwitchUserListener = true
  }

  return {
    isAppInitialized: computed(() => isAppInitialized.value),
    isInitializing: computed(() => isInitializing.value),
    initializationError: computed(() => initializationError.value),
    initializeApp,
    initializingText: computed(() => initializingText.value),
  }
}
