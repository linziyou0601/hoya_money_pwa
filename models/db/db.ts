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

class CachedDao {
    cacheRateMap = reactive<{ [key: string]: any }>({});

    putExRateData: (exRate: { [key: string]: any }) => void = (exRate) => {
        // 計算cacheRateMap
        for (let key in this.cacheRateMap) {
            delete this.cacheRateMap[key];
        }
        Object.assign(this.cacheRateMap, exRate);
    }
}

/* ====================================================================================================
 * USER
 * ==================================================================================================== */
class UserDao {
    userData = reactive<UserData>(new UserData());

    putFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.userData.cloneFrom(UserData.fromJson(json));
    }
}

/* ====================================================================================================
 * ACCOUNT
 * ==================================================================================================== */
interface GroupedAccounts {
    amount: number;
    data: Account[];
}
class AccountDao {
    cachedDao: CachedDao;
    userDao: UserDao;
    _data = reactive<Account[]>([]);
    _idMap = reactive<{ [key: string]: Account }>({});

    constructor(cachedDao: CachedDao, userDao: UserDao) {
        this.cachedDao = cachedDao;
        this.userDao = userDao;
    }

    putFromDb: (accountJson: any) => void = (accountJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (accountJson === undefined || accountJson.length === 0) return;
        accountJson.forEach((item: any) => {
            const account = Account.fromJson(item);
            this._idMap[account.id!] = account;
            this._data.push(account);
        });
    }

    initTxnDetailsRelation: (txnDao: TxnDao) => void = (txnDao) => {
        this._data.forEach((item) => item.setTxnDetails(txnDao.getAllDetails()));
    }

    getAll(): Account[] {
        return this._data;
    }

    get(id: string): Account | undefined {
        return this._idMap[id];
    }

