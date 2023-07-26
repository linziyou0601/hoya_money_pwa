import StatisticSetting from '~/models/db/eo/statistic_setting';

export default class StatisticSettingDao {
  static API_UPSERT = '/statistic_setting/upsert';
  static API_DELETE = '/statistic_setting/delete';

  _data = reactive<StatisticSetting[]>([]);
  _idMap = reactive<{ [key: string]: StatisticSetting }>({});

  putFromDb: (statisticSettingJson: any) => void = (statisticSettingJson) => {
    // 清空temp map
    for (let key in this._idMap) {
      delete this._idMap[key];
    }
    this._data.length = 0;
    // 建立物件
    if (statisticSettingJson === undefined || statisticSettingJson.length === 0) return;
    statisticSettingJson.forEach((item: any) => {
      const statisticSetting = StatisticSetting.fromJson(item);
      this._idMap[statisticSetting.id!] = statisticSetting;
      this._data.push(statisticSetting);
    });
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