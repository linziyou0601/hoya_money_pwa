import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import AccountDao from '~/models/db/dao/account_dao';
import CategoryDao from '~/models/db/dao/category_dao';
import ProjectDao from '~/models/db/dao/project_dao';
import PeriodicDao from '~/models/db/dao/periodic_dao';
import TxnHeader from '~/models/db/eo/txn_header';
import TxnDetail from '~/models/db/eo/txn_detail';

export default class TxnDao {
    static API_UPSERT = '/txn/upsert';
    static API_DELETE = '/txn/delete';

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
        this._data.sort((a, b) => b.datetime.getTime() - a.datetime.getTime());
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

    getInDateRange: (start?: Date | null, end?: Date | null) => TxnHeader[] = (start, end) => {
        return this._data.filter((item) => (!start || item.datetime >= start) && (!end || item.datetime <= end));
    }

    getDateMap(): { [key: string]: TxnHeader[] } {
        return this._dateMap;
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