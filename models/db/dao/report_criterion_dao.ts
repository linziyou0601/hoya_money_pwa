import DB from '~/models/db/db';

import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import ReportCriterion from '~/models/db/eo/report_criterion';
import ReportGenerator from '~/models/db/report_generator';

export default class ReportCriterionDao {
  static API_UPSERT = '/report_criterion/upsert';
  static API_DELETE = '/report_criterion/delete';

  private _data = reactive<ReportCriterion[]>([]);
  private _idMap = reactive<{ [key: string]: ReportCriterion }>({});

  constructor(private db: DB) {}

  /* ====================================================================================================
  * DB操作
  * ==================================================================================================== */
  async upsert(data: ReportCriterion): Promise<void> {
      await this.db.useApiPost(ReportCriterionDao.API_UPSERT, {
          reportCriterion: data.putUid(this.db.getUserId()!).toJson(),
      });
      await this.db.getAllDataFromDb(['reportCriteria']);
  }

  async delete(data: ReportCriterion): Promise<void> {
      await this.db.useApiPost(ReportCriterionDao.API_DELETE, {
          reportCriterion: data.putUid(this.db.getUserId()!).toJson(),
      });
      await this.db.getAllDataFromDb(['reportCriteria']);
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
    // const reportCriteria = await this.db.getDB().getAll('reportCriteria');
    const reportCriteria = this.db.cachedDao.dbCache.reportCriteria ?? [];
    reportCriteria.forEach((item: any) => {
      const reportCriterion = ReportCriterion.fromJson(item);
      this._idMap[reportCriterion.id!] = reportCriterion;
      this._data.push(reportCriterion);
    });
  }

  clearCache(): void {
      this._data.length = 0;
      for (let key in this._idMap) {
          delete this._idMap[key];
      }
  }

  initDefaultCriterion(t: ComposerTranslation): void {
    // 移除所有預設報表
    this._data = this._data.filter((item) => !item.id?.startsWith('DEFAULT'));

    // 新增預設類別報表
    const categoryReportCriterion = this._createDefaultCategoryReportCriterion(t);
    this._idMap[categoryReportCriterion.id!] = categoryReportCriterion;
    this._data.unshift(categoryReportCriterion);

    // 新增預設帳戶報表
    const accountReportCriterion = this._createDefaultAccountReportCriterion(t);
    this._idMap[accountReportCriterion.id!] = accountReportCriterion;
    this._data.unshift(accountReportCriterion);
  }

  getAll(): ReportCriterion[] {
    return this._data;
  }

  get(id: string): ReportCriterion | undefined {
    return this._idMap[id];
  }

  /* ====================================================================================================
  * 其他操作
  * ==================================================================================================== */
  _createDefaultAccountReportCriterion(t: ComposerTranslation): ReportCriterion {
    const reportCriterion = new ReportCriterion();
    reportCriterion.id = 'DEFAULT_ACCOUNT_REPORT';
    reportCriterion.periodType = 'YEARLY';
    reportCriterion.groupType = 'ACCOUNT';
    reportCriterion.hierarchy.name = t('title.report.default_account_report');
    Object.entries(this.db.accountDao.getGrouped()).forEach(([key, value]) => {
      if (key === '不計入總額' || key === '封存') return;
      reportCriterion.hierarchy.children.push({
        name: key,
        colorType: 'green',
        children: value.data.map((item) => {
          return {
            id: item.id,
            name: item.name,
            colorType: 'green',
            children: []
          };
        })
      });
    });
    return reportCriterion;
  }

  _createDefaultCategoryReportCriterion(t: ComposerTranslation): ReportCriterion {
    const reportCriterion = new ReportCriterion();
    reportCriterion.id = 'DEFAULT_CATEGORY_REPORT';
    reportCriterion.periodType = 'YEARLY';
    reportCriterion.groupType = 'CATEGORY';
    reportCriterion.hierarchy.name = t('title.report.default_category_report');
    Object.entries(this.db.categoryDao.getGrouped()).forEach(([key, value]) => {
      reportCriterion.hierarchy.children.push({
        name: key,
        colorType: key === '支出' ? 'red' : key === '收入' ? 'green' : 'blue',
        children: value.map((item) => {
          return {
            name: item.name,
            colorType: item.group === '支出' ? 'red' : item.group === '收入' ? 'green' : 'blue',
            children: item.getSubCategoryWithNoSub(t!).map((subItem) => {
              return {
                id: subItem.id,
                name: subItem.name,
                colorType: item.group === '支出' ? 'red' : item.group === '收入' ? 'green' : 'blue',
                children: []
              }
            })
          };
        })
      });
    });
    return reportCriterion;
  }

  getGenerator(id: string | null, t: ComposerTranslation): ReportGenerator {
    const reportCriterion: ReportCriterion = id ? this.get(id ?? '') ?? this._data[0] : this._data[0];
    const rateFunc: (fromCurrency: string) => number = (fromCurrency) => Utils.getRate(this.db.cachedDao.cacheRateMap, fromCurrency, this.db.userDao.userData.currency);
    return new ReportGenerator(reportCriterion, this.db.accountDao, this.db.categoryDao, this.db.txnDao, rateFunc, t!);
  }
}