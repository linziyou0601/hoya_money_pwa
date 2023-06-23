export default class DatePickerData {
    year: number;
    month: number;
    day: number;
    submit?: (data: DatePickerData) => void;

    constructor(year: number, month: number, day: number) {
        this.year = year;
        this.month = month;
        this.day = day;
    }

    withYear: (year: number) => DatePickerData = (year) => {
        this.year = year;
        return this;
    }

    withMonth: (month: number) => DatePickerData = (month) => {
        this.month = month;
        return this;
    }

    withDay: (day: number) => DatePickerData = (day) => {
        this.day = day;
        return this;
    }

    withSubmit: (submit: (data: DatePickerData) => void) => DatePickerData = (submit) => {
        this.submit = submit;
        return this;
    }
}