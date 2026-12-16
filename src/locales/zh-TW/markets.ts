/** 市場的名稱與代號的寫法，內建的資料源的實作的名稱與說明 */

/** 這個領域的字 */
export default {
  crypto: '加密貨幣',
  cryptoHint: '二到十個大寫的英文字母或數字',
  declaredHint: '符合 {symbol} 的寫法',
  fiat: '法定貨幣',
  fiatHint: '三個大寫的英文字母',
  tw: '台灣股市',
  twHint: '四到六個數字或大寫的英文字母，指數以 ^ 開頭',
  us: '美國股市',
  usHint: '大寫的英文字母開頭，後面最多五個大寫的英文字母或句點，指數以 ^ 開頭',
  plugs: {
    frankfurter: { name: 'Frankfurter', note: '各國央行公布的匯率' },
    twse: { name: '證交所', note: '台灣證券交易所上市股票每天的價格與 K 線' },
    cnyes: { name: '鉅亨', note: '台灣與美國的股票、指數的價格與 K 線' },
    finmind: { name: 'FinMind', note: '台灣上市櫃股票與指數每天的價格與 K 線，金鑰選填' },
    alphavantage: { name: 'Alpha Vantage', note: '用自己的金鑰問美國股票每天的價格與 K 線' },
    binance: { name: 'Binance', note: '加密貨幣的價格與 K 線，USDT 當成美元' },
    coinbase: { name: 'Coinbase', note: '加密貨幣以美元計的價格與 K 線' },
    kraken: { name: 'Kraken', note: '加密貨幣以美元計的價格與最近兩年的 K 線' },
    coingecko: { name: 'CoinGecko', note: '加密貨幣最近一年以美元計的價格' },
  },
}
