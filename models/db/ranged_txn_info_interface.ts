import TxnDetailBalance from "~/models/db/txn_detail_balance";

export default interface RangedTxnInfoInterface {
    getName: () => string
    getPeriod: () => { start: Date, end: Date }
    getPrevPeriod: (currentStart: Date) => { start: Date, end: Date }
    getNextPeriod: (currentEnd: Date) => { start: Date, end: Date }
    getTxnDetailsByDate: (locale: string, start?: Date, end?: Date) => TxnDetailBalance[]
}