export default interface DatePickerInterface {
    year: number;
    month: number;
    day: number;
    submit?: ({ year, month, day }: { year: number, month: number, day: number }) => void;
}