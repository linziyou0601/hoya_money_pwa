export default interface ReportGroupInterface {
    id?: string | null;
    name: string;
    colorType: 'green' | 'red' | 'blue' | 'yellow';
    children: ReportGroupInterface[];
}