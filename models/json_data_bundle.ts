import sideMenus from "~/assets/side_menus.json";
import bottomMenus from "~/assets/bottom_menus.json";
import localeList from "~/assets/locales.json";
import themeList from "~/assets/themes.json";

import accountIcons from "~/assets/account_icons.json";
import colorableIcons from "~/assets/colorable_icons.json";

import accountGroupMap from "~/assets/account_groups.json";
import currencyMap from "~/assets/currencies.json";


const dayList = Array.from(Array(31), (_, i) => (i + 1).toString());
const toBeCountedList = [
    { text: "segmented_option.total_included", value: true },
    { text: "segmented_option.total_excluded", value: false },
]
const toBeShownList = [
    { text: "segmented_option.show", value: true },
    { text: "segmented_option.archive", value: false },
]

export default {
    sideMenus,
    bottomMenus,
    localeList,
    themeList,
    accountIcons,
    colorableIcons,
    accountGroupMap,
    currencyMap,
    dayList,
    toBeCountedList,
    toBeShownList
}
