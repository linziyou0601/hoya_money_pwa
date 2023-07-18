import { ComposerTranslation } from "vue-i18n";
import DefaultCategoryItem from "~/models/default_category_item";
import SubCategory from "~/models/db/sub_category";
import TxnDetail from "~/models/db/txn_detail";

export default class Category {

    static API_UPSERT = '/category/upsert';
    static API_DELETE = '/category/delete';
    static API_UPDATE_ORDER = '/category/update_order';
    static API_MERGE = '/category/merge';
    static API_IMPORT_DEFAULT = '/category/import_default';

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
    // relatedLink
    txnDetails = reactive<TxnDetail[]>([]);
  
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
  
    setTxnDetails: (txnDetails: TxnDetail[]) => void = (txnDetails) => {
      this.txnDetails.length = 0;
      this.txnDetails.push(...txnDetails.filter((item) => item.category_id === this.id));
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
      // relatedLink [readonly]
      this.txnDetails.length = 0;
      this.txnDetails.push(...category.txnDetails);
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
      return {
        _id: this.id,
        name: this.name,
        group: this.group,
        iconPath: this.iconPath,
        iconColor: this.iconColor,
        order: this.order,
        user_id: this.user_id
      }
    }
  
    toJsonWithChildren: () => any = () => {
      return {
        ...this.toJson(),
        subCategories: [...this.subCategories.map((item) => item.toJson())],
        deleteSubCategories: [...this.deleteSubCategories.map((item) => item.toJson())]
      }
    }
  }
  