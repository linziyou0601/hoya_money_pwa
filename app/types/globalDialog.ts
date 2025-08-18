/**
 * 同步中資料介面
 */
export interface GlobalSyncingData {  
  show?: boolean
  text?: string
}
/**
 * 全域的載入視窗資料
 */
export interface GlobalLoadingData {
  show?: boolean
  title?: string | null
  icon?: string | null
  text?: string | null
  progress?: number
}

/**
 * 全域的通知視窗資料
 */
export interface GlobalNotifyData {
  show?: boolean
  title?: string | null
  icon?: string | null
  text?: string | null
  confirmAction?: () => void
}

/**
 * 全域的確認視窗資料
 */
export interface GlobalYesNoData {
  show?: boolean
  title?: string | null
  icon?: string | null
  text?: string | null
  mainActionColor?: 'gray' | 'blue' | 'red'
  secondaryActionColor?: 'gray' | 'blue' | 'red'
  cancelAction?: () => void
  confirmAction?: () => void
}
