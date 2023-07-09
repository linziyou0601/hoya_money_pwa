import ChartDataInterface from "~/models/chart_data_interface";
import TxnDetailBalance from "~/models/db/txn_detail_balance";

export default interface RangedTxnInfoInterface {
    getName: () => string
    getPeriod: () => { start: Date, end: Date }
    getPrevPeriod: (currentStart: Date) => { start: Date, end: Date }
    getNextPeriod: (currentEnd: Date) => { start: Date, end: Date }
    getTxnDetailBalanceList: (locale: string, start?: Date, end?: Date) => TxnDetailBalance[]
    getTxnDetailBalanceChartData: (locale: string, start?: Date, end?: Date) => ChartDataInterface
}