export default interface TimePickerInterface {
    hour: number;
    minute: number;
    second: number;
    submit?: ({ hour, minute, second }: { hour: number, minute: number, second: number }) => void;
}