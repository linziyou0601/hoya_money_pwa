import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import JsonDataBundle from '~/models/json_data_bundle';
import UserData from '~/models/db/user_data';
import Account from '~/models/db/account';
import Category from '~/models/db/category';
import SubCategory from '~/models/db/sub_category';
import Project from '~/models/db/project';
import TxnHeader from '~/models/db/txn_header';
import TxnDetail from '~/models/db/txn_detail';
import Periodic from '~/models/db/periodic';

interface GroupedAccounts {
    amount: number;
    data: Account[];
}

export default class AppDataBundle {
    static API_GET_ALL_DATA = '/user/get_all_data';

    userData: UserData = reactive(new UserData());
    accounts: Account[] = reactive([]);
    categories: Category[] = reactive([]);
    projects: Project[] = reactive([]);
    txnHeaders: TxnHeader[] = reactive([]);
    periodics: Periodic[] = reactive([]);

    // tempModelMap
    accountMap: { [key: string]: Account } = reactive({});
    categoryMap: { [key: string]: Category } = reactive({});
    subCategoryMap: { [key: string]: SubCategory } = reactive({});
    projectMap: { [key: string]: Project } = reactive({});
    periodicMap: { [key: string]: Periodic } = reactive({});
    txnHeaderMap: { [key: string]: TxnHeader } = reactive({});
    txnDetails: TxnDetail[] = reactive([]);

    // temp
    cacheRateMap: { [key: string]: any } = reactive({});
    txnHeadersByDate: { [key: string]: TxnHeader[] } = reactive({});

    constructor() {
        this.userData = new UserData();
        this.accounts.length = 0;
        this.categories.length = 0;
        this.projects.length = 0;
        this.txnHeaders.length = 0;
        this.periodics.length = 0;
    }

    /* -------------------- All -------------------- */
    getAllDataFromDb: (dataPromise: Promise<any>, exRatePromise: Promise<any>, t?: ComposerTranslation) => Promise<void> 
            = async (dataPromise, exRatePromise, t) => {
        const result = await dataPromise;
        const exRate = await exRatePromise;
        if (!result.message) {
            console.log(result.data);
            console.log(exRate);
            this.putExRateData(exRate);
            this.putAllDataFromDb(result.data, t);
            this.calculateTempData();
        }
    }

    putAllDataFromDb: (json: any, t?: ComposerTranslation) => void = (json, t) => {
        this.putUserDataFromDb(json.user);
        this.putAccountFromDb(json.accounts);
        this.putCategoryFromDb(json.categories);
        this.putProjectFromDb(json.projects);
        this.putTxnHeaderFromDb(json.txnHeaders);
        this.putPeriodicFromDb(json.periodics);

        // 重新計算類別預算
        const expenseCategories = this.getGroupedCategories()['支出'];
        this.projects.forEach((item) => {
            item.initCategoryBudgets(expenseCategories)
            item.setCacheRateMap(this.cacheRateMap);
        });

        // 清空temp map
        for (let key in this.accountMap) {
            delete this.accountMap[key];
        }
        for (let key in this.categoryMap) {
            delete this.categoryMap[key];
        }
        for (let key in this.subCategoryMap) {
            delete this.subCategoryMap[key];
        }
        for (let key in this.projectMap) {
            delete this.projectMap[key];
        }
        for (let key in this.periodicMap) {
            delete this.periodicMap[key];
        }
        for (let key in this.txnHeaderMap) {
            delete this.txnHeaderMap[key];
        }
        this.txnDetails.length = 0;

        // 建立temp map
        this.accounts.forEach((item) => this.accountMap[item.id!] = item);
        this.categories.forEach((item) => this.categoryMap[item.id!] = item);
        this.categories.forEach((item) => {
            item.subCategories.forEach((subItem) => this.subCategoryMap[subItem.id!] = subItem);
        });
        this.projects.forEach((item) => this.projectMap[item.id!] = item);
        this.periodics.forEach((item) => this.periodicMap[item.id!] = item);
        this.txnHeaders.forEach((item) => this.txnHeaderMap[item.id!] = item);
        this.txnHeaders.forEach((item) => this.txnDetails.push(...item.txnDetails));

        // 將Account、Category、SubCategory、Project放入TxnDetails
        this.txnHeaders.forEach((item) => {
            item.txnDetails.forEach((detail) => {
                if (detail.in_account_id) detail.setInAccount(this.accountMap[detail.in_account_id]);
                if (detail.out_account_id) detail.setOutAccount(this.accountMap[detail.out_account_id]);
                if (detail.category_id) detail.setCategory(this.categoryMap[detail.category_id]);
                if (detail.sub_category_id) detail.setSubCategory(this.subCategoryMap[detail.sub_category_id]);
                if (detail.project_id) detail.setProject(this.projectMap[detail.project_id]);
            });
        });
        // 將TxnDetails放入Account、Category、Project
        this.accounts.forEach((item) => item.setTxnDetails(this.txnDetails));
        this.categories.forEach((item) => item.setTxnDetails(this.txnDetails));
        this.projects.forEach((item) => item.setTxnDetails(this.txnDetails));
        // 將Periodic放入TxnHeaders、並初始化meta
        this.txnHeaders.forEach((item) => {
            if (t) item.initMetaAttr(t)
            if (item.periodic_id) item.setPeriodic(this.periodicMap[item.periodic_id]);
        });
        // 將TxnHeaders放入Periodic
        this.periodics.forEach((item) => item.setTxnHeaders(this.txnHeaders));
    }

