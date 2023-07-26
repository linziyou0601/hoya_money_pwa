import TxnStatistic from "~/models/db/txn_statistic";
import TxnHeader from "~/models/db/eo/txn_header";

export default interface RangedTxnStatisticInterface {
  getTxnStatisticList: (
    locale: string,
    currency: string,
    cacheRateMap: { [key: string]: number },
    txnHeaders: TxnHeader[]
  ) => TxnStatistic[]
}