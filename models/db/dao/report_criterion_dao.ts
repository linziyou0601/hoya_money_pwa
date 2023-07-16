import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import CachedDao from '~/models/db/dao/cached_dao';
import UserDao from '~/models/db/dao/user_dao';
import AccountDao from '~/models/db/dao/account_dao';
import CategoryDao from '~/models/db/dao/category_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import ReportCriterion from '~/models/db/report_criterion';
import ReportGenerator from '~/models/db/report_generator';

export default class ReportCriterionDao {
  cachedDao: CachedDao;
  userDao: UserDao;
  accountDao: AccountDao;
  categoryDao: CategoryDao;
  txnDao: TxnDao;
  _data = reactive<ReportCriterion[]>([]);
  _idMap = reactive<{ [key: string]: ReportCriterion }>({});

  constructor(cachedDao: CachedDao, userDao: UserDao, accountDao: AccountDao, categoryDao: CategoryDao, txnDao: TxnDao) {
    this.cachedDao = cachedDao;
    this.userDao = userDao;
    this.accountDao = accountDao;
    this.categoryDao = categoryDao;
    this.txnDao = txnDao;
  }

  putFromDb: (reportCriterionJson: any) => void = (reportCriterionJson) => {
    // 清空temp map
    for (let key in this._idMap) {
      delete this._idMap[key];
    }
    this._data.length = 0;
    // 建立物件
    if (reportCriterionJson === undefined || reportCriterionJson.length === 0) return;
    reportCriterionJson.forEach((item: any) => {
      const reportCriterion = ReportCriterion.fromJson(item);
      this._idMap[reportCriterion.id!] = reportCriterion;
      this._data.push(reportCriterion);
    });
  }

  _createDefaultAccountReportCriterion: (t: ComposerTranslation) => ReportCriterion = (t) => {
    const reportCriterion = new ReportCriterion();
    reportCriterion.id = 'DEFAULT_ACCOUNT_REPORT';
    reportCriterion.periodType = 'YEARLY';
    reportCriterion.groupType = 'ACCOUNT';
    reportCriterion.hierarchy.name = t('title.report.default_account_report');
    Object.entries(this.accountDao.getGrouped()).forEach(([key, value]) => {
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

  _createDefaultCategoryReportCriterion: (t: ComposerTranslation) => ReportCriterion = (t) => {
    const reportCriterion = new ReportCriterion();
    reportCriterion.id = 'DEFAULT_CATEGORY_REPORT';
    reportCriterion.periodType = 'YEARLY';
    reportCriterion.groupType = 'CATEGORY';
    reportCriterion.hierarchy.name = t('title.report.default_category_report');
    Object.entries(this.categoryDao.getGrouped()).forEach(([key, value]) => {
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

  initDefaultCriterion: (t: ComposerTranslation) => void = (t) => {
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

  getGenerator: (id: string, t: ComposerTranslation) => ReportGenerator = (id, t) => {
    const reportCriterion: ReportCriterion = this.get(id) ?? this._data[0];
    const rateFunc: (fromCurrency: string) => number = (fromCurrency) => Utils.getRate(this.cachedDao.cacheRateMap, fromCurrency, this.userDao.userData.currency);
    return new ReportGenerator(reportCriterion, this.accountDao, this.categoryDao, this.txnDao, rateFunc, t!);
  }
}