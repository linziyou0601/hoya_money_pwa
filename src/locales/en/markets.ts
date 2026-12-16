/** 市場的名稱與代號的寫法，內建的資料源的實作的名稱與說明 */

/** 這個領域的字 */
export default {
  crypto: 'Crypto',
  cryptoHint: 'Two to ten uppercase letters or digits',
  declaredHint: 'a match for {symbol}',
  fiat: 'Fiat currency',
  fiatHint: 'Three uppercase letters',
  tw: 'Taiwan stocks',
  twHint: 'Four to six digits or uppercase letters; indexes start with ^',
  us: 'US stocks',
  usHint:
    'An uppercase letter followed by up to five uppercase letters or periods; indexes start with ^',
  plugs: {
    frankfurter: { name: 'Frankfurter', note: 'Exchange rates published by central banks' },
    twse: {
      name: 'TWSE',
      note: 'Daily prices and candles of stocks listed on the Taiwan Stock Exchange',
    },
    cnyes: { name: 'Anue', note: 'Prices and candles of Taiwan and US stocks and indexes' },
    finmind: {
      name: 'FinMind',
      note: 'Daily prices and candles of Taiwan listed and OTC stocks and indexes; key optional',
    },
    alphavantage: {
      name: 'Alpha Vantage',
      note: 'Daily prices and candles of US stocks with your own key',
    },
    binance: { name: 'Binance', note: 'Crypto prices and candles, counting USDT as US dollars' },
    coinbase: { name: 'Coinbase', note: 'Crypto prices and candles in US dollars' },
    kraken: {
      name: 'Kraken',
      note: 'Crypto prices in US dollars and candles from the last two years',
    },
    coingecko: { name: 'CoinGecko', note: 'Crypto prices in US dollars from the last year' },
  },
}
