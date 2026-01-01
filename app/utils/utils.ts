/**
 * 圖片路徑映射
 * 
 * @description 將圖片路徑映射到對應的 URL
 * @type {Record<string, string>}
 */
const imageModules: { [k: string]: unknown } = Object.fromEntries(Object.entries(import.meta.glob('~/assets/img/**', { eager: true })))
const imageMap: { [k: string]: string } = Object.fromEntries(Object.entries(imageModules)
    .map(([path, image]) => [path.replace('/assets/img', 'assets'), (image as { default: string }).default])
);

/**
 * 格式化金額顯示
 * 
 * @param {Object} options - 格式化選項
 * @param {number} options.amount - 要格式化的金額
 * @param {string} options.currency - 貨幣代碼
 * @param {boolean} [options.withSymbol=true] - 是否顯示貨幣符號
 * @param {number} [options.compactDigits=0] - 數字位數閾值，超過此值使用 compact 格式
 * @returns {string} 格式化後的貨幣字串
 * 
 * @example
 * ```typescript
 * const formatted = formatAmount({
 *   amount: 1234.56,
 *   currency: 'TWD',
 *   withSymbol: true
 * }) // "NT$1,234.56"
 * 
 * const formatted = formatAmount({
 *   amount: 1234567890,
 *   currency: 'TWD',
 *   withSymbol: true,
 *   compactDigits: 3
 * }) // "NT$1.23M"
 */
const formatAmount = ({
  amount,
  currency,
  withSymbol = true,
  compactDigits = 0
}: {
  amount: number,
  currency: string,
  withSymbol?: boolean,
  compactDigits?: number
}): string => {
  const notation = compactDigits > 0
    ? (Math.abs(amount) > 10 ** compactDigits ? 'compact' : 'standard')
    : 'standard'
  if (!withSymbol) {
    return new Intl.NumberFormat('en-US', {
      notation: notation,
      minimumFractionDigits: 0,
      maximumFractionDigits: notation === 'compact' ? 3 : 2
    }).format(amount)
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    currencyDisplay: 'symbol',
    notation: notation,
    minimumFractionDigits: 0,
    maximumFractionDigits: notation === 'compact' ? 3 : 2
  }).format(amount)
}

/**
 * 格式化小數
 * 
 * @param {Object} options - 格式化選項
 * @param {number} options.value - 要格式化的小數
 * @param {number} [options.minimumFractionDigits=0] - 最小小數位數
 * @param {number} [options.maximumFractionDigits=2] - 最大小數位數
 * @returns {string} 格式化後的小數字串
 * 
 * @example
 */
const formatDecimal = ({
  value,
  minimumFractionDigits = 0,
  maximumFractionDigits = 2
}: {
  value: number,
  minimumFractionDigits?: number,
  maximumFractionDigits?: number
}) => {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: minimumFractionDigits,
    maximumFractionDigits: maximumFractionDigits
  }).format(value)
}

/**
 * 格式化檔案大小
 * 
 * @param size - 檔案大小
 * @returns 格式化後的檔案大小字串
 */
const formatFileSize = (bytes: number | string) => {
  const value = typeof bytes === 'number' ? bytes : parseInt(bytes)
  if (value <= 0) return "0 B";
  const suffixes = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(value) / Math.log(1024));
  return `${(value / Math.pow(1024, i)).toFixed(2)} ${suffixes[i]}`;
}

/**
 * 格式化年份
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的年份字串
 */
const formatYYYYText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  return dateObj.getFullYear().toString().padStart(4, "0");
};

