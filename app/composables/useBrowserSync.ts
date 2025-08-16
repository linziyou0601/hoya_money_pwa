import { eventBus, APP_EVENTS } from '~/utils/events'
import { useAuth } from "./useAuth"

const { authUser } = useAuth()

/**
 * 同步訊息介面
 */
interface SyncMessage {
  /** 時間戳記 */
  timestamp: number
  /** 訊息來源（避免循環廣播） */
  source?: string
}

/**
 * 瀏覽器間同步管理 Composable
 * 
 * @description 處理同一瀏覽器內不同分頁間的資料同步，當一個分頁的資料變更時通知其他分頁更新
 * @returns 包含同步相關方法的物件
 */
export const useBrowserSync = () => {
  const channel = ref<BroadcastChannel | null>(null)
  const tabId = `tab_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
  const isReloading = ref(false)

  /**
   * 初始化瀏覽器分頁間同步機制
   * 
   * @description 建立 BroadcastChannel 並設定訊息接收處理器，用於同一瀏覽器不同分頁間的資料同步
   * @returns 無回傳值
   */
  const initSync = (): void => {
    // 檢查是否在客戶端環境且尚未初始化
    if (!import.meta.client || channel.value) return

    try {
      // 建立 BroadcastChannel 頻道
      channel.value = new BroadcastChannel('hoya-money-sync')

      // 設定訊息接收處理器
      channel.value.onmessage = async (event: MessageEvent<SyncMessage>) => {
        const { source } = event.data
        console.log('Received sync message from:', source)

        // 避免處理自己發送的訊息，防止無限循環
        if (source === tabId || isReloading.value) {
          return
        }

        // 只處理目前使用者的變更或使用者切換事件
        await reloadAllData()
      }
      
      console.log('Browser sync initialized')
    } catch (error) {
      console.warn('Failed to initialize browser sync:', error)
    }
  }

  /**
   * 廣播資料變更訊息
   * 
   * @description 通知其他分頁目前使用者的資料已變更，需要重新載入，適用於新增、修改、刪除資料後
   * @returns 無回傳值
   */
  const broadcastDataChange = (): void => {
    // 檢查 channel 是否可用且非重新載入狀態
    if (!channel.value || isReloading.value) return

    try {
      const message: SyncMessage = {
        timestamp: Date.now(),
        source: tabId
      }

      channel.value.postMessage(message)
      console.log('Broadcasted data change for user:', authUser.value?.uid)
    } catch (error) {
      console.warn('Failed to broadcast data change:', error)
    }
  }

  /**
   * 重新載入所有資料
   * 
   * @description 重新載入使用者檔案和所有交易相關資料，通常在接收到其他分頁的同步訊息後執行
   * @returns 無回傳值，但會等待所有資料載入完成
   */
  const reloadAllData = async (): Promise<void> => {
    // 防止重複執行重新載入
    if (isReloading.value) return
    
    try {
      isReloading.value = true
      console.log('Starting data reload...')

      // 切換到對應使用者的資料庫（實體隔離）
      await eventBus.emitAsync(APP_EVENTS.SWITCH_DATABASE_USER, {
        userKey: authUser.value?.uid ?? 'anon'
      })
      console.log('Database switched')

      // 重新載入所有交易相關資料
      eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
      console.log('All data reloaded')
    } catch (error) {
      console.error('Failed to reload data:', error)
    } finally {
      // 確保重新載入狀態被重置
      isReloading.value = false
    }
  }

  /**
   * 清理同步資源
   * 
   * @description 關閉 BroadcastChannel 並清理相關資源，通常在組件卸載時呼叫
   * @returns 無回傳值
   */
  const cleanup = (): void => {
    if (channel.value) {
      channel.value.close()
      channel.value = null
    }
  }

  // 僅在有作用中的元件實例時註冊 onUnmounted，否則退回使用 beforeunload
  if (getCurrentInstance()) {
    onUnmounted(() => {
      cleanup()
    })
  } else if (import.meta.client) {
    window.addEventListener('beforeunload', cleanup)
  }

  return {
    initSync,
    broadcastDataChange,
    cleanup
  }
}