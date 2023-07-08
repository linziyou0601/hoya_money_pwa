import ChoiceItem from "~/models/choice_item";

export default class LocaleItem implements ChoiceItem {
  text: string = '';
  value: string = '';
  localeValue: string = '';
}