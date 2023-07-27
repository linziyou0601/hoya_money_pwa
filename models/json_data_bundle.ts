import ChoiceItem from "~/models/choice_item";
import CurrencyItem from "~/models/currency_item";
import ThemeItem from "~/models/theme_item";
import AccountGroupItem from "~/models/account_group_item";
import GroupItem from "~/models/group_item";
import DefaultCategoryItem from "~/models/default_category_item";

import sideMenus from "~/assets/side_menus.json";
import bottomMenus from "~/assets/bottom_menus.json";
import headerMenus from "~/assets/header_menus.json";
import localeList from "~/assets/locales.json";
import themeMap from "~/assets/themes.json";
import accountIcons from "~/assets/account_icons.json";
import typeIcons from "~/assets/type_icons.json";
import colorableIcons from "~/assets/colorable_icons.json";
import accountGroupMap from "~/assets/account_groups.json";
import currencyMap from "~/assets/currencies.json";
import categoryGroupMap from "~/assets/category_groups.json";
import defaultCategoryList from "~/assets/default_categories.json";
import projectGroupMap from "~/assets/project_groups.json";
import periodicGroupMap from "~/assets/periodic_groups.json";

import privacyPolicy from "~/assets/privacy_policy.json";
import termsOfService from "~/assets/terms_of_service.json";

const accountIconItems: ChoiceItem[] = accountIcons.map((icon) => {
    return { text: icon, value: icon };
})
const typeIconItems: ChoiceItem[] = typeIcons.map((icon) => {
    return { text: icon, value: icon };
})
const colorableIconItems: ChoiceItem[] = colorableIcons.map((icon) => {
    return { text: icon, value: icon };
})
const dayList: string[] = Array.from(Array(31), (_, i) => (i + 1).toString());
const toBeCountedList: ChoiceItem[] = [
    { text: "segmented_option.total_included", value: true },
    { text: "segmented_option.total_excluded", value: false },
]
const toBeBudgetedList: ChoiceItem[] = [
    { text: "segmented_option.budget_included", value: true },
    { text: "segmented_option.budget_excluded", value: false },
]
const toBeShownList: ChoiceItem[] = [
    { text: "segmented_option.show", value: true },
    { text: "segmented_option.archive", value: false },
]
const projectPeriodicList: ChoiceItem[] = [
    { text: "segmented_option.once", value: '一次' },
    { text: "segmented_option.monthly", value: '每月' },
    { text: "segmented_option.yearly", value: '每年' },
]
const dailyBudgetList: ChoiceItem[] = [
    { text: "segmented_option.fixed_average", value: '固定金額' },
    { text: "segmented_option.rest_ratio", value: '剩餘比例' },
]
const imageModules: { [k: string]: any } = Object.fromEntries(Object.entries(import.meta.glob('~/assets/images/**', { eager: true })))
const imageMap: { [k: string]: string } = Object.fromEntries(Object.entries(imageModules)
    .map(([path, image]) => [path.replace('/assets/images', 'assets'), image.default])
);

const accountGroupItemMap: { [k: string]: AccountGroupItem } = Object.fromEntries(Object.entries(accountGroupMap)
    .map(([key, value]) => [key, new AccountGroupItem(key, value)])
);
const currencyItemMap: { [k: string]: CurrencyItem} = Object.fromEntries(Object.entries(currencyMap)
    .map(([key, value]) => [key, new CurrencyItem(key, value)])
);
const themeItemMap: { [k: string]: ThemeItem} = Object.fromEntries(Object.entries(themeMap)
    .map(([key, value]) => [key, new ThemeItem(key, value)])
);
const categoryGroupItemMap: { [k: string]: GroupItem } = Object.fromEntries(Object.entries(categoryGroupMap)
    .map(([key, value]) => [key, new GroupItem(key, value)])
);
const defaultCategoryItemList: DefaultCategoryItem[] = defaultCategoryList.map((item) => new DefaultCategoryItem(item));
const projectGroupItemMap: { [k: string]: GroupItem } = Object.fromEntries(Object.entries(projectGroupMap)
    .map(([key, value]) => [key, new GroupItem(key, value)])
);
const periodicGroupItemMap: { [k: string]: GroupItem } = Object.fromEntries(Object.entries(periodicGroupMap)
    .map(([key, value]) => [key, new GroupItem(key, value)])
);

export default {
    sideMenus,
    bottomMenus,
    headerMenus,
    localeList,
    accountIconItems,
    typeIconItems,
    colorableIconItems,
    dayList,
    toBeCountedList,
    toBeBudgetedList,
    toBeShownList,
    projectPeriodicList,
    dailyBudgetList,
    imageMap,
    accountGroupItemMap,
    currencyItemMap,
    themeItemMap,
    categoryGroupItemMap,
    defaultCategoryItemList,
    projectGroupItemMap,
    periodicGroupItemMap,
    privacyPolicy,
    termsOfService,
}
