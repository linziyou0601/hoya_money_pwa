import DB from '~/models/db/db';

import { ComposerTranslation } from 'vue-i18n';
import TxnHeader from '~/models/db/eo/txn_header';
import Periodic from '~/models/db/eo/periodic';

export default class PeriodicDao {
    static API_UPSERT = '/periodic/upsert';
    static API_DELETE = '/periodic/delete';

    private _data = reactive<Periodic[]>([]);
    private _idMap = reactive<{ [key: string]: Periodic }>({});

    constructor(private db: DB) { }

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    async upsert(data: Periodic): Promise<void> {
        await this.db.useApiPost(PeriodicDao.API_UPSERT, {
            periodic: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['periodics']);
    }

    async delete(data: Periodic): Promise<void> {
        await this.db.useApiPost(PeriodicDao.API_DELETE, {
            periodic: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['periodics', 'txnHeaders']);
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
        const periodics = this.db.cachedDao.dbCache.periodics ?? [];
        periodics.forEach((item: any) => {
            const periodic = Periodic.fromJson(item);
            this._idMap[periodic.id!] = periodic;
            this._data.push(periodic);
        })
    }

    clearCache(): void {
        this._data.length = 0;
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
    }

    initRelation(): void {
        this._data.forEach((item) => item.setTxnHeaders(this.db.txnDao.getAll()));
    }

    getAll(): Periodic[] {
        return this._data;
    }

    get(id: string): Periodic | undefined {
        return this._idMap[id];
    }

    /* ====================================================================================================
    * 其他操作
    * ==================================================================================================== */
    getGrouped(spcDate?: Date): { [key: string]: Periodic[] } {
        const today = spcDate ?? new Date();
        return this._data.reduce((acc: { [key: string]: Periodic[] }, item: Periodic) => {
            const group: string = item.getGroup(today);
            acc[group] ??= [];
            acc[group].push(item);
            return acc;
        }, {});
    };

    getUnrealizedTxnHeaders(spcDate?: Date, t?: ComposerTranslation): TxnHeader[] {
        const today = spcDate ?? new Date();
        return this._data.filter((periodic) => {
            const nextDate = periodic.getNextDate(today);
            return nextDate !== null && nextDate <= today;
        }).map((periodic) => {
            return this.getSavedTxnHeaderFromPeriodic(periodic, t);
        });
    }

    getSavedTxnHeaderFromPeriodic(periodic: Periodic, t?: ComposerTranslation): TxnHeader {
        const savedTxnHeader = TxnHeader.fromJson(periodic.savedTxnHeader);
        // 將Account、Category、SubCategory、Project放入TxnDetails
        savedTxnHeader.txnDetails.forEach((detail) => {
            if (detail.in_account_id) detail.setInAccount(this.db.accountDao.get(detail.in_account_id)!);
            if (detail.out_account_id) detail.setOutAccount(this.db.accountDao.get(detail.out_account_id)!);
            if (detail.category_id) detail.setCategory(this.db.categoryDao.get(detail.category_id)!);
            if (detail.sub_category_id) detail.setSubCategory(this.db.categoryDao.getChild(detail.sub_category_id)!);
            if (detail.project_id) detail.setProject(this.db.projectDao.get(detail.project_id)!);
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