import ChoiceItem from "~/models/choice_item";
import I18nItem from "~/models/i18n_item";

export default class AccountGroupItem implements ChoiceItem, I18nItem {
  text: string = '';
  value: string = '';

  en: string | null = '';
  zh_CN: string | null = '';
  zh_TW: string | null = '';

  constructor(key: string, json: any, locale?: string) {
    const { en, zh_CN, zh_TW } = json;
    const localeText = locale === "en"
      ? en : locale === "zh-CN"
      ? zh_CN : zh_TW;

    this.text = localeText;
    this.value = key;
    this.sysType = json.sysType;
    this.en = en;
    this.zh_CN = zh_CN;
    this.zh_TW = zh_TW;
  }

  withLocale: (locale: string) => AccountGroupItem = (locale) => {
    const localeText = locale === "en"
      ? this.en : locale === "zh-CN"
      ? this.zh_CN : this.zh_TW;
    this.text = localeText ?? '';
    return this;
  }

  sysType: boolean = false;
}