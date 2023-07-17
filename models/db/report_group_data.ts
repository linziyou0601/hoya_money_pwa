import ReportGroupInterface from "~/models/db/report_group_interface";

export default class ReportGroupData implements ReportGroupInterface {
    id?: string | null;
    name: string = '';
    colorType: 'green' | 'red' | 'blue' | 'yellow' = 'yellow';
    children: ReportGroupData[] = [];
    childDepth: number = 0;
    amount: number = 0;
}