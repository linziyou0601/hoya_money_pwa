export default class TimePickerData {
    hour: number;
    minute: number;
    second: number;
    submit?: (data: TimePickerData) => void;

    constructor(hour: number, minute: number, second: number) {
        this.hour = hour;
        this.minute = minute;
        this.second = second;
    }

    withHour: (hour: number) => TimePickerData = (hour) => {
        this.hour = hour;
        return this;
    }

    withMinute: (minute: number) => TimePickerData = (minute) => {
        this.minute = minute;
        return this;
    }

    withSecond: (second: number) => TimePickerData = (second) => {
        this.second = second;
        return this;
    }

    withSubmit: (submit: (data: TimePickerData) => void) => TimePickerData = (submit) => {
        this.submit = submit;
        return this;
    }

}