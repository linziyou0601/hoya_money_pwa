import Announcement from '~/models/db/eo/announcement';

export default class AnnouncementDao {
    _data = reactive<Announcement[]>([]);
    _idMap = reactive<{ [key: string]: Announcement }>({});

    putFromDb: (announcementJson: any) => void = (announcementJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (announcementJson === undefined || announcementJson.length === 0) return;
        announcementJson.forEach((item: any) => {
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

    getAll(): Announcement[] {
        return this._data;
    }

    get(id: string): Announcement | undefined {
        return this._idMap[id];
    }
}