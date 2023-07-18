import { ComposerTranslation } from "vue-i18n";
import Utils from "~/models/utils";
import ChartDataInterface from "~/models/chart_data_interface";
import RangedTxnInfoInterface from "~/models/db/ranged_txn_info_interface";
import ProjectInfoInterface from "~/models/db/project_info_interface";
import TxnDetailBalance from "~/models/db/txn_detail_balance";
import Category from "~/models/db/category";
import TxnDetail from "~/models/db/txn_detail";

interface ProjectPeriodic {
  type: '一次' | '每月' | '每年',
  start?: Date,      // 一次 | 每年
  end?: Date,        // 一次
  startDay?: number, // 每月
}

interface ProjectCashFlow {
  [periodKey: string]: {
    [dateKey: string]: {
      [categoryKey: string]: number
    }
  }
}

export default class Project implements RangedTxnInfoInterface {

  static API_UPSERT = '/project/upsert';
  static API_DELETE = '/project/delete';
  static API_UPDATE_ORDER = '/project/update_order';

  id: string | null;
  name: string;
  currency: string;
  iconPath: string;
  iconColor: string;
  periodic: ProjectPeriodic;
  totalBudget: number;
  typeBudgets: { [key: string]: number };
  threshold: number;
  avgPerDay: string;
  toBeShown: boolean;
  order: number;
  user_id: string | null;

  // temp
  cacheRateMap: { [key: string]: number } = {};
  // relatedLink
  txnDetails = reactive<TxnDetail[]>([]);

  constructor() {
    this.id = null;
    this.name = '';
    this.currency = 'TWD';
    this.iconPath = 'assets/accounts/coins.png';
    this.iconColor = '#00aec4';
    this.periodic = { 'type': '每月', 'startDay': 1 };
    this.totalBudget = 0;
    this.typeBudgets = {};
    this.threshold = 0.3;
    this.avgPerDay = '固定金額';
    this.toBeShown = true;
    this.order = -1;
    this.user_id = null;
  }

  getGroup: (spcDate?: Date) => string = (spcDate) => {
    const today: Date = spcDate ?? new Date();
    const period: { [key: string]: Date } = this.getProjectPeriod(today);
    // 公式：若傳入時間>=週期結束日，則為結束；若傳入時間<週期開始日，則為未開始；否則為進行中
    return !this.toBeShown
      ? "封存" : !Utils.isBefore(today, period.end)
        ? "已結束" : Utils.isBefore(today, period.start)
          ? "未開始" : "進行中";
  }

  getProjectPeriod: (spcDate?: Date) => { [key: string]: Date } = (spcDate) => {
    spcDate ??= new Date();
    if (this.periodic['type'] === "一次") {
      return { start: this.periodic['start'] as Date, end: this.periodic['end'] as Date };
    } else if (this.periodic['type'] === "每月") {
      // 取得開始日
      const projectStartDay = this.periodic['startDay'] as number;
      // 若今天日期大於等於開始日，則週期為本月（終止月為下個月）；否則週期為上個月（終止月為本月）
      const offsetFuture = spcDate.getDate() >= projectStartDay ? 1 : 0;
      // 取得週期的終止月份、起始月份的第一天
      const firstDateOfEndingMonth: Date = new Date(spcDate.getFullYear(), spcDate.getMonth() + offsetFuture, 1);
      const firstDateOfStartingMonth: Date = new Date(firstDateOfEndingMonth.getFullYear(), firstDateOfEndingMonth.getMonth() - 1, 1);
      // 取得週期的終止日（下個週期第一天的前一天）、起始日（本週期第一天）
      const ending = Utils.getDateAddMillis(Utils.getDateByEndDayWithinDate(projectStartDay, firstDateOfEndingMonth), -1);
      const starting = Utils.getDateByEndDayWithinDate(projectStartDay, firstDateOfStartingMonth);
      return { start: starting, end: ending };
    } else {
      // 取得開始日期
      const projectStartDate = this.periodic['start'] as Date;
      // 若今天日期大於等於開始日，則週期為本年（終止年為下一年）；否則週期為上一年（終止年為本年）
      const offsetFuture = spcDate.getMonth() > projectStartDate.getMonth()
        || (spcDate.getMonth() === projectStartDate.getMonth() && spcDate.getDate() >= projectStartDate.getDate()) ? 1 : 0;
      // 取得週期的終止月份、起始月份的第一天
      const firstDateOfEndingMonth: Date = new Date(spcDate.getFullYear() + offsetFuture, projectStartDate.getMonth(), 1);
      const firstDateOfStartingMonth: Date = new Date(firstDateOfEndingMonth.getFullYear() - 1, projectStartDate.getMonth(), 1);
      // 取得週期的終止日（下個週期第一天的前一天）、起始日（本週期第一天）
      const ending = Utils.getDateAddMillis(Utils.getDateByEndDayWithinDate(projectStartDate.getDate(), firstDateOfEndingMonth), -1);
      const starting = Utils.getDateByEndDayWithinDate(projectStartDate.getDate(), firstDateOfStartingMonth);
      return { start: starting, end: ending };
    }
  }

