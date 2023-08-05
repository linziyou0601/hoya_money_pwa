import DB from '~/models/db/db';

import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import TxnHeader from '~/models/db/eo/txn_header';
import TxnDetail from '~/models/db/eo/txn_detail';

export default class TxnDao {
    static API_UPSERT = '/txn/upsert';
    static API_DELETE = '/txn/delete';

    private _data = reactive<TxnHeader[]>([]);
    private _childs = reactive<TxnDetail[]>([]);
    private _idMap = reactive<{ [key: string]: TxnHeader }>({});
    private _dateMap = reactive<{ [key: string]: TxnHeader[] }>({});

    constructor(private db: DB) {}

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    async upsert(data: TxnHeader, upsertPeriodic: boolean = false): Promise<void> {
        await this.db.useApiPost(TxnDao.API_UPSERT, {
            txnHeader: data.putUid(this.db.getUserId()!).toJson(),
            deleteTxnDetailIds: data.deleteTxnDetails.map((item) => item.id),
            upsertTxnDetails: data.txnDetails.map((item) => item.putUid(this.db.getUserId()!).toJson()),
            periodic: data.periodic?.putUid(this.db.getUserId()!)?.toJson(),
            upsertPeriodic,
        });
        await this.db.getAllDataFromDb(['txnHeaders', 'periodics']);
    }

    async delete(data: TxnHeader, deletePeriodic: boolean = false): Promise<void> {
        await this.db.useApiPost(TxnDao.API_DELETE, {
            txnHeader: data.putUid(this.db.getUserId()!).toJson(),
            deletePeriodic,
        });
        await this.db.getAllDataFromDb(['txnHeaders', 'periodics']);
    }

    /* ====================================================================================================
    * 快取操作
    * ==================================================================================================== */
    initCache(): void {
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
        const txnHs = this.db.cachedDao.dbCache.txnHeaders ?? [];
        txnHs.map((item: any) => {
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

    clearCache(): void {
        this._data.length = 0;
        this._childs.length = 0;
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        for (let key in this._dateMap) {
            delete this._dateMap[key];
        }
    }

    initDetailsRelation(): void {
        this._childs.forEach((detail) => {
            if (detail.in_account_id) detail.setInAccount(this.db.accountDao.get(detail.in_account_id)!);
            if (detail.out_account_id) detail.setOutAccount(this.db.accountDao.get(detail.out_account_id)!);
            if (detail.category_id) detail.setCategory(this.db.categoryDao.get(detail.category_id)!);
            if (detail.sub_category_id) detail.setSubCategory(this.db.categoryDao.getChild(detail.sub_category_id)!);
            if (detail.project_id) detail.setProject(this.db.projectDao.get(detail.project_id)!);
        });
    }

    initHeadersRelation(t?: ComposerTranslation): void {
        this._data.forEach((item) => {
            if (t) item.initMetaAttr(t) // 影響效能，暫時不用
            if (item.periodic_id) item.setPeriodic(this.db.periodicDao.get(item.periodic_id)!);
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

    getDateMap(): { [key: string]: TxnHeader[] } {
        return this._dateMap;
    }

    getByDate(dateKey: string): TxnHeader[] {
        return this._dateMap[dateKey] ?? [];
    }

    getInDateRange: (start?: Date | null, end?: Date | null) => TxnHeader[] = (start, end) => {
        return this._data.filter((item) => (!start || item.datetime >= start) && (!end || item.datetime <= end));
    }

    /* ====================================================================================================
    * 其他操作
    * ==================================================================================================== */
    getCommentSuggestions(keyword: string): string[] {
        const lowercaseKeywords = keyword.toLowerCase().split(" ");

        return [...new Set(this._data
            .filter((item) => !!item.comment && lowercaseKeywords.some(k => item.comment.toLowerCase().includes(k)))
            .map((item) => item.comment!)
            .map((item) => item.trim())
        )];
    }
}