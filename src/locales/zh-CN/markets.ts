/** 市場的名稱與代號的寫法，內建的資料源的實作的名稱與說明 */

/** 這個領域的字 */
export default {
  crypto: '加密货币',
  cryptoHint: '二到十个大写的英文字母或数字',
  declaredHint: '符合 {symbol} 的写法',
  fiat: '法定货币',
  fiatHint: '三个大写的英文字母',
  tw: '台湾股市',
  twHint: '四到六个数字或大写的英文字母，指数以 ^ 开头',
  us: '美国股市',
  usHint: '大写的英文字母开头，后面最多五个大写的英文字母或句点，指数以 ^ 开头',
  plugs: {
    frankfurter: { name: 'Frankfurter', note: '各国央行公布的汇率' },
    twse: { name: '证交所', note: '台湾证券交易所上市股票每天的价格与 K 线' },
    cnyes: { name: '钜亨', note: '台湾与美国的股票、指数的价格与 K 线' },
    finmind: { name: 'FinMind', note: '台湾上市柜股票与指数每天的价格与 K 线，密钥选填' },
    alphavantage: { name: 'Alpha Vantage', note: '用自己的密钥查询美国股票每天的价格与 K 线' },
    binance: { name: 'Binance', note: '加密货币的价格与 K 线，USDT 当成美元' },
    coinbase: { name: 'Coinbase', note: '加密货币以美元计的价格与 K 线' },
    kraken: { name: 'Kraken', note: '加密货币以美元计的价格与最近两年的 K 线' },
    coingecko: { name: 'CoinGecko', note: '加密货币最近一年以美元计的价格' },
  },
}
