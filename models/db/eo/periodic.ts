import { ComposerTranslation } from "vue-i18n";
import { RRule, Frequency } from "rrule";
import Utils from "~/models/utils";
import TxnHeader from "~/models/db/eo/txn_header";

export default class Periodic {
  id: string | null;
  rrule: string;
  startDate: Date;
  savedTxnHeader: any;
  user_id: string | null;

  // relatedLink
  txnHeaders = reactive<TxnHeader[]>([]);

  constructor() {
    this.id = null;
    this.rrule = "";
    this.startDate = new Date();
    this.savedTxnHeader = {};
    this.user_id = null;
  }

  getGroup: (spcDate?: Date) => string = (spcDate) => {
    return this.getNextDate(spcDate) === null ? "已結束" : "進行中";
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
    // 處理月週期的 bymonthday、bynmonthday
    const monthlyPosDay: number | undefined = rrule.options.bymonthday[0] ?? undefined;
    const monthlyNegDay: number | undefined = rrule.options.bynmonthday[0] ?? undefined;
    const monthlyDay: number | undefined = monthlyPosDay ?? monthlyNegDay;
    // 產生無時區、無時分秒、資料處理後的 rrule
    const normalizedRRule = new RRule({
        freq: rrule.options.freq,
        interval: rrule.options.interval,
        byweekday: rrule.options.freq === Frequency.WEEKLY ? rrule.options.byweekday : undefined,
        bymonthday: rrule.options.freq === Frequency.MONTHLY ? (monthlyDay ?? 1) : undefined,
        until: rrule.options.until,
        dtstart: Utils.getDateWithoutTZ(Utils.getStartOfDate(date))
    });

    // 計算下一次發生的時間，並轉換成 local （不轉local的話，無時區的時間會被當成UTC+0，因而轉出來的時間會增加時區差）
    const startDateWithoutTZ = Utils.getDateWithoutTZ(this.startDate);
    const endDateWithoutTZ = rrule.options.until ?? null;
    const endDateWithLocalTZ = endDateWithoutTZ === null ? null : Utils.getDateWithLocalTZ(endDateWithoutTZ);

    // 若結束日是今天，視為已結束
    if (endDateWithLocalTZ !== null && Utils.isSameDate(endDateWithLocalTZ, date)) {
        return null;
    }

    // 若沒有結束時間，則只取下一次發生的時間；否則取開始時間到結束時間之間的所有發生時間
    const nextDate = endDateWithoutTZ === null
      ? [normalizedRRule.after(startDateWithoutTZ, true)].map(d => Utils.getDateWithLocalTZ(d!))
      : normalizedRRule.between(startDateWithoutTZ, endDateWithoutTZ, true).map(d => Utils.getDateWithLocalTZ(d!))

    // 如果沒有下一次發生的時間，回傳 null
    if (nextDate.length === 0) {
        return null;
    } else {
        return nextDate[0];
    }
  }

  getNextDateText: (spcDate?: Date) => string | null = (spcDate) => {
    const nextDate = this.getNextDate(spcDate);
    return nextDate === null ? null : Utils.yyyyMMddTextFilter(nextDate);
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
    this.savedTxnHeader = Object.assign({}, periodic.savedTxnHeader);
    this.user_id = periodic.user_id;
    // relatedLink [readonly]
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
    const json = {
      _id: this.id,
      rrule: this.rrule.toString(),
      startDate: this.startDate,
      savedTxnHeader: this.savedTxnHeader,
      user_id: this.user_id,
    } as any;
    json.startDate = json.startDate.getTime();
    json.savedTxnHeader.user_id = undefined;
    json.savedTxnHeader.txnDetails.forEach((item: any) => item.user_id = undefined);
    return JSON.parse(JSON.stringify(json));
  }

  toExportJson: () => any = () => {
    const json = this.toJson();
    json.savedTxnHeader.user_id = undefined;
    json.savedTxnHeader.txnDetails.forEach((item: any) => item.user_id = undefined);
    return json;
  }
}
