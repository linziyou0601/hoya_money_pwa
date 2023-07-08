import I18nItem from "~/models/i18n_item";

export default class DefaultSubCategoryItem implements I18nItem {
  text: string = '';
  order: number = -1;

  en: string | null = '';
  zh_CN: string | null = '';
  zh_TW: string | null = '';

  constructor(json: any, locale?: string) {
    const { en, zh_CN, zh_TW } = json;
    const localeText = locale === "en"
      ? en : locale === "zh-CN"
      ? zh_CN : zh_TW;

    this.text = localeText;
    this.order = json.order;
    this.en = en;
    this.zh_CN = zh_CN;
    this.zh_TW = zh_TW;
  }

  withLocale: (locale: string) => DefaultSubCategoryItem = (locale) => {
    const localeText = locale === "en"
      ? this.en : locale === "zh-CN"
      ? this.zh_CN : this.zh_TW;
    this.text = localeText ?? '';
    return this;
  }
}