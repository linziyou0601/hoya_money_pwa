import { ComposerTranslation } from "vue-i18n";
import TxnHeader from "~/models/db/eo/txn_header";

export default interface TxnInfoInterface {
    getTxnHeader: () => TxnHeader;
    getIconPath: () => string;
    getIconColor: () => string;
    getFullCategoryOrNameText: (t: ComposerTranslation) => string;
    getComment: () => string;
    getCurrencyWithAmount: () => string;
    getAmountColor: () => string;
    getProjectNameList: () => string[];
    getAccountNameList: () => string[];
}