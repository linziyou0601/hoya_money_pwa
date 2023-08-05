import DB from '~/models/db/db';

import Announcement from '~/models/db/eo/announcement';

export default class AnnouncementDao {
    private _data = reactive<Announcement[]>([]);
    private _idMap = reactive<{ [key: string]: Announcement }>({});

    constructor(private db: DB) {}

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    initCache(): void {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        const announcements = this.db.cachedDao.dbCache.announcements ?? [];
        announcements.forEach((item: any) => {
            const announcement = Announcement.fromJson(item);
            this._idMap[announcement.id!] = announcement;
            this._data.push(announcement);
        });
        // 倒序
        this._data.sort((a, b) => {
            if (!a.startDate && !b.startDate) return 0;
            if (!a.startDate) return 1;
            if (!b.startDate) return -1;
            return b.startDate!.getTime() - a.startDate!.getTime();
        });
    }

    /* ====================================================================================================
    * 快取操作
    * ==================================================================================================== */
    clearCache(): void {
        this._data.length = 0;
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
    }

    getAll(): Announcement[] {
        return this._data;
    }

    get(id: string): Announcement | undefined {
        return this._idMap[id];
    }
}