import DB from '~/models/db/db';

import Utils from '~/models/utils';
import JsonDataBundle from '~/models/json_data_bundle';
import Account from '~/models/db/eo/account';

interface GroupedAccounts {
    amount: number;
    data: Account[];
}

export default class AccountDao {
    static API_UPSERT = '/account/upsert';
    static API_DELETE = '/account/delete';
    static API_UPDATE_ORDER = '/account/update_order';

    private _data = reactive<Account[]>([]);
    private _idMap = reactive<{ [key: string]: Account }>({});

    constructor(private db: DB) {}

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    async upsert(data: Account): Promise<void> {
        await this.db.useApiPost(AccountDao.API_UPSERT, {
            account: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['accounts']);
    }

    async updateGroupedOrder(id: string, oldIndex: number, newIndex: number): Promise<void> {
        const foundAccount: Account | undefined = this.get(id);
        const group: string | undefined = foundAccount?.getGroup();
        if (group) {
            // 交換順序
            const accounts = [...this.getGrouped()[group].data]
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            accounts.splice(newIndex, 0, accounts.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const accountOrderMap = accounts.reduce((acc: { [key: string]: number }, item: Account) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            // 更新資料庫
            await this.db.useApiPost(AccountDao.API_UPDATE_ORDER, {
                accounts : accounts.map((item) => {
                    item.user_id = this.db.getUserId()!;
                    item.order = accountOrderMap[item.id!] ?? item.order;
                    return item.toJson();
                })
            });
        }
        await this.db.getAllDataFromDb(['accounts']);
    }

    async delete(data: Account): Promise<void> {
        await this.db.useApiPost(AccountDao.API_DELETE, {
            account: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['accounts', 'txnHeaders', 'periodics']);
    }

    /* ====================================================================================================
    * 快取操作
    * ==================================================================================================== */
    initCache(): void {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        const accounts = this.db.cachedDao.dbCache.accounts ?? [];
        accounts.forEach((item: any) => {
            const account = Account.fromJson(item);
            this._idMap[account.id!] = account;
            this._data.push(account);
        });
    }

    clearCache(): void {
        this._data.length = 0;
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
    }

    initRelation(): void {
        this._data.forEach((item) => item.setTxnDetails(this.db.txnDao.getAllDetails()));
    }

    getAll(): Account[] {
        return this._data;
    }

    get(id: string): Account | undefined {
        return this._idMap[id];
    }

    /* ====================================================================================================
    * 其他操作
    * ==================================================================================================== */
    getGrouped(spcDate?: Date): { [key: string]: GroupedAccounts } {
        const until: Date = spcDate ?? new Date();
        const rateFunc = (item: Account) => Utils.getRate(this.db.cachedDao.cacheRateMap, item.currency, this.db.userDao.userData.currency);
        const map = this._data.reduce((acc: { [key: string]: GroupedAccounts }, item: Account) => {
            const group = item?.getGroup();
            acc[group] ??= { amount: 0, data: [] };
            acc[group].amount += item.getAtMomentBalance(until) * rateFunc(item);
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

    getTotalNetAmount(spcDate?: Date): number {
        const until: Date = spcDate ?? new Date();
        const rateFunc = (item: Account) => Utils.getRate(this.db.cachedDao.cacheRateMap, item.currency, this.db.userDao.userData.currency)
        return this._data
            .filter((item) => item.toBeCounted)
            .reduce((acc, item) => acc + item.getAtMomentBalance(until) * rateFunc(item), 0);
    }
}