/**
 * 格式化日期及星期
 * 
 * @param {Object} options - 格式化選項
 * @param {string} options.locale - 語言
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatYYYYMMDDEEEEText: (locale: string, date?: Date | null) => string = (locale, date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  const dd = dateObj.getDate().toString().padStart(2, "0");
  const EEEE = dateObj.toLocaleString(locale, { weekday: 'long' });
  return `${yyyy}/${MM}/${dd} ${EEEE}`;
};

/**
 * 格式化日期、星期、時間
 * 
 * @param {Object} options - 格式化選項
 * @param {string} options.locale - 語言
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatYYYYMMDDEEEEHHmmText: (locale: string, date?: Date | null) => string = (locale, date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  const dd = dateObj.getDate().toString().padStart(2, "0");
  const EEEE = dateObj.toLocaleString(locale, { weekday: 'long' });
  const HH = dateObj.getHours().toString().padStart(2, "0");
  const mm = dateObj.getMinutes().toString().padStart(2, "0");
  return `${yyyy}/${MM}/${dd} ${EEEE} ${HH}:${mm}`;
};

/**
 * 格式化日期、時間
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatYYYYMMDDHHmmssText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  const dd = dateObj.getDate().toString().padStart(2, "0");
  const HH = dateObj.getHours().toString().padStart(2, "0");
  const mm = dateObj.getMinutes().toString().padStart(2, "0");
  const ss = dateObj.getSeconds().toString().padStart(2, "0");
  return `${yyyy}/${MM}/${dd} ${HH}:${mm}:${ss}`;
};

/**
 * 格式化日期、月份
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatYYYYMMDDText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  const dd = dateObj.getDate().toString().padStart(2, "0");
  return `${yyyy}/${MM}/${dd}`;
};

/**
 * 格式化年、月份
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatYYYYMMText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  return `${yyyy}/${MM}`;
};

/**
 * 格式化月份
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatMMText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  return `${MM}`;
};

/**
 * 格式化月份、日期
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatMMDDText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  const dd = dateObj.getDate().toString().padStart(2, "0");
  return `${MM}/${dd}`;
};

/**
 * 格式化時間
 * 
 * @param {Object} options - 格式化選項
 * @param {Date} [options.date] - 要格式化的日期
 * @returns {string} 格式化後的日期字串
 */
const formatHHmmssText: (date?: Date | null) => string = (date) => {
  const dateObj = getDateFromIsoString(date) ?? new Date();
  const HH = dateObj.getHours().toString().padStart(2, "0");
  const mm = dateObj.getMinutes().toString().padStart(2, "0");
  const ss = dateObj.getSeconds().toString().padStart(2, "0");
  return `${HH}:${mm}:${ss}`;
};

/**
 * 提取標籤
 * 
 * @param text - 文字
 * @returns 標籤
 */
