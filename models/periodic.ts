import { ComposerTranslation } from "vue-i18n";
import { RRule, Frequency } from "rrule";
import Utils from "./utils";
import TxnHeader from "~/models/txn_header";

export default class Periodic {

  static API_GET_ALL = '/periodic/get_all';
  static API_UPSERT = '/periodic/upsert';
  static API_DELETE = '/periodic/delete';

  id: string | null;
  rrule: string;
  startDate: Date;
  savedTxnHeader: any;
  user_id: string | null;

  // relatedLink
  txnHeaders: TxnHeader[] = reactive([]);

  constructor() {
    this.id = null;
    this.rrule = "";
    this.startDate = new Date();
    this.savedTxnHeader = {};
    this.user_id = null;
  }

  getRRule: () => RRule = () => {
    return RRule.fromString(this.rrule);
  }

  getUntilDateText: (t: ComposerTranslation) => string = (t) => {
    const rrule: RRule = this.getRRule();
    if (rrule.options.until === null) {
        return t('title.record.periodic.infinity');
    } else {
        const date = Utils.getDateWithLocalTZ(rrule.options.until as Date);
        return Utils.yyyyMMddTextFilter(date);
    }
  }

  getNextDate: (spcDate?: Date) => Date | null = (spcDate) => {
    const date = spcDate ?? new Date();
    const rrule: RRule = this.getRRule();
    const rrule2 = new RRule({
        freq: rrule.options.freq,
        interval: rrule.options.interval,
        byweekday: rrule.options.freq === Frequency.WEEKLY ? rrule.options.byweekday : undefined,
        bymonthday: rrule.options.freq === Frequency.MONTHLY ? rrule.options.bymonthday : undefined,
        until: rrule.options.until,
        dtstart: Utils.getDateWithoutTZ(Utils.getStartOfDate(date))
    });
    const nextDate = [rrule2.after(Utils.getDateWithoutTZ(Utils.getStartOfDate()), true)].map(d => Utils.getDateWithLocalTZ(d!))
    if (nextDate.length === 0) {
        return null;
    } else {
        return nextDate[0];
    }
  }

  getText: (t: ComposerTranslation) => string = (t) => {
    const rrule: RRule = this.getRRule();
    if (rrule.options.freq === Frequency.DAILY) {
        return t('title.record.periodic.text_daily', { interval: rrule.options.interval });
    } else if (rrule.options.freq === Frequency.WEEKLY) {
      return t('title.record.periodic.text_weekly', { interval: rrule.options.interval });
    } else if (rrule.options.freq === Frequency.MONTHLY) {
      return t('title.record.periodic.text_monthly', { interval: rrule.options.interval });
    } else if (rrule.options.freq === Frequency.YEARLY) {
      return t('title.record.periodic.text_yearly', { interval: rrule.options.interval });
    } else {
      return t('title.record.periodic.text_once');
    } 
  }

  // -------------------- 設定連結 --------------------
  setTxnHeaders: (txnHeaders: TxnHeader[]) => void = (txnHeaders) => {
    this.txnHeaders.length = 0;
    this.txnHeaders.push(...txnHeaders.filter((item) => item.periodic_id === this.id));
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): Periodic {
    const periodic = new Periodic();
    periodic.id = json._id;
    periodic.rrule = json.rrule;
    periodic.startDate = new Date(json.startDate);
    periodic.savedTxnHeader = json.savedTxnHeader;
    periodic.user_id = json.user_id;
    return periodic;
  }

  cloneFrom: (periodic: Periodic) => Periodic = (periodic) => {
    this.id = periodic.id;
    this.rrule = periodic.rrule;
    this.startDate = periodic.startDate;
    this.savedTxnHeader = periodic.savedTxnHeader;
    this.user_id = periodic.user_id;
    // relatedLink
    this.txnHeaders.length = 0;
    this.txnHeaders.push(...periodic.txnHeaders);
    return this;
  }

  putId: (id?: string) => Periodic = (id) => {
    this.id = id ?? null;
    return this;
  }

  putUid: (uid?: string) => Periodic = (uid) => {
    this.user_id = uid ?? null;
    return this;
  }

  toJson: () => any = () => {
    return {
      _id: this.id,
      rrule: this.rrule.toString(),
      startDate: this.startDate,
      savedTxnHeader: this.savedTxnHeader,
      user_id: this.user_id,
    }
  }
}
