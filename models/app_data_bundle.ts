import JsonDataBundle from '~/models/json_data_bundle';
import UserData from '~/models/user_data';
import Account from '~/models/account';
import Category from '~/models/category';
import Project from '~/models/project';
import TxnHeader from '~/models/txn_header';

interface GroupedAccounts {
    amount: number;
    data: Account[];
}

export default class AppDataBundle {
    static API_GET_ALL_DATA = '/user/get_all_data';  

    userData: UserData;
    accounts: Account[] = reactive([]);
    categories: Category[] = reactive([]);
    projects: Project[] = reactive([]);
    txnHeaders: TxnHeader[] = reactive([]);

    constructor() {
        this.userData = new UserData();
        this.accounts.length = 0;
        this.categories.length = 0;
        this.projects.length = 0;
    }

    /* -------------------- All -------------------- */
    getAllDataFromDb: (promise: Promise<any>) => Promise<void> = async (promise) => {
        const result = await promise;
        if (!result.message) {
            console.log(result.data);
            this.putAllDataFromDb(result.data);
        }
    }

    putAllDataFromDb: (json: any) => void = (json) => {
        this.putUserDataFromDb(json.user);
        this.putAccountFromDb(json.accounts);
        this.putCategoryFromDb(json.categories);
        this.putProjectFromDb(json.projects);
        this.putTxnHeaderFromDb(json.txnHeaders);
        // 重新計算類別預算
        const expenseCategories = this.getGroupedCategories()['支出'];
        this.projects.forEach((item) => item.initCategoryBudgets(expenseCategories));
        // 將Account、Category、SubCategory、Project放入TxnDetails
        // 將TxnDetails放入Account、Category、SubCategory、Project
    }

    /* -------------------- User -------------------- */
    putUserDataFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.userData = UserData.fromJson(json);
    }

    /* -------------------- Account -------------------- */
    putAccountFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.accounts.length = 0;
        this.accounts.push(...json.map((item: any) => Account.fromJson(item)));
    }

    getGroupedAccounts: () => {[key: string]: GroupedAccounts} = () => {
        const map = this.accounts.reduce((acc: { [key: string]: GroupedAccounts }, item: Account) => {
            const group = item?.getGroup();
            acc[group] ??= { amount: 0, data: [] };
            acc[group].amount += item.initialBalance;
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

    getGroupedCategories: () => {[key: string]: Category[]} = () => {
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

    getGroupedProjects: (spcDate?: Date) => {[key: string]: Project[]} = (spcDate) => {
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
}
