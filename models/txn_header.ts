import { ComposerTranslation } from "vue-i18n";
import Utils from "./utils";
import JsonDataBundle from "~/models/json_data_bundle";
import TxnDetail from "~/models/txn_detail";
import Periodic from "~/models/periodic";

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
  // FK
  periodic_id: string | null;

  // subLink
  txnDetails: TxnDetail[] = reactive([]);
  // temp
  deleteTxnDetails: TxnDetail[] = reactive([]);
  // relatedLink
  periodic: Periodic | null = null;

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
    this.periodic_id = null;
  }

  validate: (t: ComposerTranslation) => string = (t) => {
    if (this.txnDetails.some((d) => d.category === null)) {
      return t('message.category_is_required');
    } else if (this.txnDetails.some((d) => d.exRateIn===0 || d.exRateOut===0)) {
      return t('message.ex_rate_cannot_be_zero');
    } else if (this.txnDetails.some((d) => d.inAccount === null && d.category!.group !== '支出')) {
      return t('message.in_account_is_required');
    } else if (this.txnDetails.some((d) => d.outAccount === null && d.category!.group !== '收入')) {
      return t('message.out_account_is_required');
    }
    // amount == 0暫時不擋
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

  getCurrencyWithAmount: () => string = () => {
    return `${JsonDataBundle.currencyItemMap[this.settlementCurrency]?.symbol_native} ${Utils.thousandTextFilter(this.getShowingAmountAbs())}`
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

  // -------------------- 格式化 --------------------
  setMetaAttr: (t: ComposerTranslation, customNamed?: boolean) => void = (t, customIconOrName) => {
    const groupName = this.getGroup();
    const groupNameMap: { [key: string]: string } = {
      '支出': t('title.record.category_name.expense'),
      '收入': t('title.record.category_name.revenue'),
      '轉移': t('title.record.category_name.transfer'),
      '多類別': t('title.record.category_name.multi'),
    }
    const categoryNameList = this.getCategoryNameList();
    // 設定名稱、圖示
    if (categoryNameList.length <= 1) {
      // 單紀錄或單類別
      this.name = categoryNameList[0] ?? '';
      this.iconPath = this.getCategoryIconPathList()[0] ?? 'assets/colorables/buying.png';
      this.iconColor = this.getCategoryIconColorList()[0] ?? '#b3cfe5';
    } else if (!customIconOrName) {
      // 多類別 但 未自己命名
      this.name = groupNameMap[groupName];
      this.iconPath = 'assets/colorables/buying.png';
      this.iconColor = '#b3cfe5';
    }
  }

  // For Editing 檢查是否改過name、icon
  isTxnHeaderAttrChanged: (t: ComposerTranslation) => boolean = (t) => {
    const groupName = this.getGroup();
    const groupNameMap: { [key: string]: string } = {
      '支出': t('title.record.category_name.expense'),
      '收入': t('title.record.category_name.revenue'),
      '轉移': t('title.record.category_name.transfer'),
      '多類別': t('title.record.category_name.multi'),
    }
    if (this.getCategoryNameList().length <= 1)
      return false;
    if (this.name !== groupNameMap[groupName])
      return true;
    if (this.iconPath !== 'assets/colorables/buying.png')
      return true;
    if (this.iconColor !== '#b3cfe5')
      return true;
    return false;
  }

  // -------------------- 設定連結 --------------------
  setTxnDetailsFromJson: (json: any) => void = (json) => {
    this.txnDetails.length = 0;
    this.txnDetails.push(...[...json.map((item: any) => TxnDetail.fromJson(item))]);
    this.txnDetails.forEach((item) => item.setTxnHeader(this));
  }

  setPeriodic: (periodic: Periodic | null) => void = (periodic) => {
    if (periodic === null) {
      this.periodic = null;
      this.periodic_id = null;
    } else {
      this.periodic = periodic;
      this.periodic_id = periodic.id;
      this.periodic.savedTxnHeader = this.toJsonForPeriodic();
      this.periodic.startDate = this.datetime;
      this.periodic.user_id = this.user_id;
    }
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
    txnHeader.periodic_id = json.periodic_id;
    txnHeader.setTxnDetailsFromJson(json.txnDetails);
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
    this.periodic_id = txnHeader.periodic_id;
    // subLink
    this.txnDetails.length = 0;
    this.txnDetails.push(...txnHeader.txnDetails);
    // temp
    this.deleteTxnDetails.length = 0;
    this.deleteTxnDetails.push(...txnHeader.deleteTxnDetails);
    // relatedLink
    this.periodic = txnHeader.periodic;
    return this;
  }

  putUid: (uid?: string) => TxnHeader = (uid) => {
    this.user_id = uid ?? null;
    this.txnDetails.forEach((item) => item.putUid(uid));
    this.periodic?.putUid(uid);
    return this;
  }

  putDatetime: (datetime?: Date) => TxnHeader = (datetime) => {
    this.datetime = datetime ?? this.datetime;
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
      periodic_id: this.periodic_id,
    }
  }

  toJsonForPeriodic: () => any = () => {
    const json = {
      ...this.toJson(),
      txnDetails: [...this.txnDetails.map((item) => item.toJson())],
    }
    json._id = undefined;
    json.txnDetails.forEach((item: any) => {
      item._id = undefined;
      item.txn_header_id = undefined;
    });
    return json;
  }
}
