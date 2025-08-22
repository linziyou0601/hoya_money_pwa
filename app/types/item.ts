/**
 * 文本項目類型定義
 */
export interface TextItem {
  type: 'paragraph' | 'headline' | 'subject' | 'list' | 'image' | 'alert' | 'imageGrid'
  content: string
  children?: TextItem[]
  // 圖片相關屬性 (當 type 為 image 時使用)
  src?: string
  alt?: string
  maxWidth?: string
  // 圖片群組屬性（當 type 為 imageGrid 時使用）
  columns?: number
  gap?: string
  // 警告框相關屬性 (當 type 為 alert 時使用)
  alertType?: 'info' | 'warning' | 'success' | 'error'
  alertActions?: AlertActionItem[]
}

/**
 * 警告框動作項目類型定義
 */
export interface AlertActionItem {
  label: string
  type: 'link'
  to?: string
}

/**
 * 動作項目類型定義
 */
export interface ActionItems {
  label?: string
  icon?: string
  color?: 'blue' | 'red' | 'gray'
  class?: string
  onClick: () => void
}

/**
 * 使用者指南目錄結構類型定義
 */
export interface UserGuideIndexItem {
  id?: string
  title?: string
  description?: string
  items?: UserGuideIndexItem[]
}

/**
 * 使用者指南內容映射類型定義<br/>
 * 有兩種格式：
 * 1. 第一層是字串，第二層是物件，第二層的值是陣列
 * 2. 第一層是字串，第二層是陣列
 */
export type UserGuideContentMap = Record<string, (Record<string, TextItem[]> | TextItem[])>

/**
 * 判斷第一層是否為陣列
 * @param data - 資料
 * @returns 是否為陣列
 */
export function isLevelArrayType(data: unknown): data is TextItem[] {
  return Array.isArray(data)
}

/**
 * 判斷第一層是否為物件
 * @param data - 資料
 * @returns 是否為物件
 */
export function isLevelObjectType(data: unknown): data is Record<string, TextItem[]> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

/**
 * 使用者指南內容類型定義
 */
export interface UserGuide {
  index: UserGuideIndexItem
  content: UserGuideContentMap
}
