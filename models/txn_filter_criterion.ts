import Utils from "~/models/utils";
import TxnHeader from "./db/txn_header";

export default class TxnFilterCriterion {
  searchKeyword: string;
  isRange: boolean;
  dayRange: number; // only for isRange = true
  startDate?: Date | null;
  endDate?: Date | null;
  lowerBound?: number | null;
  upperBound?: number | null;
  accountIds: string[];
  categoryIds: string[];
  projectIds: string[];

  constructor() {
    this.searchKeyword = '';
    this.isRange = false;
    this.dayRange = 0;
    this.startDate = null;
    this.endDate = null;
    this.lowerBound = null;
    this.upperBound = null;
    this.accountIds = [];
    this.categoryIds = [];
    this.projectIds = [];
  }

  getRealStartDate: () => Date | null | undefined = () => {
    if (this.isRange) {
      return Utils.getStartOfDate(Utils.getDateAddDays(new Date(), -this.dayRange));
    } else {
      return this.startDate ? Utils.getStartOfDate(this.startDate) : null;
    }
  }

  getRealEndDate: () => Date | null | undefined = () => {
    if (this.isRange) {
      return Utils.getEndOfDate(new Date());
    } else {
      return this.endDate ? Utils.getEndOfDate(this.endDate) : null;
    }
  }

  filterTxnHeaders: (txnHeaders: TxnHeader[]) => TxnHeader[] = (txnHeaders) => {
    const realStartDate = this.getRealStartDate();
    const realEndDate = this.getRealEndDate();
    return txnHeaders
        // 日期篩選
        .filter((txnH) => realStartDate==null || txnH.datetime >= realStartDate)
        .filter((txnH) => realEndDate==null || txnH.datetime <= realEndDate)
        // 金額篩選
        .filter((txnH) => this.lowerBound==null || txnH.getTotalAmountAbs() >= this.lowerBound)
        .filter((txnH) => this.upperBound==null || txnH.getTotalAmountAbs() <= this.upperBound)
        // 帳戶篩選
        .filter((txnH) => this.accountIds.length==0 
            || txnH.txnDetails.some((txnD) => this.accountIds.includes(txnD.in_account_id ?? ''))
            || txnH.txnDetails.some((txnD) => this.accountIds.includes(txnD.out_account_id ?? '')))
        // 類別篩選
        .filter((txnH) => this.categoryIds.length==0
            || txnH.txnDetails.some((txnD) => this.categoryIds.some((categoryId) => {
              // 1. 子類別有對應；2. 主類別有對應；3. 沒有子類別但主類別有對應
              return txnD.sub_category_id === categoryId 
                  || txnD.category_id == categoryId
                  || (!!!txnD.sub_category_id && `${txnD.category_id}_NOSUB` === categoryId);
            })))
        // 專案篩選
        .filter((txnH) => this.projectIds.length==0
            || txnH.txnDetails.some((txnD) => this.projectIds.includes(txnD.project_id ?? '')))
        // 關鍵字篩選
        .filter((txnH) => {
            // Early Return
            if (!!!this.searchKeyword || this.searchKeyword === '') return true;
            // 關鍵字前處理
            const keywordsOfTarget = this.searchKeyword.trim().split(' ');
            const keywordsOfTxn: string[] = [];
            keywordsOfTxn.push(txnH.comment);
            txnH.txnDetails.forEach((txnD) => {
              if (txnD.in_account_id) keywordsOfTxn.push(txnD.inAccount?.name ?? '');
              if (txnD.out_account_id) keywordsOfTxn.push(txnD.outAccount?.name ?? '');
              if (txnD.category_id) keywordsOfTxn.push(txnD.category?.name ?? '');
              if (txnD.sub_category_id) keywordsOfTxn.push(txnD.subCategory?.name ?? '');
              if (txnD.project_id) keywordsOfTxn.push(txnD.project?.name ?? '');
            });
            // 關鍵字篩選
            return keywordsOfTarget.some((keywordOfTarget) => {
              return keywordsOfTxn.some((keywordOfTxn) => {
                return keywordOfTxn?.toLowerCase().includes(keywordOfTarget.toLowerCase());
              });
            });
        });

  }

  // -------------------- 必要方法 [讀入、複製、輸出] --------------------
  static fromJson: (json: any) => TxnFilterCriterion = (json) => {
    const txnFilterCriterion = new TxnFilterCriterion();
    txnFilterCriterion.searchKeyword = json.searchKeyword;
    txnFilterCriterion.isRange = json.isRange;
    txnFilterCriterion.dayRange = json.dayRange;
    txnFilterCriterion.startDate = json.startDate ? new Date(json.startDate) : null;
    txnFilterCriterion.endDate = json.endDate ? new Date(json.endDate) : null;
    txnFilterCriterion.lowerBound = json.lowerBound;
    txnFilterCriterion.upperBound = json.upperBound;
    txnFilterCriterion.accountIds = json.accountIds;
    txnFilterCriterion.categoryIds = json.categoryIds;
    txnFilterCriterion.projectIds = json.projectIds;
    return txnFilterCriterion;
  }

  cloneFrom: (txnFilterCriterion: TxnFilterCriterion) => TxnFilterCriterion = (txnFilterCriterion) => {
    this.searchKeyword = txnFilterCriterion.searchKeyword;
    this.isRange = txnFilterCriterion.isRange;
    this.dayRange = txnFilterCriterion.dayRange;
    this.startDate = txnFilterCriterion.startDate;
    this.endDate = txnFilterCriterion.endDate;
    this.lowerBound = txnFilterCriterion.lowerBound;
    this.upperBound = txnFilterCriterion.upperBound;
    this.accountIds.length = 0;
    this.categoryIds.length = 0;
    this.projectIds.length = 0;
    this.accountIds.push(...txnFilterCriterion.accountIds);
    this.categoryIds.push(...txnFilterCriterion.categoryIds);
    this.projectIds.push(...txnFilterCriterion.projectIds);
    return this;
  }

  toJson: () => any = () => {
    return {
      searchKeyword: this.searchKeyword,
      isRange: this.isRange,
      dayRange: this.dayRange,
      startDate: this.startDate,
      endDate: this.endDate,
      lowerBound: this.lowerBound,
      upperBound: this.upperBound,
      accountIds: this.accountIds,
      categoryIds: this.categoryIds,
      projectIds: this.projectIds
    };
  }
}