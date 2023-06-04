import ChoiceItem from "./choice_item";

export default class CurrencyItem implements ChoiceItem {
  text?: string;
  value?: string;

  symbol: string = '';
  symbol_native: string = '';
  code: string = '';
  emoji: string = '';
  en: string = '';
  zh_CN: string = '';
  zh_TW: string = '';
}