import { v4 as uuidv4 } from 'uuid';
import { ComposerTranslation } from 'vue-i18n';
import DefaultSubCategoryItem from '~/models/default_sub_category_item';

export default class SubCategory {

    id: string | null;
    name: string;
    order: number;
    user_id: string | null;
    // FK
    category_id: string | null;
  
    constructor() {
      this.id = null;
      this.name = '';
      this.order = -1;
      this.user_id = null;
      this.category_id = null;
    }

    validate: (t: ComposerTranslation) => string = (t) => {
      if (!this.name) {
        return t('message.name_is_required');
      }
      return ''
    }

    withSwitchTempId: () => SubCategory = () => {
      if (this.id === null) {
        this.id = `temp_${uuidv4()}`;
      } else if (this.id.startsWith('temp_')) {
        this.id = null;
      }
      return this;
    }

    // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
    static fromDefulatSubCategoryItem: (item: DefaultSubCategoryItem) => SubCategory = (item) => {
      const subCategory = new SubCategory();
      subCategory.name = item.text;
      subCategory.order = item.order;
      return subCategory;
    }

    static fromJson(json: any): SubCategory {
      const subCategory = new SubCategory();
      subCategory.id = json._id;
      subCategory.name = json.name;
      subCategory.order = json.order;
      subCategory.user_id = json.user_id;
      subCategory.category_id = json.category_id;
      return subCategory;
    }
  
    cloneFrom: (subCategory: SubCategory) => SubCategory = (subCategory) => {
      this.id = subCategory.id;
      this.name = subCategory.name;
      this.order = subCategory.order;
      this.user_id = subCategory.user_id;
      this.category_id = subCategory.category_id;
      return this;
    }
  
    putName: (name?: string) => SubCategory = (name) => {
      this.name = name ?? '';
      return this;
    }
  
    putId: (id?: string) => SubCategory = (id) => {
      this.id = id ?? null;
      return this;
    }
  
    putUid: (uid?: string) => SubCategory = (uid) => {
      this.user_id = uid ?? null;
      return this;
    }
  
    toJson: () => any = () => {
      return {
        _id: this.id,
        name: this.name,
        order: this.order,
        user_id: this.user_id,
        category_id: this.category_id,
      }
    }
  }
  