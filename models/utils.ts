import JsonDataBundle from "~/models/json_data_bundle";
import AccountGroupItem from "~/models/account_group_item";
import GroupItem from "~/models/group_item";
import CurrencyItem from "~/models/currency_item";

// ---------------------------------------- Text Filter ----------------------------------------
const accountGroupTextFilter: (accountGroupItems: AccountGroupItem[], value: string) => string = (accountGroupItems, value) => {
    const found = accountGroupItems.find((item) => item.value === value);
    return found?.text ?? "";
};
const categoryGroupTextFilter: (categoryGroupItems: GroupItem[], value: string) => string = (categoryGroupItems, value) => {
    const found = categoryGroupItems.find((item) => item.value === value);
    return found?.text ?? "";
};
const projectGroupTextFilter: (projectGroupItems: GroupItem[], value: string) => string = (projectGroupItems, value) => {
    const found = projectGroupItems.find((item) => item.value === value);
    return found?.text ?? "";
};
const periodicGroupTextFilter: (periodicGroupItems: GroupItem[], value: string) => string = (periodicGroupItems, value) => {
    const found = periodicGroupItems.find((item) => item.value === value);
    return found?.text ?? "";
};
const currencyTextFilter: (currencyItems: CurrencyItem[], value: string) => string = (currencyItems, value) => {
    const found = currencyItems.find((item) => item.value === value);
    return `${found?.emoji ?? ""} ${found?.value ?? ""}`;
}
const _amountTextFilter: (value: number | string) => number = (value) => {
    if (typeof value === "string") value = parseFloat(value.replace(/,/g, ''));
    return parseFloat(value.toFixed(2));
};
const thousandTextFilter: (value: number | string) => string = (value) => {
    return _amountTextFilter(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};
const metricPrefixFilter: (value: number) => string = (value) => {
    if (value === 0) return '0';
    if (value < 100000) return thousandTextFilter(value);

    const exp = Math.floor(Math.log(Math.abs(value)) / Math.log(1000));
    const prefixes = ['', 'K', 'M', 'B'];
    if (exp <= 3) return thousandTextFilter(value / Math.pow(1000, exp)) + prefixes[exp];
    else return thousandTextFilter(value / 1000000000000) + 'T';
};
const getChartNumBase: (num: number) => number = (num) => {
    return Math.pow(10, (Math.round(Math.abs(num)).toString().length - 1));
}
const currencySymbolTextFilter: (currency: string) => string = (currency) => {
    return JsonDataBundle.currencyItemMap[currency]?.symbol_native ?? "";
}
const currencyWithAmountTextFilter: (currency: string, value: number | string) => string = (currency, value) => {
    return `${JsonDataBundle.currencyItemMap[currency]?.symbol_native} ${thousandTextFilter(value)}`
}
const percentageTextFilter: (value: number) => string = (value: number) => {
    return `${parseFloat((value * 100).toFixed(2))}`;
};
const yyyyTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    return dateObj.getFullYear().toString().padStart(4, "0");
};
const yyyyMMddEEEETextFilter: (locale: string, date?: Date | null) => string = (locale, date) => {
    const dateObj = date ?? new Date();
    const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    const dd = dateObj.getDate().toString().padStart(2, "0");
    const EEEE = dateObj.toLocaleString(locale, { weekday: 'long' });
    return `${yyyy}/${MM}/${dd} ${EEEE}`;
};
const yyyyMMddEEEEHHmmTextFilter: (locale: string, date?: Date | null) => string = (locale, date) => {
    const dateObj = date ?? new Date();
    const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    const dd = dateObj.getDate().toString().padStart(2, "0");
    const EEEE = dateObj.toLocaleString(locale, { weekday: 'long' });
    const HH = dateObj.getHours().toString().padStart(2, "0");
    const mm = dateObj.getMinutes().toString().padStart(2, "0");
    return `${yyyy}/${MM}/${dd} ${EEEE} ${HH}:${mm}`;
};
const yyyyMMddHHmmssTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    const dd = dateObj.getDate().toString().padStart(2, "0");
    const HH = dateObj.getHours().toString().padStart(2, "0");
    const mm = dateObj.getMinutes().toString().padStart(2, "0");
    const ss = dateObj.getSeconds().toString().padStart(2, "0");
    return `${yyyy}/${MM}/${dd} ${HH}:${mm}:${ss}`;
};
const yyyyMMddTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    const dd = dateObj.getDate().toString().padStart(2, "0");
    return `${yyyy}/${MM}/${dd}`;
};
const yyyyMMTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    return `${yyyy}/${MM}`;
};
const MMTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    return `${MM}`;
};
const MMddTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    const dd = dateObj.getDate().toString().padStart(2, "0");
    return `${MM}/${dd}`;
};
const HHmmssTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const HH = dateObj.getHours().toString().padStart(2, "0");
    const mm = dateObj.getMinutes().toString().padStart(2, "0");
    const ss = dateObj.getSeconds().toString().padStart(2, "0");
    return `${HH}:${mm}:${ss}`;
};
const periodKeyTextFilter: (start: Date, end: Date) => string = (start, end) => {
    return `${yyyyMMddTextFilter(start)}-${yyyyMMddTextFilter(end)}`;
}

