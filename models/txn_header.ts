import { ComposerTranslation } from "vue-i18n";
import TxnDetail from "~/models/txn_detail";

export default class TxnHeader {

  static API_GET_ALL = '/txn/get_all';
  static API_UPSERT = '/txn/upsert';
  static API_DELETE = '/txn/delete';

  id: string | null;
  name: string;                         // 交易別稱
  iconPath: string;                     // 多類別交易圖示
  iconColor: string;                    // 多類別交易顏色
  datetime: Date;                       // 日期與時間
  comment: string;                      // 備註
  settlementCurrency: string;           // 多類別結算貨幣
  exRateMap: { [key: string]: number }; // 多類別結算匯率
  user_id: string | null;

  // subLink
  txnDetails: TxnDetail[] = [];
  // tw_invoice: TwInvoice[];

  constructor() {
    this.id = null;
    this.name = '';
    this.iconPath = 'assets/colorables/buying.png';
    this.iconColor = '#b3cfe5';
    this.datetime = new Date();
    this.comment = '';
    this.settlementCurrency = 'TWD';
    this.exRateMap = {};
    this.user_id = null;
  }

  validate: (t: ComposerTranslation) => string = (t) => {
    if (!this.name) {
      return t('message.name_is_required');
    }
    return ''
  }

  // Group Related
  _getGroupList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.group);
    return [...new Set(list)];
  }

  getGroup: () => string = () => {
    const groupList = this._getGroupList();
    return groupList.length === 0 ? '轉移' : groupList.length === 1 ? groupList[0] : '多類別';
  }

  // Category Related
  getCategoryIconPathList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.iconPath);
    return [...new Set(list)];
  }

  getCategoryIconColorList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.iconColor);
    return [...new Set(list)];
  }

  getCategoryNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.name);
    return [...new Set(list)];
  }

  // SubCategory Related
  getSubCategoryNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.subCategory !== null).map((item) => item.subCategory!.name);
    return [...new Set(list)];
  }

  // Project Related
  getProjectNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.project !== null).map((item) => item.project!.name);
    return [...new Set(list)];
  }

  // Account Related
  getInAccountNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.inAccount !== null).map((item) => item.inAccount!.name);
    return [...new Set(list)];
  }

  getOutAccountNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.outAccount !== null).map((item) => item.outAccount!.name);
    return [...new Set(list)];
  }

  getAccountNameList: () => string[] = () => {
    return [...new Set([...this.getInAccountNameList(), ...this.getOutAccountNameList()])];
  }

  // Currency Related
  getCurrencyList: () => string[] = () => {
    const inAccountList = this.txnDetails.filter((item) => item.inAccount !== null).map((item) => item.inAccount!.currency);
    const outAccountList = this.txnDetails.filter((item) => item.outAccount !== null).map((item) => item.outAccount!.currency);
    const list = this.txnDetails.map((item) => item.currency);
    return [...new Set([...inAccountList, ...outAccountList, ...list])];
  }

  getShowingAmountAbs: () => number = () => {
    const group = this.getGroup();
    return Math.abs(this.txnDetails.reduce((acc, item) => {
      const settledAmount = item.amount * (this.exRateMap[`${item.currency}${this.settlementCurrency}`] ?? 1);
      let result = acc
      if (group === '轉移') {
        result += settledAmount;
      } else if (item.category !== null) {
        if (item.category.group === '支出') {
          result -= settledAmount;
        }
        if (item.category.group === '收入') {
          result += settledAmount;
        }
      }
      return result;
    }, 0));
  }

  getTotalBalance: () => number = () => {
    return this.txnDetails.reduce((acc, item) => {
      const settledAmount = item.amount * (this.exRateMap[`${item.currency}${this.settlementCurrency}`] ?? 1);
      let result = acc
      if (item.category !== null) {
        if (item.category.group === '支出') {
          result -= settledAmount;
        }
        if (item.category.group === '收入') {
          result += settledAmount;
        }
      }
      return result;
    }, 0);
  }

  // -------------------- 設定連結 --------------------
  setTxnDetailsFromJson: (json: any) => void = (json) => {
    this.txnDetails.length = 0;
    this.txnDetails.push(...[...json.map((item: any) => TxnDetail.fromJson(item, this))].sort((a, b) => a.order - b.order));
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): TxnHeader {
    const txnHeader = new TxnHeader();
    txnHeader.id = json._id;
    txnHeader.name = json.name;
    txnHeader.iconPath = json.iconPath;
    txnHeader.iconColor = json.iconColor;
    txnHeader.datetime = new Date(json.datetime);
    txnHeader.comment = json.comment;
    txnHeader.settlementCurrency = json.settlementCurrency;
    txnHeader.exRateMap = json.exRateMap;
    txnHeader.user_id = json.user_id;
    txnHeader.setTxnDetailsFromJson(json.subCategories);
    return txnHeader;
  }

  cloneFrom: (txnHeader: TxnHeader) => TxnHeader = (txnHeader) => {
    this.id = txnHeader.id;
    this.name = txnHeader.name;
    this.iconPath = txnHeader.iconPath;
    this.iconColor = txnHeader.iconColor;
    this.datetime = txnHeader.datetime;
    this.comment = txnHeader.comment;
    this.settlementCurrency = txnHeader.settlementCurrency;
    this.exRateMap = txnHeader.exRateMap;
    this.user_id = txnHeader.user_id;
    return this;
  }

  putId: (id?: string) => TxnHeader = (id) => {
    this.id = id ?? null;
    return this;
  }

  putUid: (uid?: string) => TxnHeader = (uid) => {
    this.user_id = uid ?? null;
    this.txnDetails.forEach((item) => item.putUid(uid));
    return this;
  }

  toJson: () => any = () => {
    return {
      _id: this.id,
      name: this.name,
      iconPath: this.iconPath,
      iconColor: this.iconColor,
      datetime: this.datetime,
      comment: this.comment,
      settlementCurrency: this.settlementCurrency,
      exRateMap: this.exRateMap,
      user_id: this.user_id,
    }
  }

  toJsonWithChildren: () => any = () => {
    return {
      ...this.toJson(),
      txnDetails: [...this.txnDetails.map((item) => item.toJson())],
    }
  }
}
