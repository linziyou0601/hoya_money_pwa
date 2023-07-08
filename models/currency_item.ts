import ChoiceItem from "~/models/choice_item";
import I18nItem from "~/models/i18n_item";

export default class CurrencyItem implements ChoiceItem, I18nItem {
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

    this.text = `${json.emoji} ${key} - ${localeText}`;
    this.value = key;
    this.symbol = json.symbol;
    this.symbol_native = json.symbol_native;
    this.code = json.code;
    this.emoji = json.emoji;
    this.en = en;
    this.zh_CN = zh_CN;
    this.zh_TW = zh_TW;
  }

  withLocale: (locale: string) => CurrencyItem = (locale) => {
    const localeText = locale === "en"
      ? this.en : locale === "zh-CN"
      ? this.zh_CN : this.zh_TW;
    this.text = `${this.emoji} ${this.value} - ${localeText}`;
    return this;
  }

  symbol: string = '';
  symbol_native: string = '';
  code: string = '';
  emoji: string = '';
}