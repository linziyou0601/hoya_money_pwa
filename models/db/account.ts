import { ComposerTranslation } from "vue-i18n";
import Utils from "~/models/utils";
import ChartDataInterface from "~/models/chart_data_interface";
import RangedTxnInfoInterface from "~/models/db/ranged_txn_info_interface";
import TxnDetailBalance from "~/models/db/txn_detail_balance";
import TxnDetail from "~/models/db/txn_detail";

export default class Account implements RangedTxnInfoInterface {

  static API_UPSERT = '/account/upsert';
  static API_DELETE = '/account/delete';
  static API_UPDATE_ORDER = '/account/update_order';

  id: string | null;
  name: string;
  currency: string;
  group: string;
  iconPath: string;
  iconColor: string;
  comment: string;
  initialBalance: number;
  billClosingDay: number;
  paymentDueDay: number | null;
  toBeCounted: boolean;
  toBeShown: boolean;
  order: number;
  user_id: string | null;

  // relatedLink
  txnInDetails: TxnDetail[] = reactive([]);
  txnOutDetails: TxnDetail[] = reactive([]);

  constructor() {
    this.id = null;
    this.name = '';
    this.currency = 'TWD';
    this.group = '現金';
    this.iconPath = 'assets/accounts/coins.png';
    this.iconColor = '#00aec4';
    this.comment = '';
    this.initialBalance = 0;
    this.billClosingDay = 31;
    this.paymentDueDay = null;
    this.toBeCounted = true;
    this.toBeShown = true;
    this.order = -1;
    this.user_id = null;
  }

  getGroup: () => string = () => {
    return !this.toBeShown ? "封存" : !this.toBeCounted ? "不計入總額" : this.group;
  }

  getCashFlow: (spcDate?: Date) => number = (spcDate) => {
    const until: Date = spcDate ?? new Date();
    const isBeforeOrEqualsUntilDate: (date: Date) => boolean = (date) => !Utils.isAfter(date, until)
    let result = 0;
    result += this.txnInDetails
      .filter((item) => isBeforeOrEqualsUntilDate(item.txnHeader!.datetime))
      .reduce((acc, item) => acc + item.amount * item.exRateIn, 0); // exRate[txnD->account]
    result -= this.txnOutDetails
      .filter((item) => isBeforeOrEqualsUntilDate(item.txnHeader!.datetime))
      .reduce((acc, item) => acc + item.amount * item.exRateIn, 0); // exRate[txnD->account]
    return result;
  }

  getAtMomentBalance: (spcDate?: Date) => number = (spcDate) => {
    const until: Date = spcDate ?? new Date();
    return this.initialBalance + this.getCashFlow(until);
  }

  // -------------------- 設定連結 --------------------
  setTxnDetails: (txnDetails: TxnDetail[]) => void = (txnDetails) => {
    this.txnInDetails.length = 0;
    this.txnOutDetails.length = 0;
    this.txnInDetails.push(...txnDetails.filter((item) => item.in_account_id === this.id));
    this.txnOutDetails.push(...txnDetails.filter((item) => item.out_account_id === this.id));
  }

