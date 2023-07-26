import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import AccountDao from '~/models/db/dao/account_dao';
import CategoryDao from '~/models/db/dao/category_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import ReportCriterion from '~/models/db/eo/report_criterion';
import Account from '~/models/db/eo/account';
import TxnDetail from '~/models/db/eo/txn_detail';
import ReportGroupInterface from '~/models/db/report_group_interface';
import ReportGroupData from '~/models/db/report_group_data';
import ReportData from '~/models/db/report_data';

export default class ReportGenerator {
  reportGroupInterface: ReportGroupInterface;
  accountDao: AccountDao;
  categoryDao: CategoryDao;
  txnDao: TxnDao;
  rateFunc: (fromCurrency: string) => number;

  periodType: 'MONTHLY' | 'YEARLY' = 'YEARLY';
  groupType: 'ACCOUNT' | 'CATEGORY' = 'ACCOUNT';
  baseDate: Date = new Date();
  hideDepth: number = 0;
  t: ComposerTranslation;

  constructor(
    reportCriterion: ReportCriterion,
    accountDao: AccountDao,
    categoryDao: CategoryDao,
    txnDao: TxnDao,
    rateFunc: (fromCurrency: string) => number,
    t: ComposerTranslation
  ) {
    this.reportGroupInterface = reportCriterion.hierarchy;
    this.periodType = reportCriterion.periodType;
    this.groupType = reportCriterion.groupType;
    this.accountDao = accountDao;
    this.categoryDao = categoryDao;
    this.txnDao = txnDao;
    this.rateFunc = rateFunc;
    this.t = t;
  }

  withHideDepth = (hideDepth: number) => {
    this.hideDepth = hideDepth;
    return this;
  }

  withBaseDate = (baseDate: Date) => {
    this.baseDate = baseDate;
    return this;
  }

  /**
   * 取得月份區間的Map
   * @returns { [key: string]: Date } 日期區間的Map
   */
  _getMonthGroupMap: () => { [key: string]: Date } = () => {
    const year = this.baseDate.getFullYear();
    const month = this.baseDate.getMonth();
    const endDateOfLastMonth = Utils.getEndDateOfMonth(new Date(year, month - 1, 1));
    const endDateOfMonth = Utils.getEndDateOfMonth(new Date(year, month, 1));
    const result: { [key: string]: Date } = {};
    let index = 0;
    let curDate = new Date(endDateOfLastMonth);
    while (curDate < endDateOfMonth) {
      result[(index++).toString()] = new Date(curDate);
      curDate = Utils.getDateAddDays(curDate, 1);
    }
    return result;
  }

  /**
   * 取得年份區間的Map
   * @returns { [key: string]: Date } 日期區間的Map
   */
  _getYearGroupMap: () => { [key: string]: Date } = () => {
    const year = this.baseDate.getFullYear();
    return {
      '0': Utils.getEndDateOfMonth(new Date(year - 1, 11, 1)),
      '1': Utils.getEndDateOfMonth(new Date(year, 0, 1)),
      '2': Utils.getEndDateOfMonth(new Date(year, 1, 1)),
      '3': Utils.getEndDateOfMonth(new Date(year, 2, 1)),
      '4': Utils.getEndDateOfMonth(new Date(year, 3, 1)),
      '5': Utils.getEndDateOfMonth(new Date(year, 4, 1)),
      '6': Utils.getEndDateOfMonth(new Date(year, 5, 1)),
      '7': Utils.getEndDateOfMonth(new Date(year, 6, 1)),
      '8': Utils.getEndDateOfMonth(new Date(year, 7, 1)),
      '9': Utils.getEndDateOfMonth(new Date(year, 8, 1)),
      '10': Utils.getEndDateOfMonth(new Date(year, 9, 1)),
      '11': Utils.getEndDateOfMonth(new Date(year, 10, 1)),
      '12': Utils.getEndDateOfMonth(new Date(year, 11, 1)),
    }
  }

  /**
   * 取得日期區間的Map
   * @returns { [key: string]: Date } 日期區間的Map
   */
  getTimeGroupMap: () => { [key: string]: Date } = () => {
    switch (this.periodType) {
      case 'MONTHLY':
        return this._getMonthGroupMap();
      case 'YEARLY':
        return this._getYearGroupMap();
      default:
        return {};
    }
  }

  /**
   * 取得上一期開始日期（for Category計算流量用）
   * @returns { Date } 上一期開始日期
   */
  getStartOfLastPeriodForCategory: () => Date = () => {
    const year = this.baseDate.getFullYear();
    const month = this.baseDate.getMonth();
    switch (this.periodType) {
      case 'MONTHLY':
        return Utils.getStartDateOfMonth(new Date(year, month - 1, 1));
      case 'YEARLY':
        return Utils.getStartDateOfMonth(new Date(year - 1, 0, 1));
      default:
        return new Date();
    }
  }

