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
    static API_IMPORT_DATA = '/user/import_data';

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
        console.log('getData Start, now: ', new Date());
        const result = await dataPromise;
        console.log('getData End, now: ', new Date());
        const exRate = await exRatePromise;
        if (!result.message) {
            console.log('putExRateData, now: ', new Date());
            this.putExRateData(exRate);
            console.log('putAllDataFromDb, now: ', new Date());
            this.putAllDataFromDb(result.data, t);
            console.log('calculateTempData, now: ', new Date());
            this.calculateTempData();
            console.log('All End, now: ', new Date());
        }
    }

    putAllDataFromDb: (json: any, t?: ComposerTranslation) => void = (json, t) => {
        // 建立資料物件
        this.putUserDataFromDb(json.user);
        this.putAccountFromDb(json.accounts);
        this.putCategoryFromDb(json.categories);
        this.putProjectFromDb(json.projects);
        this.putPeriodicFromDb(json.periodics);
        this.putTxnHeaderFromDb(json.txnHeaders, json.txnDetails);

        // 重新計算類別預算
        const expenseCategories = this.getGroupedCategories()['支出'];
        this.projects.forEach((item) => {
            item.initCategoryBudgets(expenseCategories)
            item.setCacheRateMap(this.cacheRateMap);
        });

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
    putAccountFromDb: (accountJson: any) => void = (accountJson) => {
        // 清空temp map
        for (let key in this.accountMap) {
            delete this.accountMap[key];
        }
        this.accounts.length = 0;
        // 建立物件
        if (accountJson === undefined || accountJson.length === 0) return;
        accountJson.forEach((item: any) => {
            const account = Account.fromJson(item);
            this.accountMap[account.id!] = account;
            this.accounts.push(account);
        });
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
    putCategoryFromDb: (categoryJson: any) => void = (categoryJson) => {
        // 清空temp map
        for (let key in this.categoryMap) {
            delete this.categoryMap[key];
        }
        for (let key in this.subCategoryMap) {
            delete this.subCategoryMap[key];
        }
        this.categories.length = 0;
        // 建立物件
        if (categoryJson === undefined || categoryJson.length === 0) return;
        categoryJson.forEach((item: any) => {
            const category = Category.fromJson(item);
            this.categoryMap[category.id!] = category;
            this.categories.push(category);
            category.subCategories.forEach((subCategory) => {
                this.subCategoryMap[subCategory.id!] = subCategory;
            });
        });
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
    putProjectFromDb: (projectJson: any) => void = (projectJson) => {
        // 清空temp map
        for (let key in this.projectMap) {
            delete this.projectMap[key];
        }
        this.projects.length = 0;
        // 建立物件
        if (projectJson === undefined || projectJson.length === 0) return;
        projectJson.forEach((item: any) => {
            const project = Project.fromJson(item);
            this.projectMap[project.id!] = project;
            this.projects.push(project);
        });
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
    putTxnHeaderFromDb: (txnHJson: any, txnDJson: any) => void = (txnHJson, txnDJson) => {
        // 清空temp map
        for (let key in this.txnHeaderMap) {
            delete this.txnHeaderMap[key];
        }
        this.txnHeaders.length = 0;
        this.txnDetails.length = 0;
        // 建立物件
        if (txnHJson === undefined || txnHJson.length === 0) return;
        txnHJson.forEach((item: any) => {
            const txnHeader = TxnHeader.fromJson(item);
            this.txnHeaderMap[txnHeader.id!] = txnHeader;
            this.txnHeaders.push(txnHeader);
            this.txnDetails.push(...txnHeader.txnDetails);
        });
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
    putPeriodicFromDb: (periodicJson: any) => void = (periodicJson) => {
        // 清空temp map
        for (let key in this.periodicMap) {
            delete this.periodicMap[key];
        }
        this.periodics.length = 0;
        // 建立物件
        if (periodicJson === undefined || periodicJson.length === 0) return;
        periodicJson.forEach((item: any) => {
            const periodic = Periodic.fromJson(item);
            this.periodicMap[periodic.id!] = periodic;
            this.periodics.push(periodic);
        });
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
