import Utils from "~/models/utils";
import RangedTxnStatisticInterface from "~/models/db/ranged_txn_statistic_interface";
import TxnHeader from "~/models/db/eo/txn_header";
import TxnStatistic from "~/models/db/txn_statistic";

export default class TxnFilterCriterion implements RangedTxnStatisticInterface {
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

  static defaultMonthly: () => TxnFilterCriterion = () => {
    const txnFilterCriterion = new TxnFilterCriterion();
    const startDate = Utils.getStartDateOfMonth(new Date());
    const endDate = Utils.getEndDateOfMonth(new Date());
    txnFilterCriterion.startDate = startDate;
    txnFilterCriterion.endDate = endDate;
    return txnFilterCriterion;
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

  getFilteredTxnHeaders: (
    txnHeaders: TxnHeader[], 
    searchText?: string,
    overrideStartDate?: Date | null,
    overrideEndDate?: Date | null
  ) => TxnHeader[] = (txnHeaders, searchText, overrideStartDate, overrideEndDate) => {
    const realStartDate = overrideStartDate ?? this.getRealStartDate();
    const realEndDate = overrideEndDate ?? this.getRealEndDate();
    return txnHeaders
      // 日期篩選
      .filter((txnH) => realStartDate == null || txnH.datetime >= realStartDate)
      .filter((txnH) => realEndDate == null || txnH.datetime <= realEndDate)
      // 金額篩選
      .filter((txnH) => this.lowerBound == null || txnH.getTotalAmountAbs() >= this.lowerBound)
      .filter((txnH) => this.upperBound == null || txnH.getTotalAmountAbs() <= this.upperBound)
      // 帳戶篩選
      .filter((txnH) => this.accountIds.length == 0
        || txnH.txnDetails.some((txnD) => this.accountIds.includes(txnD.in_account_id ?? ''))
        || txnH.txnDetails.some((txnD) => this.accountIds.includes(txnD.out_account_id ?? '')))
      // 類別篩選
      .filter((txnH) => this.categoryIds.length == 0
        || txnH.txnDetails.some((txnD) => this.categoryIds.some((categoryId) => {
          // 1. 子類別有對應；2. 主類別有對應；3. 沒有子類別但主類別有對應
          return txnD.sub_category_id === categoryId
            || txnD.category_id == categoryId
            || (!!!txnD.sub_category_id && `${txnD.category_id}_NOSUB` === categoryId);
        })))
      // 專案篩選
      .filter((txnH) => this.projectIds.length == 0
        || txnH.txnDetails.some((txnD) => this.projectIds.includes(txnD.project_id ?? '')))
      // 關鍵字篩選
      .filter((txnH) => {
        // Early Return
        if (!!!searchText || searchText === '') return true;
        // 關鍵字前處理
        const keywordsOfTarget = searchText.trim().split(' ');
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

  // -------------------- TxnStatistic --------------------
  /**
   * @implements {RangedTxnStatisticInterface}
   */
  getTxnStatisticList: (
    locale: string,
    currency: string,
    cacheRateMap: { [key: string]: number },
    txnHeaders: TxnHeader[]
  ) => TxnStatistic[] = (locale, currency, cacheRateMap, txnHeaders) => {
    // 依照日期倒序排序
    const txnHList = [...txnHeaders].sort((a, b) =>
      Utils.isBefore(a.datetime, b.datetime) ? 1 : -1
    );
    // 組資料
    const rateFunc = (fromCurrency: string) => Utils.getRate(cacheRateMap, fromCurrency, currency);
    let result: TxnStatistic[] = [];
    let prevDateText = '';
    for (const txnH of txnHList) {
      // 計算餘額
      let revenue = 0;
      let expense = 0;
      let transferIn = 0;
      let transferOut = 0;

      // 計算明細的各項金額
      for (const txnD of txnH.txnDetails) {
        if (!txnD.toBeCounted) {
          continue;
        }

        // 計算紀錄匯率金額
        const inAmount = txnD.inAccount !== null
          ? txnD.amount * txnD.exRateIn * rateFunc(txnD.inAccount.currency)
          : 0;
        const outAmount = txnD.outAccount !== null
          ? txnD.amount * txnD.exRateOut * rateFunc(txnD.outAccount.currency)
          : 0;

        // 計算各類型金額
        // 無轉出=收入；有轉出(無論計入與否)=調整加入
        if (txnD.inAccount !== null && txnD.inAccount.toBeCounted) {
          if (txnD.outAccount !== null) {
            transferIn += inAmount;
          } else {
            revenue += inAmount;
          }
        }
        // 無轉入=支出；有轉入(無論計入與否)=調整減出
        if (txnD.outAccount !== null && txnD.outAccount.toBeCounted) {
          if (txnD.inAccount !== null) {
            transferOut += outAmount;
          } else {
            expense += outAmount;
          }
        }
      }

      // 加入結果
      const dateText = Utils.yyyyMMddEEEETextFilter(locale, txnH.datetime);
      const resultDateText = (dateText === prevDateText ? '' : dateText)
      prevDateText = dateText;
      const txnStatistic: TxnStatistic = {
        id: txnH.id!,
        txnInfo: txnH,
        datetime: txnH.datetime,
        balance: 0,
        revenue: revenue,
        expense: expense,
        transferIn: transferIn,
        transferOut: transferOut,
        currencySymbol: Utils.currencySymbolTextFilter(currency),
        dateText: resultDateText
      };
      result.push(txnStatistic);
    }
    return result;
  }

  // -------------------- 必要方法 [讀入、複製、輸出] --------------------
  static fromJson: (json: any) => TxnFilterCriterion = (json) => {
    const txnFilterCriterion = new TxnFilterCriterion();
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
    const json = {
      isRange: this.isRange,
      dayRange: this.dayRange,
      startDate: this.startDate,
      endDate: this.endDate,
      lowerBound: this.lowerBound,
      upperBound: this.upperBound,
      accountIds: this.accountIds,
      categoryIds: this.categoryIds,
      projectIds: this.projectIds
    } as any;
    if (json.startDate) json.startDate = json.startDate.getTime();
    if (json.endDate) json.endDate = json.endDate.getTime();
    return json;
  }
}