const extractTags: (text: string) => string[] = (text) => {
  const tags = text.match(/#[\p{L}\p{N}_]+/gimu)
  return tags?.map(tag => tag.replace('#', '')) ?? []
}

/**
 * 提取標籤和文字，回傳標籤部分和文字部分
 * 
 * @param text - 文字
 * @returns 標籤和文字
 */
const extractTagAndText: (text: string) => { tags: string[], text: string } = (text) => {
  const tags = text.match(/#[\p{L}\p{N}_]+/gimu)
  const finalText = text.replace(/#[\p{L}\p{N}_]+/gimu, '')
  return {
    tags: tags?.map(tag => tag.replace('#', '')) ?? [],
    text: finalText
  }
}

/**
 * 取得有效的結束日
 * 
 * @param endDay - 結束日
 * @param date - 日期
 * @returns 有效的結束日
 */
const getValidEndDayWithinDate: (endDay: number, date?: Date) => number = (endDay, date) => {
  date = getDateFromIsoString(date) ?? new Date();
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return endDay > lastDay ? lastDay : endDay;
}

/**
 * 取得當月的特定日期的日期(如果日超過當月最後一天，則回傳當月最後一天)
 * 
 * @param endDay - 結束日
 * @param date - 日期
 * @returns 日期
 */
const getDateByEndDayWithinDate: (endDay: number, date?: Date) => Date = (endDay, date) => {
  date = getDateFromIsoString(date) ?? new Date();
  const validEndDay = getValidEndDayWithinDate(endDay, date);
  return new Date(date.getFullYear(), date.getMonth(), validEndDay);
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @param millis - 毫秒
 * @returns 日期
 */
const getDateAddMillis: (date: Date, millis: number) => Date = (date, millis) => {
  const normalizedDate = getDateFromIsoString(date);
  if (!normalizedDate) {
    console.error('getDateAddMillis: invalid date', date);
    return date;
  }
  const newDate = new Date(normalizedDate);
  newDate.setMilliseconds(newDate.getMilliseconds() + millis);
  return newDate;
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @param days - 天數
 * @returns 日期
 */
const getDateAddDays: (date: Date, days: number) => Date = (date, days) => {
  const normalizedDate = getDateFromIsoString(date);
  if (!normalizedDate) {
    console.error('getDateAddDays: invalid date', date);
    return date;
  }
  const newDate = new Date(normalizedDate);
  newDate.setDate(newDate.getDate() + days);
  return newDate;
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @param months - 月份
 * @returns 日期
 */
const getDateAddMonths: (date: Date, months: number) => Date = (date, months) => {
  const normalizedDate = getDateFromIsoString(date);
  if (!normalizedDate) {
    console.error('getDateAddMonths: invalid date', date);
    return date;
  }
  const endDay = normalizedDate.getDate();
  const startDateOfMonth = new Date(normalizedDate.getFullYear(), normalizedDate.getMonth() + months, 1);
  return getDateByEndDayWithinDate(endDay, startDateOfMonth);
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @returns 日期
 */
const getStartOfDate: (date?: Date) => Date = (date) => {
  date = getDateFromIsoString(date) ?? new Date();
  const newDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return newDate;
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @returns 日期
 */
const getEndOfDate: (date?: Date) => Date = (date) => {
  date = getDateFromIsoString(date) ?? new Date();
  const newDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return getDateAddMillis(newDate, -1);
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @returns 日期
 */
const getStartDateOfMonth: (date?: Date) => Date = (date) => {
  date = getDateFromIsoString(date) ?? new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @returns 日期
 */
const getEndDateOfMonth: (date?: Date) => Date = (date) => {
  date = getDateFromIsoString(date) ?? new Date();
  return getEndOfDate(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

/**
 * 取得日期
 * 
 * @param date - 日期
 * @returns 日期
 */
const getEndDateOfYear: (date?: Date) => Date = (date) => {
  date = getDateFromIsoString(date) ?? new Date();
  return getEndOfDate(new Date(date.getFullYear(), 11, 31));
}

/**
 * 判斷日期是否在之前
 * 
 * @param date1 - 日期1
 * @param date2 - 日期2
 * @returns 是否在之前
 */
const isBefore: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
  const normalizedDate1 = getDateFromIsoString(date1);
  const normalizedDate2 = getDateFromIsoString(date2);
  if (!normalizedDate1 || !normalizedDate2) return false;
  return normalizedDate1 < normalizedDate2;
}

/**
 * 判斷日期是否在之後
 * 
 * @param date1 - 日期1
 * @param date2 - 日期2
 * @returns 是否在之後
 */
const isAfter: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
  const normalizedDate1 = getDateFromIsoString(date1);
  const normalizedDate2 = getDateFromIsoString(date2);
  if (!normalizedDate1 || !normalizedDate2) return false;
  return normalizedDate1 > normalizedDate2;
}

/**
 * 判斷日期是否在之間
 * 
 * @param date - 日期
 * @param start - 起始日期
 * @param end - 結束日期
 * @param contains - 是否包含起始日期和結束日期
 * @returns 是否在之間
 */
const isBetween: (date: Date, start: Date, end: Date, contains: boolean) => boolean = (date, start, end, contains = false) => {
  if (contains) {
    return !isBefore(date, start) && !isAfter(date, end);
  } else {
    return isAfter(date, start) && isBefore(date, end);
  }
}

/**
 * 判斷日期是否相同
 * 
 * @param date1 - 日期1
 * @param date2 - 日期2
 * @returns 是否相同
 */
const isSameDate: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
  const normalizedDate1 = getDateFromIsoString(date1);
  const normalizedDate2 = getDateFromIsoString(date2);
  if (!normalizedDate1 || !normalizedDate2) return false;
  return normalizedDate1.getFullYear() === normalizedDate2.getFullYear() &&
      normalizedDate1.getMonth() === normalizedDate2.getMonth() &&
      normalizedDate1.getDate() === normalizedDate2.getDate();
}

/**
 * 判斷日期是否在同個月份
 * 
 * @param date1 - 日期1
 * @param date2 - 日期2
 * @returns 是否在同個月份
 */
const isSameMonth: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
  const normalizedDate1 = getDateFromIsoString(date1);
  const normalizedDate2 = getDateFromIsoString(date2);
  if (!normalizedDate1 || !normalizedDate2) return false;
  return normalizedDate1.getFullYear() === normalizedDate2.getFullYear() &&
      normalizedDate1.getMonth() === normalizedDate2.getMonth();
}

/**
 * 取得日期之間的天數
 * 
 * @param from - 起始日期
 * @param to - 結束日期
 * @returns 天數
 */
const daysBetween: (from: Date, to: Date) => number = (from, to) => {
  const normalizedFrom = getDateFromIsoString(from);
  const normalizedTo = getDateFromIsoString(to);
  if (!normalizedFrom || !normalizedTo) return 0;
  const fromDate = new Date(normalizedFrom.getFullYear(), normalizedFrom.getMonth(), normalizedFrom.getDate());
  const toDate = new Date(normalizedTo.getFullYear(), normalizedTo.getMonth(), normalizedTo.getDate());
  return Math.floor(Math.abs((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)));
}

/**
 * 取得日期之間的天數（包含起始日期和結束日期）
 * 
 * @param from - 起始日期
 * @param to - 結束日期
 * @returns 天數
 */
const daysBetweenContains: (from: Date, to: Date) => number = (from, to) => {
  return daysBetween(from, to) + 1;
}

/**
 * 取得日期（不包含時區資訊）
 * 
 * @param date - 日期
 * @returns 日期
 */
const getDateWithoutTZ: (date?: Date) => Date = (date) => {
  // 將 Date 轉換成 UTC 時間，並且去除時區資訊
  date = getDateFromIsoString(date) ?? new Date();
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()));
}

/**
 * 取得日期（包含時區資訊）
 * 
 * @param date - 日期
 * @returns 日期
 */
const getDateWithLocalTZ: (date?: Date) => Date = (date) => {
  // 將 Date 以 UTC 時間建立，並且附加上時區資訊作為本地時間
  date = getDateFromIsoString(date) ?? new Date();
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
}

/**
 * 將 ISO 字串轉換為日期
 * 
 * @param isoString - 日期字串
 * @returns 日期
 */
const getDateFromIsoString: (isoString?: string | Date | null) => Date | null | undefined = (isoString) => {
  if (!isoString) return null;
  if (isoString instanceof Date) return isoString;
  try {
    return new Date(isoString);
  } catch (error) {
    console.error('getDateFromIsoString', error);
    return null;
  }
}

/**
 * 取得日期時段（早上、中午、晚上、晚上）
 * 
 * @param date - 日期
 * @returns 時段
 */
const getDateSegment: (date: Date) => 'morning' | 'afternoon' | 'evening' | 'night' = (date) => {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 24) return 'evening';
  return 'night';
}

/**
 * 取得預設匯率
 * 
 * @param exRateMap - 匯率資料
 * @param from - 來源貨幣
 * @param to - 目標貨幣
 * @returns 匯率
 */
const getDefaultRate: (exRateMap: { [key: string]: number }, from: string, to: string) => number = (exRateMap, from, to) => {
  if (from === to) return 1;
  const USD_FROM = exRateMap[`USD${from}`] ?? 1;
  const USD_TO = exRateMap[`USD${to}`] ?? 1;
  try {
    return 1 / USD_FROM * USD_TO;
  } catch (error) {
    console.error('getDefaultRate', error);
    return 1;
  }
}

export {
  imageMap,
  formatAmount,
  formatDecimal,
  formatFileSize,
  formatYYYYText,
  formatYYYYMMDDEEEEText,
  formatYYYYMMDDEEEEHHmmText,
  formatYYYYMMDDHHmmssText,
  formatYYYYMMDDText,
  formatYYYYMMText,
  formatMMText,
  formatMMDDText,
  formatHHmmssText,
  extractTags,
  extractTagAndText,
  getValidEndDayWithinDate,
  getDateByEndDayWithinDate,
  getDateAddMillis,
  getDateAddDays,
  getDateAddMonths,
  getStartOfDate,
  getEndOfDate,
  getStartDateOfMonth,
  getEndDateOfMonth,
  getEndDateOfYear,
  isBefore,
  isAfter,
  isBetween,
  isSameDate,
  isSameMonth,
  daysBetween,
  daysBetweenContains,
  getDateWithoutTZ,
  getDateWithLocalTZ,
  getDateFromIsoString,
  getDateSegment,
  getDefaultRate
}