    getGrouped: (spcDate?: Date) => { [key: string]: GroupedAccounts } = (spcDate) => {
        const until: Date = spcDate ?? new Date();
        const map = this._data.reduce((acc: { [key: string]: GroupedAccounts }, item: Account) => {
            const group = item?.getGroup();
            acc[group] ??= { amount: 0, data: [] };
            acc[group].amount += item.getAtMomentBalance(until) * Utils.getRate(this.cachedDao.cacheRateMap, item.currency, this.userDao.userData.currency);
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

    getTotalNetAmount: (spcDate?: Date) => number = (spcDate) => {
        const until: Date = spcDate ?? new Date();
        return this._data
            .filter((item) => item.toBeCounted)
            .reduce((acc, item) => acc + item.getAtMomentBalance(until) * Utils.getRate(this.cachedDao.cacheRateMap, item.currency, this.userDao.userData.currency), 0);
    }

    updateGroupedOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const foundAccount: Account | undefined = this._data.find((item) => item.id === id);
        const group: string | undefined = foundAccount?.getGroup();
        if (group) {
            // 交換順序
            const accounts = [...this.getGrouped()[group].data];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            accounts.splice(newIndex, 0, accounts.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const accountOrderMap = accounts.reduce((acc: { [key: string]: number }, item: Account) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this._data.forEach((item) => item.order = accountOrderMap[item.id!] ?? item.order);
        }
    }
}

/* ====================================================================================================
 * CATEGORY
 * ==================================================================================================== */
class CategoryDao {
    _data = reactive<Category[]>([]);
    _idMap = reactive<{ [key: string]: Category }>({});
    _childIdMap = reactive<{ [key: string]: SubCategory }>({});

    putFromDb: (categoryJson: any) => void = (categoryJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        for (let key in this._childIdMap) {
            delete this._childIdMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (categoryJson === undefined || categoryJson.length === 0) return;
        categoryJson.forEach((item: any) => {
            const category = Category.fromJson(item);
            this._idMap[category.id!] = category;
            this._data.push(category);
            category.subCategories.forEach((subCategory) => {
                this._childIdMap[subCategory.id!] = subCategory;
            });
        });
    }

    initTxnDetailsRelation: (txnDao: TxnDao) => void = (txnDao) => {
        this._data.forEach((item) => item.setTxnDetails(txnDao.getAllDetails()));
    }

    getAll(): Category[] {
        return this._data;
    }

    get(id: string): Category | undefined {
        return this._idMap[id];
    }

    getChild(id: string): SubCategory | undefined {
        return this._childIdMap[id];
    }

    getGrouped: () => { [key: string]: Category[] } = () => {
        const map = this._data.reduce((acc: { [key: string]: Category[] }, item: Category) => {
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

    updateGroupedOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const group = this._data.find((item) => item.id === id)?.group;
        if (group) {
            // 交換順序
            const categories = [...this.getGrouped()[group]];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            categories.splice(newIndex, 0, categories.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const categoryOrderMap = categories.reduce((acc: { [key: string]: number }, item: Category) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this._data.forEach((item) => item.order = categoryOrderMap[item.id!] ?? item.order);
        }
    }
}

/* ====================================================================================================
 * PROJECT
 * ==================================================================================================== */
class ProjectDao {
    cachedDao: CachedDao;
    _data = reactive<Project[]>([]);
    _idMap = reactive<{ [key: string]: Project }>({});

    constructor(cachedDao: CachedDao) {
        this.cachedDao = cachedDao;
    }

    putFromDb: (projectJson: any) => void = (projectJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (projectJson === undefined || projectJson.length === 0) return;
        projectJson.forEach((item: any) => {
            const project = Project.fromJson(item);
            this._idMap[project.id!] = project;
            this._data.push(project);
        });
    }

    initTxnDetailsRelation: (txnDao: TxnDao) => void = (txnDao) => {
        this._data.forEach((item) => item.setTxnDetails(txnDao.getAllDetails()));
    }

    initCategoryBudgets: (categoryDao: CategoryDao) => void = (categoryDao) => {
        // 重新計算類別預算
        const expenseCategories = categoryDao.getGrouped()['支出'];
        this._data.forEach((item) => {
            item.initCategoryBudgets(expenseCategories)
            item.setCacheRateMap(this.cachedDao.cacheRateMap);
        });
    }

    getAll(): Project[] {
        return this._data;
    }

    get(id: string): Project | undefined {
        return this._idMap[id];
    }

    getGrouped: (spcDate?: Date) => { [key: string]: Project[] } = (spcDate) => {
        const today = spcDate ?? new Date();
        const map = this._data.reduce((acc: { [key: string]: Project[] }, item: Project) => {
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

    updateGroupedOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const foundProject: Project | undefined = this._data.find((item) => item.id === id);
        const group: string | undefined = foundProject?.getGroup();
        if (group) {
            // 交換順序
            const projects = [...this.getGrouped()[group]];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            projects.splice(newIndex, 0, projects.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const projectOrderMap = projects.reduce((acc: { [key: string]: number }, item: Project) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this._data.forEach((item) => item.order = projectOrderMap[item.id!] ?? item.order);
        }
    }
}

/* ====================================================================================================
 * TRANSACTION
 * ==================================================================================================== */
class TxnDao {
    _data = reactive<TxnHeader[]>([]);
    _childs = reactive<TxnDetail[]>([]);
    _idMap = reactive<{ [key: string]: TxnHeader }>({});
    _dateMap = reactive<{ [key: string]: TxnHeader[] }>({});

    putFromDb: (txnHJson: any) => void = (txnHJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        for (let key in this._dateMap) {
            delete this._dateMap[key];
        }
        this._data.length = 0;
        this._childs.length = 0;
        // 建立物件
        if (txnHJson === undefined || txnHJson.length === 0) return;
        txnHJson.forEach((item: any) => {
            const txnHeader = TxnHeader.fromJson(item);
            const dateKey = Utils.yyyyMMddTextFilter(txnHeader.datetime);
            this._idMap[txnHeader.id!] = txnHeader;
            this._dateMap[dateKey] ??= [];
            this._dateMap[dateKey].push(txnHeader);
            this._data.push(txnHeader);
            this._childs.push(...txnHeader.txnDetails);
        });
    }

    initTxnDetailsRelation: (accountDao: AccountDao, categoryDao: CategoryDao, projectDao: ProjectDao) => void = (accountDao, categoryDao, projectDao) => {
        this._childs.forEach((detail) => {
            if (detail.in_account_id) detail.setInAccount(accountDao.get(detail.in_account_id)!);
            if (detail.out_account_id) detail.setOutAccount(accountDao.get(detail.out_account_id)!);
            if (detail.category_id) detail.setCategory(categoryDao.get(detail.category_id)!);
            if (detail.sub_category_id) detail.setSubCategory(categoryDao.getChild(detail.sub_category_id)!);
            if (detail.project_id) detail.setProject(projectDao.get(detail.project_id)!);
        });
    }

    initPeriodicsRelation: (periodicDao: PeriodicDao, t?: ComposerTranslation) => void = (periodicDao, t) => {
        this._data.forEach((item) => {
            if (t) item.initMetaAttr(t)
            if (item.periodic_id) item.setPeriodic(periodicDao.get(item.periodic_id)!);
        });
    }

    getAll(): TxnHeader[] {
        return this._data;
    }

    getAllDetails(): TxnDetail[] {
        return this._childs;
    }

    get(id: string): TxnHeader | undefined {
        return this._idMap[id];
    }

    getByDate(dateKey: string): TxnHeader[] {
        return this._dateMap[dateKey];
    }

    getCommentSuggestions: (keyword: string) => string[] = (keyword) => {
        const lowercaseKeywords = keyword.toLowerCase().split(" ");

        return [...new Set(this._data
            .filter((item) => !!item.comment && lowercaseKeywords.some(k => item.comment.toLowerCase().includes(k)))
            .map((item) => item.comment!)
            .map((item) => item.trim())
        )];
    }
}

/* ====================================================================================================
 * PERIODIC
 * ==================================================================================================== */
class PeriodicDao {
    accountDao: AccountDao;
    categoryDao: CategoryDao;
    projectDao: ProjectDao;
    _data = reactive<Periodic[]>([]);
    _idMap = reactive<{ [key: string]: Periodic }>({});

    constructor(accountDao: AccountDao, categoryDao: CategoryDao, projectDao: ProjectDao) {
        this.accountDao = accountDao;
        this.categoryDao = categoryDao;
        this.projectDao = projectDao;
    }

    putFromDb: (periodicJson: any) => void = (periodicJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (periodicJson === undefined || periodicJson.length === 0) return;
        periodicJson.forEach((item: any) => {
            const periodic = Periodic.fromJson(item);
            this._idMap[periodic.id!] = periodic;
            this._data.push(periodic);
        });
    }

    initTxnHeadersRelation: (txnDao: TxnDao) => void = (txnDao) => {
        this._data.forEach((item) => item.setTxnHeaders(txnDao.getAll()));
    }

    getAll(): Periodic[] {
        return this._data;
    }

    get(id: string): Periodic | undefined {
        return this._idMap[id];
    }

    getGrouped: (spcDate?: Date) => { [key: string]: Periodic[] } = (spcDate) => {
        const today = spcDate ?? new Date();
        return this._data.reduce((acc: { [key: string]: Periodic[] }, item: Periodic) => {
            const group: string = item.getGroup(today);
            acc[group] ??= [];
            acc[group].push(item);
            return acc;
        }, {});
    };

    getUnrealizedTxnHeaders: (spcDate?: Date, t?: ComposerTranslation) => TxnHeader[] = (spcDate, t) => {
        const today = spcDate ?? new Date();
        return this._data.filter((periodic) => {
            const nextDate = periodic.getNextDate(today);
            return nextDate !== null && nextDate <= today;
        }).map((periodic) => {
            return this.getSavedTxnHeaderFromPeriodic(periodic, t);
        });
    }

    getSavedTxnHeaderFromPeriodic: (periodic: Periodic, t?: ComposerTranslation) => TxnHeader = (periodic, t) => {
        const savedTxnHeader = TxnHeader.fromJson(periodic.savedTxnHeader);
        // 將Account、Category、SubCategory、Project放入TxnDetails
        savedTxnHeader.txnDetails.forEach((detail) => {
            if (detail.in_account_id) detail.setInAccount(this.accountDao.get(detail.in_account_id)!);
            if (detail.out_account_id) detail.setOutAccount(this.accountDao.get(detail.out_account_id)!);
            if (detail.category_id) detail.setCategory(this.categoryDao.get(detail.category_id)!);
            if (detail.sub_category_id) detail.setSubCategory(this.categoryDao.getChild(detail.sub_category_id)!);
            if (detail.project_id) detail.setProject(this.projectDao.get(detail.project_id)!);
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

/* ====================================================================================================
 * ALL
 * ==================================================================================================== */
export default class DB {
    static API_GET_ALL_DATA = '/user/get_all_data';
    static API_IMPORT_DATA = '/user/import_data';

    cachedDao: CachedDao = new CachedDao();
    userDao: UserDao = new UserDao();
    accountDao: AccountDao = new AccountDao(this.cachedDao, this.userDao);
    categoryDao: CategoryDao = new CategoryDao();
    projectDao: ProjectDao = new ProjectDao(this.cachedDao);
    periodicDao: PeriodicDao = new PeriodicDao(this.accountDao, this.categoryDao, this.projectDao);
    txnDao: TxnDao = new TxnDao();

    getAllDataFromDb: (dataPromise: Promise<any>, exRatePromise: Promise<any>, t?: ComposerTranslation) => Promise<void> 
            = async (dataPromise, exRatePromise, t) => {
        console.log('getData Start, now: ', new Date());
        const result = await dataPromise;
        console.log('getData End, now: ', new Date());
        const exRate = await exRatePromise;
        if (!result.message) {
            console.log('putExRateData, now: ', new Date());
            this.cachedDao.putExRateData(exRate);
            console.log('putAllDataFromDb, now: ', new Date());
            this.putAllDataFromDb(result.data, t);
            console.log('All End, now: ', new Date());
        }
    }

    putAllDataFromDb: (json: any, t?: ComposerTranslation) => void = (json, t) => {
        // 建立資料物件
        this.userDao.putFromDb(json.user);
        this.accountDao.putFromDb(json.accounts);
        this.categoryDao.putFromDb(json.categories);
        this.projectDao.putFromDb(json.projects);
        this.periodicDao.putFromDb(json.periodics);
        this.txnDao.putFromDb(json.txnHeaders);

        // 重新計算類別預算
        this.projectDao.initCategoryBudgets(this.categoryDao);

        // 將Account、Category、SubCategory、Project放入TxnDetails
        this.txnDao.initTxnDetailsRelation(this.accountDao, this.categoryDao, this.projectDao);

        // 將TxnDetails放入Account、Category、Project
        this.accountDao.initTxnDetailsRelation(this.txnDao);
        this.categoryDao.initTxnDetailsRelation(this.txnDao);
        this.projectDao.initTxnDetailsRelation(this.txnDao);

        // 將Periodic放入TxnHeaders、並初始化meta
        this.txnDao.initPeriodicsRelation(this.periodicDao, t);

        // 將TxnHeaders放入Periodic
        this.periodicDao.initTxnHeadersRelation(this.txnDao);
    }
}
