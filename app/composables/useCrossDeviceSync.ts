/**
 * 同步狀態介面
 */
interface SyncStatus {
  /** 是否有網路連線 */
  isOnline: boolean
  /** 最後同步時間 */
  lastSyncTime: Date | null
  /** 是否正在同步中 */
  isSyncing: boolean
  /** 是否有衝突 */
  hasConflict: boolean
  /** 同步錯誤訊息 */
  syncError: string | null
}

/**
 * 跨裝置同步管理 Composable
 * 
 * @description 處理跨裝置同步的狀態管理，包括：
 * 1. 網路狀態監控
 * 2. 同步狀態指示器  
 * 3. 手動同步觸發
 * 4. 同步狀態文字和圖示
 */
export const useCrossDeviceSync = () => {
  const { authUser } = useAuth()
  const { uploadToDrive, downloadFromDrive, importFromJson, checkRemoteNewer } = useBackup()

  const syncStatus = ref<SyncStatus>({
    isOnline: false,
    lastSyncTime: null,
    isSyncing: false,
    hasConflict: false,
    syncError: null
  })

  /**
   * 檢測並監聽網路狀態變化
   * 
   * @description 初始化網路狀態檢測並設定事件監聽器，當網路狀態改變時更新同步狀態
   * @returns 無回傳值
   */
  const checkOnlineStatus = (): void => {
    if (!import.meta.client) return
    
    // 設定初始網路狀態
    syncStatus.value.isOnline = navigator.onLine
    
    // 監聽網路恢復連線事件
    window.addEventListener('online', () => {
      syncStatus.value.isOnline = true
      console.log('✓ Network connected, can sync')
    })
    
    // 監聽網路斷線事件
    window.addEventListener('offline', () => {
      syncStatus.value.isOnline = false
      console.log('✗ Network disconnected')
    })
  }

  /**
   * 執行同步
   * 
   * @param fullSync 是否進行完整同步
   * @returns 是否成功完成同步
   */
  const _performSync = async (fullSync: boolean): Promise<boolean> => {
    // 檢查使用者登入狀態和是否正在同步中
    if (!authUser.value || syncStatus.value.isSyncing) return false

    try {
      // 如果要進行完整同步，則先備份本地資料
      if (fullSync) {
        console.log('Start full sync...')
        await uploadToDrive()
        console.log('✓ Local data has been backed up to cloud')
      } else {
        console.log('Start smart sync...')
      }

      // 檢查並下載雲端最新資料
      let result = false;
      const hasRemoteUpdates = await checkRemoteNewer()
      if (hasRemoteUpdates) {
        console.log('Cloud data is newer, updating local data...')
        const cloudData = await downloadFromDrive()
        if (cloudData) {
          // 清除並匯入本地資料
          await importFromJson(cloudData)
          console.log('✓ Local data has been updated from cloud')
          // 更新最後同步時間
          syncStatus.value.lastSyncTime = new Date()
          result = true;
        }
      } else {
        console.log('Local and cloud data are the same, no need to update')
        result = true;
      }

      // 如果是完整同步，則一律更新最後同步時間
      if (fullSync) {
        syncStatus.value.lastSyncTime = new Date()
      }

      // 回傳結果
      return result;
    } catch (error) {
      console.error('✗ Sync failed:', error)
      syncStatus.value.syncError = error instanceof Error ? error.message : 'Sync failed'
      return false
    } finally {
      // 確保同步狀態被重置
      syncStatus.value.isSyncing = false
    }
  }

  /**
   * 取得同步狀態的使用者友好文字描述
   * 
   * @description 根據目前同步狀態回傳對使用者友好的中文描述，包含時間相對描述
   * @returns 同步狀態的中文描述字串
   * @example
   * // 可能的回傳值：
   * // '未登入', '離線', '同步中...', '同步出錯'
   * // '剛剛同步', '5分鐘前同步', '2小時前同步', '3天前同步'
   * // '從未同步'
   */
  const getSyncStatusText = computed(() => {
    // 檢查使用者登入狀態
    if (!authUser.value) return '未登入'
    
    // 檢查網路連線狀態
    if (!syncStatus.value.isOnline) return '離線'
    
    // 檢查是否正在同步中
    if (syncStatus.value.isSyncing) return '同步中...'
    
    // 檢查是否有同步錯誤
    if (syncStatus.value.syncError) return '同步出錯'
    
    // 計算並顯示最後同步時間
    if (syncStatus.value.lastSyncTime) {
      const timeDiff = Date.now() - syncStatus.value.lastSyncTime.getTime()
      const minutes = Math.floor(timeDiff / 60000)
      
      if (minutes < 1) return '剛剛同步'
      if (minutes < 60) return `${minutes}分鐘前同步`
      
      const hours = Math.floor(minutes / 60)
      if (hours < 24) return `${hours}小時前同步`
      
      const days = Math.floor(hours / 24)
      return `${days}天前同步`
    }
    
    return '從未同步'
  })

  /**
   * 取得同步狀態的視覺圖示
   * 
   * @description 根據目前同步狀態回傳對應的 emoji 圖示，用於 UI 顯示
   * @returns 表示同步狀態的 emoji 字元
   * @example
   * // 可能的回傳值：
   * // '👤' (未登入), '📴' (離線), '🔄' (同步中)
   * // '❌' (錯誤), '⚠️' (衝突), '✅' (已同步), '⏳' (等待中)
   */
  const getSyncStatusIcon = computed(() => {
    // 使用者未登入
    if (!authUser.value) return '👤'
    
    // 網路離線狀態
    if (!syncStatus.value.isOnline) return '📴'
    
    // 正在同步中
    if (syncStatus.value.isSyncing) return '🔄'
    
    // 同步錯誤
    if (syncStatus.value.syncError) return '❌'
    
    // 資料衝突警告
    if (syncStatus.value.hasConflict) return '⚠️'
    
    // 已成功同步
    if (syncStatus.value.lastSyncTime) return '✅'
    
    // 預設等待狀態
    return '⏳'
  })

  // 初始化
  onMounted(() => {
    checkOnlineStatus()
  })

  return {
    syncStatus: computed(() => syncStatus.value),
    getSyncStatusText,
    getSyncStatusIcon,
    performFullSync: () => _performSync(true),
    performSmartSync: () => _performSync(false)
  }

}