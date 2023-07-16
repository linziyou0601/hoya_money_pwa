import Utils from '~/models/utils';
import JsonDataBundle from '~/models/json_data_bundle';
import CachedDao from '~/models/db/dao/cached_dao';
import UserDao from '~/models/db/dao/user_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import Account from '~/models/db/account';

interface GroupedAccounts {
    amount: number;
    data: Account[];
}

export default class AccountDao {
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