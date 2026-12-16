/** 內建的資料源的實作：每一份實作與它在表單裡的名稱、說明、網址與驗證的方式。同一個市場照這個順序問：法定貨幣 Frankfurter；台灣股市證交所、鉅亨、FinMind；美國股市與指數鉅亨、Alpha Vantage；加密貨幣 Binance、Coinbase、Kraken、CoinGecko */

import type { AuthKind, PlugListing } from '@/types/app'
import type { Plug } from '@/types/market'
import type { MessageKey, Translate } from '@/types/message'

import { alphavantage } from './plugs/alphavantage'
import { binance } from './plugs/binance'
import { cnyes } from './plugs/cnyes'
import { coinbase } from './plugs/coinbase'
import { coingecko } from './plugs/coingecko'
import { finmind } from './plugs/finmind'
import { frankfurter } from './plugs/frankfurter'
import { kraken } from './plugs/kraken'
import { twse } from './plugs/twse'

/** 每一份實作與它的名稱、說明、要不要網址與驗證的方式，照詢問的順序 */
const BUILTIN: Array<{
  plug: () => Plug
  name: MessageKey
  note: MessageKey
  url?: boolean
  auth?: AuthKind
}> = [
  {
    name: 'markets.plugs.frankfurter.name',
    note: 'markets.plugs.frankfurter.note',
    plug: frankfurter,
    url: true,
  },
  { name: 'markets.plugs.twse.name', note: 'markets.plugs.twse.note', plug: twse },
  { name: 'markets.plugs.cnyes.name', note: 'markets.plugs.cnyes.note', plug: cnyes },
  {
    auth: 'key',
    name: 'markets.plugs.finmind.name',
    note: 'markets.plugs.finmind.note',
    plug: finmind,
  },
  {
    auth: 'key',
    name: 'markets.plugs.alphavantage.name',
    note: 'markets.plugs.alphavantage.note',
    plug: alphavantage,
  },
  { name: 'markets.plugs.binance.name', note: 'markets.plugs.binance.note', plug: binance },
  { name: 'markets.plugs.coinbase.name', note: 'markets.plugs.coinbase.note', plug: coinbase },
  { name: 'markets.plugs.kraken.name', note: 'markets.plugs.kraken.note', plug: kraken },
  {
    name: 'markets.plugs.coingecko.name',
    note: 'markets.plugs.coingecko.note',
    plug: coingecko,
  },
]

/**
 * 內建的每一份實作。
 * @returns 每一份實作，照詢問的順序
 */
export function builtinPlugs(): Plug[] {
  return BUILTIN.map((b) => b.plug())
}

/**
 * 內建的每一份實作在表單裡的樣子：名稱與說明照語系。
 * @param say 一句字照語系換成字
 * @returns 每一份實作的鍵、名稱、說明、要不要網址與驗證的方式，照詢問的順序
 */
export function builtinListings(say: Translate): PlugListing[] {
  return BUILTIN.map(({ auth, name, note, plug, url }) => ({
    key: plug().key,
    name: say({ key: name }),
    note: say({ key: note }),
    ...(url ? { url } : {}),
    ...(auth ? { auth } : {}),
  }))
}
