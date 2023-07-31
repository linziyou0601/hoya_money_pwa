import { ComposerTranslation } from "vue-i18n";
import Utils from "~/models/utils";
import DefaultCategoryItem from "~/models/default_category_item";
import SubCategory from "~/models/db/eo/sub_category";
import RangedTxnStatisticInterface from "~/models/db/ranged_txn_statistic_interface";
import TxnStatistic from "~/models/db/txn_statistic";
import TxnHeader from "~/models/db/eo/txn_header";

export default class Category implements RangedTxnStatisticInterface {
    id: string | null;
    name: string;
    group: string;
    iconPath: string;
    iconColor: string;
    order: number;
    user_id: string | null;

    // subLink
    subCategories = reactive<SubCategory[]>([]);
    // temp
    deleteSubCategories = reactive<SubCategory[]>([]);
  
    constructor() {
      this.id = null;
      this.name = '';
      this.group = '支出';
      this.iconPath = 'assets/accounts/coins.png';
      this.iconColor = '#00aec4';
      this.order = -1;
      this.user_id = null;
    }

    getSubCategoryWithNoSub: (t: ComposerTranslation) => SubCategory[] = (t) => {
      return [
        ...this.subCategories,
        {
          id: `${this.id}_NOSUB`,
          name: t("title.record.no_sub_category"),
          order: -1,
          category_id: this.id,
        } as SubCategory,
      ];
    }

    // -------------------- 設定連結 --------------------
    setSubCategoriesFromJson: (json: any) => void = (json) => {
      this.subCategories.length = 0;
      this.subCategories.push(...[...json.map((item: any) => SubCategory.fromJson(item))].sort((a, b) => a.order - b.order));
      this.subCategories.forEach((item) => item.category_id = this.id);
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
        const txnDList = [...txnHeaders].flatMap((item) => item.txnDetails).sort((a, b) =>
          Utils.isBefore(a.txnHeader!.datetime, b.txnHeader!.datetime) ? 1 : -1
        );
        // 組資料
        const rateFunc = (fromCurrency: string) => Utils.getRate(cacheRateMap, fromCurrency, currency);
        let result: TxnStatistic[] = [];
        let prevDateText = '';
        for (const txnDetail of txnDList) {  
          if (txnDetail.category_id !== this.id) continue;

          // 計算餘額
          let revenue = 0;
          let expense = 0;
          let transferIn = 0;
          let transferOut = 0;
  
          // 計算紀錄匯率金額
          const inAmount = txnDetail.inAccount !== null
              ? txnDetail.amount * txnDetail.exRateIn * rateFunc(txnDetail.inAccount.currency)
              : 0;
          const outAmount = txnDetail.outAccount !== null
              ? txnDetail.amount * txnDetail.exRateOut * rateFunc(txnDetail.outAccount.currency)
              : 0;

          // 計算各類型金額
          // 無轉出=收入；有轉出(無論計入與否)=調整加入
          if (txnDetail.inAccount !== null && txnDetail.inAccount.toBeCounted) {
            if (txnDetail.outAccount !== null) {
              transferIn += inAmount;
            } else {
              revenue += inAmount;
            }
          }
          // 無轉入=支出；有轉入(無論計入與否)=調整減出
          if (txnDetail.outAccount !== null && txnDetail.outAccount.toBeCounted) {
            if (txnDetail.inAccount !== null) {
              transferOut += outAmount;
            } else {
              expense += outAmount;
            }
          }
  
          // 加入結果
          const dateText = Utils.yyyyMMddEEEETextFilter(locale, txnDetail.txnHeader!.datetime);
          const resultDateText = (dateText === prevDateText ? '' : dateText)
          prevDateText = dateText;
          const txnStatistic: TxnStatistic = {
            id: txnDetail.id!,
            txnInfo: txnDetail,
            datetime: txnDetail.txnHeader?.datetime!,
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

    // -------------------- Model基本方法 --------------------
    validate: (t: ComposerTranslation) => string = (t) => {
      const subCategoryNames = this.subCategories.map((item) => item.name);
      const subCategoryNameSet = new Set(subCategoryNames);

      if (!this.name) {
        return t('message.name_is_required');
      } else if (subCategoryNames.length !== subCategoryNameSet.size) {
        return t('message.sub_category_name_is_duplicated');
      }
      return ''
    }

    // -------------------- 設定連結 --------------------
    setSubCategories(subCategories: SubCategory[]): void {
      this.subCategories.length = 0;
      this.subCategories.push(...subCategories);
      this.subCategories.forEach((item) => item.category_id = this.id);
    }

    // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
    static fromDefulatCategoryItem: (item: DefaultCategoryItem) => Category = (item) => {
      const category = new Category();
      category.name = item.text;
      category.group = item.group;
      category.iconPath = item.iconPath;
      category.iconColor = item.iconColor;
      category.order = item.order;
      category.subCategories.push(...item.subCategories.map(item => SubCategory.fromDefulatSubCategoryItem(item)));
      return category;
    }

    static fromJson(json: any): Category {
      const category = new Category();
      category.id = json._id;
      category.name = json.name;
      category.group = json.group;
      category.iconPath = json.iconPath;
      category.iconColor = json.iconColor;
      category.order = json.order;
      category.user_id = json.user_id;
      category.setSubCategoriesFromJson(json.subCategories);
      return category;
    }
  
    cloneFrom: (category: Category) => Category = (category) => {
      this.id = category.id;
      this.name = category.name;
      this.group = category.group;
      this.iconPath = category.iconPath;
      this.iconColor = category.iconColor;
      this.order = category.order;
      this.user_id = category.user_id;
      // subLink
      this.subCategories.length = 0;
      this.subCategories.push(...category.subCategories.map((item) => new SubCategory().cloneFrom(item)));
      // temp
      this.deleteSubCategories.length = 0;
      this.deleteSubCategories.push(...category.deleteSubCategories.map((item) => new SubCategory().cloneFrom(item)));
      return this;
    }
  
    putUid: (uid?: string) => Category = (uid) => {
      this.user_id = uid ?? null;
      this.subCategories.forEach((item) => item.putUid(uid));
      return this;
    }

    putGroup: (group?: string) => Category = (group) => {
      this.group = group ?? '支出';
      return this;
    }
  
    toJson: () => any = () => {
      const json = {
        _id: this.id,
        name: this.name,
        group: this.group,
        iconPath: this.iconPath,
        iconColor: this.iconColor,
        order: this.order,
        user_id: this.user_id
      }
      return JSON.parse(JSON.stringify(json));
    }
  
    toJsonWithChildren: () => any = () => {
      return {
        ...this.toJson(),
        subCategories: [...this.subCategories.map((item) => item.toJson())],
        deleteSubCategories: [...this.deleteSubCategories.map((item) => item.toJson())]
      }
    }

    toExportJson: () => any = () => {
      const json = {
        ...this.toJson(),
        subCategories: [...this.subCategories.map((item) => item.toExportJson())],
      }
      delete json.user_id;
      return json;
    }
}
  