/**
 * 文本項目類型定義
 */
export interface TextItem {
  type: 'paragraph' | 'headline' | 'list'
  content: string
  children?: TextItem[]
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