    putExRateData: (exRate: { [key: string]: any }) => void = (exRate) => {
        // 計算cacheRateMap
        for (let key in this.cacheRateMap) {
            delete this.cacheRateMap[key];
        }
        Object.assign(this.cacheRateMap, exRate);
    }

    calculateTempData: () => void = () => {
        // 計算TxnHeadersByDate
        for (let key in this.txnHeadersByDate) {
            delete this.txnHeadersByDate[key];
        }
        for (const txnHeader of this.txnHeaders) {
            const date = Utils.yyyyMMddTextFilter(txnHeader.datetime);
            this.txnHeadersByDate[date] ??= [];
            this.txnHeadersByDate[date].push(txnHeader);
        }
    }

    /* -------------------- User -------------------- */
    putUserDataFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.userData.cloneFrom(UserData.fromJson(json));
    }

    /* -------------------- Account -------------------- */
    putAccountFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.accounts.length = 0;
        this.accounts.push(...json.map((item: any) => Account.fromJson(item)));
    }

    getGroupedAccounts: (spcDate?: Date) => { [key: string]: GroupedAccounts } = (spcDate) => {
        const until: Date = spcDate ?? new Date();
        const map = this.accounts.reduce((acc: { [key: string]: GroupedAccounts }, item: Account) => {
            const group = item?.getGroup();
            acc[group] ??= { amount: 0, data: [] };
            acc[group].amount += item.getAtMomentBalance(until) * Utils.getRate(this.cacheRateMap, item.currency, this.userData.currency);
            acc[group].data.push(item);
            return acc;
        }, {})
        return Object.keys(JsonDataBundle.accountGroupItemMap).reduce((acc: { [key: string]: GroupedAccounts }, key: string) => {
            if (map[key]) {
                acc[key] = map[key]
                acc[key].data.sort((a, b) => a.order - b.order);
            }
            return acc;
        }, {});
    };

    getAccountsNetAmount: (spcDate?: Date) => number = (spcDate) => {
        const until: Date = spcDate ?? new Date();
        return this.accounts
            .filter((item) => item.toBeCounted)
            .reduce((acc, item) => acc + item.getAtMomentBalance(until) * Utils.getRate(this.cacheRateMap, item.currency, this.userData.currency), 0);
    }

    updateGroupedAccountOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const foundAccount: Account | undefined = this.accounts.find((item) => item.id === id);
        const group: string | undefined = foundAccount?.getGroup();
        if (group) {
            // 交換順序
            const accounts = [...this.getGroupedAccounts()[group].data];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            accounts.splice(newIndex, 0, accounts.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const accountOrderMap = accounts.reduce((acc: { [key: string]: number }, item: Account) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this.accounts.forEach((item) => item.order = accountOrderMap[item.id!] ?? item.order);
        }
    }

    /* -------------------- Category -------------------- */
    putCategoryFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.categories.length = 0;
        this.categories.push(...json.map((item: any) => Category.fromJson(item)));
    }

    getGroupedCategories: () => { [key: string]: Category[] } = () => {
        const map = this.categories.reduce((acc: { [key: string]: Category[] }, item: Category) => {
            acc[item.group] ??= [];
            acc[item.group].push(item);
            return acc;
        }, {})
        return Object.keys(JsonDataBundle.categoryGroupItemMap).reduce((acc: { [key: string]: Category[] }, key: string) => {
            if (map[key]) {
                acc[key] = map[key];
                acc[key].sort((a, b) => a.order - b.order);
            }
            return acc;
        }, {});
    }

    updateGroupedCategoryOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const group = this.categories.find((item) => item.id === id)?.group;
        if (group) {
            // 交換順序
            const categories = [...this.getGroupedCategories()[group]];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            categories.splice(newIndex, 0, categories.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const categoryOrderMap = categories.reduce((acc: { [key: string]: number }, item: Category) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this.categories.forEach((item) => item.order = categoryOrderMap[item.id!] ?? item.order);
        }
    }

    /* -------------------- Project -------------------- */
    putProjectFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.projects.length = 0;
        this.projects.push(...json.map((item: any) => Project.fromJson(item)));
    }

    getGroupedProjects: (spcDate?: Date) => { [key: string]: Project[] } = (spcDate) => {
        const today = spcDate ?? new Date();
        const map = this.projects.reduce((acc: { [key: string]: Project[] }, item: Project) => {
            const group: string = item.getGroup(today);
            acc[group] ??= [];
            acc[group].push(item);
            return acc;
        }, {})
        return Object.keys(JsonDataBundle.projectGroupItemMap).reduce((acc: { [key: string]: Project[] }, key: string) => {
            if (map[key]) {
                acc[key] = map[key];
                acc[key].sort((a, b) => a.order - b.order);
            }
            return acc;
        }, {});
    };

    updateGroupedProjectOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const foundProject: Project | undefined = this.projects.find((item) => item.id === id);
        const group: string | undefined = foundProject?.getGroup();
        if (group) {
            // 交換順序
            const projects = [...this.getGroupedProjects()[group]];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            projects.splice(newIndex, 0, projects.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const projectOrderMap = projects.reduce((acc: { [key: string]: number }, item: Project) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this.projects.forEach((item) => item.order = projectOrderMap[item.id!] ?? item.order);
        }
    }

    /* -------------------- TxnRecord -------------------- */
    putTxnHeaderFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.txnHeaders.length = 0;
        this.txnHeaders.push(...json.map((item: any) => TxnHeader.fromJson(item)));
    }

    getCommentSuggestions: (keyword: string) => string[] = (keyword) => {
        const lowercaseKeywords = keyword.toLowerCase().split(" ");

        return this.txnHeaders
            .filter((item) => !!item.comment && lowercaseKeywords.some(k => item.comment.toLowerCase().includes(k)))
            .map((item) => item.comment!)
            .map((item) => item.trim())
            .filter((value, index, self) => self.indexOf(value) === index)
    }

    /* -------------------- TxnRecord -------------------- */
    putPeriodicFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.periodics.length = 0;
        this.periodics.push(...json.map((item: any) => Periodic.fromJson(item)));
    }

    getUnrealizedTxnHeaders: (spcDate?: Date, t?: ComposerTranslation) => TxnHeader[] = (spcDate, t) => {
        const today = spcDate ?? new Date();
        return this.periodics.filter((periodic) => {
            const nextDate = periodic.getNextDate(today);
            return nextDate !== null && nextDate <= today;
        }).map((periodic) => {
            return this.getSavedTxnHeaderFromPeriodic(periodic, t);
        });
    }

    getGroupedPeriodics: (spcDate?: Date) => { [key: string]: Periodic[] } = (spcDate) => {
        const today = spcDate ?? new Date();
        return this.periodics.reduce((acc: { [key: string]: Periodic[] }, item: Periodic) => {
            const group: string = item.getGroup(today);
            acc[group] ??= [];
            acc[group].push(item);
            return acc;
        }, {});
    };

    getSavedTxnHeaderFromPeriodic: (periodic: Periodic, t?: ComposerTranslation) => TxnHeader = (periodic, t) => {
        const savedTxnHeader = TxnHeader.fromJson(periodic.savedTxnHeader);
        // 將Account、Category、SubCategory、Project放入TxnDetails
        savedTxnHeader.txnDetails.forEach((detail) => {
            if (detail.in_account_id) detail.setInAccount(this.accountMap[detail.in_account_id]);
            if (detail.out_account_id) detail.setOutAccount(this.accountMap[detail.out_account_id]);
            if (detail.category_id) detail.setCategory(this.categoryMap[detail.category_id]);
            if (detail.sub_category_id) detail.setSubCategory(this.subCategoryMap[detail.sub_category_id]);
            if (detail.project_id) detail.setProject(this.projectMap[detail.project_id]);
        });
        // 將Periodic放入TxnHeaders
        savedTxnHeader.setPeriodic(periodic);

        // 設定meta
        if (t) {
            savedTxnHeader.initMetaAttr(t);
        }
        return savedTxnHeader;
    }
}
