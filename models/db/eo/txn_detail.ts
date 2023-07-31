import { ComposerTranslation } from "vue-i18n";

import Utils from "~/models/utils";
import TxnInfoInterface from "~/models/db/txn_info_interface";
import TxnHeader from "~/models/db/eo/txn_header";
import Category from "~/models/db/eo/category";
import SubCategory from "~/models/db/eo/sub_category";
import Project from "~/models/db/eo/project";
import Account from "~/models/db/eo/account";

export default class TxnDetail implements TxnInfoInterface {
  id: string | null;
  amount: number;
  currency: string;
  exRateIn: number;
  exRateOut: number;
  toBeCounted: boolean;
  user_id: string | null;
  // FK
  category_id: string | null;
  sub_category_id: string | null;
  project_id: string | null;
  in_account_id: string | null;
  out_account_id: string | null;
  txn_header_id: string | null;

  // relatedLink
  category: Category | null = null;
  subCategory: SubCategory | null = null;
  project: Project | null = null;
  inAccount: Account | null = null;
  outAccount: Account | null = null;
  txnHeader: TxnHeader | null = null;

  constructor() {
    this.id = null;
    this.amount = 0;
    this.currency = 'TWD';
    this.exRateIn = 1;
    this.exRateOut = 1;
    this.toBeCounted = true;
    this.user_id = null;
    this.category_id = null;
    this.sub_category_id = null;
    this.project_id = null;
    this.in_account_id = null;
    this.out_account_id = null;
    this.txn_header_id = null;
  }

  // -------------------- TxnInfoInterface --------------------
  /**
   * @implements {TxnInfoInterface}
   */
  getTxnHeader: () => TxnHeader = () => {
    return this.txnHeader!;
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getIconPath: () => string = () => {
    return this.category?.iconPath ?? this.txnHeader?.iconPath ?? 'assets/accounts/coins.png';
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getIconColor: () => string = () => {
    return this.category?.iconColor ?? this.txnHeader?.iconColor ?? '#00aec4';
  }

  /**
   * 取得類別全稱 (單一類別-單一子類別)
   * @implements {TxnInfoInterface}
   */
  getFullCategoryOrNameText: (t: ComposerTranslation) => string = (t) => {
    const noCtgText = t('title.record.no_category');
    const noSubCtgText = t('title.record.no_sub_category');
    return `${this.category?.name ?? noCtgText} - ${this.subCategory?.name ?? noSubCtgText}`;
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getComment: () => string = () => {
    return this.txnHeader?.comment ?? '';
  }

  /**
   * 取得無正負號金額 (符號 千分位金額)
   * @implements {TxnInfoInterface}
   */
  getCurrencyWithAmount: () => string = () => {
    return Utils.currencyWithAmountTextFilter(this.currency, this.amount);
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getAmountColor: () => string = () => {
    return Utils.getAmountColorByGroup(this.category?.group ?? '轉移');
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getProjectNameList: () => string[] = () => {
    return (this.project === null) ? [] : [this.project.name];
  }

  /**
   * @implements {TxnInfoInterface}
   */
  getAccountNameList: () => string[] = () => {
    return [this.outAccount, this.inAccount].filter((item) => item !== null).map((item) => item!.name);
  }

  // -------------------- 設定連結 --------------------
  setCategory: (category: Category) => void = (category) => {
    this.category = category;
    this.category_id = category.id;
  }

  setSubCategory: (subCategory: SubCategory) => void = (subCategory) => {
    this.subCategory = subCategory;
    this.sub_category_id = subCategory.id;
  }

  setProject: (project: Project) => void = (project) => {
    this.project = project;
    this.project_id = project.id;
  }

  setInAccount: (inAccount: Account) => void = (inAccount) => {
    this.inAccount = inAccount;
    this.in_account_id = inAccount.id;
  }

  setOutAccount: (outAccount: Account) => void = (outAccount) => {
    this.outAccount = outAccount;
    this.out_account_id = outAccount.id;
  }

  setTxnHeader: (txnHeader: TxnHeader) => void = (txnHeader) => {
    this.txnHeader = txnHeader;
    this.txn_header_id = txnHeader.id;
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): TxnDetail {
    const txnDetail = new TxnDetail();
    txnDetail.id = json._id;
    txnDetail.amount = json.amount;
    txnDetail.currency = json.currency;
    txnDetail.exRateIn = json.exRateIn;
    txnDetail.exRateOut = json.exRateOut;
    txnDetail.toBeCounted = json.toBeCounted;
    txnDetail.category_id = json.category_id;
    txnDetail.sub_category_id = json.sub_category_id;
    txnDetail.project_id = json.project_id;
    txnDetail.in_account_id = json.in_account_id;
    txnDetail.out_account_id = json.out_account_id;
    txnDetail.txn_header_id = json.txn_header_id;
    txnDetail.user_id = json.user_id;
    return txnDetail;
  }

  cloneFrom: (txnDetail: TxnDetail) => TxnDetail = (txnDetail) => {
    this.id = txnDetail.id;
    this.amount = txnDetail.amount;
    this.currency = txnDetail.currency;
    this.exRateIn = txnDetail.exRateIn;
    this.exRateOut = txnDetail.exRateOut;
    this.toBeCounted = txnDetail.toBeCounted;
    this.user_id = txnDetail.user_id;
    this.category_id = txnDetail.category_id;
    this.sub_category_id = txnDetail.sub_category_id;
    this.project_id = txnDetail.project_id;
    this.in_account_id = txnDetail.in_account_id;
    this.out_account_id = txnDetail.out_account_id;
    this.txn_header_id = txnDetail.txn_header_id;
    // relatedLink [editable]
    this.category = txnDetail.category === null ? null : new Category().cloneFrom(txnDetail.category);
    this.subCategory = txnDetail.subCategory === null ? null : new SubCategory().cloneFrom(txnDetail.subCategory);
    this.project = txnDetail.project === null ? null : new Project().cloneFrom(txnDetail.project);
    this.inAccount = txnDetail.inAccount === null ? null : new Account().cloneFrom(txnDetail.inAccount);
    this.outAccount = txnDetail.outAccount === null ? null : new Account().cloneFrom(txnDetail.outAccount);
    // relatedLink [readonly]
    this.txnHeader = txnDetail.txnHeader;
    return this;
  }

  putId: (id?: string) => TxnDetail = (id) => {
    this.id = id ?? null;
    return this;
  }

  putUid: (uid?: string) => TxnDetail = (uid) => {
    this.user_id = uid ?? null;
    return this;
  }

  toJson: () => any = () => {
    const json = {
      _id: this.id,
      amount: this.amount,
      currency: this.currency,
      exRateIn: this.exRateIn,
      exRateOut: this.exRateOut,
      toBeCounted: this.toBeCounted,
      user_id: this.user_id,
      category_id: this.category_id,
      sub_category_id: this.sub_category_id,
      project_id: this.project_id,
      in_account_id: this.in_account_id,
      out_account_id: this.out_account_id,
      txn_header_id: this.txn_header_id,
    }
    return JSON.parse(JSON.stringify(json));
  }

  toExportJson: () => any = () => {
    const json = this.toJson();
    json.user_id = undefined;
    return json;
  }
}
