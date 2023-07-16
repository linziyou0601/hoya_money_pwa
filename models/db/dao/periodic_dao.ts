import { ComposerTranslation } from 'vue-i18n';
import AccountDao from '~/models/db/dao/account_dao';
import CategoryDao from '~/models/db/dao/category_dao';
import ProjectDao from '~/models/db/dao/project_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import TxnHeader from '~/models/db/txn_header';
import Periodic from '~/models/db/periodic';

export default class PeriodicDao {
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