  _getAmountByExRate(tempRateMap: { [key: string]: number }, amount: number, txnAccRate: number, accCurrency: string): number {
    const rateAccProjKey = `${accCurrency}${this.currency}`;
    tempRateMap[rateAccProjKey] ??= Utils.getRate(this.cacheRateMap, accCurrency, this.currency);
    // 先exRate[txnD->account]再exRate[account->project]
    return amount * txnAccRate * tempRateMap[rateAccProjKey];
  }

  getCashFlow: () => ProjectCashFlow = () => {
    const tempRateMap: { [key: string]: number } = {};
    const result: ProjectCashFlow = {};

    for (const txnDetail of this.txnDetails) {
      const txnDatetime = txnDetail.txnHeader!.datetime;
      const projectPeriod = this.getProjectPeriod(txnDatetime);
      const periodKey = Utils.periodKeyTextFilter(projectPeriod.start, projectPeriod.end);
      const dateKey = Utils.yyyyMMddTextFilter(txnDatetime);
      const categoryKey = txnDetail.category_id!;

      // 設定MAP的KEY
      result[periodKey] ??= {};
      result[periodKey][dateKey] ??= {};
      result[periodKey][dateKey][categoryKey] ??= 0;

      // 若資料在週期之外，不計入
      if (this.periodic.type === '一次' &&
        (Utils.isBefore(txnDatetime, projectPeriod.start)
          || Utils.isAfter(txnDatetime, projectPeriod.end))) {
        continue;
      }
      // 若不計入預算者，不計算
      if (!txnDetail.toBeCounted) {
        continue;
      }
      // 若有in的資料，加到該筆專案的類別下（單純餘額加總，不管轉出轉入）
      if (txnDetail.inAccount !== null) {
        const amount = this._getAmountByExRate(tempRateMap, txnDetail.amount, txnDetail.exRateIn, txnDetail.inAccount.currency);
        result[periodKey][dateKey][categoryKey] = (result[periodKey][dateKey][categoryKey] ?? 0) + amount;
      }
      // 若有out的資料，減到該筆專案的類別下（單純餘額加總，不管轉出轉入）
      if (txnDetail.outAccount !== null) {
        const amount = this._getAmountByExRate(tempRateMap, txnDetail.amount, txnDetail.exRateOut, txnDetail.outAccount.currency);
        result[periodKey][dateKey][categoryKey] = (result[periodKey][dateKey][categoryKey] ?? 0) - amount;
      }
    }
    return result;
  }

