import JsonDataBundle from '~/models/json_data_bundle';
import HoyamoneyUser from '~/models/hoyamoney_user';
import Account from '~/models/account';
import Category from '~/models/category';

interface GroupedAccounts {
    amount: number;
    data: Account[];
}

export default class AppDataBundle {
    static API_GET_ALL_DATA = '/user/get_all_data';  

    user: HoyamoneyUser;
    accounts: Account[] = reactive([]);
    categories: Category[] = reactive([]);

    constructor() {
        this.user = new HoyamoneyUser();
        this.accounts.length = 0;
        this.categories.length = 0;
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
        this.putUserFromDb(json.user);
        this.putAccountFromDb(json.accounts);
        this.putCategoryFromDb(json.categories);
    }

    /* -------------------- User -------------------- */
    putUserFromDb: (json: any) => void = (json) => {
        this.user = HoyamoneyUser.fromJson(json);
    }

    /* -------------------- Account -------------------- */
    putAccountFromDb: (json: any) => void = (json) => {
        this.accounts.length = 0;
        this.accounts.push(...json.map((item: any) => Account.fromJson(item)));
    }

    getGroupedAccounts: () => {[key: string]: GroupedAccounts} = () => {
        const map = this.accounts.reduce((acc: { [key: string]: GroupedAccounts }, item: Account) => {
            const group = !item.toBeShown ? "封存" : !item.toBeCounted ? "不計入總額" : item.group;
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
        const group = this.accounts.find((item) => item.id === id)?.group;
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
            this.accounts.forEach((item) => item.order = accountOrderMap[item.id!]);
        }
    }

    /* -------------------- Category -------------------- */
    putCategoryFromDb: (json: any) => void = (json) => {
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
            console.log(categories.map((item) => item.name));
            categories.splice(newIndex, 0, categories.splice(oldIndex, 1)[0]);
            console.log(categories.map((item) => item.name));
            // 重新排序
            let orderIndex = 1;
            const categoryOrderMap = categories.reduce((acc: { [key: string]: number }, item: Category) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this.categories.forEach((item) => item.order = categoryOrderMap[item.id!]);
        }
    }
}
