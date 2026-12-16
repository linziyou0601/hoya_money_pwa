/** K 線：可以選的一根多長、每一種畫幾根與向資料源問多久的日 K、K 棒與自己的買賣讀哪一個鏡頭、一開始開著的指標，與每一個指標鏡頭在 K 線上怎麼畫，名稱是語系的鍵 */

import type { Grain } from '@/types/lens'
import type { MessageKey } from '@/types/message'
import type { KlineIndicator } from '@/types/widgets'

/** 可以選的一根多長、每一種畫最後幾根、名稱的語系的鍵與向資料源問最後幾天的日 K：畫的根數再多四十根給指標先算，日 K 照一週有五天交易換成天數 */
export const KLINE_GRAINS: Array<[Grain, number, MessageKey, number]> = [
  ['day', 60, 'pages.panels.grains.day', 140],
  ['week', 26, 'pages.panels.grains.week', 462],
  ['month', 24, 'pages.panels.grains.month', 1948],
]

/** 一開始的一根多長 */
export const KLINE_GRAIN: Grain = 'week'

/** K 棒的鏡頭：每一根的開、高、低、收 */
export const KLINE_BARS: string = '@ind_bars'

/** 自己的買賣的鏡頭：持有的科目裡那個單位每一筆交易的數量，多了是買進、少了是賣出 */
export const KLINE_TRADES: string = '@ind_trades'

/** 一開始開著的指標：均線、成交量與 RSI */
export const KLINE_SHOWN: string[] = ['@ind_ma', '@ind_volume', '@ind_rsi']

/** 每一個指標：畫在主圖、成交量或副圖，鏡頭的哪幾欄是線，哪幾欄是 1 的那一根是記號 */
export const INDICATORS: KlineIndicator[] = [
  {
    lens: '@ind_ma',
    place: 'main',
    lines: [
      { column: 'ma5', hue: 'yellow', name: { key: 'pages.panels.ma', params: { n: 5 } } },
      { column: 'ma20', hue: 'violet', name: { key: 'pages.panels.ma', params: { n: 20 } } },
    ],
    marks: [
      {
        column: 'golden',
        hue: 'up',
        name: { key: 'pages.panels.marks.golden.name' },
        note: { key: 'pages.panels.marks.golden.note' },
      },
      {
        column: 'death',
        hue: 'down',
        name: { key: 'pages.panels.marks.death.name' },
        note: { key: 'pages.panels.marks.death.note' },
      },
    ],
  },
  {
    lens: '@ind_boll',
    place: 'main',
    lines: [
      { column: 'upper', hue: 'sky', name: { key: 'pages.panels.bandUpper' } },
      { column: 'lower', hue: 'sky', name: { key: 'pages.panels.bandLower' } },
    ],
    marks: [
      {
        column: 'breakout',
        hue: 'yellow',
        name: { key: 'pages.panels.marks.breakout.name' },
        note: { key: 'pages.panels.marks.breakout.note' },
      },
    ],
  },
  {
    lens: '@ind_volume',
    place: 'volume',
    lines: [{ column: 'v', hue: 'ink', name: { key: 'pages.panels.volume' } }],
    marks: [],
  },
  {
    lens: '@ind_rsi',
    place: 'panel',
    lines: [{ column: 'rsi', hue: 'sky', name: { key: 'pages.panels.rsi', params: { n: 14 } } }],
    marks: [
      {
        column: 'hot',
        hue: 'orange',
        name: { key: 'pages.panels.marks.hot.name' },
        note: { key: 'pages.panels.marks.hot.note' },
      },
      {
        column: 'cold',
        hue: 'sky',
        name: { key: 'pages.panels.marks.cold.name' },
        note: { key: 'pages.panels.marks.cold.note' },
      },
    ],
    range: [0, 100],
    bounds: [30, 70],
  },
  {
    lens: '@ind_macd',
    place: 'panel',
    lines: [
      { column: 'macd', hue: 'yellow', name: { key: 'pages.panels.macd' } },
      { column: 'sig', hue: 'violet', name: { key: 'pages.panels.macdSignal' } },
    ],
    marks: [],
  },
  {
    lens: '@ind_kd',
    place: 'panel',
    lines: [
      { column: 'k', hue: 'yellow', name: { key: 'pages.panels.kdK' } },
      { column: 'd', hue: 'violet', name: { key: 'pages.panels.kdD' } },
    ],
    marks: [],
    range: [0, 100],
    bounds: [20, 80],
  },
]
