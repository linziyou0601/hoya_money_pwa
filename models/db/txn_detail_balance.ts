import TxnDetail from "~/models/db/txn_detail";

export default interface TxnDetailBalance {
    txnDetails: TxnDetail[],
    balance: number,
    currencyWithBalance: string
    dateText: string
  }