  getProjectInfoWithCashFlow: (cashFlow: ProjectCashFlow, spcDate?: Date) => ProjectInfoInterface = (cashFlow, spcDate) => {
    const today: Date = spcDate ?? new Date();
    // ---------- period ----------
    const projectPeriod = this.getProjectPeriod(today);
    const periodKey = Utils.periodKeyTextFilter(projectPeriod.start, projectPeriod.end);
    const dateKey = Utils.yyyyMMddTextFilter(today);
    // ---------- spent ----------
    let spent: number = 0;                           // 花費總計（只加總到當日[dateKey]）
    const dateSpent: { [key: string]: number } = {}; // 日花費總計（會將cashFlow結果正負號倒置）
    const typeSpent: { [key: string]: number } = {}; // 日類別花費總計（會將cashFlow結果正負號倒置）
    for (const dKey of Object.keys(cashFlow[periodKey] ?? {})) {
      if (dKey <= dateKey) {
        for (const typeKey of Object.keys(cashFlow[periodKey][dKey])) {
          const amount = cashFlow[periodKey][dKey][typeKey] * -1;
          // 花費總計
          spent += amount;
          // 日花費總計
          dateSpent[dKey] ??= 0;
          dateSpent[dKey] = dateSpent[dKey]! + amount;
          // 日類別花費總計
          typeSpent[typeKey] ??= 0;
          typeSpent[typeKey] = typeSpent[typeKey]! + amount;
        }
      }
    }
    // ---------- balance ----------
    const balance = this.totalBudget - spent;
    // ---------- average per day ----------
    let avgPerDay: number;
    if (Utils.isAfter(today, projectPeriod.end)) {
      avgPerDay = 0;
    } else if (this.avgPerDay === "剩餘比例") {
      const _total = balance + (dateSpent[dateKey] ?? 0);                // 全部(餘額 + 當日已花)
      const _days = Utils.daysBetweenContains(today, projectPeriod.end); // 到期末天數(含當日)
      const _dateSpent = dateSpent[dateKey] ?? 0;                        // 當日已花
      // 當日平均可花[全部(餘額 + 當日已花) / 到期末天數(含當日)] - 當日已花 = 當日平均之剩餘可花
      avgPerDay = (_total / _days) - _dateSpent;
    } else {
      const _total = this.totalBudget;                                                 // 全部(總額)
      const _days = Utils.daysBetweenContains(projectPeriod.start, projectPeriod.end); // 期間天數(含當日)
      const _dateSpent = dateSpent[dateKey] ?? 0;                                      // 當日已花
      // 當日平均可花[全部(總額) / 期間天數(含當日)] - 當日已花 = 當日平均之剩餘可花
      avgPerDay = (_total / _days) - _dateSpent;
    }

    return {
      start: projectPeriod.start,
      end: projectPeriod.end,
      periodKey: periodKey,
      lowerBoundBalance: this.totalBudget * this.threshold,
      balance: balance,
      spent: spent,
      typeSpent: typeSpent,
      avgPerDay: avgPerDay,
    };
  }

  getProjectInfo: (spcDate?: Date) => ProjectInfoInterface = (spcDate) => {
    const today: Date = spcDate ?? new Date();
    const cashFlow = this.getCashFlow();
    return this.getProjectInfoWithCashFlow(cashFlow, today);
  }

  _getTotalBudget: () => string = () => {
    return Utils.thousandTextFilter(this.totalBudget)
  }

  getCurrencyWithTotalBudget: () => string = () => {
    return Utils.currencyWithAmountTextFilter(this.currency, this._getTotalBudget());
  }

  _getSumCategoriesBudget: () => string = () => {
    const sum = Object.values(this.typeBudgets).reduce((acc, item) => acc + item, 0);
    return Utils.thousandTextFilter(sum)
  }

  getCurrencyWithSumCategoriesBudget: () => string = () => {
    return Utils.currencyWithAmountTextFilter(this.currency, this._getSumCategoriesBudget());
  }

  // -------------------- 設定連結 --------------------
  setCacheRateMap: (cacheRateMap: { [key: string]: number }) => void = (cacheRateMap) => {
    for (let key in this.cacheRateMap) {
      delete this.cacheRateMap[key];
    }
    Object.assign(this.cacheRateMap, cacheRateMap);
  }

  setTxnDetails: (txnDetails: TxnDetail[]) => void = (txnDetails) => {
    this.txnDetails.length = 0;
    this.txnDetails.push(...txnDetails.filter((item) => item.project_id === this.id));
  }

