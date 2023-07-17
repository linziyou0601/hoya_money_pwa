import { ComposerTranslation } from "vue-i18n";
import ReportGroupInterface from "~/models/db/report_group_interface";
import ReportGenerator from "~/models/db/report_generator";

export default class ReportCriterion {
  static API_UPSERT = '/report_criterion/upsert';
  static API_DELETE = '/report_criterion/delete';

  id: string | null;
  hierarchy: ReportGroupInterface;
  periodType: 'MONTHLY' | 'YEARLY' = 'YEARLY';
  groupType: 'ACCOUNT' | 'CATEGORY' = 'ACCOUNT';
  user_id: string | null;

  constructor() {
    this.id = null;
    this.hierarchy = {
      name: 'Report',
      colorType: 'yellow',
      children: []
    };
    this.periodType = 'YEARLY';
    this.groupType = 'ACCOUNT';
    this.user_id = null;
  }

  _getSwitchedPeriod: (spcDate: Date, diff: number) => Date = (spcDate, diff) => {
    if (this.periodType === 'MONTHLY') {
      return new Date(spcDate.getFullYear(), spcDate.getMonth() + diff, 1);
    } else {
      return new Date(spcDate.getFullYear() + diff, 1, 1);
    }
  }

  getPreviousPeriod: (spcDate: Date) => Date = (spcDate) => {
    return this._getSwitchedPeriod(spcDate, -1);
  }

  getNextPeriod: (spcDate: Date) => Date = (spcDate) => {
    return this._getSwitchedPeriod(spcDate, 1);
  }

  getTodayLabelIndex: () => number = () => {
    const today = new Date();
    if (this.periodType === 'MONTHLY') {
      return today.getDate();
    } else {
      return today.getMonth() + 1;
    }
  }

  getMaxDepth: () => number = () => {
    const _recursiveGetMaxDepth: (group: ReportGroupInterface) => number = (group) => {
      if (group.children.length === 0) {
        return 1;
      } else {
        return 1 + Math.max(...group.children.map((child) => _recursiveGetMaxDepth(child)));
      }
    };
    return _recursiveGetMaxDepth(this.hierarchy) - 1;
  }

  getSelectedIds: () => string[] = () => {
    const _recursiveGetIds: (group: ReportGroupInterface) => string[] = (
      group
    ) => {
      return group.children?.length > 0
        ? group.children.map((child) => _recursiveGetIds(child)).flat()
        : !!group.id
        ? [group.id]
        : [];
    };
    return _recursiveGetIds(this.hierarchy);
  };

  // -------------------- Model基本方法 --------------------
  validate: (t: ComposerTranslation) => string = (t) => {
    const _recursiveCheckEmptyChildren: (group: ReportGroupInterface) => boolean = (group) => {
      if (!!!group.id && group.children.length === 0) {
        return false;
      } else {
        return group.children.every((child) => _recursiveCheckEmptyChildren(child));
      }
    };
    if (!_recursiveCheckEmptyChildren(this.hierarchy)) {
      return t('message.hierarchy_invalid_children');
    }
    return '';
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): ReportCriterion {
    const reportCriterion = new ReportCriterion();
    reportCriterion.id = json._id;
    reportCriterion.hierarchy = json.hierarchy;
    reportCriterion.periodType = json.periodType;
    reportCriterion.groupType = json.groupType;
    reportCriterion.user_id = json.user_id;
    return reportCriterion;
  }

  cloneFrom: (reportCriterion: ReportCriterion) => ReportCriterion = (reportCriterion) => {
    this.id = reportCriterion.id;
    this.hierarchy = JSON.parse(JSON.stringify(reportCriterion.hierarchy));
    this.periodType = reportCriterion.periodType;
    this.groupType = reportCriterion.groupType;
    this.user_id = reportCriterion.user_id;
    return this;
  }

  putUid: (uid?: string) => ReportCriterion = (uid) => {
    this.user_id = uid ?? null;
    return this;
  }

  toJson: () => any = () => {
    return {
      _id: this.id,
      hierarchy: this.hierarchy,
      periodType: this.periodType,
      groupType: this.groupType,
      user_id: this.user_id
    };
  }
}