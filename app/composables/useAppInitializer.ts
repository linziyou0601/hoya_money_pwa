import { eventBus, APP_EVENTS } from '~/utils/events'

const { authUser, initAuth } = useAuth()
const { useRateMapState, useAppInitializedState } = useStates()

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
  const rateMap = useRateMapState()
  const isAppInitialized = useAppInitializedState()
  const isInitializing = ref(false)
  const initializationError = ref<Error | null>(null)

  /**
   * 初始化匯率資料
   * 
   * @description 從 API 載入最新匯率資料，失敗時不會阻止應用初始化
   * @returns 無回傳值，匯率載入失敗不會拋出錯誤
   */
  const initializeRateMap = async (): Promise<void> => {
    try {
      let newRateMap: { [key: string]: number } = {}

      if (false && import.meta.dev) {
        // 開發環境：沿用 devProxy 的 /rate
        const data = await $fetch<string>('/rate', { headers: { 'Content-Type': 'application/json' } })
        const jsonData = JSON.parse(data ?? '{}') as { [key: string]: { Exrate: number, UTC: string } }
        newRateMap = Object.entries(jsonData).reduce((acc, [key, value]) => {
          acc[key] = value.Exrate
          return acc
        }, {} as { [key: string]: number })
      } else {
        // 生產環境：改用支援 CORS 的公開 API（open.er-api.com）
        // 文件: https://www.er-api.com/ 支援直接跨域
        const base = 'USD'
        const res = await $fetch<{ result: string, base_code: string, rates: Record<string, number> }>(
          'https://open.er-api.com/v6/latest/USD',
          { method: 'GET' }
        )

        // 構建 pair 形式的 rateMap，例如 USDTWD
        const rates = { ...res.rates, [base]: 1 }
        const currencies = Object.keys(rates)
        for (const from of currencies) {
          const fromRate = rates[from as keyof typeof rates]
          if (!fromRate) continue
          for (const to of currencies) {
            if (from === to) continue
            const toRate = rates[to as keyof typeof rates]
            if (!toRate) continue
            newRateMap[`${from}${to}`] = toRate / fromRate
          }
        }
      }

      rateMap.value = newRateMap
      console.log('✓ 匯率資料初始化完成')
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
    console.log('✓ 個人檔案確認完成')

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
      console.log('✓ 已建立預設帳本')
    } else {
      console.log('✓ 帳本資料已存在')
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
    console.log('✓ 交易相關資料載入完成')
  }

  /**
   * 處理使用者資料遷移和雲端同步
   * 
   * @description 執行匿名資料遷移和雲端備份還原
   * @returns 無回傳值
   */
  const handleDataMigrationAndCloudSync = async (): Promise<void> => {
    if (!authUser.value) return

    const { migrateAnonToCurrentUser, checkRemoteNewer, downloadFromDrive, importFromJson } = useBackup()

    // 匿名資料遷移
    try {
      console.log('匿名資料遷移檢查開始...')
      await migrateAnonToCurrentUser()
      console.log('✓ 匿名資料遷移檢查完成')
    } catch (e) {
      console.warn('匿名資料遷移跳過或失敗:', e)
    }

    // 雲端備份還原
    try {
      const hasNewerBackup = await checkRemoteNewer()
      if (hasNewerBackup) {
        console.log('檢測到雲端備份較新，自動還原中...')
        const cloudSnapshot = await downloadFromDrive()
        if (cloudSnapshot) {
          await importFromJson(cloudSnapshot)
          console.log('✓ 雲端備份還原完成')
        }
      } else {
        console.log('✓ 雲端備份檢查完成（無更新）')
      }
    } catch (e) {
      console.warn('雲端備份檢查失敗:', e)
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
    console.log('✓ 瀏覽器分頁同步已啟動')

    // 啟動定期雲端檢查（僅限登入使用者）
    if (authUser.value) {
      const { startPeriodicCloudCheck } = useBackup()
      stopPeriodicCloudCheck = startPeriodicCloudCheck()
      console.log('✓ 定期雲端檢查已啟動')
    }
  }

  /**
   * 初始化帳本相關資料
   * 
   * @description 初始化帳本相關資料，包含基礎資料、交易相關資料、資料遷移和雲端同步、同步服務，用於切換帳本或使用者時使用
   * @returns 無回傳值
   */
  const initializeLedgerRelatedData = async (): Promise<void> => {
    // 初始化基礎資料
    await initializeBasicData();
    // 載入交易相關資料
    await initializeTransactionRelatedData()
    // 處理資料遷移和雲端同步
    await handleDataMigrationAndCloudSync()
    // 初始化同步服務
    initializeSyncServices()
  }

  /**
   * 重設初始化狀態
   * 
   * @description 清除所有初始化狀態，允許重新執行初始化流程，通常用於錯誤恢復或使用者切換
   * @returns 無回傳值
   */
  const resetInitialization = (): void => {
    isAppInitialized.value = false
    isInitializing.value = false
    initializationError.value = null
  }

  /**
   * 初始化應用程式
   * 
   * @description 執行完整的應用程式初始化流程，包括認證、資料庫、基礎資料、資料遷移和雲端同步
   * @returns Promise，初始化完成後 resolve
   * @throws 當初始化過程發生嚴重錯誤時拋出錯誤
   */
  const initializeApp = async (): Promise<void> => {
    // 防止重複初始化
    if (isAppInitialized.value || isInitializing.value) {
      return
    }

    // 設定初始化狀態
    resetInitialization()

    try {
      isInitializing.value = true
      console.log('應用程式初始化開始...')

      // 1：初始化認證系統
      await initAuth()
      console.log('✓ 認證系統初始化完成')

      // 2：初始化資料庫
      const { initDatabasePromise } = useDatabase()
      await initDatabasePromise
      console.log('✓ 資料庫初始化完成')

      // 3：初始化匯率資料（非阻塞）
      await initializeRateMap()

      // 4：初始化帳本相關資料
      await initializeLedgerRelatedData()

      isAppInitialized.value = true
      console.log('✓ 應用程式初始化完成')
    } catch (error) {
      console.error('應用程式初始化失敗:', error)
      initializationError.value = error as Error
      throw error
    } finally {
      isInitializing.value = false
    }
  }

  /**
   * 重新初始化應用程式
   * 
   * @description 為 {@link initializeApp} 的簡易版，用於切換帳本或使用者時使用，不會初始化認證系統、資料庫、匯率資料
   * @returns 無回傳值
   */
  const reinitializeApp = async (): Promise<void> => {
    resetInitialization()
    try {
      isInitializing.value = true
      console.log('應用程式重新初始化開始...')

      // 初始化帳本相關資料
      await initializeLedgerRelatedData()

      isAppInitialized.value = true
      console.log('✓ 應用程式重新初始化完成')
    } catch (error) {
      console.error('應用程式重新初始化失敗:', error)
      initializationError.value = error as Error
    } finally {
      isInitializing.value = false
    }
  }

  if (!hasRegisteredSwitchUserListener) {
    // 監聽資料庫切換事件，執行初始化流程
    eventBus.on(APP_EVENTS.DATABASE_SWITCHED, async () => {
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
  }
}