// ---------------------------------------- Style ----------------------------------------
const getAmountColorByGroup: (group: string) => string = (group) => {
    return (group === '收入') ? "text-amount-green" : (group === '支出') ? "text-amount-red" : "text-amount-blue";
}
const getAmountBiColorByAmount: (value: number) => string = (value) => {
    return (value >= 0) ? "text-amount-blue" : "text-amount-red";
}
const getAmountColorByAmount: (value: number) => string = (value) => {
    return (value > 0) ? "text-amount-green" : (value < 0) ? "text-amount-red" : "text-amount-blue";
}
const getAmountTagColorByAmount: (value: number) => string = (value) => {
    return (value > 0) ? "tag-green" : (value < 0) ? "tag-red" : "tag-blue";
}
const darkenColor: (color: string, amount: number) => string = (color, amount) => {
    // Convert hex to rgba if the input is in hex format
    if (color[0] === '#') {
        const hexColor = color.slice(1);
        const r = parseInt(hexColor.slice(0, 2), 16);
        const g = parseInt(hexColor.slice(2, 4), 16);
        const b = parseInt(hexColor.slice(4, 6), 16);
        color = `rgba(${r}, ${g}, ${b}, 1)`;
    }

    // Extract the RGBA components
    const rgbaRegex = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/;
    const matches = color.match(rgbaRegex);
    if (!matches) {
        console.error('Invalid color format. Please provide a valid hex or rgba color.');
        return color;
    }

    let [, r, g, b, a] = matches.map(Number);

    // Clamp the values to [0, 255]
    r = Math.max(0, Math.min(255, r - amount));
    g = Math.max(0, Math.min(255, g - amount));
    b = Math.max(0, Math.min(255, b - amount));

    // Reconstruct the color
    if (typeof a !== 'undefined') {
        a = Math.max(0, Math.min(1, a));
        return `rgba(${r}, ${g}, ${b}, ${a})`;
    }

    // If no alpha value, return hex format
    const toHex = (c: number) => c.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// ---------------------------------------- Function ----------------------------------------
const getValidEndDayWithinDate: (endDay: number, date?: Date) => number = (endDay, date) => {
    date ??= new Date();
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    return endDay > lastDay ? lastDay : endDay;
}

const getDateByEndDayWithinDate: (endDay: number, date?: Date) => Date = (endDay, date) => {
    date ??= new Date();
    const validEndDay = getValidEndDayWithinDate(endDay, date);
    return new Date(date.getFullYear(), date.getMonth(), validEndDay);
}

const getDateAddMillis: (date: Date, millis: number) => Date = (date, millis) => {
    const newDate = new Date(date);
    newDate.setMilliseconds(newDate.getMilliseconds() + millis);
    return newDate;
}

const getDateAddDays: (date: Date, days: number) => Date = (date, days) => {
    const newDate = new Date(date);
    newDate.setDate(newDate.getDate() + days);
    return newDate;
}

const getDateAddMonths: (date: Date, months: number) => Date = (date, months) => {
    const endDay = date.getDate();
    const startDateOfMonth = new Date(date.getFullYear(), date.getMonth() + months, 1);
    return getDateByEndDayWithinDate(endDay, startDateOfMonth);
}

const getStartOfDate: (date?: Date) => Date = (date) => {
    date ??= new Date();
    const newDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return newDate;
}

const getEndOfDate: (date?: Date) => Date = (date) => {
    date ??= new Date();
    const newDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return getDateAddMillis(newDate, -1);
}

const getStartDateOfMonth: (date?: Date) => Date = (date) => {
    date ??= new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

const getEndDateOfMonth: (date?: Date) => Date = (date) => {
    date ??= new Date();
    return getEndOfDate(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

const getEndDateOfYear: (date?: Date) => Date = (date) => {
    date ??= new Date();
    return getEndOfDate(new Date(date.getFullYear(), 11, 31));
}

const isBefore: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1 < date2;
}

const isAfter: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1 > date2;
}

const isSameDate: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1.getFullYear() === date2.getFullYear() &&
        date1.getMonth() === date2.getMonth() &&
        date1.getDate() === date2.getDate();
}

const isSameMonth: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1.getFullYear() === date2.getFullYear() &&
        date1.getMonth() === date2.getMonth();
}

