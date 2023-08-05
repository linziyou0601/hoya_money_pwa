import DB from '~/models/db/db';

import StatisticSetting from '~/models/db/eo/statistic_setting';

export default class StatisticSettingDao {
  static API_UPSERT = '/statistic_setting/upsert';
  static API_DELETE = '/statistic_setting/delete';

  private _data = reactive<StatisticSetting[]>([]);
  private _idMap = reactive<{ [key: string]: StatisticSetting }>({});

  constructor(private db: DB) {}

  /* ====================================================================================================
  * DB操作
  * ==================================================================================================== */
  async upsert(data: StatisticSetting): Promise<void> {
      await this.db.useApiPost(StatisticSettingDao.API_UPSERT, {
          statisticSetting: data.putUid(this.db.getUserId()!).toJson(),
      });
      await this.db.getAllDataFromDb(['statisticSettings']);
  }

  async delete(data: StatisticSetting): Promise<void> {
      await this.db.useApiPost(StatisticSettingDao.API_DELETE, {
          statisticSetting: data.putUid(this.db.getUserId()!).toJson(),
      });
      await this.db.getAllDataFromDb(['statisticSettings']);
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
    // const statisticSettings = await this.db.getDB().getAll('statisticSettings');
    const statisticSettings = this.db.cachedDao.dbCache.statisticSettings ?? [];
    statisticSettings.forEach((item: any) => {
      const statisticSetting = StatisticSetting.fromJson(item);
      this._idMap[statisticSetting.id!] = statisticSetting;
      this._data.push(statisticSetting);
    });
  }

  clearCache(): void {
      this._data.length = 0;
      for (let key in this._idMap) {
          delete this._idMap[key];
      }
  }

  getAll(): StatisticSetting[] {
    return this._data;
  }

  get(id: string): StatisticSetting | undefined {
    return this._idMap[id];
  }

  getOrEmpty(id?: string | null): StatisticSetting {
    if (!id) return new StatisticSetting();
    return this._idMap[id] ?? new StatisticSetting();
  }
}