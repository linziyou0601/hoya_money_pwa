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
const currencyTextFilter: (currencyItems: CurrencyItem[], value: string) => string = (currencyItems, value) => {
    const found = currencyItems.find((item) => item.value === value);
    return `${found?.emoji ?? ""} ${found?.value ?? ""}`;
}
const _amountTextFilter: (value: number) => number = (value: number) => {
    return parseFloat(value.toFixed(2));
};
const thousandTextFilter: (value: number) => string = (value: number) => {
    return _amountTextFilter(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};
const percentageTextFilter: (value: number) => string = (value: number) => {
    return `${parseFloat((value * 100).toFixed(2))}`;
};
const yyyyMMddTextFilter: (date?: Date | null) => string = (date) => {
    const dateObj = date ?? new Date();
    const yyyy = dateObj.getFullYear().toString().padStart(4, "0");
    const MM = (dateObj.getMonth() + 1).toString().padStart(2, "0");
    const dd = dateObj.getDate().toString().padStart(2, "0");
    return `${yyyy}/${MM}/${dd}`;
};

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

const isBefore: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1 < date2;
}

const isBeforeDate: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1.getFullYear() < date2.getFullYear() ||
        (date1.getFullYear() === date2.getFullYear() && date1.getMonth() < date2.getMonth()) ||
        (date1.getFullYear() === date2.getFullYear() && date1.getMonth() === date2.getMonth() && date1.getDate() < date2.getDate());
}

const isAfter: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1 > date2;
}

const isAfterDate: (date1?: Date, date2?: Date) => boolean = (date1, date2) => {
    if (!date1 || !date2) return false;
    return date1.getFullYear() > date2.getFullYear() ||
        (date1.getFullYear() === date2.getFullYear() && date1.getMonth() > date2.getMonth()) ||
        (date1.getFullYear() === date2.getFullYear() && date1.getMonth() === date2.getMonth() && date1.getDate() > date2.getDate());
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

export default {
    // Text Filter
    accountGroupTextFilter,
    categoryGroupTextFilter,
    projectGroupTextFilter,
    currencyTextFilter,
    percentageTextFilter,
    yyyyMMddTextFilter,
    thousandTextFilter,
    // Function
    getValidEndDayWithinDate,
    getDateByEndDayWithinDate,
    getDateAddMillis,
    getDateAddDays,
    getStartOfDate,
    getEndOfDate,
    isBefore,
    // isBeforeDate,
    isAfter,
    // isAfterDate,
    isSameDate,
    isSameMonth,
}