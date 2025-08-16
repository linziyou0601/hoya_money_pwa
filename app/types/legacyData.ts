export interface LegacyAccount {
  _id: string;
  name: string;
  currency: string;
  group: string;
  iconPath: string;
  iconColor: string;
  comment: string;
  initialBalance: number;
  billClosingDay: number;
  paymentDueDay?: number;
  toBeCounted: boolean;
  toBeShown: boolean;
  order: number;
}

export interface LegacySubCategory {
  _id: string;
  name: string;
  order: number;
  category_id: string;
}

export interface LegacyCategory {
  _id: string;
  name: string;
  group: string;
  iconPath: string;
  iconColor: string;
  order: number;
  subCategories: LegacySubCategory[];
}

export interface LegacyProject {
  _id: string;
  name: string;
  currency: string;
  iconPath: string;
  iconColor: string;
  periodic: {
    type: '一次' | '每月' | '每年'
    start?: Date
    end?: Date
    startDay?: number
  };
  totalBudget: number;
  typeBudgets: Record<string, number>;
  threshold: number;
  avgPerDay: string;
  toBeShown: boolean;
  order: number;
}

export interface LegacyInvoiceDesc {
  _id: string;
  invNum: string;
  unitPrice: string;
  quantity: string;
  amount: string;
  description: string;
  rowNum: number;
  invoice_id: string;
}

export interface LegacyInvoice {
  _id: string;
  invNum: string;
  randomNum: string;
  invDate: string;
  invPeriod: string;
  invTime: string;
  sellerName: string;
  sellerAddr: string;
  sellerBan: string;
  buyerBan: string;
  amount: string;
  deleted: boolean;
  hasDetail: boolean;
  deviceInvoice: boolean;
  winning: string;
  invoiceDescs: LegacyInvoiceDesc[];
  connectedTxn?: string;
}

export interface LegacyTxnDetail {
  _id: string;
  amount: number;
  currency: string;
  exRateIn: number;
  exRateOut: number;
  toBeCounted: boolean;
  category_id: string;
  sub_category_id?: string;
  project_id?: string;
  in_account_id?: string;
  out_account_id?: string;
  txn_header_id: string;
}

export interface LegacyTxnHeader {
  _id: string;
  name: string;
  iconPath: string;
  iconColor: string;
  datetime: number;
  comment: string;
  settlementCurrency: string;
  exRateMap: Record<string, number>;
  periodic_id?: string;
  txnDetails: LegacyTxnDetail[];
}

export interface LegacyPeriodic {
  _id: string;
  rrule: string;
  startDate: string;
  savedTxnHeader: LegacyTxnHeader;
}

export interface LegacyData {
  accounts: LegacyAccount[];
  categories: LegacyCategory[];
  projects: LegacyProject[];
  invoices: LegacyInvoice[];
  txnHeaders: LegacyTxnHeader[];
  periodics: LegacyPeriodic[];
}
