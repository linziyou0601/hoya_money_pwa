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
  amount: number;
  childDepth: number;
  displayAmount?: number; // 顯示金額（可能會因為累計邏輯而不同於amount，當有該值時，要額外顯示）
}

export interface ReportCellData {
  amount: number;
  displayAmount?: number;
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
