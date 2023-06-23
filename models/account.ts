import { ComposerTranslation } from "vue-i18n";
import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";
import TxnDetail from "~/models/txn_detail";

export default class Account {

  static API_GET_ALL = '/account/get_all';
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

  validate: (t: ComposerTranslation) => string = (t) => {
    if (!this.name) {
      return t('message.name_is_required');
    }
    return ''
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

  getCurrencyWithTotalAmount: (spcDate?: Date) => string = (spcDate) => {
    return `${JsonDataBundle.currencyItemMap[this.currency]?.symbol_native} ${Utils.thousandTextFilter(this.getAtMomentBalance(spcDate))}`
  }

  // -------------------- 設定連結 --------------------
  setTxnDetails: (txnDetails: TxnDetail[]) => void = (txnDetails) => {
    this.txnInDetails.length = 0;
    this.txnOutDetails.length = 0;
    this.txnInDetails.push(...txnDetails.filter((item) => item.in_account_id === this.id));
    this.txnOutDetails.push(...txnDetails.filter((item) => item.out_account_id === this.id));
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
    // relatedLink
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