const daysBetween: (from: Date, to: Date) => number = (from, to) => {
    const fromDate = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const toDate = new Date(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.floor(Math.abs((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)));
}

const daysBetweenContains: (from: Date, to: Date) => number = (from, to) => {
    return daysBetween(from, to) + 1;
}

const getDateWithoutTZ: (date?: Date) => Date = (date) => {
    // 將 Date 轉換成 UTC 時間，並且去除時區資訊
    date ??= new Date();
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()));
}

const getDateWithLocalTZ: (date?: Date) => Date = (date) => {
    // 將 Date 以 UTC 時間建立，並且附加上時區資訊作為本地時間
    date ??= new Date();
    return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
}

const getRate: (exRateMap: { [key: string]: any }, from: string, to: string) => number = (exRateMap, from, to) => {
    if (from === to) return 1;
    const USD_FROM = exRateMap[`USD${from}`]?.['Exrate'] ?? 1;
    const USD_TO = exRateMap[`USD${to}`]?.['Exrate'] ?? 1;
    try {
        return 1 / USD_FROM * USD_TO;
    } catch (error) {
        return 1;
    }
}

// ---------------------------------------- Lazy Promise ----------------------------------------
const lazyPromise: <T>(func: () => T, timeout?: number) => Promise<T> = (func, timeout) => {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            try {
                resolve(func());
            } catch (error) {
                reject(error);
            }
        }, timeout ?? 0);
    });
}

// ---------------------------------------- Converter ----------------------------------------
const getFileName = (ext: string) => {
    const date = new Date();
    const yyyy = date.getFullYear().toString().padStart(4, "0");
    const MM = (date.getMonth() + 1).toString().padStart(2, "0");
    const dd = date.getDate().toString().padStart(2, "0");
    const HH = date.getHours().toString().padStart(2, "0");
    const mm = date.getMinutes().toString().padStart(2, "0");
    const ss = date.getSeconds().toString().padStart(2, "0");
    const fff = date.getMilliseconds().toString().padStart(3, "0");
    return `HoyaMoney${yyyy}${MM}${dd}_${HH}${mm}${ss}_${fff}.${ext}`;
}
const dataRowToCsvContent: (dataRow: any[]) => string = (dataRow) => {
    let csvContent = "";
    dataRow.forEach((dataRowArray) => {
        const dataRowString = dataRowArray.map((field: any) => `"${field}"`).join(",");
        csvContent += `${dataRowString}\r\n`;
    });
    return csvContent;
}

export default {
    // Text Filter
    accountGroupTextFilter,
    categoryGroupTextFilter,
    projectGroupTextFilter,
    periodicGroupTextFilter,
    currencyTextFilter,
    thousandTextFilter,
    metricPrefixFilter,
    getChartNumBase,
    currencySymbolTextFilter,
    currencyWithAmountTextFilter,
    percentageTextFilter,
    yyyyTextFilter,
    yyyyMMddEEEETextFilter,
    yyyyMMddEEEEHHmmTextFilter,
    yyyyMMddHHmmssTextFilter,
    yyyyMMddTextFilter,
    yyyyMMTextFilter,
    MMTextFilter,
    MMddTextFilter,
    HHmmssTextFilter,
    periodKeyTextFilter,
    // Style
    getAmountColorByGroup,
    getAmountBiColorByAmount,
    getAmountColorByAmount,
    getAmountTagColorByAmount,
    darkenColor,
    // Function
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
    isSameDate,
    isSameMonth,
    daysBetween,
    daysBetweenContains,
    getDateWithoutTZ,
    getDateWithLocalTZ,
    getRate,
    // lazyPromise,
    lazyPromise,
    // Converter
    getFileName,
    dataRowToCsvContent,
}