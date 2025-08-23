export type ReportNodeColorType = 'green' | 'red' | 'blue' | 'yellow'
export type ReportGroupType = 'ACCOUNT' | 'CATEGORY'
export type ReportPeriodType = 'MONTHLY' | 'YEARLY'

export interface BaseHierarchyNode<T extends BaseHierarchyNode<T>> {
  name: string
  colorType: ReportNodeColorType;
  dataId?: string | null;
  children: T[]
}

export type HierarchyNodeType = BaseHierarchyNode<HierarchyNodeType>

export interface ReportNode extends BaseHierarchyNode<ReportNode> {
  balanceAmount: number; // 餘額 (將交易的淨值加總)
  displayAmount: number; // 顯示金額（可能會因為累計邏輯而不同於amount）
  childDepth: number;
}

export interface ReportCellData {
  balanceAmount: number; // 餘額 (將交易的淨值加總)
  displayAmount: number; // 顯示金額（可能會因為累計邏輯而不同於amount）
  cellType: 'amount' | 'total'
  cellColor: ReportNodeColorType
}

export interface ReportData {
  title: string
  labels: string[]
  hierarchy: ReportNode
  rawData: ReportNode[]
  tableData: ReportCellData[][]
  showDepth: number
}
