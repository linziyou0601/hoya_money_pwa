import { ComposerTranslation } from "vue-i18n";
import Utils from "~/models/utils";
import TxnInfoInterface from "~/models/db/txn_info_interface";
import TxnDetail from "~/models/db/eo/txn_detail";
import Periodic from "~/models/db/eo/periodic";

export default class TxnHeader implements TxnInfoInterface {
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
  txnDetails = reactive<TxnDetail[]>([]);
  // temp
  deleteTxnDetails = reactive<TxnDetail[]>([]);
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

  // -------------------- Group Related --------------------
  _getGroupList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.group);
    return [...new Set(list)];
  }

  _getGroup: () => string = () => {
    const groupList = this._getGroupList();
    return groupList.length === 0 ? '轉移' : groupList.length === 1 ? groupList[0] : '多類別';
  }

  // -------------------- Category Related --------------------
  _getCategoryIconPathList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.iconPath);
    return [...new Set(list)];
  }

  _getCategoryIconColorList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.iconColor);
    return [...new Set(list)];
  }

  getCategoryNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.category !== null).map((item) => item.category!.name);
    return [...new Set(list)];
  }

  // -------------------- SubCategory Related --------------------
  _getSubCategoryNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.subCategory !== null).map((item) => item.subCategory!.name);
    return [...new Set(list)];
  }

  // -------------------- Project Related --------------------
  _getProjectNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.project !== null).map((item) => item.project!.name);
    return [...new Set(list)];
  }

  // -------------------- Account Related --------------------
  _getInAccountNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.inAccount !== null).map((item) => item.inAccount!.name);
    return [...new Set(list)];
  }

  _getOutAccountNameList: () => string[] = () => {
    const list = this.txnDetails.filter((item) => item.outAccount !== null).map((item) => item.outAccount!.name);
    return [...new Set(list)];
  }

  _getAccountNameList: () => string[] = () => {
    return [...new Set([...this._getOutAccountNameList(), ...this._getInAccountNameList()])];
  }

  // -------------------- Currency Related --------------------
  getCurrencyList: () => string[] = () => {
    const inAccountList = this.txnDetails.filter((item) => item.inAccount !== null).map((item) => item.inAccount!.currency);
    const outAccountList = this.txnDetails.filter((item) => item.outAccount !== null).map((item) => item.outAccount!.currency);
    const list = this.txnDetails.map((item) => item.currency);
    return [...new Set([...inAccountList, ...outAccountList, ...list])];
  }

  getTotalAmountAbs: () => number = () => {
    const group = this._getGroup();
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

  getTotalAmount: () => number = () => {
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
  initMetaAttr(t: ComposerTranslation): void {
    const categoryNameList = this.getCategoryNameList();
    const isTxnHeaderAttrChanged = this.isTxnHeaderAttrChanged(t, categoryNameList);
    this.setMetaAttr(t, isTxnHeaderAttrChanged, categoryNameList);
  }

  setMetaAttr(t: ComposerTranslation, customNamed?: boolean, categoryNameList?: string[]): void {
    categoryNameList ??= this.getCategoryNameList();
    const groupName = this._getGroup();
    const groupNameMap: { [key: string]: string } = {
      '支出': t('title.record.category_name.expense'),
      '收入': t('title.record.category_name.revenue'),
      '轉移': t('title.record.category_name.transfer'),
      '多類別': t('title.record.category_name.multi'),
    }
    // 設定名稱、圖示
    if (categoryNameList.length <= 1) {
      // 單紀錄或單類別
      this.name = categoryNameList[0] ?? '';
      this.iconPath = this._getCategoryIconPathList()[0] ?? 'assets/colorables/buying.png';
      this.iconColor = this._getCategoryIconColorList()[0] ?? '#b3cfe5';
    } else if (!customNamed) {
      // 多類別 但 未自己命名
      this.name = groupNameMap[groupName];
      this.iconPath = 'assets/colorables/buying.png';
      this.iconColor = '#b3cfe5';
    }
  }

  // For Editing 檢查是否改過name、icon
  isTxnHeaderAttrChanged(t: ComposerTranslation, categoryNameList?: string[]): boolean {
    categoryNameList ??= this.getCategoryNameList();
    const groupName = this._getGroup();
    const groupNameMap: { [key: string]: string } = {
      '支出': t('title.record.category_name.expense'),
      '收入': t('title.record.category_name.revenue'),
      '轉移': t('title.record.category_name.transfer'),
      '多類別': t('title.record.category_name.multi'),
    }
    if (categoryNameList.length <= 1)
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
    }
  }

  // -------------------- TxnInfoInterface --------------------
  /**
   * @implements {TxnInfoInterface}
   */
  getTxnHeader: () => TxnHeader = () => {
    return this;
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getIconPath: () => string = () => {
    return this.txnDetails.length === 1 ? this._getCategoryIconPathList()[0] : this.iconPath;
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getIconColor: () => string = () => {
    return this.txnDetails.length === 1 ? this._getCategoryIconColorList()[0] : this.iconColor;
  }

  /**
   * 取得類別全稱 (單一類別-多子類別、單一類別-單一子類別) 或名稱 (多類別)
   * @implements {TxnInfoInterface}
   */
  getFullCategoryOrNameText: (t: ComposerTranslation) => string = (t) => {
    const noCtgText = t('title.record.no_category');
    const noSubCtgText = t('title.record.no_sub_category');
    const categoryNameList = this.getCategoryNameList();
    if (categoryNameList.length <= 1) {
      if (this._getSubCategoryNameList().length <= 1) {
        return `${categoryNameList[0] ?? noCtgText} - ${this._getSubCategoryNameList()[0] ?? noSubCtgText}`;
      } else {
        return `${categoryNameList[0] ?? noCtgText}`;
      }
    } else {
      return this.name;
    }
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getComment: () => string = () => {
    return this.comment;
  }

  /** 
   * 取得無正負號金額 (符號 千分位金額)
   * @implements {TxnInfoInterface}
   */
  getCurrencyWithAmount: () => string = () => {
    return Utils.currencyWithAmountTextFilter(this.settlementCurrency, this.getTotalAmountAbs());
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getAmountColor: () => string = () => {
    return Utils.getAmountColorByAmount(this.getTotalAmount());
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getProjectNameList: () => string[] = () => {
    return this._getProjectNameList();
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getAccountNameList: () => string[] = () => {
    return this._getAccountNameList();
  }

  // -------------------- Model基本方法 --------------------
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

  // -------------------- 設定連結 --------------------
  setTxnDetails(txnDetails: TxnDetail[]): void {
    this.txnDetails.length = 0;
    this.txnDetails.push(...txnDetails);
    this.txnDetails.forEach((item) => item.setTxnHeader(this));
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
    this.exRateMap = Object.assign({}, txnHeader.exRateMap);
    this.user_id = txnHeader.user_id;
    this.periodic_id = txnHeader.periodic_id;
    // subLink
    this.txnDetails.length = 0;
    this.txnDetails.push(...txnHeader.txnDetails.map((item) => new TxnDetail().cloneFrom(item)));
    // temp
    this.deleteTxnDetails.length = 0;
    this.deleteTxnDetails.push(...txnHeader.deleteTxnDetails.map((item) => new TxnDetail().cloneFrom(item)));
    // relatedLink [editable]
    this.periodic = txnHeader.periodic === null ? null : new Periodic().cloneFrom(txnHeader.periodic);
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
    const json = {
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
    } as any;
    json.datetime = json.datetime.getTime();
    return JSON.parse(JSON.stringify(json));
  }

  toJsonForPeriodic: () => any = () => {
    const json = {
      ...this.toJson(),
      txnDetails: [...this.txnDetails.map((item) => item.toJson())],
    }
    json._id = undefined;
    json.periodic_id = undefined;
    json.txnDetails.forEach((item: any) => {
      item._id = undefined;
      item.txn_header_id = undefined;
    });
    return json;
  }

  toExportJson: () => any = () => {
    const json = {
      ...this.toJson(),
      txnDetails: [...this.txnDetails.map((item) => item.toExportJson())],
    }
    delete json.user_id;
    return json;
  }
}
