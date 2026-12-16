/** 百科的市場：價格與 K 線 */

/** 這個領域的字 */
export default {
  name: 'Markets',
  page: {
    name: 'Prices and candles',
    note: 'Rates, prices, candles and signals',
    p1: {
      title: 'Rates and candles',
      text: 'Every unit with a price is listed here with today’s price and its candles. Switch between daily, weekly and monthly candles, and turn on moving averages, Bollinger bands, RSI, MACD or KD, all worked out by lenses. The unit’s technical signals are listed at the bottom.',
      marks: 'Pick a unit\nToday’s price\nWeekly candles',
    },
    p2: {
      title: 'The conversion route',
      text: 'The units a unit passes through on its way to the home unit, drawn as a route.',
      marks: 'Each stop on the route',
      more: 'Each unit follows its pricing down the route, and the two are divided at the first stop both can reach, which gives the price between them.',
    },
  },
}
