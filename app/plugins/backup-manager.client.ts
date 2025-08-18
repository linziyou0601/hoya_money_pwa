import { defineNuxtPlugin } from 'nuxt/app'
import { watch } from 'vue'
import { useAppInitializer } from '../composables/useAppInitializer'
import { useAuth } from '../composables/useAuth'
import { useBackup } from '../composables/useBackup'
import { useStates } from '../composables/useStates'

/**
 * 整合備份管理插件
 * 
 * @description 提供完整的備份管理機制，包括：
 * - 定期自動備份（每 10 分鐘）
 * - 資料變更時的即時備份
 * - 視窗隱藏時的去抖動備份
 * - 頁面關閉前的最後一次備份
 */
export default defineNuxtPlugin((nuxtApp) => {
  console.log('backup-manager plugin loaded1')
  // 僅在客戶端執行
  if (!import.meta.client) return

  console.log('backup-manager plugin loaded2')
  nuxtApp.hook('app:mounted', () => {
    const { isAppInitialized } = useAppInitializer()
    const { authUser } = useAuth()
    const { uploadToDrive, uploadToDriveAfterDebounce } = useBackup()
    const {
      useAccountMapState,
      useCategoryMapState,
      useSubCategoryMapState,
      useProjectMapState,
      useTxnHeaderMapState,
      useTxnDetailMapState,
      usePeriodicMapState,
      useReportCriterionMapState,
      useStatisticSettingMapState,
      useLedgerMapState
    } = useStates()

    let intervalId: ReturnType<typeof setInterval> | null = null

    /**
     * 設定定期備份計時器
     * 
     * @description 根據使用者登入狀態和應用初始化狀態來啟動或停止定期備份
     * @returns 無回傳值
     */
    const setupPeriodicBackup = (): void => {
      // 清除現有的計時器
      if (intervalId) {
        clearInterval(intervalId)
        intervalId = null
      }

      // 僅在使用者已登入且應用已初始化時設定定期備份
      if (authUser.value && isAppInitialized.value) {
        intervalId = setInterval(() => {
          uploadToDrive().catch(() => {
            // 忽略備份錯誤，避免中斷應用運行
          })
        }, 10 * 60 * 1000) // 每 10 分鐘備份一次
        
        console.log('✓ Periodic backup started (every 10 minutes)')
      }
    }

    /**
     * 建立資料變更監聽器
     * 
     * @description 監聽指定的響應式資料來源，當資料變更時觸發去抖動備份
     * @param source - 要監聽的響應式資料來源
     * @returns 無回傳值
     */
    const createDataChangeWatcher = (source: () => unknown): void => {
      watch(source, () => {
        // 僅在使用者已登入且應用已初始化時觸發備份
        if (authUser.value && isAppInitialized.value) {
          uploadToDriveAfterDebounce()
        }
      }, { deep: true })
    }

    /**
     * 處理視窗可見性變化
     * 
     * @description 當視窗隱藏時觸發去抖動備份，避免頻繁切換時過度備份
     * @returns 無回傳值
     */
    const handleVisibilityChange = (): void => {
      if (document.hidden && authUser.value) {
        uploadToDriveAfterDebounce()
      }
    }

    /**
     * 處理頁面關閉前的備份和清理
     * 
     * @description 在頁面關閉前嘗試進行最後一次備份並清理資源
     * @returns 無回傳值
     */
    const handleBeforeUnload = (): void => {
      // 嘗試進行最後一次備份
      if (authUser.value) {
        uploadToDrive().catch(() => {
          // 忽略備份錯誤
        })
      }

      // 清理定期備份計時器
      if (intervalId) {
        clearInterval(intervalId)
        intervalId = null
      }

      // 移除事件監聽器
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }

    // 設定各種資料狀態變更的監聽器
    createDataChangeWatcher(() => useAccountMapState().value)
    createDataChangeWatcher(() => useCategoryMapState().value)
    createDataChangeWatcher(() => useSubCategoryMapState().value)
    createDataChangeWatcher(() => useProjectMapState().value)
    createDataChangeWatcher(() => useTxnHeaderMapState().value)
    createDataChangeWatcher(() => useTxnDetailMapState().value)
    createDataChangeWatcher(() => usePeriodicMapState().value)
    createDataChangeWatcher(() => useReportCriterionMapState().value)
    createDataChangeWatcher(() => useStatisticSettingMapState().value)
    createDataChangeWatcher(() => useLedgerMapState().value)

    // 監聽登入狀態和應用初始化狀態變化，以設定定期備份
    watch([
      () => authUser.value,
      () => isAppInitialized.value
    ], setupPeriodicBackup, { immediate: true })

    // 監聽視窗可見性變化
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // 監聽頁面關閉事件
    window.addEventListener('beforeunload', handleBeforeUnload)

    console.log('✓ Backup manager plugin initialized')
  })
})
