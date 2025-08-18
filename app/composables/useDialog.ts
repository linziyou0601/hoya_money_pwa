import type { GlobalSyncingData, GlobalLoadingData, GlobalNotifyData, GlobalYesNoData } from "~/types/globalDialog"

/**
 * 統一的全域對話框管理 Composable
 */
export function useDialog() {
  const { useGlobalSyncingState, useGlobalLoadingState, useGlobalNotifyState, useGlobalYesNoState } = useStates()
  
  const globalSyncingState = useGlobalSyncingState()
  const globalLoadingState = useGlobalLoadingState()
  const globalNotifyState = useGlobalNotifyState()
  const globalYesNoState = useGlobalYesNoState()

  /**
   * 顯示全域同步中視窗
   * @param options 同步中視窗的選項
   * @param options.text 同步中視窗的文字
   */
  const showSyncing = (options?: GlobalSyncingData) => {
    globalSyncingState.value = {
      ...options,
      show: true,
      text: options?.text ?? 'common.processing'
    }
  }

  /**
   * 隱藏全域同步中視窗
   */
  const hideSyncing = () => {
    globalSyncingState.value = {
      show: false,
    }
  }

  /**
   * 顯示全域載入視窗
   * @param options 載入視窗的選項
   * @param options.title 載入視窗的標題
   * @param options.text 載入視窗的文字
   * @param options.progress 載入視窗的進度
   */
  const showLoading = (options?: GlobalLoadingData) => {
    globalLoadingState.value = {
      ...options,
      show: true,
      text: options
        ? options.text        // 如果有給但是沒有給 text，就預設為處理中
        : 'common.processing' // 如果連給的 options 都沒有，就預設為處理中
    }
  }

  /**
   * 更新全域載入視窗
   * @param data 載入視窗的資料
   * @param data.title 載入視窗的標題
   * @param data.text 載入視窗的文字
   * @param data.progress 載入視窗的進度
   */
  const updateLoading = (data: Partial<GlobalLoadingData>) => {
    globalLoadingState.value = {
      ...globalLoadingState.value,
      ...data,
      show: true,
      text: data
        ? data.text        // 如果有給但是沒有給 text，就預設為處理中
        : 'common.processing' // 如果連給的 options 都沒有，就預設為處理中
    }
  }

  /**
   * 隱藏全域載入視窗
   */
  const hideLoading = () => {
    globalLoadingState.value = {
      show: false,
    }
  }

  /**
   * 顯示全域通知視窗
   * @param options 通知視窗的選項
   * @param options.title 通知視窗的標題
   * @param options.text 通知視窗的文字
   */
  const showNotify = (options?: GlobalNotifyData) => {
    globalNotifyState.value = {
      ...options,
      show: true,
      confirmAction: options?.confirmAction ?? (() => hideNotify()),
      icon: options?.icon ?? 'i-heroicons-exclamation-triangle-solid'
    }
  }

  /**
   * 隱藏全域通知視窗
   */
  const hideNotify = () => {
    globalNotifyState.value = {
      show: false,
    }
  }

  /**
   * 顯示全域確認視窗
   * @param options 確認視窗的選項
   * @param options.title 確認視窗的標題
   * @param options.text 確認視窗的文字
   */
  const showYesNo = (options?: GlobalYesNoData) => {
    globalYesNoState.value = {
      ...options,
      show: true,
      mainActionColor: options?.mainActionColor ?? 'blue',
      secondaryActionColor: options?.secondaryActionColor ?? 'gray',
      cancelAction: options?.cancelAction ?? (() => hideYesNo()),
      confirmAction: options?.confirmAction ?? (() => hideYesNo()),
      title: options?.title ?? 'common.confirm',
      icon: options?.icon ?? 'i-heroicons-exclamation-triangle-solid'
    }
  }

  /**
   * 隱藏全域確認視窗
   */
  const hideYesNo = () => {
    globalYesNoState.value = {
      show: false,
    }
  }

  return {
    showSyncing,
    hideSyncing,
    showLoading,
    updateLoading,
    hideLoading,
    showNotify,
    hideNotify,
    showYesNo,
    hideYesNo,
  }

}
