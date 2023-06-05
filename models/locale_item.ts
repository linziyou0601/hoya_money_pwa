import ChoiceItem from "./choice_item";

export default class LocaleItem implements ChoiceItem {
  text: string = '';
  value: string = '';
  localeValue: string = '';
}