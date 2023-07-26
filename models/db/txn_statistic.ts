import TxnDetail from "~/models/db/eo/txn_detail";
import TxnInfoInterface from "~/models/db/txn_info_interface";

export default interface TxnStatistic {
  id: string,
  txnInfo: TxnInfoInterface,
  datetime: Date,
  balance: number,
  revenue: number,
  expense: number,
  transferIn: number,
  transferOut: number,
  currencySymbol: string
  dateText: string
}