  // -------------------- RangedTxnInfoInterface --------------------
  /**
   * @implements {RangedTxnInfoInterface}
   */
  getName: () => string = () => {
    return this.name;
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getPeriod: () => { start: Date, end: Date } = () => {
    const startDateOfMonth = Utils.getStartDateOfMonth();
    const endDateOfMonth = Utils.getEndDateOfMonth();
    return { start: startDateOfMonth, end: endDateOfMonth };
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getPrevPeriod: (currentStart: Date) => { start: Date, end: Date } = (currentStart) => {
    const start = Utils.getDateAddDays(currentStart, -1);
    const startDateOfMonth = Utils.getStartDateOfMonth(start);
    const endDateOfMonth = Utils.getEndDateOfMonth(start);
    return { start: startDateOfMonth, end: endDateOfMonth };
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getNextPeriod: (currentEnd: Date) => { start: Date, end: Date } = (currentEnd) => {
    const end = Utils.getDateAddDays(currentEnd, 1);
    const startDateOfMonth = Utils.getStartDateOfMonth(end);
    const endDateOfMonth = Utils.getEndDateOfMonth(end);
    return { start: startDateOfMonth, end: endDateOfMonth };
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getTxnDetailBalanceList: (locale: string, start?: Date, end?: Date) => TxnDetailBalance[] = (locale, start, end) => {
      // 依照日期倒序排序
      const txnDetails = [...this.txnOutDetails, ...this.txnInDetails].sort((a, b) =>
        Utils.isBefore(a.txnHeader?.datetime, b.txnHeader?.datetime) ? 1 : -1
      );
      // 若有傳入日期，則依照日期篩選
      let result: TxnDetailBalance[] = [];
      let balance: number = this.getAtMomentBalance(end);
      for (const txnDetail of txnDetails) {  
        // 排除超過日期的資料
        if (end && Utils.isAfter(txnDetail.txnHeader?.datetime, end)) {
          continue;
        } else if (start && Utils.isBefore(txnDetail.txnHeader?.datetime, start)) {
          break;
        }

        // 計算餘額
        let revenue = 0;
        let expense = 0;
        let transferIn = 0;
        let transferOut = 0;
        if (txnDetail?.toBeCounted) {
          // 計算紀錄匯率金額
          const inAmount = txnDetail.in_account_id === this.id
              ? txnDetail.amount * txnDetail.exRateIn // exRate[txnD->account]
              : 0;
          const outAmount = txnDetail.out_account_id === this.id
              ? txnDetail.amount * txnDetail.exRateOut // exRate[txnD->account]
              : 0;
          // 計算各類型金額
          if (txnDetail.inAccount !== null && txnDetail.outAccount !== null) {
            transferIn += inAmount;
            transferOut += outAmount;
          } else if (txnDetail.inAccount !== null) {
            revenue += inAmount;
          } else if (txnDetail.outAccount !== null) {
            expense += outAmount;
          }
        }

        // 加入結果
        const txnDetailBalance: TxnDetailBalance = {
          txnDetail: txnDetail,
          datetime: txnDetail.txnHeader?.datetime!,
          balance: balance,
          revenue: revenue,
          expense: expense,
          transferIn: transferIn,
          transferOut: transferOut,
          currencySymbol: Utils.currencySymbolTextFilter(this.currency),
          dateText: Utils.yyyyMMddEEEEHHmmTextFilter(locale, txnDetail.txnHeader?.datetime)
        };
        result.push(txnDetailBalance);

        // 計算給下一筆資料用的餘額
        balance = balance - revenue + expense - transferIn + transferOut;
      }
      return result;
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getTxnDetailBalanceChartData: (locale: string, start?: Date, end?: Date) => ChartDataInterface = (locale, start, end) => {
    const keys = [];
    const keyDateMap: { [key: string]: Date } = {};
    const txnDetailBalanceList = this.getTxnDetailBalanceList(locale, start, end);

    // 計算日期範圍
    const chartEndDate = end ?? txnDetailBalanceList[0]?.datetime ?? new Date();
    const chartStartDate = start ?? txnDetailBalanceList[txnDetailBalanceList.length - 1]?.datetime ?? chartEndDate;

    // 初始化資料
    const datas: { [key: string]: { [key: string]: number | null } } = {};
    for (let iDate = new Date(chartStartDate); iDate <= chartEndDate; iDate.setDate(iDate.getDate() + 1)) {
      const key = Utils.yyyyMMddTextFilter(iDate);
      keys.push(key)
      keyDateMap[key] = new Date(iDate);
      datas[key] = {
        balance: null,
        expense: 0,
        revenue: 0
      };
    }

    // 計算資料
    for (const txnDetailBalance of txnDetailBalanceList) {
      const key = Utils.yyyyMMddTextFilter(txnDetailBalance.datetime);
      if (!datas[key].balance) datas[key].balance = txnDetailBalance.balance;
      datas[key].expense = (datas[key].expense ?? 0) + txnDetailBalance.expense;
      datas[key].revenue = (datas[key].revenue ?? 0) + txnDetailBalance.revenue;
    }

    // 填充資料
    const getAtMomentBalance = this.getAtMomentBalance(chartEndDate);
    for (const key of keys) {
      if (!datas[key].balance) {
        datas[key].balance = getAtMomentBalance;
      }
    }

    return {
      labels: keys.map((key) => Utils.MMddTextFilter(keyDateMap[key])),
      datas: {
        balance: keys.map((key) => datas[key].balance as number),
        expense: keys.map((key) => datas[key].expense as number),
        revenue: keys.map((key) => datas[key].revenue as number),
      }
    }
  }

  // -------------------- Model基本方法 --------------------
  validate: (t: ComposerTranslation) => string = (t) => {
    if (!this.name) {
      return t('message.name_is_required');
    }
    return ''
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): Account {
    const account = new Account();
    account.id = json._id;
    account.name = json.name;
    account.currency = json.currency;
    account.group = json.group;
    account.iconPath = json.iconPath;
    account.iconColor = json.iconColor;
    account.comment = json.comment;
    account.initialBalance = json.initialBalance;
    account.billClosingDay = json.billClosingDay;
    account.paymentDueDay = json.paymentDueDay;
    account.toBeCounted = json.toBeCounted;
    account.toBeShown = json.toBeShown;
    account.order = json.order;
    account.user_id = json.user_id;
    return account;
  }

  cloneFrom: (account: Account) => Account = (account) => {
    this.id = account.id;
    this.name = account.name;
    this.currency = account.currency;
    this.group = account.group;
    this.iconPath = account.iconPath;
    this.iconColor = account.iconColor;
    this.comment = account.comment;
    this.initialBalance = account.initialBalance;
    this.billClosingDay = account.billClosingDay;
    this.paymentDueDay = account.paymentDueDay;
    this.toBeCounted = account.toBeCounted;
    this.toBeShown = account.toBeShown;
    this.order = account.order;
    this.user_id = account.user_id;
    // relatedLink [readonly]
    this.txnOutDetails.length = 0;
    this.txnOutDetails.push(...account.txnOutDetails);
    this.txnInDetails.length = 0;
    this.txnInDetails.push(...account.txnInDetails);
    return this;
  }

  putUid: (uid?: string) => Account = (uid) => {
    this.user_id = uid ?? null;
    return this;
  }

  toJson: () => any = () => {
    return {
      _id: this.id,
      name: this.name,
      currency: this.currency,
      group: this.group,
      iconPath: this.iconPath,
      iconColor: this.iconColor,
      comment: this.comment,
      initialBalance: this.initialBalance,
      billClosingDay: this.billClosingDay,
      paymentDueDay: this.paymentDueDay,
      toBeCounted: this.toBeCounted,
      toBeShown: this.toBeShown,
      order: this.order,
      user_id: this.user_id
    }
  }
}
