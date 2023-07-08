import I18nItem from "~/models/i18n_item";
import DefaultSubCategoryItem from "~/models/default_sub_category_item";

export default class DefaultCategoryItem implements I18nItem {
  text: string = '';
  group: string = '';
  iconPath: string = '';
  iconColor: string = '';
  order: number = -1;
  subCategories: DefaultSubCategoryItem[] = [];

  en: string | null = '';
  zh_CN: string | null = '';
  zh_TW: string | null = '';

  constructor(json: any, locale?: string) {
    const { en, zh_CN, zh_TW } = json;
    const localeText = locale === "en"
      ? en : locale === "zh-CN"
      ? zh_CN : zh_TW;

    this.text = localeText;
    this.group = json.group;
    this.iconPath = json.iconPath;
    this.iconColor = json.iconColor;
    this.order = json.order;
    this.subCategories = json.subCategories.map((item: any) => new DefaultSubCategoryItem(item, locale));
    this.en = en;
    this.zh_CN = zh_CN;
    this.zh_TW = zh_TW;
  }

  withLocale: (locale: string) => DefaultCategoryItem = (locale) => {
    const localeText = locale === "en"
      ? this.en : locale === "zh-CN"
      ? this.zh_CN : this.zh_TW;
    this.text = localeText ?? '';
    this.subCategories.forEach((item) => item.withLocale(locale));
    return this;
  }
}