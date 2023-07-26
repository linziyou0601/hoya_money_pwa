import ChartDataInterface from "~/models/chart_data_interface";
import TxnStatistic from "~/models/db/txn_statistic";

export default interface RangedTxnInfoInterface {
    getName: () => string
    getPeriod: () => { start: Date, end: Date }
    getPrevPeriod: (currentStart: Date) => { start: Date, end: Date }
    getNextPeriod: (currentEnd: Date) => { start: Date, end: Date }
    getTxnStatisticList: (locale: string, start?: Date, end?: Date) => TxnStatistic[]
    getTxnStatisticChartData: (locale: string, start?: Date, end?: Date) => ChartDataInterface
}