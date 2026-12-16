/** 內建的鏡頭：任何一本帳都能套用，式子裡只有每一本帳都有的東西與參數，名稱是語系的鍵；世界讀的、習慣、任務、成就卡與它讀的鏡頭、燈號與 K 線的指標 */

import type { BuiltinLens, Lens } from '@/types/lens'

import { CARDS, HELPERS } from './cards'
import { WHERES } from './lens'
import { COIN } from './world'

/** 內建的鏡頭：每一個的單位都是島嶼幣，識別以 @ 開頭，帳本裡存了識別相同的鏡頭時以帳本的為準 */
export const BUILTIN: BuiltinLens[] = [
  // 世界讀的：沒有用途，元件用識別選擇
  { id: '@netWorth', name: 'lenses.netWorth', where: WHERES.held(), take: 'worth()', in: COIN },
  {
    id: '@lands',
    name: 'lenses.lands',
    where: WHERES.held(),
    by: ['level', 'node', 'unit'],
    take: { c: 'cost()', w: 'worth()' },
    in: COIN,
  },
  {
    id: '@boats',
    name: 'lenses.boats',
    where: WHERES.pnl(),
    by: ['level', 'kind', 'month'],
    take: 'sum(amount)',
    in: COIN,
  },
  {
    id: '@worthMonthly',
    name: 'lenses.worthMonthly',
    where: WHERES.held(),
    by: ['month'],
    take: 'worth()',
    in: COIN,
  },
  {
    id: '@assetsMonthly',
    name: 'lenses.assetsMonthly',
    where: WHERES.held(),
    by: ['month', 'node', 'unit'],
    take: { w: 'worth()' },
    then: [{ pos: 'max(w, 0)' }],
    in: COIN,
  },
  {
    id: '@debtsMonthly',
    name: 'lenses.debtsMonthly',
    where: WHERES.held(),
    by: ['month', 'node', 'unit'],
    take: { w: 'worth()' },
    then: [{ neg: 'max(-w, 0)' }],
    in: COIN,
  },
  {
    id: '@flowMonthly',
    name: 'lenses.flowMonthly',
    where: WHERES.pnl(),
    by: ['month'],
    take: '-sum(amount)',
    in: COIN,
  },
  // 平均一個月的支出：最近一年的完整的月，不滿一年時是現有的完整的月
  {
    id: '@outAvg',
    name: 'lenses.outAvg',
    where: WHERES.spend(),
    by: ['month'],
    take: { o: 'abs(sum(amount))' },
    then: [
      { p: 'shift(o, 1)' },
      { k: 'times(p >= 0)' },
      { avg: 'if(k >= 12, mean(p, 12), cum(p) / k)' },
    ],
    in: COIN,
  },
  // 財務自由：淨值夠過幾個月，目標在配置裡
  {
    id: '@freedom',
    name: 'lenses.freedom',
    take: 'result("@netWorth") / result("@outAvg")',
    in: COIN,
  },
  {
    id: '@assets',
    name: 'lenses.assets',
    where: WHERES.held(),
    by: ['node', 'unit'],
    take: { w: 'worth()' },
    then: [{ pos: 'max(w, 0)' }],
    in: COIN,
  },
  {
    id: '@debts',
    name: 'lenses.debts',
    where: WHERES.held(),
    by: ['node', 'unit'],
    take: { w: 'worth()' },
    then: [{ neg: 'max(-w, 0)' }],
    in: COIN,
  },
  // 負債比：負的現值的合計除以正的現值的合計
  {
    id: '@debtRatio',
    name: 'lenses.debtRatio',
    take: 'result("@debts") / result("@assets")',
    in: COIN,
  },
  // 習慣
  {
    id: '@booked',
    name: 'lenses.booked',
    where: WHERES.held(),
    by: ['day'],
    take: 'count()',
    in: COIN,
  },
  {
    id: '@bookDays',
    name: 'lenses.bookDays',
    from: 'results',
    where: { lenses: ['@booked'] },
    take: 'count(result)',
    in: COIN,
  },
  {
    id: '@streakDays',
    name: 'lenses.streakDays',
    where: WHERES.held(),
    by: ['day'],
    take: { has: 'count() > 0' },
    then: [{ s: 'streak(has)' }],
    in: COIN,
  },
  { id: '@dueCount', name: 'lenses.dueCount', from: 'dues', take: 'entries()', in: COIN },
  {
    id: '@monthsPassed',
    name: 'lenses.monthsPassed',
    from: 'results',
    where: { shows: ['checkpoint'] },
    by: ['month'],
    take: 'count(passed)',
    in: COIN,
  },
  {
    id: '@bookedMonths',
    name: 'lenses.bookedMonths',
    from: 'results',
    where: { lenses: ['@booked'] },
    by: ['month'],
    take: 'count(result)',
    test: [['value >= 1', 'good']],
    in: COIN,
  },
  // 任務：每一期重新開始，成立過幾期是熟練
  {
    id: '@task_book',
    name: 'lenses.taskBook',
    badge: { base: 'circle', main: 'ph:pencil-simple', hue: 'sky' },
    from: 'results',
    where: { lenses: ['@booked'] },
    by: ['week'],
    take: 'count(result)',
    aim: 3,
    test: [['value >= aim', 'good']],
    show: 'task',
    in: COIN,
  },
  {
    id: '@task_realize',
    name: 'lenses.taskRealize',
    badge: { base: 'square', main: 'ph:stamp', hue: 'orange' },
    from: 'results',
    where: { lenses: ['@dueCount'] },
    by: ['month'],
    take: 'sum(result)',
    test: [['value == 0', 'good']],
    show: 'task',
    in: COIN,
  },
  {
    id: '@task_reconcile',
    name: 'lenses.taskReconcile',
    badge: { base: 'octagon', main: 'ph:scales', hue: 'teal' },
    from: 'results',
    where: { shows: ['checkpoint'] },
    by: ['month'],
    take: { n: 'count()', ok: 'count(passed)' },
    test: [['n >= 1 and ok == n', 'good']],
    show: 'task',
    in: COIN,
  },
  {
    id: '@task_budget',
    name: 'lenses.taskBudget',
    badge: { base: 'shield', main: 'ph:wallet', hue: 'blue' },
    from: 'results',
    where: { shows: ['budget'] },
    by: ['month'],
    take: { n: 'count()', ok: 'count(passed)' },
    test: [['n >= 1 and ok == n', 'good']],
    show: 'task',
    in: COIN,
  },
  {
    id: '@task_review',
    name: 'lenses.taskReview',
    badge: { base: 'hex', main: 'ph:magnifying-glass', hue: 'violet' },
    from: 'results',
    where: { lenses: ['@monthsPassed'] },
    by: ['year'],
    take: 'count(result)',
    aim: 12,
    test: [['value >= aim', 'good']],
    show: 'task',
    in: COIN,
  },
  {
    id: '@task_twelve',
    name: 'lenses.taskTwelve',
    badge: { base: 'pentagon', main: 'ph:calendar-dots', hue: 'green' },
    from: 'results',
    where: { lenses: ['@bookedMonths'] },
    by: ['year'],
    take: 'count(passed)',
    aim: 12,
    test: [['value >= aim', 'good']],
    show: 'task',
    in: COIN,
  },
  // 往來兩清：上個月底是正的、這個月底回到 0 的持有的科目有一個，這個月就成立
  {
    id: '@task_settle',
    name: 'lenses.taskSettle',
    badge: { base: 'diamond', main: 'ph:hand-arrow-down', hue: 'lime' },
    where: WHERES.held(),
    by: ['node', 'month'],
    take: { w: 'worth()' },
    then: [{ p: 'shift(w, 1)' }],
    test: [['p > 0 and w == 0', 'good']],
    show: 'task',
    in: COIN,
  },
  // 還款：這個月底的負債的合計比上個月底少
  {
    id: '@task_repay',
    name: 'lenses.taskRepay',
    badge: { base: 'gear', main: 'ph:key', hue: 'yellow' },
    from: 'results',
    where: { lenses: ['@debtsMonthly'] },
    by: ['month'],
    take: { d: 'sum(result)' },
    then: [{ p: 'shift(d, 1)' }],
    test: [['p > 0 and d < p', 'good']],
    show: 'task',
    in: COIN,
  },
  // 定期投入：這個月有一筆持有的科目之間的兌換
  {
    id: '@task_invest',
    name: 'lenses.taskInvest',
    badge: { base: 'burst', main: 'ph:plant', hue: 'green' },
    where: WHERES.exchange(),
    by: ['month'],
    take: 'count()',
    test: [['value >= 1', 'good']],
    show: 'task',
    in: COIN,
  },
  // 存下一成：這個月的結餘佔收入一成以上
  {
    id: '@task_save',
    name: 'lenses.taskSave',
    badge: { base: 'scallop', main: 'ph:piggy-bank', hue: 'pink' },
    where: WHERES.flow(),
    by: ['month'],
    take: { inc: 'sum(max(amount, 0))', net: 'sum(amount)' },
    then: [{ r: 'net / inc' }],
    test: [['r >= 0.1', 'good']],
    show: 'task',
    in: COIN,
  },
  {
    id: '@season',
    name: 'lenses.season',
    badge: { base: 'banner', main: 'ph:sailboat', hue: 'red' },
    from: 'results',
    where: { lenses: ['@task_book'] },
    by: ['year'],
    take: 'count(passed)',
    aim: 48,
    test: [['value >= aim', 'good']],
    show: 'task',
    in: COIN,
  },
  // 成就卡與它讀的鏡頭：有數字的目標值的達成一次，沒有的照級距分級
  ...HELPERS,
  ...CARDS.map((c) => c.lens),
  // 燈號：現在的狀態，有等級、會上下、不存；good 是增益，warning 以下是減益
  {
    id: '@sig_due',
    name: 'lenses.sigDue',
    from: 'dues',
    take: 'entries()',
    test: [
      ['value > 0', 'warning'],
      ['1', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  {
    id: '@sig_ebb',
    name: 'lenses.sigEbb',
    where: WHERES.held(),
    by: ['month'],
    take: { w: 'worth()' },
    then: [{ p: 'shift(w, 1)' }],
    test: [
      ['w < p', 'warning'],
      ['1', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  {
    id: '@sig_spend',
    name: 'lenses.sigSpend',
    where: WHERES.spend(),
    by: ['month'],
    take: { o: 'abs(sum(amount))' },
    then: [{ avg: 'mean(o, 6)' }],
    test: [
      ['o > avg * 1.2', 'warning'],
      ['1', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  // 槓桿倍數：資產除以淨值，高於 2 時負債超過資產的一半，淨值是負的時也是注意，淨值是 0 時沒有等級
  {
    id: '@sig_leverage',
    name: 'lenses.sigLeverage',
    take: { a: 'result("@assets")', n: 'result("@netWorth")' },
    then: [{ x: 'a / n' }],
    test: [
      ['n < 0 or x > 2', 'warning'],
      ['x <= 2', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  // 收入的波動：最近一年完整的月裡收入最少的一個月除以平均，不到七成五是注意，不滿一年時沒有等級
  {
    id: '@sig_dip',
    name: 'lenses.sigDip',
    where: WHERES.income(),
    by: ['month'],
    take: { i: 'abs(sum(amount))' },
    then: [{ p: 'shift(i, 1)' }, { dip: 'lowest(p, 12) / mean(p, 12)' }],
    test: [
      ['dip < 0.75', 'warning'],
      ['dip >= 0.75', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  // K 線的指標：帶單位的參數，讀那個單位的 K 棒、一根一段；市場那一頁照選的單位求值，那幾欄畫成 K 棒、線、副圖與記號
  {
    id: '@ind_bars',
    name: 'lenses.indBars',
    ...unitBars({ o: 'open', h: 'high', l: 'low', c: 'close' }),
    show: 'kline',
    in: COIN,
  },
  {
    id: '@ind_volume',
    name: 'lenses.indVolume',
    ...unitBars({ v: 'volume' }),
    show: 'kline',
    in: COIN,
  },
  {
    id: '@ind_ma',
    name: 'lenses.indMa',
    ...unitBars({ c: 'close' }),
    then: [...maSteps(), { golden: 'cross(ma5, ma20)' }, { death: 'cross(ma20, ma5)' }],
    show: 'kline',
    in: COIN,
  },
  {
    id: '@ind_boll',
    name: 'lenses.indBoll',
    ...unitBars({ c: 'close' }),
    then: [...bandSteps(), { breakout: 'cross(c, upper)' }],
    show: 'kline',
    in: COIN,
  },
  {
    id: '@ind_rsi',
    name: 'lenses.indRsi',
    ...unitBars({ c: 'close' }),
    then: [
      ...rsiSteps(),
      { hot: 'rsi > 70 and shift(rsi, 1) <= 70' },
      { cold: 'rsi < 30 and shift(rsi, 1) >= 30' },
    ],
    show: 'kline',
    in: COIN,
  },
  {
    id: '@ind_macd',
    name: 'lenses.indMacd',
    ...unitBars({ c: 'close' }),
    then: [
      { fast: 'ema(c, 12)' },
      { slow: 'ema(c, 26)' },
      { macd: 'fast - slow' },
      { sig: 'ema(macd, 9)' },
      { hist: 'macd - sig' },
    ],
    show: 'kline',
    in: COIN,
  },
  {
    id: '@ind_kd',
    name: 'lenses.indKd',
    ...unitBars({ c: 'close', h: 'high', l: 'low' }),
    then: [
      { hh: 'highest(h, 9)' },
      { ll: 'lowest(l, 9)' },
      { rsv: '(c - ll) / (hh - ll) * 100' },
      { k: 'ema(rsv, 5, 50)' },
      { d: 'ema(k, 5, 50)' },
    ],
    show: 'kline',
    in: COIN,
  },
  // 自己的買賣：持有的科目裡那個單位每一筆交易的數量，多了是買進、少了是賣出
  {
    id: '@ind_trades',
    name: 'lenses.indTrades',
    where: { all: [{ held: true }, { units: ['$unit'] }] },
    by: ['entry'],
    take: 'quantity(amount)',
    show: 'kline',
    in: COIN,
  },
  // 技術分析的燈號：帶單位的參數，等級是最後一根的，值是和門檻比的那一個數，算不出來時沒有等級；整本帳的燈號不列帶參數的
  {
    id: '@sig_trend',
    name: 'lenses.sigTrend',
    ...unitBars({ c: 'close' }),
    then: [...maSteps(), { gap: '(ma5 / ma20 - 1) * 100' }],
    test: [
      ['gap < 0', 'warning'],
      ['gap >= 0', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  {
    id: '@sig_hot',
    name: 'lenses.sigHot',
    ...unitBars({ c: 'close' }),
    then: rsiSteps(),
    test: [
      ['rsi > 70', 'warning'],
      ['rsi <= 70', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  {
    id: '@sig_cold',
    name: 'lenses.sigCold',
    ...unitBars({ c: 'close' }),
    then: rsiSteps(),
    test: [
      ['rsi < 30', 'warning'],
      ['rsi >= 30', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  {
    id: '@sig_band',
    name: 'lenses.sigBand',
    ...unitBars({ c: 'close' }),
    then: [...bandSteps(), { pb: '(c - lower) / (upper - lower) * 100' }],
    test: [
      ['pb > 100', 'warning'],
      ['pb <= 100', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
  // 回檔：收盤離到那一根為止最高的收盤跌了百分之幾，跌 5 是拉回、10 是修正、20 是空頭
  {
    id: '@sig_drawdown',
    name: 'lenses.sigDrawdown',
    ...unitBars({ c: 'close' }),
    then: [{ hi: 'highest(c)' }, { dd: '(c / hi - 1) * 100' }],
    test: [
      ['dd <= -20', 'critical'],
      ['dd <= -10', 'serious'],
      ['dd <= -5', 'warning'],
      ['dd > -5', 'good'],
    ],
    show: 'signal',
    in: COIN,
  },
]

/**
 * 一個單位的 K 棒：帶單位的參數，篩選那個單位的 K 棒，每一根取幾個價。
 * @param take 欄的名稱對 K 棒上的價
 * @returns 來源、篩選與每一根算什麼
 */
function unitBars(take: Record<string, string>): Pick<Lens, 'from' | 'take' | 'where'> {
  return { from: 'bars', take, where: { units: ['$unit'] } }
}

/**
 * 均線 5 與 20：收盤的最近 5 根與最近 20 根的平均。
 * @returns 接著計算的每一步，欄是 ma5 與 ma20
 */
function maSteps(): Array<Record<string, string>> {
  return [{ ma5: 'mean(c, 5)' }, { ma20: 'mean(c, 20)' }]
}

/**
 * 布林通道 20 與 2：中線是收盤的最近 20 根的平均，上緣與下緣各離中線兩倍的標準差。
 * @returns 接著計算的每一步，欄是 mid、sd、upper 與 lower
 */
function bandSteps(): Array<Record<string, string>> {
  return [
    { mid: 'mean(c, 20)' },
    { sd: 'std(c, 20)' },
    { upper: 'mid + 2 * sd' },
    { lower: 'mid - 2 * sd' },
  ]
}

/**
 * RSI 14：收盤的漲幅與跌幅各自以 Wilder 的平滑取平均，漲幅的平均佔兩者合計的百分比，沒有漲跌時是 50。
 * @returns 接著計算的每一步，欄是 rsi
 */
function rsiSteps(): Array<Record<string, string>> {
  return [
    { d: 'diff(c, 1)' },
    { up: 'max(d, 0)' },
    { dn: 'max(-d, 0)' },
    { au: 'wilder(up, 14)' },
    { ad: 'wilder(dn, 14)' },
    { rsi: 'if(au + ad == 0, 50, 100 * au / (au + ad))' },
  ]
}
