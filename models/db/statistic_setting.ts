import { ComposerTranslation } from "vue-i18n";
import Utils from "~/models/utils";
import TxnFilterCriterion from "~/models/db/txn_filter_criterion";


export default class StatisticSetting {
  static API_UPSERT = '/statistic_setting/upsert';
  static API_DELETE = '/statistic_setting/delete';

  id: string | null;
  name: string;
  searchText: string;
  txnFilterCriterion: TxnFilterCriterion;
  user_id: string | null;

  constructor() {
    this.id = null;
    this.name = '';
    this.searchText = '';
    this.txnFilterCriterion = new TxnFilterCriterion();
    this.user_id = null;
  }

  getPrevPeriod: (currentStart: Date) => { start: Date, end: Date } = (currentStart) => {
    const start = Utils.getDateAddDays(currentStart, -1);
    const startDateOfMonth = Utils.getStartDateOfMonth(start);
    const endDateOfMonth = Utils.getEndDateOfMonth(start);
    return { start: startDateOfMonth, end: endDateOfMonth };
  }

  getNextPeriod: (currentEnd: Date) => { start: Date, end: Date } = (currentEnd) => {
    const end = Utils.getDateAddDays(currentEnd, 1);
    const startDateOfMonth = Utils.getStartDateOfMonth(end);
    const endDateOfMonth = Utils.getEndDateOfMonth(end);
    return { start: startDateOfMonth, end: endDateOfMonth };
  }

  // -------------------- Model基本方法 --------------------
  validate: (t: ComposerTranslation) => string = (t) => {
    if (!this.name) {
      return t('message.name_is_required');
    }
    return '';
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson: (json: any) => StatisticSetting = (json) => {
    const statisticSetting = new StatisticSetting();
    statisticSetting.id = json._id;
    statisticSetting.name = json.name;
    statisticSetting.searchText = json.searchText;
    statisticSetting.txnFilterCriterion = TxnFilterCriterion.fromJson(json.txnFilterCriterion);
    statisticSetting.user_id = json.user_id;
    return statisticSetting;
  }

  cloneFrom: (statisticSetting: StatisticSetting) => void = (statisticSetting) => {
    this.id = statisticSetting.id;
    this.name = statisticSetting.name;
    this.searchText = statisticSetting.searchText;
    this.txnFilterCriterion = TxnFilterCriterion.fromJson(statisticSetting.txnFilterCriterion);
    this.user_id = statisticSetting.user_id;
  }

  putUid: (uid?: string) => StatisticSetting = (uid) => {
    this.user_id = uid ?? null;
    return this;
  }

  toJson: () => any = () => {
    return {
      _id: this.id,
      name: this.name,
      searchText: this.searchText,
      txnFilterCriterion: this.txnFilterCriterion.toJson(),
      user_id: this.user_id
    };
  }
}