import TxnDetail from "~/models/db/txn_detail";

export default interface TxnDetailBalance {
  id: string,
  txnDetail: TxnDetail,
  datetime: Date,
  balance: number,
  revenue: number,
  expense: number,
  transferIn: number,
  transferOut: number,
  currencySymbol: string
  dateText: string
}
