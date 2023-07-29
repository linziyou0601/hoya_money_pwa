export default class Announcement {
  id: string | null;
  en: { title: string | null, content: string | null } = { title: null, content: null };
  zh_CN: { title: string | null, content: string | null } = { title: null, content: null };
  zh_TW: { title: string | null, content: string | null } = { title: null, content: null };
  type: "ISSUE" | "FIXED" | "FEATURE" | "UPDATE" | "OTHER";
  level: "NORMAL" | "MODERATE" | "HIGH" | "CRITICAL";
  startDate: Date | null;
  endDate: Date | null;
  user_id: string | null;
  // temp
  title: string | null = null;
  content: string | null = null;

  constructor() {
    this.id = null;
    this.en = { title: null, content: null };
    this.zh_CN = { title: null, content: null };
    this.zh_TW = { title: null, content: null };
    this.type = "OTHER";
    this.level = "NORMAL";
    this.startDate = null;
    this.endDate = null;
    this.user_id = null;
  }

  withType(type: "ISSUE" | "FIXED" | "FEATURE" | "UPDATE" | "OTHER"): Announcement {
    this.type = type;
    return this;
  }

  withLevel(level: "NORMAL" | "MODERATE" | "HIGH" | "CRITICAL"): Announcement {
    this.level = level;
    return this;
  }

  withStartDate(startDate: Date): Announcement {
    this.startDate = startDate;
    return this;
  }

  withEndDate(endDate: Date): Announcement {
    this.endDate = endDate;
    return this;
  }

  withLocale: (locale: string) => Announcement = (locale) => {
    const titleText = locale === "en"
      ? this.en.title : locale === "zh-CN"
        ? this.zh_CN.title : this.zh_TW.title;
    const contentText = locale === "en"
      ? this.en.content : locale === "zh-CN"
        ? this.zh_CN.content : this.zh_TW.content;
    this.title = titleText;
    this.content = contentText;
    return this;
  }

  // -------------------- 必要方法 [讀入、複製、寫入id、寫入uid、輸出] --------------------
  static fromJson(json: any): Announcement {
    let announcement = new Announcement();
    announcement.id = json._id;
    announcement.en = Object.assign({}, json.en);
    announcement.zh_CN = Object.assign({}, json.zh_CN);
    announcement.zh_TW = Object.assign({}, json.zh_TW);
    announcement.type = json.type;
    announcement.level = json.level;
    announcement.startDate = new Date(json.startDate);
    announcement.endDate = new Date(json.endDate);
    announcement.user_id = json.user_id;
    return announcement;
  }

  cloneFrom(announcement: Announcement) {
    this.id = announcement.id;
    this.en = Object.assign({}, announcement.en);
    this.zh_CN = Object.assign({}, announcement.zh_CN);
    this.zh_TW = Object.assign({}, announcement.zh_TW);
    this.type = announcement.type;
    this.level = announcement.level;
    this.startDate = announcement.startDate;
    this.endDate = announcement.endDate;
    this.user_id = announcement.user_id;
    // temp
    this.title = announcement.title;
    this.content = announcement.content;
  }

  toJson(): any {
    return {
      _id: this.id,
      en: this.en,
      zh_CN: this.zh_CN,
      zh_TW: this.zh_TW,
      type: this.type,
      level: this.level,
      startDate: this.startDate,
      endDate: this.endDate,
      user_id: this.user_id,
    }
  }
}