  // -------------------- RangedTxnInfoInterface --------------------
  /**
   * @implements {RangedTxnInfoInterface}
   */
  getName: () => string = () => {
    return this.name;
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getPeriod: () => { start: Date, end: Date } = () => {
    const projectPeriod = this.getProjectPeriod();
    return { start: projectPeriod.start, end: projectPeriod.end };
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getPrevPeriod: (currentStart: Date) => { start: Date, end: Date } = (currentStart) => {
    const start = Utils.getDateAddDays(currentStart, -1);
    const newProjectPeriod = this.getProjectPeriod(start);
    return { start: newProjectPeriod.start, end: newProjectPeriod.end };
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getNextPeriod: (currentEnd: Date) => { start: Date, end: Date } = (currentEnd) => {
    const end = Utils.getDateAddDays(currentEnd, 1);
    const newProjectPeriod = this.getProjectPeriod(end);
    return { start: newProjectPeriod.start, end: newProjectPeriod.end };
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getTxnDetailBalanceList: (locale: string, start?: Date, end?: Date) => TxnDetailBalance[] = (locale, start, end) => {
    // 依照日期倒序排序
    const txnDetails = [...this.txnDetails].sort((a, b) =>
      Utils.isBefore(a.txnHeader?.datetime, b.txnHeader?.datetime) ? 1 : -1
    );
    // cashFlow
    const tempRateMap: { [key: string]: number } = {};
    const cashFlow = this.getCashFlow();
    // 若有傳入日期，則依照日期篩選
    let result: TxnDetailBalance[] = [];
    let balance = 0;
    let lastDateKey = null;
    for (const txnDetail of txnDetails) {
      // 排除超過日期的資料
      if (end && Utils.isAfter(txnDetail.txnHeader?.datetime, end)) {
        continue;
      } else if (start && Utils.isBefore(txnDetail.txnHeader?.datetime, start)) {
        break;
      }

      // 計算餘額
      const dateKey = Utils.yyyyMMddTextFilter(txnDetail.txnHeader?.datetime);
      const meta: ProjectInfoInterface = this.getProjectInfoWithCashFlow(cashFlow, txnDetail.txnHeader?.datetime);
      if (lastDateKey === null || lastDateKey !== dateKey) {
        lastDateKey = dateKey;
        balance = meta.balance;
      }
      let revenue = 0;
      let expense = 0;
      let transferIn = 0;
      let transferOut = 0;
      if (txnDetail?.toBeCounted) {
        // 計算紀錄匯率金額
        const inAmount = txnDetail.inAccount !== null
            ? this._getAmountByExRate(tempRateMap, txnDetail.amount, txnDetail.exRateIn, txnDetail.inAccount.currency)
            : 0;
        const outAmount = txnDetail.outAccount !== null
            ? this._getAmountByExRate(tempRateMap, txnDetail.amount, txnDetail.exRateOut, txnDetail.outAccount.currency)
            : 0;
        // 計算各類型金額
        if (txnDetail.inAccount !== null && txnDetail.outAccount !== null) {
          transferIn += inAmount;
          transferOut += outAmount;
        } else if (txnDetail.inAccount !== null) {
          revenue += inAmount;
        } else if (txnDetail.outAccount !== null) {
          expense += outAmount;
        }
      }

      // 加入結果
      const txnDetailBalance: TxnDetailBalance = {
        id: txnDetail.id!,
        txnDetail: txnDetail,
        datetime: txnDetail.txnHeader?.datetime!,
        balance: balance,
        revenue: revenue,
        expense: expense,
        transferIn: transferIn,
        transferOut: transferOut,
        currencySymbol: Utils.currencySymbolTextFilter(this.currency),
        dateText: Utils.yyyyMMddEEEEHHmmTextFilter(locale, txnDetail.txnHeader?.datetime)
      };
      result.push(txnDetailBalance);

      // 計算給下一筆資料用的餘額
      if (txnDetail?.toBeCounted) {
        balance = balance - revenue + expense - transferIn + transferOut;
      }
    }
    return result;
  }

  /**
   * @implements {RangedTxnInfoInterface}
   */
  getTxnDetailBalanceChartData: (locale: string, start?: Date, end?: Date) => ChartDataInterface = (locale, start, end) => {
    const keys: string[] = [];
    const keyDateMap: { [key: string]: Date } = {};
    const txnDetailBalanceList = this.getTxnDetailBalanceList(locale, start, end);

    // 計算日期範圍
    const chartEndDate = end ?? txnDetailBalanceList[0]?.datetime ?? new Date();
    const chartStartDate = start ?? txnDetailBalanceList[txnDetailBalanceList.length - 1]?.datetime ?? chartEndDate;

    // 初始化資料
    const keyFilterFunc = (this.periodic.type === '每年') ? Utils.yyyyMMTextFilter : Utils.yyyyMMddTextFilter;
    const datas: { [key: string]: { [key: string]: number | null } } = {};
    for (let iDate = new Date(chartStartDate); iDate <= chartEndDate; iDate.setDate(iDate.getDate() + 1)) {
      const key = keyFilterFunc(iDate);
      if (keys.includes(key)) continue;
      keys.push(key)
      keyDateMap[key] = new Date(iDate);
      datas[key] = {
        balance: null,
        expense: 0,
        revenue: 0
      };
    }

    // 計算資料
    for (const txnDetailBalance of txnDetailBalanceList) {
      const key = keyFilterFunc(txnDetailBalance.datetime);
      if (!datas[key].balance) datas[key].balance = txnDetailBalance.balance;
      datas[key].expense = (datas[key].expense ?? 0) + txnDetailBalance.expense;
      datas[key].revenue = (datas[key].revenue ?? 0) + txnDetailBalance.revenue;
    }

    // 填充資料
    const cashFlow = this.getCashFlow();
    for (const key of keys) {
      if (!datas[key].balance) {
        const meta = this.getProjectInfoWithCashFlow(cashFlow, keyDateMap[key]);
        datas[key].balance = meta.balance;
      }
    }

    const labelFilterFunc = (this.periodic.type === '每年') ? Utils.yyyyMMTextFilter : Utils.MMddTextFilter;
    return {
      labels: keys.map((key) => labelFilterFunc(keyDateMap[key])),
      datas: {
        balance: keys.map((key) => datas[key].balance as number),
        expense: keys.map((key) => datas[key].expense as number),
        revenue: keys.map((key) => datas[key].revenue as number),
      }
    }
  }

  // -------------------- Model基本方法 --------------------
  validate: (t: ComposerTranslation) => string = (t) => {
    if (!this.name) {
      return t('message.name_is_required');
    }
    return ''
  }

  initCategoryBudgets: (categories: Category[]) => void = (categories) => {
    const oldKeys: string[] = Object.keys(this.typeBudgets);
    const newKeys: string[] = categories.map((item) => item.id!);
    const newTypeBudgets: { [key: string]: number } = {};
    for (const key of newKeys) {
      newTypeBudgets[key] = oldKeys.includes(key) ? this.typeBudgets[key] : 0;
    }
    this.typeBudgets = newTypeBudgets;
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): Project {
    const project = new Project();
    project.id = json._id;
    project.name = json.name;
    project.currency = json.currency;
    project.iconPath = json.iconPath;
    project.iconColor = json.iconColor;
    project.periodic = {
      type: json.periodic.type,
      start: json.periodic.start ? new Date(json.periodic.start) : undefined,
      end: json.periodic.end ? new Date(json.periodic.end) : undefined,
      startDay: json.periodic.startDay
    }
    project.totalBudget = json.totalBudget;
    project.typeBudgets = json.typeBudgets;
    project.threshold = json.threshold;
    project.avgPerDay = json.avgPerDay;
    project.toBeShown = json.toBeShown;
    project.order = json.order;
    project.user_id = json.user_id;
    return project;
  }

  cloneFrom: (project: Project) => Project = (project) => {
    this.id = project.id;
    this.name = project.name;
    this.currency = project.currency;
    this.iconPath = project.iconPath;
    this.iconColor = project.iconColor;
    this.periodic = project.periodic;
    this.totalBudget = project.totalBudget;
    this.typeBudgets = Object.assign({}, project.typeBudgets);
    this.threshold = project.threshold;
    this.avgPerDay = project.avgPerDay;
    this.toBeShown = project.toBeShown;
    this.order = project.order;
    this.user_id = project.user_id;
    // temp
    this.cacheRateMap = Object.assign({}, project.cacheRateMap);
    // relatedLink [readonly]
    this.txnDetails.length = 0;
    this.txnDetails.push(...project.txnDetails);
    return this;
  }

  putUid: (uid?: string) => Project = (uid) => {
    this.user_id = uid ?? null;
    return this;
  }

  toJson: () => any = () => {
    return {
      _id: this.id,
      name: this.name,
      currency: this.currency,
      iconPath: this.iconPath,
      iconColor: this.iconColor,
      periodic: this.periodic,
      totalBudget: this.totalBudget,
      typeBudgets: this.typeBudgets,
      threshold: this.threshold,
      avgPerDay: this.avgPerDay,
      toBeShown: this.toBeShown,
      order: this.order,
      user_id: this.user_id
    }
  }
}
