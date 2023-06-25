import { ComposerTranslation } from "vue-i18n";

export default interface TxnInfoInterface {
    getIconPath: () => string;
    getIconColor: () => string;
    getFullCategoryOrNameText: (t: ComposerTranslation) => string;
    getComment: () => string;
    getCurrencyWithAmount: () => string;
    getAmountColor: () => string;
    getProjectNameList: () => string[];
    getAccountNameList: () => string[];
}