  /**
   * 取得報表基本資料（尚未填入值）
   * @returns { [key: string]: ReportGroupData } 報表資料
   */
  _getReportBase: () => { [key: string]: ReportGroupData } = () => {
    // 填入報表分組層級資料節點的初始值
    const _recursiveInitReportBaseFunc: (node: any) => void = (node) => {
      // 初始餘額
      node.amount = 0;
      // 若為類別，設定「轉移」為不計入總額
      node.sumup = this.groupType === 'CATEGORY'
        ? (node.children.length > 0 || this.categoryDao.getGroup(node.id) !== '轉移')
        : true;
      node.children.forEach((it: any) => _recursiveInitReportBaseFunc(it));
    }

    // 填入報表分組層級資料節點的子層級深度
    const _recursiveInitChildDepthFunc: (node: any) => void = (node) => {
      if (node.children.length === 0) {
        node.childDepth = 0;
      } else {
        node.children.map((it: any) => _recursiveInitChildDepthFunc(it));
        node.childDepth = node.children.reduce((acc: number, it: any) => Math.max(acc, it.childDepth), 0) + 1;
      }
    }

    // 建立報表分組層級資料節點
    const timeGroupMap = this.getTimeGroupMap();
    return Object.keys(timeGroupMap).reduce((acc: { [key: string]: ReportGroupData }, key: string) => {
      acc[key] = JSON.parse(JSON.stringify(this.reportGroupInterface));
      _recursiveInitReportBaseFunc(acc[key]);
      _recursiveInitChildDepthFunc(acc[key]);
      return acc;
    }, {});
  }

  /**
   * 遞迴取得總金額
   * @param node 報表分組層級資料節點
   * @returns { number } 總金額
   */
  _recursiveGetNetAmount = (node: any) => {
    if (node.children.length === 0) {
      if (node.sumup ?? true) {
        return node.amount;
      } else {
        return 0;
      }
    } else {
      return node.children.reduce((acc: number, it: any) => acc + this._recursiveGetNetAmount(it), 0);
    }
  };

  /**
   * 將報表分組後的層級資料（一組）轉換成報表儲存格（列）資料
   * @param groupData 報表分組後的層級資料（一組）
   * @param showDepth 報表需要顯示的層級深度
   * @returns { { amount: any; cellType: string; cellColor: string; }[] } 報表儲存格（列）資料
   */
  _transformRowsOfGroupData = (groupData: ReportGroupData, showDepth: number) => {
    // 遞迴取得報表儲存格（列）資料
    const _recursiveGetDataUnit = (item: any, depth: number) => {
      if (item.children.length === 0 || depth === showDepth) {
        return [
          {
            amount: item.amount,
            cellType: 'amount-cell',
            cellColor: item.colorType
          }
        ]
      } else {
        return [
          ...item.children.map((child: any) =>
            _recursiveGetDataUnit(child, depth + 1)
          ).flat(),
          {
            amount: depth === 0 ? this._recursiveGetNetAmount(item) : item.amount,
            cellType: 'total-cell',
            cellColor: item.colorType
          }
        ];
      }
    };
    return _recursiveGetDataUnit(groupData, 0).flat();
  };

  /**
   * 將報表分組後的層級資料（全部）轉換成報表資料
   * @param reportGroupData 報表分組後的層級資料（全部）
   * @returns { ReportData } 報表資料
   */
  _composeReportData: (reportGroupData: { [key: string]: ReportGroupData }) => ReportData = (reportGroupData) => {
    const year = Utils.yyyyTextFilter(this.baseDate);
    const month = Utils.MMTextFilter(this.baseDate);
    const timeGroupMap = this.getTimeGroupMap();
    const dataGroups = Object.values(reportGroupData);
    const showDepth = Math.max(1, dataGroups[0].childDepth - this.hideDepth);
    const rowTitleHierarchy = JSON.parse(JSON.stringify(dataGroups[0]));
    const _recursivePutTotelNodeOfHierarchy = (node: any, depth: number) => {
      node.children.forEach((it: any) => _recursivePutTotelNodeOfHierarchy(it, depth + 1));
      if (node.children.length > 0) {
        node.children.push({
          id: 'TOTAL',
          name: depth === 0 ? this.t('title.report.total') : this.t('title.report.sub_total', { name: node.name }),
          colorType: node.colorType,
          children: [],
          childDepth: 0,
          amount: 0
        });
      }
    }

    // 計算淨值（因為有可能有轉移類別不計入總額）
    dataGroups.forEach((groupData) => groupData.amount = this._recursiveGetNetAmount(groupData));
    // 補上列標題層級各級的Total欄位
    _recursivePutTotelNodeOfHierarchy(rowTitleHierarchy, 0);

    return {
      title: this.periodType === 'MONTHLY' ? `${year}/${month}` : `${year}`,
      showDepth: showDepth,
      // 欄標題
      labels: Object.keys(timeGroupMap).map((key) => key === '0' ? '上期結轉' : key),
      // 列標題層級
      rowTitleHierarchy: rowTitleHierarchy,
      // 階層式資料
      rawData: dataGroups,
      // 表格資料
      tableData: dataGroups.map((groupData) => this._transformRowsOfGroupData(groupData, showDepth)),
    }
  }

