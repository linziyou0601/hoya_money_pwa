import ReportGroupData from "~/models/db/report_group_data";

interface ReportCellDataInterface {
    amount: number;
    cellType: string;
    cellColor: string;
}

export default class ReportData {
    title: string = '';
    labels: string[] = [];
    rowTitleHierarchy: ReportGroupData = new ReportGroupData();
    rawData: ReportGroupData[] = [];
    tableData: ReportCellDataInterface[][] = [];
    showDepth: number = 0;
}
