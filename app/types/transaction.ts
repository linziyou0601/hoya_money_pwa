import type { Periodic, TxnHeader, TxnDetail } from "~/database/schemas";

export interface TransactionInfo {
  txnHeader: Partial<TxnHeader>;
  txnDetails: Partial<TxnDetail>[];
  iconPath: string;
  iconColor: string;
  categoryName?: string;
  subCategoryName?: string;
  comment: string;
  currency: string;
  amount: number;
  amountType: '收入' | '支出' | '轉移';
  projectNames: string[];
  accountNames: string[];
  periodic?: Periodic;
}

export interface TransactionAmountInfo {
  income: number;
  expense: number;
  transferIn: number;
  transferOut: number;
}

export interface TransactionStatisticInfo extends TransactionInfo, TransactionAmountInfo {
  id: string;
  balance: number;
}

export interface TransactionFilterCriteria {
  // 日期篩選
  isRange: boolean;              // 是否使用相對日期範圍
  dayRange?: number;             // 相對天數（僅當 isRange = true）
  startDate?: Date | null;       // 開始日期
  endDate?: Date | null;         // 結束日期
  
  // 金額篩選
  lowerBound?: number | null;    // 下限金額
  upperBound?: number | null;    // 上限金額
  
  // 實體篩選
  accountIds: string[];          // 選擇的帳戶 ID 列表
  categoryIds: string[];         // 選擇的類別 ID 列表
  projectIds: string[];          // 選擇的專案 ID 列表
}

export interface CategoryStat {
  id: string
  name: string
  amount: number
  percentage: number
  icon: string
  color: string
}