  /**
   * 取得帳戶報表資料
   * @returns { ReportData } 報表資料
   */
  _getAccountReport: () => ReportData = () => {
    // 取得時間區間
    const timeGroupMap = this.getTimeGroupMap();
    const timeGroupKey = Object.keys(timeGroupMap);
    const getKeysAfterDate: (date: Date) => string[] = (txnDate) => {
      const key = timeGroupKey.find((key) => !Utils.isAfter(txnDate, timeGroupMap[key]));
      if (!key) {
        return [];
      }
      return timeGroupKey.slice(timeGroupKey.indexOf(key));
    }
    // Account用遞迴填入初始餘額
    const _recursiveInitBalanceFunc = (node: any, account: Account) => {
      if (node.children.length === 0) {
        if (node.id === account.id) {
          node.amount = account.initialBalance * this.rateFunc(account.currency);
        }
      } else {
        node.children.forEach((it: any) => _recursiveInitBalanceFunc(it, account));
      }
    }
    // Account用遞迴計算餘額
    const _recursiveSumFunc = (node: any, detail: TxnDetail) => {
      if (node.children.length === 0) {
        if (detail.in_account_id === node.id) {
          node.amount += detail.amount * detail.exRateIn * this.rateFunc(detail.inAccount?.currency!);
        }
        if (detail.out_account_id === node.id) {
          node.amount -= detail.amount * detail.exRateOut * this.rateFunc(detail.outAccount?.currency!);
        }
      } else {
        node.amount = node.children.reduce((acc: number, it: any) => acc + _recursiveSumFunc(it, detail), 0);
      }
      return node.amount;
    }
    // 組資料
    const report = this._getReportBase();
    this.accountDao.getAll().forEach((account) => timeGroupKey.forEach((key) => _recursiveInitBalanceFunc(report[key], account)));
    this.txnDao.getAllDetails().forEach((detail) => getKeysAfterDate(detail.txnHeader?.datetime!).forEach((key) => _recursiveSumFunc(report[key], detail)));
    // 回傳資料
    return this._composeReportData(report);
  }

  /**
   * 取得類別報表資料
   * @returns { ReportData } 報表資料
   */
  _getCategoryReport: () => ReportData = () => {
    // 取得時間區間
    const timeGroupMap = this.getTimeGroupMap();
    const timeGroupKey = Object.keys(timeGroupMap);
    const startDateOfLastPeriod = this.getStartOfLastPeriodForCategory();
    const getKey: (date: Date) => string | undefined = (txnDate) => {
      // 計入 >= 上一期開始日 且 <= 本期結束日
      return timeGroupKey.find((key) => !Utils.isBefore(txnDate, startDateOfLastPeriod) && !Utils.isAfter(txnDate, timeGroupMap[key]));
    }
    // Category用遞迴計算餘額
    const _recursiveSumFunc = (node: any, detail: TxnDetail) => {
      if (node.children.length === 0) {
        // 1. 子類別有對應；2. 主類別有對應；3. 沒有子類別但主類別有對應
        if (detail.sub_category_id === node.id
          || detail.category_id === node.id
          || (!!!detail.sub_category_id && `${detail.category_id}_NOSUB` === node.id)) {
          if (!!detail.in_account_id && !!!detail.out_account_id) {
            node.amount += detail.amount * detail.exRateIn * this.rateFunc(detail.inAccount?.currency!);
          }
          else if (!!detail.out_account_id && !!!detail.in_account_id) {
            node.amount -= detail.amount * detail.exRateOut * this.rateFunc(detail.outAccount?.currency!);
          } else if (!!detail.in_account_id && !!detail.out_account_id) {
            node.amount += detail.amount * detail.exRateIn * this.rateFunc(detail.inAccount?.currency!);
          }
        }
      } else {
        node.amount = node.children.reduce((acc: number, it: any) => acc + _recursiveSumFunc(it, detail), 0);
      }
      return node.amount;
    }
    // 組資料
    const report = this._getReportBase();
    this.txnDao.getAllDetails().forEach((detail) => {
      const key = getKey(detail.txnHeader?.datetime!);
      if (key) {
        _recursiveSumFunc(report[key], detail);
      }
    });
    // 回傳資料
    return this._composeReportData(report);
  }

  /**
   * 取得類別報表資料
   * @returns { ReportData } 報表資料
   */
  getReportData: () => ReportData = () => {
    if (this.groupType === 'ACCOUNT') {
      return this._getAccountReport();
    } else {
      return this._getCategoryReport();
    }
  }
}