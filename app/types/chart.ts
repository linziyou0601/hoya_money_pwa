export interface ChartDataGroup {
  label: string             // 標籤（如：收入、支出）
  data: number[]            // 資料集
  color: string | string[]  // 顏色值或CSS變數
  legend?: string           // 圖例顯示文字（可選）
}

export interface ChartData {
  labels: string[],
  dataGroups: ChartDataGroup[],
}

export interface ChartDateset {
  balance: number,
  expense: number,
  income: number,
  endDate: Date,
}