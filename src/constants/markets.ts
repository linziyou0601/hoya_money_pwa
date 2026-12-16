/** 內建的資料源宣告的市場與 K 棒的長度 */

import type { BuiltinMarket } from '@/types/ledger'
import type { BarSpan, MarketDef } from '@/types/market'

/** K 棒一根多長，由短到長 */
export const BAR_SPANS: BarSpan[] = ['minute', 'hour', 'day', 'week', 'month']

/** 內建的市場：鍵、名稱、代號的寫法與說明，指數是以 ^ 開頭的代號 */
export const BUILTIN_MARKETS: Record<BuiltinMarket, MarketDef> = {
  crypto: {
    hint: { key: 'markets.cryptoHint' },
    key: 'crypto',
    name: { key: 'markets.crypto' },
    symbol: /^[A-Z0-9]{2,10}$/,
  },
  fiat: {
    hint: { key: 'markets.fiatHint' },
    key: 'fiat',
    name: { key: 'markets.fiat' },
    symbol: /^[A-Z]{3}$/,
  },
  tw: {
    hint: { key: 'markets.twHint' },
    key: 'tw',
    name: { key: 'markets.tw' },
    symbol: /^(?:\^[0-9A-Z]{2,8}|[0-9A-Z]{4,6})$/,
  },
  us: {
    hint: { key: 'markets.usHint' },
    key: 'us',
    name: { key: 'markets.us' },
    symbol: /^(?:\^[0-9A-Z]{2,8}|[A-Z][A-Z.]{0,5})$/,
  },
}
