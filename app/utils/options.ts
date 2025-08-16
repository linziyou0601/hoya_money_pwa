import accountGroupMap from "~/assets/account_groups.json";
import accountIcons from "~/assets/account_icons.json";
import currencyMap from "~/assets/currencies.json";
import builtinIcons from "~/assets/builtin_icons.json";
import categoryGroupMap from "~/assets/category_groups.json";
import defaultCategories from "~/assets/default_categories.json";
import projectGroupMap from "~/assets/project_groups.json";
import periodicGroupMap from "~/assets/periodic_groups.json";
import legacyColorableIconMap from "~/assets/legacy_colorable_icons.json";

export interface ChoiceItem {
  label: string;
  value: string | boolean;
}

export interface LocaleItem {
  en: string | null;
  zh_CN: string | null;
  zh_TW: string | null;
}

export interface AccountGroupItem extends LocaleItem, ChoiceItem {
  sysType: boolean;
}

export interface CurrencyItem extends LocaleItem, ChoiceItem {
  symbol: string;
  symbol_native: string;
  code: string;
  emoji: string;
}

export interface SubCategoryMap {
  zh: string;
  zh_TW: string;
  en: string;
  order: number;
}
export interface CategoryMap {
  zh: string;
  zh_TW: string;
  en: string;
  group: string;
  iconPath: string;
  order: number;
  child: SubCategoryMap[];
}

const ACCOUNT_GROUP_MAP: { [k: string]: AccountGroupItem } = Object.fromEntries(Object.entries(accountGroupMap)
    .map(([key, value]) => [key, {
      sysType: value.sysType,
      label: value.en,
      value: key,
      en: value.en,
      zh_CN: value.zh_CN,
      zh_TW: value.zh_TW,
    }])
);
const ACCOUNT_ICON_LIST: ChoiceItem[] = accountIcons.map((icon) => {
  return { label: icon, value: icon };
})
const CURRENCY_MAP: { [k: string]: CurrencyItem} = Object.fromEntries(
  Object.entries(currencyMap).map(([key, value]) => [key, {
    symbol: value.symbol,
    symbol_native: value.symbol_native,
    code: value.code,
    emoji: value.emoji,
    label: `${value.emoji} ${key} - ${value.en}`,
    value: key,
    en: value.en,
    zh_CN: value.zh_CN,
    zh_TW: value.zh_TW,
  }])
);
const BUILTIN_ICON_LIST: ChoiceItem[] = builtinIcons.map((icon) => {
    return { label: icon, value: icon };
})
const CATEGORY_GROUP_MAP: { [k: string]: LocaleItem } = Object.fromEntries(Object.entries(categoryGroupMap)
    .map(([key, value]) => [key, {
      en: value.en,
      zh_CN: value.zh_CN,
      zh_TW: value.zh_TW,
    }])
);
const DEFAULT_CATEGORY_LIST: CategoryMap[] = defaultCategories.map((category) => {
  return {
    en: category.en,
    zh: category.zh,
    zh_TW: category.zh_TW,
    group: category.group,
    iconPath: category.iconPath,
    order: category.order,
    child: category.child.map((subCategory) => {
      return {
        en: subCategory.en,
        zh: subCategory.zh,
        zh_TW: subCategory.zh_TW,
        order: subCategory.order,
      }
    })
  }
})
const PROJECT_GROUP_MAP: { [k: string]: LocaleItem } = Object.fromEntries(Object.entries(projectGroupMap)
    .map(([key, value]) => [key, {
      en: value.en,
      zh_CN: value.zh_CN,
      zh_TW: value.zh_TW,
    }])
);
const PERIODIC_GROUP_MAP: { [k: string]: LocaleItem } = Object.fromEntries(Object.entries(periodicGroupMap)
    .map(([key, value]) => [key, {
      en: value.en,
      zh_CN: value.zh_CN,
      zh_TW: value.zh_TW,
    }])
);
const LEGACY_COLORABLE_ICON_MAP: { [k: string]: string } = Object.fromEntries(Object.entries(legacyColorableIconMap)
    .map(([key, value]) => [key, value])
);
const DAY_LIST: string[] = Array.from(Array(31), (_, i) => (i + 1).toString());
const TO_BE_COUNTED_LIST: ChoiceItem[] = [
  { label: "option.total_included", value: true },
  { label: "option.total_excluded", value: false },
]
const TO_BE_BUDGETED_LIST: ChoiceItem[] = [
  { label: "option.budget_included", value: true },
  { label: "option.budget_excluded", value: false },
]
const TO_BE_SHOWN_LIST: ChoiceItem[] = [
  { label: "option.show", value: true },
  { label: "option.archive", value: false },
]
const PROJECT_PERIODIC_LIST: ChoiceItem[] = [
  { label: "option.once", value: '一次' },
  { label: "option.monthly", value: '每月' },
  { label: "option.yearly", value: '每年' },
]
const DAILY_BUDGET_LIST: ChoiceItem[] = [
  { label: "option.fixed_average", value: '固定金額' },
  { label: "option.rest_ratio", value: '剩餘比例' },
]
export {
  ACCOUNT_GROUP_MAP,
  ACCOUNT_ICON_LIST,
  CURRENCY_MAP,
  BUILTIN_ICON_LIST,
  CATEGORY_GROUP_MAP,
  DEFAULT_CATEGORY_LIST,
  PROJECT_GROUP_MAP,
  PERIODIC_GROUP_MAP,
  LEGACY_COLORABLE_ICON_MAP,
  DAY_LIST,
  TO_BE_COUNTED_LIST,
  TO_BE_BUDGETED_LIST,
  TO_BE_SHOWN_LIST,
  PROJECT_PERIODIC_LIST,
  DAILY_BUDGET_LIST
}